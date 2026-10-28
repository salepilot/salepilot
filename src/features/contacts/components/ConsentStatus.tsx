import React from 'react';
import { Badge } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ShieldAlert } from 'lucide-react';

/**
 * El contrato aún no expone el registro de autorización (Habeas Data) del contacto, así que
 * no se afirma que exista: se muestra "Sin registro" hasta que el servidor lo entregue.
 */
export const ConsentStatus: React.FC = () => {
  const { t } = useTranslation();

  return (
    <section
      aria-labelledby="contact-consent-title"
      className="bg-[var(--color-surface-subtle)] p-3 rounded-2xl border border-[var(--color-border)] space-y-2"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 id="contact-consent-title" className="text-xs font-semibold text-[var(--color-text)] flex items-center gap-1.5">
          <ShieldAlert size={14} aria-hidden="true" className="text-[var(--color-warning-text)]" />
          <span>{t('contacts.consent.title')}</span>
        </h2>
        <Badge variant="warning" className="text-xs">
          {t('contacts.consent.unknown')}
        </Badge>
      </div>
      <p className="text-xs text-[var(--color-text-muted)]">{t('contacts.consent.note')}</p>
    </section>
  );
};
