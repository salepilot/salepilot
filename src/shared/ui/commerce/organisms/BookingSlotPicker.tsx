import React, { useMemo, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { addDaysToKey, dateKeyOf, formatDayLong, formatDayNumber, formatMonthDay, formatTime, formatWeekday, weekKeys } from '@/shared/commerce/bookingTime';
import { Icon } from '../../atoms/Icon';
import { Skeleton } from '../../atoms/Skeleton';
import { IconButton } from '../../molecules/IconButton';

export interface PickerSlot {
  startsAt: string;
  remainingCapacity: number;
  /** El horario está lleno y se puede entrar a la lista de espera. */
  canJoinWaitlist: boolean;
}

interface BookingSlotPickerProps {
  slots: readonly PickerSlot[];
  /** Inicio del horario elegido (el mismo texto que devolvió el servidor). */
  value: string | null;
  onChange: (startsAt: string) => void;
  /** Primer día de la semana que se muestra (YYYY-MM-DD, hora de Bogotá). */
  weekStart: string;
  onWeekChange: (weekStart: string) => void;
  /** No se puede retroceder más allá de hoy. */
  canGoBack: boolean;
  isLoading?: boolean;
  className?: string;
}

const LOW_CAPACITY = 3;
const WEEK_DAYS = 7;

/**
 * Elegir fecha y hora de una reserva: una semana de días y los horarios del día elegido. Solo pinta lo que
 * devuelve el servidor (nunca deduce horarios ni cupos). Los horarios llenos se pueden elegir cuando admiten
 * lista de espera.
 */
export const BookingSlotPicker: React.FC<BookingSlotPickerProps> = ({
  slots,
  value,
  onChange,
  weekStart,
  onWeekChange,
  canGoBack,
  isLoading = false,
  className = '',
}) => {
  const { t } = useTranslation();
  const days = useMemo(() => weekKeys(weekStart), [weekStart]);
  const byDay = useMemo(() => {
    const grouped = new Map<string, PickerSlot[]>();
    for (const slot of slots) {
      const key = dateKeyOf(slot.startsAt);
      grouped.set(key, [...(grouped.get(key) ?? []), slot]);
    }
    return grouped;
  }, [slots]);

  // El día que se ve: el del horario elegido, el que la persona pulsó o el primero que tenga horarios.
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const hasSlots = (day: string): boolean => (byDay.get(day)?.length ?? 0) > 0;
  const chosenDay = value ? dateKeyOf(value) : null;
  const selectedDay =
    chosenDay && days.includes(chosenDay)
      ? chosenDay
      : pickedDay && days.includes(pickedDay) && hasSlots(pickedDay)
        ? pickedDay
        : (days.find(hasSlots) ?? days[0] ?? weekStart);

  const daySlots = byDay.get(selectedDay) ?? [];
  const rangeLabel = t('storefront.booking.weekRange', { from: formatMonthDay(days[0] ?? weekStart), to: formatMonthDay(days[WEEK_DAYS - 1] ?? weekStart) });
  const weekHasSlots = slots.length > 0;

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <IconButton
          aria-label={t('storefront.booking.prevWeek')}
          variant="outline"
          disabled={!canGoBack}
          icon={<Icon name="ChevronLeft" size={18} />}
          onClick={() => onWeekChange(addDaysToKey(weekStart, -WEEK_DAYS))}
        />
        <p className="text-sm font-semibold text-[var(--color-text)]" aria-live="polite">
          {rangeLabel}
        </p>
        <IconButton
          aria-label={t('storefront.booking.nextWeek')}
          variant="outline"
          icon={<Icon name="ChevronRight" size={18} />}
          onClick={() => onWeekChange(addDaysToKey(weekStart, WEEK_DAYS))}
        />
      </div>

      <div className="grid auto-cols-[minmax(2.75rem,1fr)] grid-flow-col gap-1 overflow-x-auto" role="group" aria-label={rangeLabel}>
        {days.map((day) => {
          const count = byDay.get(day)?.length ?? 0;
          const isSelected = day === selectedDay;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${formatDayLong(day)}${count > 0 ? `, ${t('storefront.booking.slotsAvailable', { count })}` : `, ${t('storefront.booking.noSlotsDay')}`}`}
              disabled={count === 0 && !isSelected}
              onClick={() => setPickedDay(day)}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl border px-1 py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-40 ${
                isSelected
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
              }`}
            >
              <span className="font-medium capitalize">{formatWeekday(day)}</span>
              <span className="text-base font-bold">{formatDayNumber(day)}</span>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div role="status" aria-busy="true" aria-label={t('storefront.booking.slotsLoading')} className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((item) => (
            <Skeleton key={item} className="h-11 w-24 rounded-xl" />
          ))}
        </div>
      ) : !weekHasSlots ? (
        <p className="rounded-xl bg-[var(--color-surface-subtle)] p-3 text-sm text-[var(--color-text-muted)]">{t('storefront.booking.noSlotsWeek')}</p>
      ) : (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold text-[var(--color-text)]">{t('storefront.booking.slotsFor', { day: formatDayLong(selectedDay) })}</h4>
          {daySlots.length === 0 ? (
            <p className="text-sm text-[var(--color-text-muted)]">{t('storefront.booking.noSlotsDay')}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {daySlots.map((slot) => {
                const isFull = slot.remainingCapacity === 0;
                const isSelected = slot.startsAt === value;
                return (
                  <li key={slot.startsAt}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      disabled={isFull && !slot.canJoinWaitlist}
                      onClick={() => onChange(slot.startsAt)}
                      className={`flex min-h-11 min-w-24 flex-col items-center justify-center rounded-xl border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50 ${
                        isSelected
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                          : isFull
                            ? 'border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)]'
                            : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
                      }`}
                    >
                      <span className="font-semibold">{formatTime(slot.startsAt)}</span>
                      {isFull ? (
                        <span className="text-[11px]">{t('storefront.booking.slotFull')}</span>
                      ) : slot.remainingCapacity <= LOW_CAPACITY ? (
                        <span className="text-[11px]">{t('storefront.booking.slotLeft', { count: slot.remainingCapacity })}</span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
