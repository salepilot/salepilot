import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui';
import { BookingQuoteSummary } from '@/shared/ui/commerce/molecules/BookingQuoteSummary';
import { BookingSlotPicker } from '@/shared/ui/commerce/organisms/BookingSlotPicker';
import { useTranslation } from '@/shared/i18n';
import { todayKey } from '@/shared/commerce/bookingTime';
import { DS_SAMPLE_BOOKING_QUOTE, buildSampleBookingSlots } from './bookingSamples.constants';

/** Selector de horarios y resumen de cobro de una reserva, con los componentes reales y horarios de muestra. */
export const DesignSystemBookingSamples: React.FC = () => {
  const { t } = useTranslation();
  const [weekStart, setWeekStart] = useState<string>(() => todayKey());
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('designSystem.bookingSamples.title')}</CardTitle>
        <CardDescription>{t('designSystem.bookingSamples.description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <BookingSlotPicker
          slots={buildSampleBookingSlots(weekStart)}
          value={selected}
          onChange={setSelected}
          weekStart={weekStart}
          onWeekChange={setWeekStart}
          canGoBack={weekStart > todayKey()}
        />
        <BookingQuoteSummary {...DS_SAMPLE_BOOKING_QUOTE} />
      </CardContent>
    </Card>
  );
};
