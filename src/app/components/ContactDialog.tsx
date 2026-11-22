import { useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { PLATFORM_SUPPORT_EMAIL } from '@/shared/config/platformContact.constants';
import { Button, Dialog, Icon, IconButton } from '@/shared/ui';

const COPY_FEEDBACK_MS = 2000;

interface ContactDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Datos de contacto de la plataforma: responsable, correo de soporte (con copiar) y horario. El correo solo existe en
 * el DOM mientras el diálogo está abierto, para no exponerlo a los robots que raspan páginas. Lo usan el pie de la
 * landing y el menú de cuenta del panel.
 */
export const ContactDialog = ({ isOpen, onClose }: ContactDialogProps) => {
  const { t } = useTranslation();
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return undefined;
    const timer = setTimeout(() => setIsCopied(false), COPY_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copyEmail = () => {
    void navigator.clipboard?.writeText(PLATFORM_SUPPORT_EMAIL)?.then(
      () => setIsCopied(true),
      () => undefined,
    );
  };

  const writeEmail = () => {
    window.location.href = `mailto:${PLATFORM_SUPPORT_EMAIL}`;
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('layout.contact.title')}
      description={t('layout.contact.description')}
      maxWidth="md"
    >
      <dl className="space-y-4 text-sm">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            {t('layout.contact.ownerLabel')}
          </dt>
          <dd className="mt-1 text-[var(--color-text)]">{t('layout.createdBy')}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            {t('layout.contact.emailLabel')}
          </dt>
          <dd className="mt-1 flex items-center gap-2 text-[var(--color-text)]">
            <span className="min-w-0 break-all">{PLATFORM_SUPPORT_EMAIL}</span>
            <IconButton
              size="sm"
              variant="ghost"
              onClick={copyEmail}
              aria-label={t('layout.contact.copyEmail')}
              title={t('layout.contact.copyEmail')}
            >
              <Icon name={isCopied ? 'Check' : 'Copy'} size="sm" />
            </IconButton>
            {isCopied && (
              <span role="status" className="sr-only">
                {t('layout.contact.copied')}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            {t('layout.contact.hoursLabel')}
          </dt>
          <dd className="mt-1 text-[var(--color-text)]">{t('layout.contact.hours')}</dd>
        </div>
      </dl>
      <div className="mt-6 flex justify-end">
        <Button variant="primary" onClick={writeEmail}>
          <Icon name="Mail" size="sm" />
          {t('layout.contact.write')}
        </Button>
      </div>
    </Dialog>
  );
};
