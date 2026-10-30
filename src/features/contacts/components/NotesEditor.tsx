/* eslint-disable i18next/no-literal-string */
import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { Textarea, Button, Icon } from '@/shared/ui';
import { useUpdateContact } from '../api/useContactMutations';
import type { ContactViewModel } from '../api/mappers';
import { MAX_NOTES_LENGTH } from '../api/contacts.constants';

interface NotesEditorProps {
  contact: ContactViewModel;
  canEdit?: boolean;
}

export const NotesEditor: React.FC<NotesEditorProps> = ({ contact, canEdit = true }) => {
  const { t } = useTranslation();
  const updateMutation = useUpdateContact();
  const [savedNotes, setSavedNotes] = useState(contact.notes ?? '');
  const [draft, setDraft] = useState(savedNotes);
  const [isEditing, setIsEditing] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async () => {
    setStatus(null);
    const next = draft.trim();
    try {
      const saved = await updateMutation.mutateAsync({ id: contact.id, notes: next === '' ? null : next });
      const persisted = saved.notes ?? '';
      setSavedNotes(persisted);
      setDraft(persisted);
      setIsEditing(false);
      setStatus({ type: 'success', text: t('contacts.notes.saved') });
    } catch (error) {
      setStatus({ type: 'error', text: withRequestId(t('contacts.notes.saveError'), error, t('errors.requestId')) });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[var(--color-text-muted)] flex items-center gap-1">
          <Icon name="FileText" size="xs" aria-hidden="true" />
          <span>{t('contacts.notes.title')}</span>
        </h3>
        {canEdit && !isEditing && (
          <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)} aria-label={t('contacts.notes.editAria')} className="text-xs">
            {t('contacts.notes.edit')}
          </Button>
        )}
      </div>

      {status && (
        <p
          role={status.type === 'error' ? 'alert' : 'status'}
          className={`text-xs p-2 rounded-lg flex items-center gap-1 ${
            status.type === 'success'
              ? 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]'
              : 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]'
          }`}
        >
          {status.type === 'success' && <Icon name="CheckCircle2" size="xs" aria-hidden="true" />}
          <span>{status.text}</span>
        </p>
      )}

      {isEditing ? (
        <div className="space-y-2">
          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={t('contacts.notes.placeholder')}
            aria-label={t('contacts.notes.label')}
            maxLength={MAX_NOTES_LENGTH}
            className="text-xs min-h-20"
            rows={3}
          />
          <p className="text-xs text-[var(--color-text-muted)] text-right">
            {draft.length}/{MAX_NOTES_LENGTH}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setDraft(savedNotes);
                setIsEditing(false);
              }}
              className="text-xs"
            >
              {t('contacts.notes.cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleSave()}
              isLoading={updateMutation.isPending}
              className="text-xs flex items-center gap-1"
            >
              <Icon name="Save" size="xs" aria-hidden="true" />
              <span>{t('contacts.notes.save')}</span>
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[var(--color-text)] bg-[var(--color-surface-subtle)] p-2.5 rounded-xl border border-[var(--color-border)] whitespace-pre-wrap">
          {savedNotes || <span className="text-[var(--color-text-muted)]">{t('contacts.notes.empty')}</span>}
        </p>
      )}
    </div>
  );
};
