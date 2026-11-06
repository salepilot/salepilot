import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { CONSENT_OPTIONAL_CATEGORIES, type ConsentChoices } from '@/shared/consent';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { Switch } from '../atoms/Switch';
import { Dialog } from './Dialog';
import { COOKIE_CATEGORY_COPY } from './cookieConsent.constants';

export interface CookiePreferencesDialogProps {
  isOpen: boolean;
  /** Estado inicial de los interruptores: lo último que decidió la persona, o todo apagado. */
  choices: ConsentChoices;
  onClose: () => void;
  onSave: (choices: ConsentChoices) => void;
  onAcceptAll: () => void;
  onRejectAll: () => void;
}

const PreferencesForm: React.FC<Omit<CookiePreferencesDialogProps, 'isOpen' | 'onClose'>> = ({
  choices,
  onSave,
  onAcceptAll,
  onRejectAll,
}) => {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<ConsentChoices>(choices);

  return (
    <div className="space-y-4">
      <ul className="divide-y divide-[var(--color-border-subtle)]">
        <li className="py-2">
          <div className="flex min-h-[44px] items-center justify-between gap-4">
            <div className="flex-1 text-sm">
              <span className="block font-medium text-[var(--color-text)]">{t('consent.categories.necessary.label')}</span>
              <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">
                {t('consent.categories.necessary.description')}
              </span>
            </div>
            <span className="shrink-0 text-xs font-medium text-[var(--color-text-muted)]">{t('consent.dialog.alwaysOn')}</span>
          </div>
        </li>
        {CONSENT_OPTIONAL_CATEGORIES.map((category) => (
          <li key={category} className="py-1">
            <Switch
              label={t(COOKIE_CATEGORY_COPY[category].label)}
              description={t(COOKIE_CATEGORY_COPY[category].description)}
              checked={draft[category]}
              onChange={(event) => setDraft({ ...draft, [category]: event.target.checked })}
            />
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        <Button variant="primary" onClick={onRejectAll}>
          <Icon name="X" size="sm" />
          {t('consent.dialog.rejectAll')}
        </Button>
        <Button variant="primary" onClick={onAcceptAll}>
          <Icon name="Check" size="sm" />
          {t('consent.dialog.acceptAll')}
        </Button>
        <Button variant="outline" onClick={() => onSave(draft)}>
          <Icon name="Save" size="sm" />
          {t('consent.dialog.save')}
        </Button>
      </div>
    </div>
  );
};

/**
 * Categorías de cookies con un interruptor cada una (patrón T6). Ninguna opcional viene marcada. Cerrar sin guardar no
 * cambia la decisión. Sirve igual como primera elección y como retirada posterior desde el pie.
 */
export const CookiePreferencesDialog: React.FC<CookiePreferencesDialogProps> = ({ isOpen, onClose, ...form }) => {
  const { t } = useTranslation();
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('consent.dialog.title')}
      description={t('consent.dialog.description')}
      maxWidth="lg"
    >
      <PreferencesForm {...form} />
    </Dialog>
  );
};
