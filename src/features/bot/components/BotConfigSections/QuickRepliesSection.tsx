import React, { useState } from 'react';
import type { FieldErrors, Control } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import type { BotConfigFormValues } from '../../model/validation';
import { FormField, Input, Select, Button, Badge, Card, type IconName, Icon, IconButton } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { QuickReplyItem, WhatsAppTemplateItem } from '../../api/mappers';
import { botFieldProps } from '../../model/botFields.constants';

interface QuickRepliesSectionProps {
  errors: FieldErrors<BotConfigFormValues>;
  control: Control<BotConfigFormValues>;
  readOnly?: boolean;
}

const SHORTCUT_PREFIX = '/';
const NEW_TEMPLATE_STATUS: WhatsAppTemplateItem['status'] = 'pending';

const TEMPLATE_STATUS: Record<WhatsAppTemplateItem['status'], { label: TranslationKey; variant: 'success' | 'warning' | 'danger'; Icon: IconName }> = {
  approved: { label: 'botForm.replies.approved', variant: 'success', Icon: 'CircleCheck' },
  pending: { label: 'botForm.replies.pending', variant: 'warning', Icon: 'Clock' },
  rejected: { label: 'botForm.replies.rejected', variant: 'danger', Icon: 'CircleX' },
};

/** Categorías que acepta Meta para las plantillas de WhatsApp Business. */
const TEMPLATE_CATEGORIES: readonly { value: string; label: TranslationKey }[] = [
  { value: 'UTILITY', label: 'botForm.replies.categoryUtility' },
  { value: 'MARKETING', label: 'botForm.replies.categoryMarketing' },
  { value: 'AUTHENTICATION', label: 'botForm.replies.categoryAuthentication' },
];

const normalizeShortcut = (value: string): string => {
  const trimmed = value.trim();
  return trimmed.startsWith(SHORTCUT_PREFIX) ? trimmed : `${SHORTCUT_PREFIX}${trimmed}`;
};

