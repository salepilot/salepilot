import type { IconName } from '@/shared/ui';
import type { UserRole } from '@/shared/entitlements';
import type { TranslationKey } from '@/shared/i18n/types';
import { panelPath } from '@/shared/navigation';

export type HelpCategoryId = 'start' | 'conversations' | 'catalog' | 'bot' | 'store' | 'team' | 'data';

/** Parámetro de URL para abrir una guía compartida: /help?articulo=<id>. */
export const HELP_ARTICLE_QUERY_PARAM = 'articulo';

/** Quién puede abrir el enlace de una guía. El contenido se muestra a todos; solo se oculta el atajo. */
export type HelpAudience = 'admin' | 'store';

export interface HelpCategory {
  id: HelpCategoryId;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
  icon: IconName;
}

export interface HelpLink {
  to: string;
  audience?: HelpAudience;
}

export interface HelpArticle {
  id: string;
  categoryId: HelpCategoryId;
  icon: IconName;
  titleKey: TranslationKey;
  summaryKey: TranslationKey;
  stepKeys: readonly TranslationKey[];
  link?: HelpLink;
}

export interface HelpFaq {
  id: string;
  questionKey: TranslationKey;
  answerKey: TranslationKey;
}

export const HELP_CATEGORIES: readonly HelpCategory[] = [
  {
    id: 'start',
    titleKey: 'help.categories.start.title',
    descriptionKey: 'help.categories.start.description',
    icon: 'Rocket',
  },
  {
    id: 'conversations',
    titleKey: 'help.categories.conversations.title',
    descriptionKey: 'help.categories.conversations.description',
    icon: 'MessageSquare',
  },
  {
    id: 'catalog',
    titleKey: 'help.categories.catalog.title',
    descriptionKey: 'help.categories.catalog.description',
    icon: 'Package',
  },
  {
    id: 'bot',
    titleKey: 'help.categories.bot.title',
    descriptionKey: 'help.categories.bot.description',
    icon: 'Bot',
  },
  {
    id: 'store',
    titleKey: 'help.categories.store.title',
    descriptionKey: 'help.categories.store.description',
    icon: 'Store',
  },
  {
    id: 'team',
    titleKey: 'help.categories.team.title',
    descriptionKey: 'help.categories.team.description',
    icon: 'Users',
  },
  {
    id: 'data',
    titleKey: 'help.categories.data.title',
    descriptionKey: 'help.categories.data.description',
    icon: 'ShieldCheck',
  },
];

const CATEGORY_TITLE_KEYS = {
  start: 'help.categories.start.title',
  conversations: 'help.categories.conversations.title',
  catalog: 'help.categories.catalog.title',
  bot: 'help.categories.bot.title',
  store: 'help.categories.store.title',
  team: 'help.categories.team.title',
  data: 'help.categories.data.title',
} satisfies Record<HelpCategoryId, TranslationKey>;

export const helpCategoryTitleKey = (id: HelpCategoryId): TranslationKey => CATEGORY_TITLE_KEYS[id];

