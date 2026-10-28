import React, { useState } from 'react';
import { Badge, Button, Input } from '@/shared/ui';
import { useUpdateContact } from '../api/useContactMutations';
import { ContactViewModel } from '../api/mappers';
import { Plus, X, Tag as TagIcon } from 'lucide-react';

interface TagEditorProps {
  contact: ContactViewModel;
  canEdit?: boolean;
}

export const TagEditor: React.FC<TagEditorProps> = ({ contact, canEdit = true }) => {
  const updateMutation = useUpdateContact();
  const [tags, setTags] = useState<string[]>(contact.tags || []);
  const [newTagInput, setNewTagInput] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAddTag = async () => {
    const trimmed = newTagInput.trim();
    if (!trimmed || tags.includes(trimmed)) {
      setNewTagInput('');
      setIsAdding(false);
      return;
    }

    const previousTags = [...tags];
    const updatedTags = [...tags, trimmed];

    // Optimistic UI update
    setTags(updatedTags);
    setNewTagInput('');
    setIsAdding(false);
    setErrorMsg(null);

    try {
      await updateMutation.mutateAsync({
        id: contact.id,
        tags: updatedTags,
      });
    } catch {
      // Rollback on error
      setTags(previousTags);
      setErrorMsg('Error al guardar la etiqueta. Se han revertido los cambios.');
    }
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    const previousTags = [...tags];
    const updatedTags = tags.filter((t) => t !== tagToRemove);

    // Optimistic UI update
    setTags(updatedTags);
    setErrorMsg(null);

    try {
      await updateMutation.mutateAsync({
        id: contact.id,
        tags: updatedTags,
      });
    } catch {
      // Rollback on error
      setTags(previousTags);
      setErrorMsg('Error al eliminar la etiqueta. Se han revertido los cambios.');
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-[var(--color-text-muted)] flex items-center gap-1">
          <TagIcon size={12} />
          <span>Etiquetas</span>
        </span>
        {canEdit && !isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="text-xs text-primary hover:underline flex items-center gap-0.5"
            aria-label="Añadir nueva etiqueta"
          >
            <Plus size={12} />
            <span>Añadir</span>
          </button>
        )}
      </div>

      {errorMsg && <p className="text-xs text-[var(--color-danger)]">{errorMsg}</p>}

      <div className="flex flex-wrap gap-1.5 items-center">
        {tags.length === 0 && !isAdding && (
          <span className="text-xs text-[var(--color-text-subtle)] italic">Sin etiquetas</span>
        )}

        {tags.map((tag) => (
          <Badge key={tag} variant="neutral" className="flex items-center gap-1 text-xs py-0.5 px-2">
            <span>{tag}</span>
            {canEdit && (
              <button
                onClick={() => void handleRemoveTag(tag)}
                className="hover:text-[var(--color-danger)] transition-colors p-0.5 rounded-full"
                aria-label={`Eliminar etiqueta ${tag}`}
              >
                <X size={10} />
              </button>
            )}
          </Badge>
        ))}

        {isAdding && (
          <div className="flex items-center gap-1">
            <Input
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              placeholder="Nueva etiqueta..."
              className="h-7 text-xs py-0 px-2 w-28"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleAddTag();
                } else if (e.key === 'Escape') {
                  setIsAdding(false);
                }
              }}
            />
            <Button size="sm" variant="primary" onClick={() => void handleAddTag()} className="h-7 px-2 text-xs">
              OK
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setIsAdding(false)} className="h-7 px-1 text-xs">
              <X size={12} />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
