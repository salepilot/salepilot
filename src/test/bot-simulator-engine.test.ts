import { describe, it, expect } from 'vitest';
import { decideIntent, fieldForIntent, resolveReply, type BotIntent } from '@/features/bot/model/simulatorEngine';
import type { BotConfigFormValues } from '@/features/bot/model/validation';
import { botConfigViewModel } from './botTestFixtures';

/** El traductor devuelve la clave y sus parámetros: así se comprueba qué mensaje elige el motor sin depender del texto. */
const t = (key: string, params?: Record<string, string | number>) => (params ? `${key}|${JSON.stringify(params)}` : key);
const TONE = 'cercano';

const config = (patch: Partial<BotConfigFormValues> = {}): BotConfigFormValues => ({
  ...botConfigViewModel,
  welcomeMessage: 'Hola, ¿en qué te ayudo?',
  outsideHoursMessage: 'Volvemos mañana',
  handoffMessage: 'Te paso con una persona',
  outsideHandoffMessage: 'Nuestro equipo vuelve a las 8',
  shippingPolicy: 'Envíos a todo el país',
  returnPolicy: 'Cambios en 30 días',
  maxDiscountPercentage: 10,
  handoffTriggers: ['asesor', 'queja'],
  forbiddenTopics: ['política', 'religión'],
  quickReplies: [{ id: 'qr_1', shortcut: '/horario', text: 'Abrimos de lunes a viernes' }],
  autoHandoffEnabled: false,
  maxUnansweredMessages: 3,
  ...patch,
});

const open = { outsideHours: false, outsideHandoffHours: false, previousFallbacks: 0 };

describe('Simulador del bot: decidir la intención', () => {
  it('answers outside business hours before anything else', () => {
    expect(decideIntent('quiero un asesor', config(), { ...open, outsideHours: true })).toEqual({ kind: 'outsideHours' });
  });

  it.each([
    ['Necesito un ASESOR', 'handoff'],
    ['tengo una queja', 'handoff'],
    ['¿qué opinas de la política?', 'forbidden'],
    ['Hola', 'welcome'],
    ['buenos días', 'welcome'],
    ['¿tienen descuento?', 'discount'],
    ['¿cuánto cuesta el envío?', 'shipping'],
    ['quiero una devolución', 'returns'],
  ])('reads "%s" as %s', (text, kind) => {
    expect(decideIntent(text, config(), open)).toEqual({ kind });
  });

  it('defers the handoff when the human team is out of hours and the schedule is enabled', () => {
    const withHours = config({ handoffHours: { ...botConfigViewModel.handoffHours, enabled: true } });
    expect(decideIntent('quiero un asesor', withHours, { ...open, outsideHandoffHours: true })).toEqual({ kind: 'deferredHandoff' });
  });

  it('hands off right away when the team is out of hours but the schedule is not enabled', () => {
    const noHours = config({ handoffHours: { ...botConfigViewModel.handoffHours, enabled: false } });
    expect(decideIntent('quiero un asesor', noHours, { ...open, outsideHandoffHours: true })).toEqual({ kind: 'handoff' });
  });

  it('prefers the handoff trigger over the forbidden topic and over a greeting', () => {
    expect(decideIntent('hola, un asesor por la política', config(), open)).toEqual({ kind: 'handoff' });
  });

  it('finds a quick reply by its shortcut or by the start of its text', () => {
    expect(decideIntent('/horario', config(), open)).toEqual({ kind: 'quickReply', replyId: 'qr_1' });
    expect(decideIntent('abrimos de lunes', config(), open)).toEqual({ kind: 'quickReply', replyId: 'qr_1' });
  });

  it('falls back with the customer text when nothing matches', () => {
    expect(decideIntent('xyz', config(), open)).toEqual({ kind: 'fallback', customerText: 'xyz' });
  });

  it('hands off after too many unanswered messages when auto-handoff is on', () => {
    const auto = config({ autoHandoffEnabled: true, maxUnansweredMessages: 3 });
    expect(decideIntent('xyz', auto, { ...open, previousFallbacks: 1 })).toEqual({ kind: 'fallback', customerText: 'xyz' });
    expect(decideIntent('xyz', auto, { ...open, previousFallbacks: 2 })).toEqual({ kind: 'retriesExceeded' });
  });

  it('defers the automatic handoff when the team is out of hours', () => {
    const auto = config({ autoHandoffEnabled: true, maxUnansweredMessages: 1, handoffHours: { ...botConfigViewModel.handoffHours, enabled: true } });
    expect(decideIntent('xyz', auto, { ...open, outsideHandoffHours: true })).toEqual({ kind: 'deferredHandoff' });
  });
});

describe('Simulador del bot: campo que decide cada respuesta', () => {
  const cases: Array<[BotIntent, Partial<BotConfigFormValues>, string]> = [
    [{ kind: 'welcome' }, {}, 'welcomeMessage'],
    [{ kind: 'outsideHours' }, { businessHours: { ...botConfigViewModel.businessHours, enabled: true } }, 'outsideHoursMessage'],
    [{ kind: 'outsideHours' }, { businessHours: { ...botConfigViewModel.businessHours, enabled: false } }, 'businessHours'],
    [{ kind: 'handoff' }, {}, 'handoffMessage'],
    [{ kind: 'deferredHandoff' }, { outsideHandoffMessage: 'Vuelve a las 8' }, 'outsideHandoffMessage'],
    [{ kind: 'deferredHandoff' }, { outsideHandoffMessage: '   ' }, 'handoffHours'],
    [{ kind: 'retriesExceeded' }, {}, 'maxUnansweredMessages'],
    [{ kind: 'forbidden' }, {}, 'forbiddenTopics'],
    [{ kind: 'discount' }, {}, 'maxDiscountPercentage'],
    [{ kind: 'shipping' }, {}, 'shippingPolicy'],
    [{ kind: 'returns' }, {}, 'returnPolicy'],
    [{ kind: 'quickReply', replyId: 'qr_1' }, {}, 'quickReplies'],
    [{ kind: 'fallback', customerText: 'x' }, {}, 'tone'],
  ];

  it.each(cases)('maps %j to its form field', (intent, patch, field) => {
    expect(fieldForIntent(intent, config(patch))).toBe(field);
  });
});