export const HELP_ARTICLES: readonly HelpArticle[] = [
  {
    id: 'activation',
    categoryId: 'start',
    icon: 'ListChecks',
    titleKey: 'help.articles.activation.title',
    summaryKey: 'help.articles.activation.summary',
    stepKeys: [
      'help.articles.activation.step1',
      'help.articles.activation.step2',
      'help.articles.activation.step3',
    ],
    link: { to: panelPath.onboarding() },
  },
  {
    id: 'connectChannel',
    categoryId: 'start',
    icon: 'Plug',
    titleKey: 'help.articles.connectChannel.title',
    summaryKey: 'help.articles.connectChannel.summary',
    stepKeys: [
      'help.articles.connectChannel.step1',
      'help.articles.connectChannel.step2',
      'help.articles.connectChannel.step3',
    ],
    link: { to: panelPath.channels(), audience: 'admin' },
  },
  {
    id: 'loadCatalog',
    categoryId: 'start',
    icon: 'Upload',
    titleKey: 'help.articles.loadCatalog.title',
    summaryKey: 'help.articles.loadCatalog.summary',
    stepKeys: [
      'help.articles.loadCatalog.step1',
      'help.articles.loadCatalog.step2',
      'help.articles.loadCatalog.step3',
    ],
    link: { to: panelPath.catalog() },
  },
  {
    id: 'configureBot',
    categoryId: 'start',
    icon: 'SlidersVertical',
    titleKey: 'help.articles.configureBot.title',
    summaryKey: 'help.articles.configureBot.summary',
    stepKeys: [
      'help.articles.configureBot.step1',
      'help.articles.configureBot.step2',
      'help.articles.configureBot.step3',
    ],
    link: { to: panelPath.bot(), audience: 'admin' },
  },
  {
    id: 'publishStore',
    categoryId: 'start',
    icon: 'Store',
    titleKey: 'help.articles.publishStore.title',
    summaryKey: 'help.articles.publishStore.summary',
    stepKeys: [
      'help.articles.publishStore.step1',
      'help.articles.publishStore.step2',
      'help.articles.publishStore.step3',
    ],
    link: { to: panelPath.storeSettings(), audience: 'store' },
  },
  {
    id: 'inbox',
    categoryId: 'conversations',
    icon: 'MessageSquare',
    titleKey: 'help.articles.inbox.title',
    summaryKey: 'help.articles.inbox.summary',
    stepKeys: ['help.articles.inbox.step1', 'help.articles.inbox.step2', 'help.articles.inbox.step3'],
    link: { to: panelPath.conversations() },
  },
  {
    id: 'orders',
    categoryId: 'conversations',
    icon: 'ShoppingCart',
    titleKey: 'help.articles.orders.title',
    summaryKey: 'help.articles.orders.summary',
    stepKeys: ['help.articles.orders.step1', 'help.articles.orders.step2', 'help.articles.orders.step3'],
    link: { to: panelPath.orders() },
  },
  {
    id: 'contacts',
    categoryId: 'conversations',
    icon: 'Users',
    titleKey: 'help.articles.contacts.title',
    summaryKey: 'help.articles.contacts.summary',
    stepKeys: ['help.articles.contacts.step1', 'help.articles.contacts.step2', 'help.articles.contacts.step3'],
    link: { to: panelPath.contacts() },
  },
  {
    id: 'createProduct',
    categoryId: 'catalog',
    icon: 'Package',
    titleKey: 'help.articles.createProduct.title',
    summaryKey: 'help.articles.createProduct.summary',
    stepKeys: [
      'help.articles.createProduct.step1',
      'help.articles.createProduct.step2',
      'help.articles.createProduct.step3',
    ],
    link: { to: panelPath.catalog() },
  },
  {
    id: 'variantsStock',
    categoryId: 'catalog',
    icon: 'ListChecks',
    titleKey: 'help.articles.variantsStock.title',
    summaryKey: 'help.articles.variantsStock.summary',
    stepKeys: [
      'help.articles.variantsStock.step1',
      'help.articles.variantsStock.step2',
      'help.articles.variantsStock.step3',
    ],
    link: { to: panelPath.catalog() },
  },
  {
    id: 'importCatalog',
    categoryId: 'catalog',
    icon: 'ArrowDownUp',
    titleKey: 'help.articles.importCatalog.title',
    summaryKey: 'help.articles.importCatalog.summary',
    stepKeys: [
      'help.articles.importCatalog.step1',
      'help.articles.importCatalog.step2',
      'help.articles.importCatalog.step3',
    ],
    link: { to: panelPath.catalog(), audience: 'admin' },
  },
  {
    id: 'botConfig',
    categoryId: 'bot',
    icon: 'Bot',
    titleKey: 'help.articles.botConfig.title',
    summaryKey: 'help.articles.botConfig.summary',
    stepKeys: [
      'help.articles.botConfig.step1',
      'help.articles.botConfig.step2',
      'help.articles.botConfig.step3',
    ],
    link: { to: panelPath.bot(), audience: 'admin' },
  },
  {
    id: 'simulator',
    categoryId: 'bot',
    icon: 'Sparkles',
    titleKey: 'help.articles.simulator.title',
    summaryKey: 'help.articles.simulator.summary',
    stepKeys: [
      'help.articles.simulator.step1',
      'help.articles.simulator.step2',
      'help.articles.simulator.step3',
    ],
    link: { to: panelPath.bot(), audience: 'admin' },
  },
  {
    id: 'aiReplies',
    categoryId: 'bot',
    icon: 'Gauge',
    titleKey: 'help.articles.aiReplies.title',
    summaryKey: 'help.articles.aiReplies.summary',
    stepKeys: [
      'help.articles.aiReplies.step1',
      'help.articles.aiReplies.step2',
      'help.articles.aiReplies.step3',
    ],
    link: { to: panelPath.billing(), audience: 'admin' },
  },
  {
    id: 'storeLegal',
    categoryId: 'store',
    icon: 'FileText',
    titleKey: 'help.articles.storeLegal.title',
    summaryKey: 'help.articles.storeLegal.summary',
    stepKeys: [
      'help.articles.storeLegal.step1',
      'help.articles.storeLegal.step2',
      'help.articles.storeLegal.step3',
    ],
    link: { to: panelPath.storeSettings(), audience: 'store' },
  },
  {
    id: 'storePublish',
    categoryId: 'store',
    icon: 'Globe',
    titleKey: 'help.articles.storePublish.title',
    summaryKey: 'help.articles.storePublish.summary',
    stepKeys: [
      'help.articles.storePublish.step1',
      'help.articles.storePublish.step2',
      'help.articles.storePublish.step3',
    ],
    link: { to: panelPath.storeSettings(), audience: 'store' },
  },
  {
    id: 'storeCheckout',
    categoryId: 'store',
    icon: 'ShoppingCart',
    titleKey: 'help.articles.storeCheckout.title',
    summaryKey: 'help.articles.storeCheckout.summary',
    stepKeys: [
      'help.articles.storeCheckout.step1',
      'help.articles.storeCheckout.step2',
      'help.articles.storeCheckout.step3',
    ],
  },
  {
    id: 'teamRoles',
    categoryId: 'team',
    icon: 'UserCog',
    titleKey: 'help.articles.teamRoles.title',
    summaryKey: 'help.articles.teamRoles.summary',
    stepKeys: [
      'help.articles.teamRoles.step1',
      'help.articles.teamRoles.step2',
      'help.articles.teamRoles.step3',
    ],
    link: { to: panelPath.team(), audience: 'admin' },
  },
  {
    id: 'planUsage',
    categoryId: 'team',
    icon: 'Gauge',
    titleKey: 'help.articles.planUsage.title',
    summaryKey: 'help.articles.planUsage.summary',
    stepKeys: [
      'help.articles.planUsage.step1',
      'help.articles.planUsage.step2',
      'help.articles.planUsage.step3',
    ],
    link: { to: panelPath.billing(), audience: 'admin' },
  },
  {
    id: 'trial',
    categoryId: 'team',
    icon: 'Clock',
    titleKey: 'help.articles.trial.title',
    summaryKey: 'help.articles.trial.summary',
    stepKeys: ['help.articles.trial.step1', 'help.articles.trial.step2', 'help.articles.trial.step3'],
    link: { to: panelPath.billing(), audience: 'admin' },
  },
  {
    id: 'importExport',
    categoryId: 'data',
    icon: 'ArrowDownUp',
    titleKey: 'help.articles.importExport.title',
    summaryKey: 'help.articles.importExport.summary',
    stepKeys: [
      'help.articles.importExport.step1',
      'help.articles.importExport.step2',
      'help.articles.importExport.step3',
    ],
  },
  {
    id: 'browserStorage',
    categoryId: 'data',
    icon: 'HardDrive',
    titleKey: 'help.articles.browserStorage.title',
    summaryKey: 'help.articles.browserStorage.summary',
    stepKeys: [
      'help.articles.browserStorage.step1',
      'help.articles.browserStorage.step2',
      'help.articles.browserStorage.step3',
    ],
  },
  {
    id: 'security',
    categoryId: 'data',
    icon: 'ShieldCheck',
    titleKey: 'help.articles.security.title',
    summaryKey: 'help.articles.security.summary',
    stepKeys: [
      'help.articles.security.step1',
      'help.articles.security.step2',
      'help.articles.security.step3',
    ],
    link: { to: panelPath.accessMethods() },
  },
  {
    id: 'requestId',
    categoryId: 'data',
    icon: 'Clock',
    titleKey: 'help.articles.requestId.title',
    summaryKey: 'help.articles.requestId.summary',
    stepKeys: [
      'help.articles.requestId.step1',
      'help.articles.requestId.step2',
      'help.articles.requestId.step3',
    ],
    link: { to: panelPath.health(), audience: 'admin' },
  },
];