export const QuickRepliesSection: React.FC<QuickRepliesSectionProps> = ({ control, readOnly = false }) => {
  const { t } = useTranslation();
  const [replyDraft, setReplyDraft] = useState({ shortcut: '', text: '' });
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [deletedReply, setDeletedReply] = useState<{ item: QuickReplyItem; index: number } | null>(null);
  const [templateDraft, setTemplateDraft] = useState({ name: '', content: '', category: '' });
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [deletedTemplate, setDeletedTemplate] = useState<{ item: WhatsAppTemplateItem; index: number } | null>(null);

  const resetReplyDraft = () => {
    setReplyDraft({ shortcut: '', text: '' });
    setEditingReplyId(null);
  };

  const resetTemplateDraft = () => {
    setTemplateDraft({ name: '', content: '', category: '' });
    setEditingTemplateId(null);
  };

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

            {deletedReply && (
              <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs text-[var(--color-text)]">
                <span>{t('botForm.replies.deleted', { shortcut: deletedReply.item.shortcut })}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1 text-xs"
                  onClick={() => {
                    const next = [...value];
                    next.splice(Math.min(deletedReply.index, next.length), 0, deletedReply.item);
                    onChange(next);
                    setDeletedReply(null);
                  }}
                >
                  <Icon name="Undo2" size={14} />
                  <span>{t('botForm.replies.undo')}</span>
                </Button>
              </div>
            )}

            {!readOnly && (
              <Card className="p-3.5 space-y-3">
                <h4 className="text-xs font-semibold text-[var(--color-text)]">
                  {editingReplyId ? t('botForm.replies.editTitle') : t('botForm.replies.addTitle')}
                </h4>
                <div className={RESPONSIVE_GRID.entity}>
                  <FormField label={t('botForm.replies.shortcut')}>
                    <Input
                      value={replyDraft.shortcut}
                      onChange={(event) => setReplyDraft((previous) => ({ ...previous, shortcut: event.target.value }))}
                      placeholder={t('botForm.replies.shortcutPlaceholder')}
                      className="text-xs font-mono"
                    />
                  </FormField>
                  <div className="sm:col-span-2">
                    <FormField label={t('botForm.replies.text')}>
                      <Input
                        value={replyDraft.text}
                        onChange={(event) => setReplyDraft((previous) => ({ ...previous, text: event.target.value }))}
                        placeholder={t('botForm.replies.textPlaceholder')}
                        className="text-xs"
                      />
                    </FormField>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  {editingReplyId && (
                    <Button type="button" variant="ghost" size="sm" className="text-xs" onClick={resetReplyDraft}>
                      {t('botForm.replies.cancelEdit')}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={!replyDraft.shortcut.trim() || !replyDraft.text.trim()}
                    onClick={() => {
                      const shortcut = normalizeShortcut(replyDraft.shortcut);
                      const text = replyDraft.text.trim();
                      if (editingReplyId) {
                        onChange(value.map((reply) => (reply.id === editingReplyId ? { ...reply, shortcut, text } : reply)));
                      } else {
                        onChange([...value, { id: `qr_${Date.now()}`, shortcut, text }]);
                      }
                      resetReplyDraft();
                    }}
                    className="text-xs gap-1"
                  >
                    <Icon name={editingReplyId ? 'Check' : 'Plus'} size={14} />
                    <span>{editingReplyId ? t('botForm.replies.saveReply') : t('botForm.replies.add')}</span>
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
                    <div className="flex shrink-0 items-center gap-1">
                      <IconButton
                        variant="ghost"
                        onClick={() => {
                          setEditingReplyId(reply.id);
                          setReplyDraft({ shortcut: reply.shortcut, text: reply.text });
                        }}
                        aria-label={t('botForm.replies.editAria', { shortcut: reply.shortcut })}
                        title={t('botForm.replies.editAria', { shortcut: reply.shortcut })}
                      >
                        <Icon name="Pencil" size={16} />
                      </IconButton>
                      <IconButton
                        variant="ghost"
                        onClick={() => {
                          onChange(value.filter((_, position) => position !== index));
                          setDeletedReply({ item: reply, index });
                          if (editingReplyId === reply.id) resetReplyDraft();
                        }}
                        aria-label={t('botForm.replies.removeAria', { shortcut: reply.shortcut })}
                        title={t('botForm.replies.removeAria', { shortcut: reply.shortcut })}
                      >
                        <Icon name="Trash2" size={16} />
                      </IconButton>
                    </div>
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
        render={({ field: { value = [], onChange } }) => (
          <div className="space-y-3 pt-4 border-t border-[var(--color-border)]">
            <div>
              <h3 className="text-sm font-bold text-[var(--color-text)] flex items-center gap-2">
                <Icon name="FileText" size={16} className="text-[var(--color-success-text)]" />
                <span>{t('botForm.replies.templatesTitle')}</span>
              </h3>
              <p className="text-xs text-[var(--color-text-muted)]">{t('botForm.replies.templatesDesc')}</p>
            </div>

            {deletedTemplate && (
              <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2 text-xs text-[var(--color-text)]">
                <span>{t('botForm.replies.templateDeleted', { name: deletedTemplate.item.name })}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1 text-xs"
                  onClick={() => {
                    const next = [...value];
                    next.splice(Math.min(deletedTemplate.index, next.length), 0, deletedTemplate.item);
                    onChange(next);
                    setDeletedTemplate(null);
                  }}
                >
                  <Icon name="Undo2" size={14} />
                  <span>{t('botForm.replies.undo')}</span>
                </Button>
              </div>
            )}

            {!readOnly && (
              <Card className="p-3.5 space-y-3">
                <h4 className="text-xs font-semibold text-[var(--color-text)]">
                  {editingTemplateId ? t('botForm.replies.editTemplateTitle') : t('botForm.replies.addTemplateTitle')}
                </h4>
                <div className={RESPONSIVE_GRID.form}>
                  <FormField label={t('botForm.replies.templateName')}>
                    <Input
                      value={templateDraft.name}
                      onChange={(event) => setTemplateDraft((previous) => ({ ...previous, name: event.target.value }))}
                      placeholder={t('botForm.replies.templateNamePlaceholder')}
                      className="text-xs font-mono"
                    />
                  </FormField>
                  <FormField label={t('botForm.replies.templateCategory')}>
                    <Select
                      value={templateDraft.category}
                      onChange={(event) => setTemplateDraft((previous) => ({ ...previous, category: event.target.value }))}
                      className="text-xs"
                    >
                      <option value="">{t('botForm.replies.templateCategoryPlaceholder')}</option>
                      {TEMPLATE_CATEGORIES.map((category) => (
                        <option key={category.value} value={category.value}>
                          {t(category.label)}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                </div>
                <FormField label={t('botForm.replies.templateContent')}>
                  <Input
                    value={templateDraft.content}
                    onChange={(event) => setTemplateDraft((previous) => ({ ...previous, content: event.target.value }))}
                    placeholder={t('botForm.replies.templateContentPlaceholder')}
                    className="text-xs"
                  />
                </FormField>
                <div className="flex flex-wrap justify-end gap-2">
                  {editingTemplateId && (
                    <Button type="button" variant="ghost" size="sm" className="text-xs" onClick={resetTemplateDraft}>
                      {t('botForm.replies.cancelEdit')}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={!templateDraft.name.trim() || !templateDraft.content.trim() || !templateDraft.category.trim()}
                    onClick={() => {
                      const name = templateDraft.name.trim();
                      const content = templateDraft.content.trim();
                      const category = templateDraft.category.trim();
                      if (editingTemplateId) {
                        onChange(
                          value.map((template) =>
                            template.id === editingTemplateId ? { ...template, name, content, category } : template,
                          ),
                        );
                      } else {
                        // Las plantillas nuevas quedan en revisión hasta que Meta las apruebe.
                        onChange([...value, { id: `tmpl_${Date.now()}`, name, content, category, status: NEW_TEMPLATE_STATUS }]);
                      }
                      resetTemplateDraft();
                    }}
                    className="text-xs gap-1"
                  >
                    <Icon name={editingTemplateId ? 'Check' : 'Plus'} size={14} />
                    <span>{editingTemplateId ? t('botForm.replies.saveTemplate') : t('botForm.replies.addTemplate')}</span>
                  </Button>
                </div>
              </Card>
            )}

            <ul className="space-y-2">
              {value.map((template, index) => {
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
                    <div className="flex shrink-0 items-center gap-1">
                      <Badge variant={status.variant} className="gap-1 text-xs">
                        <Icon name={status.Icon} size={12} /> {t(status.label)}
                      </Badge>
                      {!readOnly && (
                        <>
                          <IconButton
                            variant="ghost"
                            onClick={() => {
                              setEditingTemplateId(template.id);
                              setTemplateDraft({ name: template.name, content: template.content, category: template.category });
                            }}
                            aria-label={t('botForm.replies.templateEditAria', { name: template.name })}
                            title={t('botForm.replies.templateEditAria', { name: template.name })}
                          >
                            <Icon name="Pencil" size={16} />
                          </IconButton>
                          <IconButton
                            variant="ghost"
                            onClick={() => {
                              onChange(value.filter((_, position) => position !== index));
                              setDeletedTemplate({ item: template, index });
                              if (editingTemplateId === template.id) resetTemplateDraft();
                            }}
                            aria-label={t('botForm.replies.templateDeleteAria', { name: template.name })}
                            title={t('botForm.replies.templateDeleteAria', { name: template.name })}
                          >
                            <Icon name="Trash2" size={16} />
                          </IconButton>
                        </>
                      )}
                    </div>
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
