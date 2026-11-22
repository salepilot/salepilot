import type { Db } from 'mongodb';
import { globalCollection } from '../../../infrastructure/mongo/tenantCollection.js';
import type { CpSandboxStore } from '../application/ports.js';
import type { SandboxScenarios } from '../domain/sandbox.js';

interface SandboxDoc extends SandboxScenarios {
  _id: string;
  updatedAt: Date;
}

/** Escenarios del sandbox por cuenta (`cp_sandbox`, clave = id de la cuenta). Solo configuración de pruebas. */
export const createMongoSandboxStore = (db: Db): CpSandboxStore => {
  const sandbox = globalCollection<SandboxDoc>(db, 'cp_sandbox');
  return {
    get: async (accountId) => {
      const doc = await sandbox.findOne({ _id: accountId });
      return doc
        ? { emptyState: doc.emptyState, forceError: doc.forceError, latencyMs: doc.latencyMs, quotaExceeded: doc.quotaExceeded, flagOverrides: doc.flagOverrides }
        : null;
    },
    set: async (accountId, scenarios, at) => {
      await sandbox.updateOne({ _id: accountId }, { $set: { ...scenarios, updatedAt: at } }, { upsert: true });
    },
  };
};
