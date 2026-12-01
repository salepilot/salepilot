import { AppError, notFound } from '../../../shared/errors.js';
import { classifyIntent, deriveState, type ConversationFacts, type Intent, type LinkedOrder, type Opportunity, type OpportunityStatus } from '../domain/opportunity.js';

/**
 * Pipeline mínimo: una oportunidad por conversación, calculada al leerla con la conversación y sus pedidos. Solo se
 * guarda lo que decide una persona: marcarla como perdida.
 */

const ID_PREFIX = 'opp_';
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
/** PROPUESTA (ajustable): conversaciones que se revisan como máximo para llenar una página filtrada. */
const MAX_SCANNED = 300;

export interface OpportunitySource {
  conversationId: string;
  contactId: string;
  contactName: string;
  contactPhone: string;
  handoffReason: string | null;
  unreplied: boolean;
  tags: readonly string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CrmDeps {
  conversations: {
    find(tenantId: string, id: string): Promise<OpportunitySource | null>;
    /** Las de actividad más reciente primero. */
    list(tenantId: string, query: { text?: string; limit: number; cursor?: string }): Promise<{ items: OpportunitySource[]; next: string | null }>;
    activity(tenantId: string, id: string): Promise<Pick<ConversationFacts, 'customerTexts' | 'answered'>>;
  };
  orders: { linkedTo(tenantId: string, source: OpportunitySource): Promise<LinkedOrder[]> };
  lost: {
    /** Cuáles de estas conversaciones están marcadas como perdidas. */
    among(tenantId: string, conversationIds: readonly string[]): Promise<ReadonlySet<string>>;
    mark(tenantId: string, conversationId: string, userId: string, now: Date): Promise<void>;
  };
  gate: { requireFeature(tenantId: string, feature: 'crm.pipeline'): Promise<void> };
  clock: { now(): Date };
}

const toOpportunity = async (deps: CrmDeps, tenantId: string, source: OpportunitySource, lost: boolean): Promise<Opportunity> => {
  const [activity, orders] = await Promise.all([
    deps.conversations.activity(tenantId, source.conversationId),
    deps.orders.linkedTo(tenantId, source),
  ]);
  const facts: ConversationFacts = { ...activity, handoffReason: source.handoffReason, unreplied: source.unreplied, tags: source.tags };
  return {
    id: `${ID_PREFIX}${source.conversationId}`,
    conversationId: source.conversationId,
    contactId: source.contactId,
    contactName: source.contactName,
    contactPhone: source.contactPhone,
    intent: classifyIntent(facts),
    ...deriveState(facts, orders, lost),
    createdAt: source.createdAt.toISOString(),
    updatedAt: source.updatedAt.toISOString(),
  };
};

export interface OpportunityQuery {
  status?: OpportunityStatus | undefined;
  intent?: Intent | undefined;
  conversationId?: string | undefined;
  q?: string | undefined;
  cursor?: string | undefined;
  limit?: number | undefined;
}

export const listOpportunities = async (
  deps: CrmDeps,
  tenantId: string,
  query: OpportunityQuery,
): Promise<{ items: Opportunity[]; nextCursor: string | null }> => {
  await deps.gate.requireFeature(tenantId, 'crm.pipeline');
  const limit = Math.min(MAX_LIMIT, Math.max(1, query.limit ?? DEFAULT_LIMIT));
  const matches = (item: Opportunity): boolean => (!query.status || item.status === query.status) && (!query.intent || item.intent === query.intent);

  if (query.conversationId) {
    const source = await deps.conversations.find(tenantId, query.conversationId);
    if (!source) return { items: [], nextCursor: null };
    const lost = await deps.lost.among(tenantId, [source.conversationId]);
    const item = await toOpportunity(deps, tenantId, source, lost.has(source.conversationId));
    return { items: matches(item) ? [item] : [], nextCursor: null };
  }

  const text = query.q?.trim();
  const items: Opportunity[] = [];
  let cursor = query.cursor;
  let scanned = 0;
  do {
    // Se piden solo las que faltan: así el cursor siguiente nunca se salta una conversación sin mostrar.
    const page = await deps.conversations.list(tenantId, {
      limit: limit - items.length,
      ...(text ? { text } : {}),
      ...(cursor ? { cursor } : {}),
    });
    const lost = await deps.lost.among(tenantId, page.items.map((source) => source.conversationId));
    const built = await Promise.all(page.items.map((source) => toOpportunity(deps, tenantId, source, lost.has(source.conversationId))));
    items.push(...built.filter(matches));
    scanned += page.items.length;
    cursor = page.next ?? undefined;
  } while (cursor !== undefined && items.length < limit && scanned < MAX_SCANNED);
  return { items, nextCursor: cursor ?? null };
};

const sourceOf = async (deps: CrmDeps, tenantId: string, id: string): Promise<OpportunitySource> => {
  const source = id.startsWith(ID_PREFIX) ? await deps.conversations.find(tenantId, id.slice(ID_PREFIX.length)) : null;
  if (!source) throw notFound();
  return source;
};

export const getOpportunity = async (deps: CrmDeps, tenantId: string, id: string): Promise<Opportunity> => {
  await deps.gate.requireFeature(tenantId, 'crm.pipeline');
  const source = await sourceOf(deps, tenantId, id);
  const lost = await deps.lost.among(tenantId, [source.conversationId]);
  return toOpportunity(deps, tenantId, source, lost.has(source.conversationId));
};

export const markLost = async (deps: CrmDeps, actor: { tenantId: string; userId: string }, id: string): Promise<Opportunity> => {
  const current = await getOpportunity(deps, actor.tenantId, id);
  if (current.status === 'won') throw new AppError(409, 'invalid_transition', 'Una oportunidad ganada no se puede editar.');
  if (current.status === 'lost') return current;
  await deps.lost.mark(actor.tenantId, current.conversationId, actor.userId, deps.clock.now());
  return { ...current, status: 'lost', nextAction: 'none' };
};