const QUICK_START_IDS = new Set(['connectChannel', 'loadCatalog', 'configureBot', 'publishStore']);

/** Los cuatro pasos recomendados, en el orden en que aparecen en el catálogo. */
export const HELP_QUICK_START: readonly HelpArticle[] = HELP_ARTICLES.filter((article) =>
  QUICK_START_IDS.has(article.id),
);

export const HELP_FAQ: readonly HelpFaq[] = [
  { id: 'roles', questionKey: 'help.faq.rolesQuestion', answerKey: 'help.faq.rolesAnswer' },
  { id: 'trialCard', questionKey: 'help.faq.trialCardQuestion', answerKey: 'help.faq.trialCardAnswer' },
  { id: 'trialEnd', questionKey: 'help.faq.trialEndQuestion', answerKey: 'help.faq.trialEndAnswer' },
  { id: 'botTruth', questionKey: 'help.faq.botTruthQuestion', answerKey: 'help.faq.botTruthAnswer' },
  { id: 'whatsapp', questionKey: 'help.faq.whatsappQuestion', answerKey: 'help.faq.whatsappAnswer' },
  { id: 'storeDraft', questionKey: 'help.faq.storeDraftQuestion', answerKey: 'help.faq.storeDraftAnswer' },
  { id: 'assistant', questionKey: 'help.faq.assistantQuestion', answerKey: 'help.faq.assistantAnswer' },
  { id: 'cardData', questionKey: 'help.faq.cardDataQuestion', answerKey: 'help.faq.cardDataAnswer' },
  { id: 'support', questionKey: 'help.faq.supportQuestion', answerKey: 'help.faq.supportAnswer' },
  { id: 'exportTrial', questionKey: 'help.faq.exportTrialQuestion', answerKey: 'help.faq.exportTrialAnswer' },
];

export const canAccessHelpLink = (
  audience: HelpAudience | undefined,
  role: UserRole | null | undefined,
): boolean => {
  if (!audience) return true;
  if (!role) return false;
  if (audience === 'admin') return role === 'owner' || role === 'admin';
  return role === 'owner' || role === 'admin' || role === 'viewer';
};

/** Parámetro de URL del tema elegido: /help?tema=<id>. Sin valor o inválido = todas las guías. */
export const HELP_CATEGORY_QUERY_PARAM = 'tema';

export const parseHelpCategory = (value: string | null): HelpCategoryId | 'all' =>
  HELP_CATEGORIES.find((category) => category.id === value)?.id ?? 'all';

export const restrictionKeyFor = (link: HelpLink | undefined): TranslationKey =>
  link?.audience === 'store' ? 'help.guides.requiresStore' : 'help.guides.requiresAdmin';

export const normalizedHelpText = (value: string): string =>
  value
    .toLocaleLowerCase('es-CO')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
