import { describe, it, expect } from 'vitest';
import { createBotConfigSchema, type BotConfigFormValues } from '@/features/bot/model/validation';
import { botConfigViewModel } from './botTestFixtures';

/** El traductor devuelve la clave: se comprueba qué regla falla sin depender del texto. */
const schema = createBotConfigSchema((key) => key);

const base = (): BotConfigFormValues => ({
  ...botConfigViewModel,
  botName: 'Luna',
  welcomeMessage: 'Hola, soy Luna. ¿En qué te ayudo?',
  businessHours: { ...botConfigViewModel.businessHours, enabled: false },
  handoffHours: { ...botConfigViewModel.handoffHours, enabled: false },
  autoHandoffEnabled: false,
  quickReplies: [],
});

const interval = (startTime: string, endTime: string) => ({ dayOfWeek: 1, startTime, endTime });
const exception = (patch: Partial<BotConfigFormValues['businessHours']['exceptions'][number]> = {}) => ({
  id: 'ex_1',
  date: '2026-12-25',
  closed: true,
  startTime: null,
  endTime: null,
  label: null,
  ...patch,
});

/** Mensajes de error por ruta de campo. */
const issues = (values: unknown): Record<string, string[]> => {
  const result = schema.safeParse(values);
  if (result.success) return {};
  return result.error.issues.reduce<Record<string, string[]>>((all, issue) => {
    const path = issue.path.join('.');
    return { ...all, [path]: [...(all[path] ?? []), issue.message] };
  }, {});
};

