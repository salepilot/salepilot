import React, { useState } from 'react';
import { Dialog, Button, FormField, Input, Icon, AlertBanner } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useBulkTagContacts } from '../api/useContactMutations';
import type { ContactViewModel } from '../api/mappers';
import { MAX_TAG_LENGTH } from '../api/contacts.constants';

type BulkAction = 'add' | 'remove';

/** Acciones posibles (identificadores, no texto visible). */
const BULK_ACTIONS: readonly BulkAction[] = ['add', 'remove'];

interface BulkTagDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Contactos seleccionados (ya con sus etiquetas actuales). */
  contacts: ContactViewModel[];
  /** Etiquetas ya usadas en la página, para sugerirlas. */
  suggestions: string[];
  onDone: (message: string) => void;
}

export const BulkTagDialog: React.FC<BulkTagDialogProps> = ({
  isOpen,
  onClose,
  contacts,
  suggestions,
  onDone,
}) => {
  const { t } = useTranslation();
  const bulkTag = useBulkTagContacts();
  const [action, setAction] = useState<BulkAction>('add');
  const [tag, setTag] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const trimmedTag = tag.trim();
  const suggestionListId = React.useId();

  const handleClose = () => {
    setTag('');
    setErrorMsg(null);
    setAction('add');
    bulkTag.reset();
    onClose();
  };

  const apply = async () => {
    if (!trimmedTag) {
      setErrorMsg(t('contacts.bulk.emptyTag'));
      return;
    }
    setErrorMsg(null);
    try {
      const result = await bulkTag.mutateAsync({ contacts, tag: trimmedTag, action });
      if (result.failed === 0) {
        onDone(
          t(
            action === 'add'
              ? result.updated === 1
                ? 'contacts.bulk.added_one'
                : 'contacts.bulk.added_other'
              : result.updated === 1
                ? 'contacts.bulk.removed_one'
                : 'contacts.bulk.removed_other',
            { count: result.updated, tag: trimmedTag },
          ),
        );
        handleClose();
      } else {
        setErrorMsg(
          t('contacts.bulk.partial', {
            failed: result.failed,
            total: contacts.length,
          }),
        );
      }
    } catch {
      setErrorMsg(t('contacts.bulk.error'));
    }
  };

  const actionLabel = (value: BulkAction) => (value === 'add' ? t('contacts.bulk.actionAdd') : t('contacts.bulk.actionRemove'));

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      title={t('contacts.bulk.title', { count: contacts.length })}
      description={t('contacts.bulk.description')}
      dismissible={!bulkTag.isPending}
    >
      <div className="space-y-4 text-sm text-[var(--color-text)]">
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-[var(--color-text-muted)] mb-1">{t('contacts.bulk.actionLabel')}</legend>
          <div className="flex flex-wrap gap-2">
            {BULK_ACTIONS.map((value) => (
              <Button
                key={value}
                variant={action === value ? 'primary' : 'outline'}
                size="sm"
                aria-pressed={action === value}
                onClick={() => setAction(value)}
                disabled={bulkTag.isPending}
                className="text-xs"
              >
                <Icon name={value === 'add' ? 'Plus' : 'Minus'} size={12} />
                <span>{actionLabel(value)}</span>
              </Button>
            ))}
          </div>
        </fieldset>

        <FormField
          label={t('contacts.bulk.tagLabel')}
          {...(suggestions.length > 0 ? { hint: t('contacts.bulk.suggestions') } : {})}
        >
          <Input
            value={tag}
            onChange={(event) => setTag(event.target.value)}
            placeholder={t('contacts.bulk.tagPlaceholder')}
            list={suggestionListId}
            maxLength={MAX_TAG_LENGTH}
            autoComplete="off"
            disabled={bulkTag.isPending}
          />
        </FormField>
        <datalist id={suggestionListId}>
          {suggestions.map((suggestion) => (
            <option key={suggestion} value={suggestion} />
          ))}
        </datalist>

        {errorMsg && <AlertBanner variant="danger" title={errorMsg} />}

        <div className="flex flex-col-reverse gap-2 pt-3 border-t border-[var(--color-border)] sm:flex-row sm:justify-end">
          <Button variant="outline" size="sm" onClick={handleClose} disabled={bulkTag.isPending}>
            <Icon name="X" size={14} />
            <span>{t('common.cancel')}</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void apply()}
            isLoading={bulkTag.isPending}
            disabled={!trimmedTag}
          >
            <Icon name="Tags" size={14} />
            <span>{t('contacts.bulk.apply', { count: contacts.length })}</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
