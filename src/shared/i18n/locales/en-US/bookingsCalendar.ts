import type { TranslationDictionary } from '../../types';

export const bookingsCalendar: NonNullable<TranslationDictionary['bookingsCalendar']> = {
  prevWeek: 'Previous week',
  nextWeek: 'Next week',
  today: 'Today',
  weekRange: '{{from}} to {{to}}',
  timeRange: '{{from}} – {{to}}',
  daySummary: '{{day}}, {{count}}',
  empty: 'No bookings this day.',
  more: 'There are more bookings this week than fit here; open them in the list view with the same date range.',
  item: '{{time}}, {{service}}, {{customer}}, {{status}}',
  itemWithProfessional: '{{time}}, {{service}}, {{customer}}, {{professional}}, {{status}}',
  loadError: 'We couldn\'t load the week',
  dayCount_one: '{{count}} booking',
  dayCount_other: '{{count}} bookings',
};