describe('Simulador del bot: texto de la respuesta', () => {
  const reply = (intent: BotIntent, patch: Partial<BotConfigFormValues> = {}) => resolveReply(intent, config(patch), t, TONE);

  it('uses what the business wrote, with the right tone', () => {
    expect(reply({ kind: 'welcome' })).toEqual({ text: 'Hola, ¿en qué te ayudo?', tone: 'normal' });
    expect(reply({ kind: 'handoff' })).toEqual({ text: 'Te paso con una persona', tone: 'handoff' });
    expect(reply({ kind: 'shipping' })).toEqual({ text: 'Envíos a todo el país', tone: 'normal' });
    expect(reply({ kind: 'returns' })).toEqual({ text: 'Cambios en 30 días', tone: 'normal' });
  });

  it.each([
    [{ kind: 'welcome' } as const, { welcomeMessage: ' ' }, 'welcomeMissing'],
    [{ kind: 'handoff' } as const, { handoffMessage: '' }, 'handoffMissing'],
    [{ kind: 'shipping' } as const, { shippingPolicy: '' }, 'shippingMissing'],
    [{ kind: 'returns' } as const, { returnPolicy: '' }, 'returnsMissing'],
  ])('says what is missing instead of inventing it for %j', (intent, patch, detail) => {
    const result = reply(intent, patch);
    expect(result.tone).toBe('unconfigured');
    expect(result.text).toContain(detail);
  });

  it('explains the outside-hours reply, or that the schedule is off', () => {
    const on = { businessHours: { ...botConfigViewModel.businessHours, enabled: true } };
    expect(reply({ kind: 'outsideHours' }, on)).toEqual({ text: 'Volvemos mañana', tone: 'normal' });
    expect(reply({ kind: 'outsideHours' }, { ...on, outsideHoursMessage: '' }).text).toContain('outsideHoursMissing');
    expect(reply({ kind: 'outsideHours' }, { businessHours: { ...botConfigViewModel.businessHours, enabled: false } }).text).toContain('outsideHoursOff');
  });

  it('explains the deferred handoff, or that the human schedule is off', () => {
    const on = { handoffHours: { ...botConfigViewModel.handoffHours, enabled: true } };
    expect(reply({ kind: 'deferredHandoff' }, on)).toEqual({ text: 'Nuestro equipo vuelve a las 8', tone: 'normal' });
    expect(reply({ kind: 'deferredHandoff' }, { ...on, outsideHandoffMessage: '' }).text).toContain('outsideHandoffMissing');
    expect(reply({ kind: 'deferredHandoff' }, { handoffHours: { ...botConfigViewModel.handoffHours, enabled: false } }).text).toContain('outsideHandoffOff');
  });

  it('announces the handoff after the retries, or says the handoff message is missing', () => {
    const ok = reply({ kind: 'retriesExceeded' });
    expect(ok.tone).toBe('handoff');
    expect(ok.text).toContain('retriesExceeded');
    expect(ok.text).toContain('Te paso con una persona');
    expect(reply({ kind: 'retriesExceeded' }, { handoffMessage: ' ' })).toMatchObject({ tone: 'unconfigured' });
  });

  it('refuses forbidden topics only when there are topics configured', () => {
    expect(reply({ kind: 'forbidden' })).toEqual({ text: 'botForm.simulator.forbidden', tone: 'normal' });
    expect(reply({ kind: 'forbidden' }, { forbiddenTopics: ['  '] }).tone).toBe('unconfigured');
    expect(reply({ kind: 'forbidden' }, { forbiddenTopics: [] }).text).toContain('noTopics');
  });

  it('quotes the maximum discount, or says there is none', () => {
    expect(reply({ kind: 'discount' }).text).toContain('"value":10');
    expect(reply({ kind: 'discount' }, { maxDiscountPercentage: 0 }).text).toBe('botForm.simulator.noDiscount');
  });

  it('answers with the quick reply text, or flags a missing or empty one', () => {
    expect(reply({ kind: 'quickReply', replyId: 'qr_1' })).toEqual({ text: 'Abrimos de lunes a viernes', tone: 'normal' });
    expect(reply({ kind: 'quickReply', replyId: 'no-existe' }).tone).toBe('unconfigured');
    expect(reply({ kind: 'quickReply', replyId: 'qr_1' }, { quickReplies: [{ id: 'qr_1', shortcut: '/h', text: ' ' }] }).tone).toBe('unconfigured');
  });

  it('echoes the customer text with the tone label on a fallback', () => {
    const result = reply({ kind: 'fallback', customerText: 'algo raro' });
    expect(result.tone).toBe('normal');
    expect(result.text).toContain('algo raro');
    expect(result.text).toContain(TONE);
  });
});
