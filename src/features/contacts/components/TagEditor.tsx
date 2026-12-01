import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Input, Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { useUpdateContact } from '../api/useContactMutations';
import type { ContactViewModel } from '../api/mappers';
import { MAX_TAGS, MAX_TAG_LENGTH, TAG_UNDO_MS } from '../api/contacts.constants';

interface TagEditorProps {
  contact: ContactViewModel;
  canEdit?: boolean;
}

interface RemovedTag {
  tag: string;
  index: number;
}

export const TagEditor: React.FC<TagEditorProps> = ({ contact, canEdit = true }) => {
  // Al pulsar «Agregar etiqueta» el campo nuevo toma el foco (sin `autoFocus`).
  const focusOnMount = useCallback((node: HTMLInputElement | null) => {
    node?.focus();
  }, []);
  const { t } = useTranslation();
  const updateMutation = useUpdateContact();
  const [tags, setTags] = useState<string[]>(contact.tags);
  const [newTagInput, setNewTagInput] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [removedTag, setRemovedTag] = useState<RemovedTag | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [serverTags, setServerTags] = useState(contact.tags);

  /** El servidor es la fuente de verdad: si la ficha trae otras etiquetas, se reflejan (sin efecto). */
  if (serverTags !== contact.tags) {
    setServerTags(contact.tags);
    setTags(contact.tags);
  }

  useEffect(
    () => () => {
      if (undoTimer.current) clearTimeout(undoTimer.current);
    },
    [],
  );

  const scheduleUndoExpiry = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setRemovedTag(null), TAG_UNDO_MS);
  };

  /** Guarda en el servidor; si falla, vuelve a las etiquetas anteriores. */
  const persist = async (next: string[], previous: string[]) => {
    setTags(next);
    setErrorMsg(null);
    try {
      const saved = await updateMutation.mutateAsync({ id: contact.id, tags: next });
      setTags(saved.tags);
      return true;
    } catch (error) {
      setTags(previous);
      setErrorMsg(withRequestId(t('contacts.tags.saveError'), error, t('errors.requestId')));
      return false;
    }
  };

  const handleAddTag = async () => {
    const trimmed = newTagInput.trim();
    if (!trimmed || tags.includes(trimmed)) {
      setNewTagInput('');
      setIsAdding(false);
      return;
    }
    if (trimmed.length > MAX_TAG_LENGTH) {
      setErrorMsg(t('contacts.tags.tooLong', { max: MAX_TAG_LENGTH }));
      return;
    }
    if (tags.length >= MAX_TAGS) {
      setErrorMsg(t('contacts.tags.tooMany', { max: MAX_TAGS }));
      return;
    }
    setNewTagInput('');
    setIsAdding(false);
    setRemovedTag(null);
    await persist([...tags, trimmed], tags);
  };

  /** Quitar una etiqueta es reversible durante unos segundos: el error más caro es el roce. */
  const handleRemoveTag = async (tagToRemove: string) => {
    if (updateMutation.isPending) return;
    const index = tags.indexOf(tagToRemove);
    const saved = await persist(
      tags.filter((tag) => tag !== tagToRemove),
      tags,
    );
    if (saved) {
      setRemovedTag({ tag: tagToRemove, index });
      scheduleUndoExpiry();
    }
  };

  const handleUndo = async () => {
    if (!removedTag || updateMutation.isPending) return;
    const next = [...tags];
    next.splice(removedTag.index, 0, removedTag.tag);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setRemovedTag(null);
    await persist(next, tags);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[var(--color-text-muted)] flex items-center gap-1">
          <Icon name="Tag" size={12} />
          <span>{t('contacts.tags.title')}</span>
        </h3>
        {canEdit && !isAdding && (
          <Button variant="ghost" size="sm" onClick={() => setIsAdding(true)} aria-label={t('contacts.tags.addAria')} className="text-xs">
            <Icon name="Plus" size={12} />
            <span>{t('contacts.tags.add')}</span>
          </Button>
        )}
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs text-[var(--color-danger-text)]">
          {errorMsg}
        </p>
      )}

      {removedTag && (
        <p
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--color-surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--color-text)]"
        >
          <span>{t('contacts.tags.removed', { tag: removedTag.tag })}</span>
          <Button variant="ghost" size="sm" onClick={() => void handleUndo()} isLoading={updateMutation.isPending} className="text-xs">
            <Icon name="Undo2" size={12} />
            <span>{t('common.undo')}</span>
          </Button>
        </p>
      )}

      <ul className="flex flex-wrap gap-1.5 items-center" aria-live="polite" aria-label={t('contacts.tags.title')}>
        {tags.length === 0 && !isAdding && (
          <li className="text-xs text-[var(--color-text-muted)]">{t('contacts.tags.empty')}</li>
        )}

        {tags.map((tag) => (
          <li
            key={tag}
            className="inline-flex items-center gap-0.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface-subtle)] pl-2.5 text-xs text-[var(--color-text)]"
          >
            <span className="max-w-40 truncate">{tag}</span>
            {canEdit && (
              <IconButton
                variant="ghost"
                size="sm"
                onClick={() => void handleRemoveTag(tag)}
                disabled={updateMutation.isPending}
                aria-label={t('contacts.tags.removeAria', { tag })}
                title={t('contacts.tags.removeAria', { tag })}
              >
                <Icon name="X" size={14} />
              </IconButton>
            )}
          </li>
        ))}

        {isAdding && (
          <li className="flex flex-wrap items-center gap-1">
            <Input
              value={newTagInput}
              onChange={(event) => setNewTagInput(event.target.value)}
              placeholder={t('contacts.tags.placeholder')}
              aria-label={t('contacts.tags.inputLabel')}
              maxLength={MAX_TAG_LENGTH}
              className="text-xs w-36"
              ref={focusOnMount}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void handleAddTag();
                } else if (event.key === 'Escape') {
                  setIsAdding(false);
                }
              }}
            />
            <Button size="sm" variant="primary" onClick={() => void handleAddTag()} className="text-xs">
              <Icon name="Check" size={12} />
              <span>{t('contacts.tags.confirm')}</span>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setIsAdding(false)} className="text-xs">
              <Icon name="X" size={12} />
              <span>{t('contacts.tags.cancel')}</span>
            </Button>
          </li>
        )}
      </ul>
    </div>
  );
};
