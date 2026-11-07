import React from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '@/shared/api';
import { AlertBanner, Button, Icon } from '@/shared/ui';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { useBooking } from '../../api/useBookings';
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

/** Reservas que se muestran en el aviso; el resto se resume con «y N más» (PROPUESTA ajustable). */
const AFFECTED_SHOWN = 10;

const LINK_CLASSES =
  'rounded text-[var(--color-primary)] underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

/** Una reserva afectada: cliente, servicio y fecha para decidir sin abrirla; mientras carga o si falla, el id. */
const AffectedBooking: React.FC<{ id: string }> = ({ id }) => {
  const { t } = useTranslation();
  const { data } = useBooking(id);
  const label = data
    ? t('bookingsSetup.common.outsideHoursItem', { contact: data.contactName, service: data.serviceName, date: formatDateTime(data.startsAt) })
    : id;
  return (
    <Link to={panelPath.booking(id)} className={LINK_CLASSES}>
      {label}
    </Link>
  );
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
    const ids = idsOf(error);
    return (
      <AlertBanner variant="warning" title={t('bookingsSetup.common.outsideHoursTitle')}>
        <p className="text-sm">{t('bookingsSetup.common.outsideHoursDesc')}</p>
        <ul className="mt-1 space-y-1 break-words text-sm font-medium">
          {ids.slice(0, AFFECTED_SHOWN).map((id) => (
            <li key={id}>
              <AffectedBooking id={id} />
            </li>
          ))}
        </ul>
        {ids.length > AFFECTED_SHOWN && (
          <p className="mt-1 text-sm">{t('bookingsSetup.common.outsideHoursMore', { count: ids.length - AFFECTED_SHOWN })}</p>
        )}
      </AlertBanner>
    );
  }

  return (
    <AlertBanner variant="danger" title={t('bookingsSetup.common.saveError')}>
      <p className="text-sm">{t('bookingsSetup.common.saveErrorDesc')}</p>
    </AlertBanner>
  );
};
