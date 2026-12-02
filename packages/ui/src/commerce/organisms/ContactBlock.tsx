import React, { useId } from 'react';
import { useTranslation } from '../../i18n/index';
import { Card } from '../../atoms/Card';
import { Icon, type IconName } from '../../atoms/Icon';
import { CONTACT_ICONS } from './contactBlock.constants';

interface ContactBlockProps {
  /** Teléfono en formato internacional (+57…), tal como lo guarda "Mi tienda". */
  phone: string;
  email: string;
  address: string;
  /** Ancla para el botón «Contactar» de la portada. */
  id?: string;
  className?: string;
}

interface ContactRow {
  key: keyof typeof CONTACT_ICONS;
  icon: IconName;
  label: string;
  value: string;
  href?: string;
}

/** Datos de contacto del negocio (los de «Mi tienda → Datos legales»): llamar, escribir y dirección. */
export const ContactBlock: React.FC<ContactBlockProps> = ({ phone, email, address, id, className = '' }) => {
  const { t } = useTranslation();
  const headingId = useId();

  const candidates: ContactRow[] = [
    { key: 'phone', icon: CONTACT_ICONS.phone, label: t('storefront.home.contactPhone'), value: phone, href: `tel:${phone}` },
    { key: 'email', icon: CONTACT_ICONS.email, label: t('storefront.home.contactEmail'), value: email, href: `mailto:${email}` },
    { key: 'address', icon: CONTACT_ICONS.address, label: t('storefront.home.contactAddress'), value: address },
  ];
  const rows = candidates.filter((row) => row.value.trim() !== '');
  if (rows.length === 0) return null;

  return (
    <section id={id} aria-labelledby={headingId} className={`scroll-mt-24 flex flex-col gap-4 ${className}`}>
      <h2 id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
        {t('storefront.home.contactTitle')}
      </h2>
      <Card>
        <ul className="flex flex-col gap-4">
          {rows.map((row) => (
            <li key={row.key} className="flex min-w-0 items-start gap-3">
              <span aria-hidden="true" className="mt-0.5 text-[var(--color-primary)]">
                <Icon name={row.icon} size={20} />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[var(--color-text-subtle)]">{row.label}</span>
                {row.href ? (
                  <a href={row.href} className="break-words font-medium text-[var(--color-primary)] underline underline-offset-2">
                    {row.value}
                  </a>
                ) : (
                  <span className="block break-words font-medium text-[var(--color-text)]">{row.value}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
};
