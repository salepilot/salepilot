import type { IconName } from '@/shared/ui';
import type { TranslationKey } from '@/shared/i18n/types';
import { BOT_TABS } from '../api/bot.constants';

/** Parámetro de la dirección que lleva la tarea abierta (compartible y sobrevive a la recarga). */
export const BOT_EDITOR_TASK_PARAM = 'task';

export type BotEditorTaskId = (typeof BOT_TABS)[keyof typeof BOT_TABS];

interface BotEditorTask {
  id: BotEditorTaskId;
  icon: IconName;
  title: TranslationKey;
  hint: TranslationKey;
}

/** Las cinco secciones de la configuración del bot, ahora como tareas del editor. */
export const BOT_EDITOR_TASKS: readonly BotEditorTask[] = [
  { id: BOT_TABS.identity, icon: 'Bot', title: 'botEditor.tasks.identity.title', hint: 'botEditor.tasks.identity.hint' },
  { id: BOT_TABS.rules, icon: 'ClipboardList', title: 'botEditor.tasks.rules.title', hint: 'botEditor.tasks.rules.hint' },
  { id: BOT_TABS.handoff, icon: 'Users', title: 'botEditor.tasks.handoff.title', hint: 'botEditor.tasks.handoff.hint' },
  { id: BOT_TABS.replies, icon: 'MessageSquare', title: 'botEditor.tasks.replies.title', hint: 'botEditor.tasks.replies.hint' },
  { id: BOT_TABS.guardrails, icon: 'ShieldCheck', title: 'botEditor.tasks.guardrails.title', hint: 'botEditor.tasks.guardrails.hint' },
];

export const parseBotEditorTask = (value: string | null): BotEditorTaskId | null =>
  BOT_EDITOR_TASKS.find((task) => task.id === value)?.id ?? null;

