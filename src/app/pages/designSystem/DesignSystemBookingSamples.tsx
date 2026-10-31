import React, { useState } from 'react';
import { BookingQuoteSummary } from '@/shared/ui/commerce/molecules/BookingQuoteSummary';
import { BookingSlotPicker } from '@/shared/ui/commerce/organisms/BookingSlotPicker';
import { useTranslation } from '@/shared/i18n';
import { todayKey } from '@/shared/commerce/bookingTime';
import { DS_LAYERS } from '../designSystemShowcase.constants';
import { DsBlock } from './DsBlock';
import { DS_SAMPLE_BOOKING_QUOTE, buildSampleBookingSlots } from './bookingSamples.constants';

/** Selector de horarios y resumen de cobro de una reserva, con los componentes reales y horarios de muestra. */
export const DesignSystemBookingSamples: React.FC = () => {
  const { t } = useTranslation();
  const [weekStart, setWeekStart] = useState<string>(() => todayKey());
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <DsBlock title={t('designSystem.bookingSamples.title')} description={t('designSystem.bookingSamples.description')} layers={[DS_LAYERS.molecule, DS_LAYERS.organism]}>
        <BookingSlotPicker
          slots={buildSampleBookingSlots(weekStart)}
          value={selected}
          onChange={setSelected}
          weekStart={weekStart}
          onWeekChange={setWeekStart}
          canGoBack={weekStart > todayKey()}
        />
        <BookingQuoteSummary {...DS_SAMPLE_BOOKING_QUOTE} />
    </DsBlock>
  );
};
