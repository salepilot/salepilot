import React from 'react';
import { ChatBubble, ChatSurface, FormField, Input, SegmentedControl, Switch, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { StoreSettingsFormState } from '../hooks/useStoreSettingsForm';
import { AssistantAvatarField } from './AssistantAvatarField';

/**
 * Activación y voz del asesor. El nombre y el saludo los escribe el negocio; si quedan vacíos,
 * la tienda usa «Asesor de compras» y el saludo por defecto. La IA no inventa estos textos.
 */
export const StoreAssistantSection: React.FC<{ form: StoreSettingsFormState['form'] }> = ({ form }) => {
  const { t } = useTranslation();
  const assistantEnabled = form.watch('assistantEnabled');
  const displayName = form.watch('assistantDisplayName') ?? '';
  const welcomeMessage = form.watch('assistantWelcomeMessage') ?? '';
  const chatStyle = form.watch('assistantChatStyle');
  const { errors } = form.formState;

  return (
    <section aria-labelledby="store-assistant-title" className="space-y-4">
      <div className="space-y-1">
        <h2 id="store-assistant-title" className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.form.purchaseExperienceSection')}
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.assistantProfileHint')}</p>
      </div>

      <Switch
        label={t('storeSettings.form.assistant')}
        description={t('storeSettings.form.assistantHint')}
        checked={assistantEnabled}
        {...form.register('assistantEnabled')}
      />

      <div className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
        <div className="space-y-2">
          <SegmentedControl
            label={t('storeSettings.form.assistantChatStyle')}
            semantics="radio"
            value={chatStyle}
            onChange={(value) => form.setValue('assistantChatStyle', value, { shouldDirty: true })}
            options={[
              { value: 'classic', label: t('storeSettings.form.chatStyleClassic') },
              { value: 'modern', label: t('storeSettings.form.chatStyleModern') },
            ]}
          />
          <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.form.assistantChatStyleHint')}</p>
          {chatStyle === 'modern' && (
            <ChatSurface
              role="group"
              aria-label={t('storeSettings.form.chatStylePreviewLabel')}
              className="rounded-xl border border-[var(--color-border)] p-3"
            >
              <ChatBubble side="incoming" size="compact" label={displayName || t('storefront.assistant.title')}>
                {t('storeSettings.form.chatStylePreviewAssistant')}
              </ChatBubble>
              <ChatBubble side="outgoing" tone="brand" size="compact" label={t('conversations.messages.customer')}>
                {t('storeSettings.form.chatStylePreviewCustomer')}
              </ChatBubble>
            </ChatSurface>
          )}
        </div>

        <AssistantAvatarField form={form} disabled={!assistantEnabled} />

        <FormField
          label={
            <span className="flex w-full items-center justify-between gap-2">
              <span>{t('storeSettings.form.assistantName')}</span>
              <span className="text-xs font-normal text-[var(--color-text-muted)]">{displayName.length}/40</span>
            </span>
          }
          hint={t('storeSettings.form.assistantNameHint')}
          error={errors.assistantDisplayName?.message}
        >
          <Input
            id="assistantDisplayName"
            maxLength={40}
            disabled={!assistantEnabled}
            placeholder={t('storeSettings.form.assistantNamePlaceholder')}
            autoComplete="off"
            {...form.register('assistantDisplayName')}
          />
        </FormField>

        <FormField
          label={
            <span className="flex w-full items-center justify-between gap-2">
              <span>{t('storeSettings.form.assistantWelcome')}</span>
              <span className="text-xs font-normal text-[var(--color-text-muted)]">{welcomeMessage.length}/160</span>
            </span>
          }
          hint={t('storeSettings.form.assistantWelcomeHint')}
          error={errors.assistantWelcomeMessage?.message}
        >
          <Textarea
            id="assistantWelcomeMessage"
            rows={3}
            maxLength={160}
            disabled={!assistantEnabled}
            placeholder={t('storeSettings.form.assistantWelcomePlaceholder')}
            {...form.register('assistantWelcomeMessage')}
          />
        </FormField>
      </div>
    </section>
  );
};
