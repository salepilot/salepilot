import type { components } from '@salepilot/contract';
import { callbackExists, callbackNotAvailable, notFound, validationFailed } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import { CALLBACK_MAX_DAYS_AHEAD, CALLBACK_NOTES_MAX } from '../domain/rules.js';
import type { CallbackRecord } from './ports.js';
import type { Actor, ConversationDeps } from './useCases.js';

type CallbackView = components['schemas']['CallbackRequest'];

const DAY_MS = 86_400_000;

const toCallbackView = (record: CallbackRecord): CallbackView => ({
  id: record.id,
  conversationId: record.conversationId,
  contactName: record.contactName,
  contactPhone: record.contactPhone,
  preferredAt: record.preferredAt.toISOString(),
  notes: record.notes,
  status: record.status,
  createdAt: record.createdAt.toISOString(),
});

/** Quita caracteres de control (salvo el salto de línea) y recorta; las notas las escribe una persona del equipo. */
const cleanNotes = (text: string): string =>
  Array.from(text)
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return !(code <= 8 || code === 11 || code === 12 || (code >= 14 && code <= 31) || code === 127);
    })
    .join('')
    .trim()
    .slice(0, CALLBACK_NOTES_MAX);

/**
 * Agenda una devolución de llamada para una conversación con traspaso diferido (el cliente pidió una persona fuera del horario del equipo).
 * Idempotente por conversación: repetir la misma solicitud (misma fecha) devuelve la existente sin duplicar; otra fecha con una pendiente es
 * 409. La conversación sigue con el bot y queda marcada con `callbackRequestedAt` y `callbackPreferredAt`. La fecha debe ser futura, de
 * hasta 14 días y caer dentro del horario del equipo para ese canal.
 */
export const requestCallback = async (
  deps: ConversationDeps,
  actor: Actor,
  input: { conversationId: string; preferredAt: string; notes?: string | undefined },
): Promise<CallbackView> => {
  await deps.gate.requireWritable(actor.tenantId);
  const conversation = await deps.store.find(actor.tenantId, input.conversationId);
  if (!conversation) throw notFound();
  const preferredAt = new Date(input.preferredAt);
  if (Number.isNaN(preferredAt.getTime())) throw validationFailed([{ field: 'preferredAt', error: 'Escribe una fecha y hora válidas.' }]);

  const existing = await deps.callbacks.findPending(actor.tenantId, conversation.id);
  if (existing) {
    if (existing.preferredAt.getTime() === preferredAt.getTime()) return toCallbackView(existing);
    throw callbackExists(existing.preferredAt.toISOString());
  }
  if (conversation.status === 'closed' || !conversation.handoffDeferred || !conversation.callbackOffered) throw callbackNotAvailable();

  const now = deps.clock.now();
  if (preferredAt.getTime() <= now.getTime()) throw validationFailed([{ field: 'preferredAt', error: 'Elige una fecha y hora futuras.' }]);
  if (preferredAt.getTime() > now.getTime() + CALLBACK_MAX_DAYS_AHEAD * DAY_MS) {
    throw validationFailed([{ field: 'preferredAt', error: `Elige una fecha dentro de los próximos ${CALLBACK_MAX_DAYS_AHEAD} días.` }]);
  }
  if (!(await deps.teamHours.open(actor.tenantId, conversation.channel, preferredAt))) {
    throw validationFailed([{ field: 'preferredAt', error: 'Elige un horario en el que el equipo esté disponible.' }]);
  }

  const record: CallbackRecord = {
    id: newId('cb'),
    tenantId: actor.tenantId,
    conversationId: conversation.id,
    contactName: conversation.contactName,
    contactPhone: conversation.contactPhone,
    preferredAt,
    notes: cleanNotes(input.notes ?? ''),
    status: 'pending',
    createdById: actor.userId,
    createdAt: now,
  };
  if ((await deps.callbacks.insert(record)) === 'duplicate') {
    // Dos peticiones iguales a la vez: gana una y la otra devuelve la que ya existe.
    const winner = await deps.callbacks.findPending(actor.tenantId, conversation.id);
    if (winner && winner.preferredAt.getTime() === preferredAt.getTime()) return toCallbackView(winner);
    throw callbackExists((winner?.preferredAt ?? preferredAt).toISOString());
  }
  await deps.store.change(
    actor.tenantId,
    conversation.id,
    { statuses: ['bot_active', 'waiting_agent', 'agent_active'], assigneeId: 'any' },
    { callbackRequestedAt: now, callbackPreferredAt: preferredAt },
    now,
  );
  deps.events.publish({ type: 'conversation.updated', tenantId: actor.tenantId, data: { conversationId: conversation.id } });
  return toCallbackView(record);
};
