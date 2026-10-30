import React, { useState } from 'react';
import type { FieldErrors, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { FormField, Input, Button, Badge, Card, type IconName, Icon, IconButton } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { WhatsAppTemplateItem } from '../../api/mappers';
import { botFieldProps } from '../../model/botFields.constants';

interface QuickRepliesSectionProps {
  errors: FieldErrors<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

const SHORTCUT_PREFIX = '/';

const TEMPLATE_STATUS: Record<WhatsAppTemplateItem['status'], { label: TranslationKey; variant: 'success' | 'warning' | 'danger'; Icon: IconName }> = {
  approved: { label: 'botForm.replies.approved', variant: 'success', Icon: 'CircleCheck' },
  pending: { label: 'botForm.replies.pending', variant: 'warning', Icon: 'Clock' },
  rejected: { label: 'botForm.replies.rejected', variant: 'danger', Icon: 'CircleX' },
};

export const QuickRepliesSection: React.FC<QuickRepliesSectionProps> = ({ control, readOnly = false }) => {
  const { t } = useTranslation();
  const [newShortcut, setNewShortcut] = useState('');
  const [newText, setNewText] = useState('');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-bold text-[var(--color-text)]">{t('botForm.replies.title')}</h2>
        <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.replies.desc')}</p>
      </div>

      <Controller
        name="quickReplies"
        control={control}
        render={({ field: { value = [], onChange } }) => (
          <div {...botFieldProps('quickReplies')} className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--color-text)]">{t('botForm.replies.library')}</h3>
              <span className="text-xs text-[var(--color-text-muted)]">{t(value.length === 1 ? 'botForm.replies.count_one' : 'botForm.replies.count_other', { count: value.length })}</span>
            </div>

            {!readOnly && (
              <Card className="p-3.5 space-y-3">
                <h4 className="text-xs font-semibold text-[var(--color-text)]">{t('botForm.replies.addTitle')}</h4>
                <div className={RESPONSIVE_GRID.entity}>
                  <FormField label={t('botForm.replies.shortcut')}>
                    <Input value={newShortcut} onChange={(event) => setNewShortcut(event.target.value)} placeholder={t('botForm.replies.shortcutPlaceholder')} className="text-xs font-mono" />
                  </FormField>
                  <div className="sm:col-span-2">
                    <FormField label={t('botForm.replies.text')}>
                      <Input value={newText} onChange={(event) => setNewText(event.target.value)} placeholder={t('botForm.replies.textPlaceholder')} className="text-xs" />
                    </FormField>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={!newShortcut.trim() || !newText.trim()}
                    onClick={() => {
                      const shortcut = newShortcut.trim().startsWith(SHORTCUT_PREFIX) ? newShortcut.trim() : `${SHORTCUT_PREFIX}${newShortcut.trim()}`;
                      onChange([...value, { id: `qr_${Date.now()}`, shortcut, text: newText.trim() }]);
                      setNewShortcut('');
                      setNewText('');
                    }}
                    className="text-xs gap-1"
                  >
                    <Icon name="Plus" size={14} />
                    <span>{t('botForm.replies.add')}</span>
                  </Button>
                </div>
              </Card>
            )}

            <ul className="space-y-2">
              {value.map((reply, index) => (
                <li key={reply.id} className="p-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="font-mono font-bold text-[var(--color-primary)] bg-[var(--color-primary-light)] px-2.5 py-1 rounded-lg shrink-0">{reply.shortcut}</span>
                    <span className="text-[var(--color-text)] truncate">{reply.text}</span>
                  </div>
                  {!readOnly && (
                    <IconButton
                      variant="ghost"
                      onClick={() => onChange(value.filter((_, position) => position !== index))}
                      className="shrink-0"
                      aria-label={t('botForm.replies.removeAria', { shortcut: reply.shortcut })}
                      title={t('botForm.replies.removeAria', { shortcut: reply.shortcut })}
                    >
                      <Icon name="Trash2" size={16} />
                    </IconButton>
                  )}
                </li>
              ))}
              {value.length === 0 && <li className="text-xs text-[var(--color-text-muted)] py-2">{t('botForm.replies.empty')}</li>}
            </ul>
          </div>
        )}
      />

      <Controller
        name="whatsappTemplates"
        control={control}
        render={({ field: { value = [] } }) => (
          <div className="space-y-3 pt-4 border-t border-[var(--color-border)]">
            <div>
              <h3 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
                <Icon name="FileText" size={16} className="text-[var(--color-success-text)]" />
                <span>{t('botForm.replies.templatesTitle')}</span>
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.replies.templatesDesc')}</p>
            </div>

            <ul className="space-y-2">
              {value.map((template) => {
                const status = TEMPLATE_STATUS[template.status];
                return (
                  <li key={template.id} className="p-3.5 bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-xs text-[var(--color-text)]">{template.name}</span>
                        <Badge variant="info" className="text-[11px] py-0 px-1.5">
                          {template.category}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--color-text-muted)] line-clamp-2">{template.content}</p>
                    </div>
                    <Badge variant={status.variant} className="gap-1 text-xs shrink-0">
                      <Icon name={status.Icon} size={12} /> {t(status.label)}
                    </Badge>
                  </li>
                );
              })}
              {value.length === 0 && <li className="text-xs text-[var(--color-text-muted)]">{t('botForm.replies.templatesEmpty')}</li>}
            </ul>
          </div>
        )}
      />
    </div>
  );
};
