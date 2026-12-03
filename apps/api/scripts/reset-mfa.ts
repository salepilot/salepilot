import { MongoClient } from 'mongodb';
import { z } from 'zod';
import { resetMfaBySupport } from '../src/modules/auth/application/mfaSupport.js';
import { createMongoAuthStore } from '../src/modules/auth/infrastructure/mongoAuthStore.js';
import { createMongoMfaStore, ensureMfaIndexes } from '../src/modules/auth/infrastructure/mongoMfaStore.js';

/**
 * Soporte: retira la verificación en dos pasos de una persona que perdió la app y los códigos de recuperación.
 * Ejecutar SOLO después de verificar su identidad por un canal independiente. Cierra todas sus sesiones y deja registro.
 *
 *   MFA_RESET_EMAIL=… MFA_RESET_OPERATOR=… MFA_RESET_REASON=… npm run mfa:reset -w @salepilot/api
 */
const envSchema = z.object({
  MONGODB_URI: z.string().min(1),
  MONGODB_DB_NAME: z.string().min(1),
  MFA_RESET_EMAIL: z.string().email(),
  MFA_RESET_OPERATOR: z.string().min(3).max(120),
  // Cómo se verificó la identidad (número de caso). Sin datos sensibles.
  MFA_RESET_REASON: z.string().min(10).max(500),
});

const MESSAGES = {
  reset: 'Verificación en dos pasos retirada y sesiones cerradas. Avisa a la persona y pídele activarla de nuevo.',
  user_not_found: 'No existe una cuenta con ese correo; no se cambió nada.',
  not_enabled: 'La cuenta no tiene la verificación en dos pasos activada; no se cambió nada.',
} as const;

const main = async (): Promise<void> => {
  const env = envSchema.parse(process.env);
  const client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  try {
    const db = client.db(env.MONGODB_DB_NAME);
    await ensureMfaIndexes(db);
    const result = await resetMfaBySupport(
      { store: createMongoAuthStore(db), mfa: createMongoMfaStore(db) },
      { email: env.MFA_RESET_EMAIL, operator: env.MFA_RESET_OPERATOR, reason: env.MFA_RESET_REASON },
      new Date(),
    );
    process.stdout.write(`${MESSAGES[result]}\n`);
  } finally {
    await client.close();
  }
};

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Error desconocido'}\n`);
  process.exit(1);
});
