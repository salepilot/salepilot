import React from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import { AlertBanner, Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { SETUP_ERROR_CODES } from '../../model/setup.constants';

interface SetupSaveErrorProps {
  error: Error | null;
  /** Se ofrece cuando otra persona cambió la configuración: recarga el estado vigente. */
  onReload?: () => void;
}

const idsOf = (error: ApiError): string[] => {
  const raw = error.details?.['bookingIds'];
  return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : [];
};

/** Errores de guardado de la configuración: choque de versión, reservas fuera del nuevo horario o fallo genérico. */
export const SetupSaveError: React.FC<SetupSaveErrorProps> = ({ error, onReload }) => {
  const { t } = useTranslation();
  if (!error) return null;

  if (error instanceof ApiError && error.code === SETUP_ERROR_CODES.versionConflict) {
    return (
      <AlertBanner variant="warning" title={t('bookingsSetup.common.conflictTitle')}>
        <p className="text-sm">{t('bookingsSetup.common.conflictDesc')}</p>
        {onReload && (
          <Button variant="outline" size="sm" className="mt-2" onClick={onReload}>
            <Icon name="RefreshCw" size={14} />
            <span>{t('bookingsSetup.common.reload')}</span>
          </Button>
        )}
      </AlertBanner>
    );
  }

  if (error instanceof ApiError && error.code === SETUP_ERROR_CODES.outsideNewHours) {
    return (
      <AlertBanner variant="warning" title={t('bookingsSetup.common.outsideHoursTitle')}>
        <p className="text-sm">{t('bookingsSetup.common.outsideHoursDesc')}</p>
        <p className="mt-1 break-words text-sm font-medium">
          {idsOf(error).map((id, index) => (
            <React.Fragment key={id}>
              {index > 0 && ', '}
              <Link
                to={panelPath.booking(id)}
                className="rounded text-[var(--color-primary)] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
              >
                {id}
              </Link>
            </React.Fragment>
          ))}
        </p>
      </AlertBanner>
    );
  }

  return (
    <AlertBanner variant="danger" title={t('bookingsSetup.common.saveError')}>
      <p className="text-sm">{t('bookingsSetup.common.saveErrorDesc')}</p>
    </AlertBanner>
  );
};
