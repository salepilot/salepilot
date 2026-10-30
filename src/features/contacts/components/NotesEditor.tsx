import React, { useEffect, useState } from 'react';
import { Textarea, Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { useUpdateContact } from '../api/useContactMutations';
import type { ContactViewModel } from '../api/mappers';
import { MAX_NOTES_LENGTH, NOTES_SUCCESS_MS } from '../api/contacts.constants';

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
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const isDirty = draft !== savedNotes;
  const [serverNotes, setServerNotes] = useState(contact.notes);

  /** El servidor es la fuente de verdad; el borrador manda mientras se edita (ajuste en render, sin efecto). */
  if (serverNotes !== contact.notes) {
    setServerNotes(contact.notes);
    const next = contact.notes ?? '';
    setSavedNotes(next);
    if (!isEditing) setDraft(next);
  }

  /** Un borrador sin guardar no debe perderse al cerrar la pestaña. */
  useEffect(() => {
    if (!isEditing || !isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isEditing, isDirty]);

  useEffect(() => {
    if (status?.type !== 'success') return;
    const timer = setTimeout(() => setStatus(null), NOTES_SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const handleSave = async () => {
    setStatus(null);
    const next = draft.trim();
    try {
      const saved = await updateMutation.mutateAsync({ id: contact.id, notes: next === '' ? null : next });
      const persisted = saved.notes ?? '';
      setSavedNotes(persisted);
      setDraft(persisted);
      setIsEditing(false);
      setIsConfirmingDiscard(false);
      setStatus({ type: 'success', text: t('contacts.notes.saved') });
    } catch (error) {
      setStatus({ type: 'error', text: withRequestId(t('contacts.notes.saveError'), error, t('errors.requestId')) });
    }
  };

  const cancelEditing = () => {
    if (isDirty) {
      setIsConfirmingDiscard(true);
      return;
    }
    setIsEditing(false);
  };

  const discardChanges = () => {
    setDraft(savedNotes);
    setIsConfirmingDiscard(false);
    setIsEditing(false);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[var(--color-text-muted)] flex items-center gap-1">
          <Icon name="FileText" size={14} />
          <span>{t('contacts.notes.title')}</span>
        </h3>
        {canEdit && !isEditing && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsEditing(true)}
            aria-label={t('contacts.notes.editAria')}
            className="text-xs"
          >
            <Icon name="Pencil" size={12} />
            <span>{t('contacts.notes.edit')}</span>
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
          {status.type === 'success' && <Icon name="CircleCheck" size={12} />}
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

          {isConfirmingDiscard ? (
            <div role="alert" className="rounded-xl border border-[var(--color-warning-bg)] bg-[var(--color-warning-bg)] p-2.5 space-y-2">
              <p className="text-xs text-[var(--color-warning-text)]">{t('contacts.notes.discardTitle')}</p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setIsConfirmingDiscard(false)} className="text-xs">
                  <Icon name="Pencil" size={12} />
                  <span>{t('contacts.notes.keepEditing')}</span>
                </Button>
                <Button variant="danger" size="sm" onClick={discardChanges} className="text-xs">
                  <Icon name="Trash2" size={12} />
                  <span>{t('contacts.notes.discard')}</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={cancelEditing} className="text-xs">
                <Icon name="X" size={12} />
                <span>{t('contacts.notes.cancel')}</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleSave()}
                isLoading={updateMutation.isPending}
                disabled={!isDirty}
                className="text-xs flex items-center gap-1"
              >
                <Icon name="Save" size={12} />
                <span>{t('contacts.notes.save')}</span>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--color-text)] bg-[var(--color-surface-subtle)] p-2.5 rounded-xl border border-[var(--color-border)] whitespace-pre-wrap">
          {savedNotes || <span className="text-[var(--color-text-muted)]">{t('contacts.notes.empty')}</span>}
        </p>
      )}
    </div>
  );
};
