import { CONSENT_MAX_AGE_MONTHS, CONSENT_POLICY_VERSION } from './consent.constants';
import {
  consentRecordSchema,
  type ConsentChoices,
  type ConsentRecord,
  type ConsentSnapshot,
  type ConsentStoragePort,
} from './consent.types';
import { localConsentStorage } from './consentStorage';

const toChoices = (value: boolean): ConsentChoices => ({ preferences: value, analytics: value, marketing: value });

/** Sin decisión, todo lo opcional está apagado: nada se carga antes del consentimiento. */
export const NO_CONSENT: ConsentChoices = toChoices(false);

const isFresh = (record: ConsentRecord, now: Date): boolean => {
  if (record.version !== CONSENT_POLICY_VERSION) return false;
  const expires = new Date(record.savedAt);
  expires.setMonth(expires.getMonth() + CONSENT_MAX_AGE_MONTHS);
  return expires.getTime() > now.getTime();
};

const loadRecord = (port: ConsentStoragePort, now: Date): ConsentRecord | null => {
  const parsed = consentRecordSchema.safeParse(port.read());
  return parsed.success && isFresh(parsed.data, now) ? parsed.data : null;
};

export interface ConsentStore {
  getSnapshot(): ConsentSnapshot;
  subscribe(listener: () => void): () => void;
  acceptAll(): void;
  rejectAll(): void;
  save(choices: ConsentChoices): void;
  openPreferences(): void;
  closePreferences(): void;
}

export const createConsentStore = (
  port: ConsentStoragePort = localConsentStorage,
  now: () => Date = () => new Date(),
): ConsentStore => {
  const listeners = new Set<() => void>();
  let preferencesOpen = false;

  const build = (record: ConsentRecord | null): ConsentSnapshot => ({
    status: record ? 'decided' : 'unknown',
    choices: record ? record.choices : NO_CONSENT,
    preferencesOpen,
  });

  let snapshot = build(loadRecord(port, now()));

  const publish = (next: ConsentSnapshot) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };

  const decide = (choices: ConsentChoices) => {
    const record: ConsentRecord = {
      version: CONSENT_POLICY_VERSION,
      savedAt: now().toISOString(),
      choices: { ...choices },
    };
    port.write(record);
    preferencesOpen = false;
    publish(build(record));
  };

  const setOpen = (open: boolean) => {
    if (preferencesOpen === open) return;
    preferencesOpen = open;
    publish({ ...snapshot, preferencesOpen });
  };

  // Otra pestaña cambió la decisión: se vuelve a leer.
  port.subscribe(() => publish(build(loadRecord(port, now()))));

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    acceptAll: () => decide(toChoices(true)),
    rejectAll: () => decide(NO_CONSENT),
    save: (choices) => decide(choices),
    openPreferences: () => setOpen(true),
    closePreferences: () => setOpen(false),
  };
};

export const consentStore: ConsentStore = createConsentStore();
