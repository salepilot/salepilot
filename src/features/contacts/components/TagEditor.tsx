import React, { useState } from 'react';
import { Badge, Button, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { Plus, X, Tag as TagIcon } from 'lucide-react';
import { useUpdateContact } from '../api/useContactMutations';
import type { ContactViewModel } from '../api/mappers';
import { MAX_TAGS, MAX_TAG_LENGTH } from '../api/contacts.constants';

interface TagEditorProps {
  contact: ContactViewModel;
  canEdit?: boolean;
}

export const TagEditor: React.FC<TagEditorProps> = ({ contact, canEdit = true }) => {
  const { t } = useTranslation();
  const updateMutation = useUpdateContact();
  const [tags, setTags] = useState<string[]>(contact.tags);
  const [newTagInput, setNewTagInput] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  /** Guarda en el servidor; si falla, vuelve a las etiquetas anteriores. */
  const persist = async (next: string[], previous: string[]) => {
    setTags(next);
    setErrorMsg(null);
    try {
      const saved = await updateMutation.mutateAsync({ id: contact.id, tags: next });
      setTags(saved.tags);
    } catch (error) {
      setTags(previous);
      setErrorMsg(withRequestId(t('contacts.tags.saveError'), error, t('errors.requestId')));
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
    await persist([...tags, trimmed], tags);
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    await persist(
      tags.filter((tag) => tag !== tagToRemove),
      tags,
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[var(--color-text-muted)] flex items-center gap-1">
          <TagIcon size={12} aria-hidden="true" />
          <span>{t('contacts.tags.title')}</span>
        </h3>
        {canEdit && !isAdding && (
          <Button variant="ghost" size="sm" onClick={() => setIsAdding(true)} aria-label={t('contacts.tags.addAria')} className="text-xs">
            <Plus size={12} aria-hidden="true" />
            <span>{t('contacts.tags.add')}</span>
          </Button>
        )}
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs text-[var(--color-danger-text)]">
          {errorMsg}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5 items-center">
        {tags.length === 0 && !isAdding && (
          <span className="text-xs text-[var(--color-text-muted)]">{t('contacts.tags.empty')}</span>
        )}

        {tags.map((tag) => (
          <Badge key={tag} variant="neutral" className="flex items-center gap-1 text-xs py-0.5 px-2">
            <span>{tag}</span>
            {canEdit && (
              <button
                type="button"
                onClick={() => void handleRemoveTag(tag)}
                className="inline-flex items-center justify-center min-h-6 min-w-6 rounded-full"
                aria-label={t('contacts.tags.removeAria', { tag })}
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </Badge>
        ))}

        {isAdding && (
          <div className="flex items-center gap-1">
            <Input
              value={newTagInput}
              onChange={(event) => setNewTagInput(event.target.value)}
              placeholder={t('contacts.tags.placeholder')}
              aria-label={t('contacts.tags.inputLabel')}
              maxLength={MAX_TAG_LENGTH}
              className="text-xs w-36"
              autoFocus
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
              {t('contacts.tags.confirm')}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setIsAdding(false)} className="text-xs">
              {t('contacts.tags.cancel')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