describe('Validación del formulario del bot', () => {
  it('accepts a valid configuration with the optional features off', () => {
    expect(schema.safeParse(base()).success).toBe(true);
  });

  describe('campos básicos', () => {
    it.each([
      [{ botName: 'A' }, 'botName', 'botForm.validation.nameMin'],
      [{ botName: 'x'.repeat(51) }, 'botName', 'botForm.validation.nameMax'],
      [{ language: 'e' }, 'language', 'botForm.validation.languageRequired'],
      [{ welcomeMessage: 'Hola' }, 'welcomeMessage', 'botForm.validation.welcomeMin'],
      [{ welcomeMessage: 'x'.repeat(301) }, 'welcomeMessage', 'botForm.validation.welcomeMax'],
      [{ shippingPolicy: 'x'.repeat(501) }, 'shippingPolicy', 'botForm.validation.shippingMax'],
      [{ returnPolicy: 'x'.repeat(501) }, 'returnPolicy', 'botForm.validation.returnMax'],
      [{ outsideHoursMessage: 'x'.repeat(301) }, 'outsideHoursMessage', 'botForm.validation.outsideMax'],
      [{ handoffMessage: 'x'.repeat(301) }, 'handoffMessage', 'botForm.validation.handoffMax'],
      [{ maxUnansweredMessages: 0 }, 'maxUnansweredMessages', 'botForm.validation.retriesMin'],
      [{ maxUnansweredMessages: 11 }, 'maxUnansweredMessages', 'botForm.validation.retriesMax'],
      [{ maxDiscountPercentage: -1 }, 'maxDiscountPercentage', 'botForm.validation.discountMin'],
      [{ maxDiscountPercentage: 101 }, 'maxDiscountPercentage', 'botForm.validation.discountMax'],
    ])('rejects %j', (patch, path, message) => {
      expect(issues({ ...base(), ...patch })[path]).toContain(message);
    });

    it('rejects a tone that is not in the list', () => {
      expect(issues({ ...base(), tone: 'sarcástico' })['tone']).toContain('botForm.validation.toneRequired');
    });
  });

  describe('respuestas rápidas', () => {
    it('requires the shortcut to start with a slash and the text to have content', () => {
      const result = issues({ ...base(), quickReplies: [{ id: 'qr_1', shortcut: 'horario', text: 'a' }] });
      expect(result['quickReplies.0.shortcut']).toContain('botForm.validation.shortcutSlash');
      expect(result['quickReplies.0.text']).toContain('botForm.validation.replyRequired');
    });

    it('accepts a well-formed quick reply', () => {
      expect(schema.safeParse({ ...base(), quickReplies: [{ id: 'qr_1', shortcut: '/horario', text: 'Abrimos a las 8' }] }).success).toBe(true);
    });
  });

  describe('horario del negocio', () => {
    const withHours = (patch: Partial<BotConfigFormValues['businessHours']>, outsideHoursMessage = 'Volvemos mañana a las 8') => ({
      ...base(),
      outsideHoursMessage,
      businessHours: { ...base().businessHours, enabled: true, schedule: [interval('08:00', '18:00')], exceptions: [], ...patch },
    });

    it('accepts a complete schedule', () => {
      expect(schema.safeParse(withHours({})).success).toBe(true);
    });

    it('requires at least one interval and an out-of-hours message when enabled', () => {
      const result = issues(withHours({ schedule: [] }, ''));
      expect(result['businessHours.schedule']).toContain('botForm.validation.scheduleRequired');
      expect(result['outsideHoursMessage']).toContain('botForm.validation.outsideRequired');
    });

    it('rejects an interval that ends before it starts', () => {
      expect(issues(withHours({ schedule: [interval('18:00', '08:00')] }))['businessHours.schedule.0.endTime']).toContain('botForm.validation.scheduleOrder');
    });

    it('rejects a time that is not HH:MM', () => {
      expect(issues(withHours({ schedule: [interval('8am', '18:00')] }))['businessHours.schedule.0.startTime']).toContain('botForm.validation.timeRequired');
    });

    it('ignores the schedule rules while the feature is off', () => {
      expect(schema.safeParse({ ...base(), businessHours: { ...base().businessHours, enabled: false, schedule: [] }, outsideHoursMessage: '' }).success).toBe(true);
    });

    it('rejects duplicated exception dates, and open exceptions without times or with times reversed', () => {
      const duplicated = issues(withHours({ exceptions: [exception(), exception({ id: 'ex_2' })] }));
      expect(duplicated['businessHours.exceptions.1.date']).toContain('botForm.validation.exceptionDuplicate');

      const noTimes = issues(withHours({ exceptions: [exception({ closed: false })] }));
      expect(noTimes['businessHours.exceptions.0.startTime']).toContain('botForm.validation.exceptionTimes');

      const reversed = issues(withHours({ exceptions: [exception({ closed: false, startTime: '18:00', endTime: '09:00' })] }));
      expect(reversed['businessHours.exceptions.0.endTime']).toContain('botForm.validation.scheduleOrder');
    });

    it('accepts an open exception with valid times and a closed exception without times', () => {
      expect(schema.safeParse(withHours({ exceptions: [exception({ closed: false, startTime: '09:00', endTime: '12:00' }), exception({ id: 'ex_2', date: '2026-12-31' })] })).success).toBe(true);
    });

    it('rejects an exception date that is not YYYY-MM-DD', () => {
      expect(issues(withHours({ exceptions: [exception({ date: '25/12/2026' })] }))['businessHours.exceptions.0.date']).toContain('botForm.validation.exceptionDate');
    });
  });

  describe('traspaso automático', () => {
    it('requires triggers and a handoff message when enabled', () => {
      const result = issues({ ...base(), autoHandoffEnabled: true, handoffTriggers: [], handoffMessage: '' });
      expect(result['handoffTriggers']).toContain('botForm.validation.triggersMin');
      expect(result['handoffMessage']).toContain('botForm.validation.handoffMin');
    });

    it('accepts it when triggers and message are present', () => {
      expect(schema.safeParse({ ...base(), autoHandoffEnabled: true, handoffTriggers: ['asesor'], handoffMessage: 'Te paso con alguien' }).success).toBe(true);
    });
  });

  describe('horario del equipo humano', () => {
    const channel = (patch: Record<string, unknown> = {}) => ({
      channel: 'whatsapp' as const,
      enabled: true,
      timezone: 'America/Bogota',
      schedule: [interval('09:00', '17:00')],
      exceptions: [],
      ...patch,
    });
    const withTeamHours = (patch: Partial<BotConfigFormValues['handoffHours']>, outsideHandoffMessage = 'El equipo vuelve a las 9') => ({
      ...base(),
      outsideHandoffMessage,
      handoffHours: { ...base().handoffHours, enabled: true, schedule: [interval('09:00', '17:00')], exceptions: [], channels: [], ...patch },
    });

    it('requires a schedule and an out-of-hours message when enabled', () => {
      const result = issues(withTeamHours({ schedule: [] }, ''));
      expect(result['handoffHours.schedule']).toContain('botForm.validation.handoffScheduleRequired');
      expect(result['outsideHandoffMessage']).toContain('botForm.validation.handoffOutsideRequired');
    });

    it('validates the schedule and exceptions of every enabled channel and skips disabled ones', () => {
      const result = issues(
        withTeamHours({
          channels: [
            channel({ schedule: [] }),
            channel({ channel: 'instagram', schedule: [interval('17:00', '09:00')] }),
            channel({ channel: 'messenger', exceptions: [exception(), exception({ id: 'ex_2' })] }),
            channel({ channel: 'webchat', enabled: false, schedule: [] }),
          ],
        }),
      );
      expect(result['handoffHours.channels.0.schedule']).toContain('botForm.validation.handoffScheduleRequired');
      expect(result['handoffHours.channels.1.schedule.0.endTime']).toContain('botForm.validation.scheduleOrder');
      expect(result['handoffHours.channels.2.exceptions.1.date']).toContain('botForm.validation.exceptionDuplicate');
      expect(Object.keys(result).some((path) => path.startsWith('handoffHours.channels.3'))).toBe(false);
    });

    it('requires a timezone', () => {
      expect(issues(withTeamHours({ timezone: '' }))['handoffHours.timezone']).toContain('botForm.validation.timezoneRequired');
    });
  });
});
