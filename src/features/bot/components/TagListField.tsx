import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Badge, Button, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

interface TagListFieldProps {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder: string;
  addLabel?: string;
  /** Texto accesible del campo (el de la etiqueta visible del grupo). */
  inputLabel: string;
  emptyText?: string;
  readOnly?: boolean;
}

/** Lista editable de palabras: se escriben en minúscula y sin repetir. */
export const TagListField: React.FC<TagListFieldProps> = ({ values, onChange, placeholder, addLabel, inputLabel, emptyText, readOnly = false }) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');

  const add = () => {
    const value = draft.trim().toLowerCase();
    if (!value || values.includes(value)) return;
    onChange([...values, value]);
    setDraft('');
  };

  return (
    <div className="space-y-2">
      {!readOnly && (
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder={placeholder}
            aria-label={inputLabel}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                add();
              }
            }}
            className="text-xs"
          />
          <Button type="button" variant="outline" size="sm" onClick={add} className="text-xs gap-1 shrink-0">
            <Plus size={14} aria-hidden="true" />
            <span>{addLabel ?? t('botForm.tagList.add')}</span>
          </Button>
        </div>
      )}

      <ul className="flex flex-wrap gap-1.5 pt-1" aria-label={inputLabel}>
        {values.map((value) => (
          <li key={value}>
            <Badge variant="info" className="text-xs py-1 px-2.5 flex items-center gap-1.5">
              <span>{value}</span>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => onChange(values.filter((item) => item !== value))}
                  className="inline-flex items-center justify-center min-h-6 min-w-6 rounded-full"
                  aria-label={t('botForm.tagList.removeAria', { value })}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              )}
            </Badge>
          </li>
        ))}
        {values.length === 0 && emptyText && <li className="text-xs text-[var(--color-text-muted)]">{emptyText}</li>}
      </ul>
    </div>
  );
};
