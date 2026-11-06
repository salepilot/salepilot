import { describe, expect, it, vi } from 'vitest';
import {
  CONSENT_POLICY_VERSION,
  NO_CONSENT,
  createConsentStore,
  type ConsentRecord,
  type ConsentStoragePort,
} from '@/shared/consent';

const NOW = new Date('2026-11-06T12:00:00.000Z');

const makePort = (initial: unknown = null) => {
  let stored: unknown = initial;
  const listeners = new Set<() => void>();
  const port: ConsentStoragePort = {
    read: () => stored,
    write: (record: ConsentRecord) => {
      stored = record;
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return {
    port,
    stored: () => stored,
    externalChange: (value: unknown) => {
      stored = value;
      listeners.forEach((listener) => listener());
    },
  };
};

const record = (overrides: Partial<ConsentRecord> = {}): ConsentRecord => ({
  version: CONSENT_POLICY_VERSION,
  savedAt: NOW.toISOString(),
  choices: { preferences: false, analytics: true, marketing: false },
  ...overrides,
});

const monthsAgo = (months: number): string => {
  const date = new Date(NOW);
  date.setMonth(date.getMonth() - months);
  return date.toISOString();
};

const storeWith = (initial: unknown = null) => {
  const fake = makePort(initial);
  return { fake, store: createConsentStore(fake.port, () => NOW) };
};

describe('Consentimiento: decisión', () => {
  it('sin decisión previa no hay permiso para nada opcional', () => {
    const { store } = storeWith();
    expect(store.getSnapshot()).toEqual({ status: 'unknown', choices: NO_CONSENT, preferencesOpen: false });
  });

  it('«Aceptar todas» guarda versión, fecha y las tres categorías activas', () => {
    const { store, fake } = storeWith();
    store.acceptAll();
    expect(store.getSnapshot().status).toBe('decided');
    expect(store.getSnapshot().choices).toEqual({ preferences: true, analytics: true, marketing: true });
    expect(fake.stored()).toEqual({
      version: CONSENT_POLICY_VERSION,
      savedAt: NOW.toISOString(),
      choices: { preferences: true, analytics: true, marketing: true },
    });
  });

  it('«Rechazar no esenciales» es una decisión: guarda todo apagado y deja de preguntar', () => {
    const { store, fake } = storeWith();
    store.rejectAll();
    expect(store.getSnapshot().status).toBe('decided');
    expect(store.getSnapshot().choices).toEqual(NO_CONSENT);
    expect(fake.stored()).toMatchObject({ choices: NO_CONSENT });
  });

  it('guardar una selección conserva solo las categorías elegidas', () => {
    const { store, fake } = storeWith();
    store.save({ preferences: true, analytics: false, marketing: true });
    expect(store.getSnapshot().choices).toEqual({ preferences: true, analytics: false, marketing: true });
    expect(fake.stored()).toMatchObject({ choices: { preferences: true, analytics: false, marketing: true } });
  });

  it('no guarda nada de la persona: solo versión, fecha y categorías', () => {
    const { store, fake } = storeWith();
    store.acceptAll();
    expect(Object.keys(fake.stored() as object).sort()).toEqual(['choices', 'savedAt', 'version']);
  });
});

describe('Consentimiento: vigencia', () => {
  it('restaura una decisión vigente sin volver a preguntar', () => {
    const { store } = storeWith(record());
    expect(store.getSnapshot().status).toBe('decided');
    expect(store.getSnapshot().choices.analytics).toBe(true);
  });

  it('vuelve a preguntar si la versión de la política cambió', () => {
    const { store } = storeWith(record({ version: CONSENT_POLICY_VERSION + 1 }));
    expect(store.getSnapshot().status).toBe('unknown');
    expect(store.getSnapshot().choices).toEqual(NO_CONSENT);
  });

  it('sigue vigente a los 11 meses y caduca a los 13', () => {
    expect(storeWith(record({ savedAt: monthsAgo(11) })).store.getSnapshot().status).toBe('decided');
    expect(storeWith(record({ savedAt: monthsAgo(13) })).store.getSnapshot().status).toBe('unknown');
  });

  it.each([
    ['texto suelto', 'aceptado'],
    ['forma incorrecta', { choices: 'todas' }],
    ['categoría que no es booleana', { ...record(), choices: { preferences: false, analytics: 'si', marketing: false } }],
    ['fecha inválida', record({ savedAt: 'ayer' })],
  ])('descarta un valor guardado corrupto (%s)', (_label, value) => {
    expect(storeWith(value).store.getSnapshot().status).toBe('unknown');
  });
});

describe('Consentimiento: preferencias y suscripción', () => {
  it('abrir y cerrar las preferencias avisa a quien escucha y no toca la decisión', () => {
    const { store, fake } = storeWith();
    const listener = vi.fn();
    store.subscribe(listener);
    store.openPreferences();
    expect(store.getSnapshot().preferencesOpen).toBe(true);
    store.closePreferences();
    expect(store.getSnapshot().preferencesOpen).toBe(false);
    expect(store.getSnapshot().status).toBe('unknown');
    expect(fake.stored()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('abrir dos veces seguidas no emite de más y mantiene la misma lectura', () => {
    const { store } = storeWith();
    store.openPreferences();
    const before = store.getSnapshot();
    const listener = vi.fn();
    store.subscribe(listener);
    store.openPreferences();
    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(before);
  });

  it('decidir cierra las preferencias', () => {
    const { store } = storeWith();
    store.openPreferences();
    store.save({ preferences: false, analytics: true, marketing: false });
    expect(store.getSnapshot().preferencesOpen).toBe(false);
  });

  it('quien se da de baja deja de recibir avisos', () => {
    const { store } = storeWith();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.acceptAll();
    expect(listener).not.toHaveBeenCalled();
  });

  it('una decisión tomada en otra pestaña se refleja aquí', () => {
    const { store, fake } = storeWith();
    const listener = vi.fn();
    store.subscribe(listener);
    fake.externalChange(record());
    expect(store.getSnapshot().status).toBe('decided');
    expect(listener).toHaveBeenCalled();
    fake.externalChange(null);
    expect(store.getSnapshot().status).toBe('unknown');
  });
});
