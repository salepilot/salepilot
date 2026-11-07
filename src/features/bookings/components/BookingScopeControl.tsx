import React from 'react';
import { SegmentedControl, type SegmentedOption } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { BOOKING_SCOPES, type BookingScope } from '../api/bookings.constants';

interface BookingScopeControlProps {
  scope: BookingScope;
  onChange: (scope: BookingScope) => void;
}

/** «Próximas» o «Todas»: en la barra de la lista desde lg y dentro de la hoja de filtros por debajo. */
export const BookingScopeControl: React.FC<BookingScopeControlProps> = ({ scope, onChange }) => {
  const { t } = useTranslation();
  const options: SegmentedOption<BookingScope>[] = [
    { value: BOOKING_SCOPES.upcoming, label: t('bookings.scope.upcoming') },
    { value: BOOKING_SCOPES.all, label: t('bookings.scope.all') },
  ];
  return <SegmentedControl label={t('bookings.scope.label')} semantics="pressed" options={options} value={scope} onChange={onChange} />;
};
