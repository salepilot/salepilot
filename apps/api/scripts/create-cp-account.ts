import { cpRoleSchema } from '@salepilot/auth-rbac';
import { MongoClient } from 'mongodb';
import { z } from 'zod';
import { createFieldCipherFromConfig } from '../src/infrastructure/crypto/cipherFromConfig.js';
import { newId } from '../src/shared/ids.js';
import { hashPassword } from '../src/modules/auth/infrastructure/crypto.js';
import { TOTP_FIELD } from '../src/modules/controlplane/application/authUseCases.js';
import { generateTotpSecret, otpauthUri } from '../src/modules/controlplane/domain/totp.js';
import { CP_TOTP_ISSUER } from '../src/modules/controlplane/domain/policy.js';
import { createMongoCpAccountStore, ensureControlPlaneIndexes } from '../src/modules/controlplane/infrastructure/mongoControlPlaneStore.js';

/**
 * Crea una cuenta del Control Plane. Es la única vía de alta de la primera cuenta SUPER_ADMIN (no hay registro público).
 * Es una acción explícita de quien opera el servidor, por eso también corre en producción, pero exige la contraseña y la
 * llave de cifrado por variables de entorno (nunca por argumentos, que quedan en el historial del shell).
 * Imprime el secreto TOTP y la dirección `otpauth://` UNA sola vez: se escanean en la app de autenticación.
 *
 *   CP_ACCOUNT_EMAIL=… CP_ACCOUNT_NAME=… CP_ACCOUNT_PASSWORD=… [CP_ACCOUNT_ROLE=SUPER_ADMIN] npm run cp:create-account -w @salepilot/api
 */
const envSchema = z.object({
  MONGODB_URI: z.string().min(1),
  MONGODB_DB_NAME: z.string().min(1),
  ENCRYPTION_MASTER_KEY: z.string().min(1),
  ENCRYPTION_KEY_ID: z.string().default('k1'),
  ENCRYPTION_PREVIOUS_KEYS: z.string().default(''),
  CP_ACCOUNT_EMAIL: z.string().email(),
  CP_ACCOUNT_NAME: z.string().min(2).max(120),
  // 14 caracteres como mínimo: es la cuenta más privilegiada del sistema.
  CP_ACCOUNT_PASSWORD: z.string().min(14).max(256),
  CP_ACCOUNT_ROLE: cpRoleSchema.default('SUPER_ADMIN'),
});

const main = async (): Promise<void> => {
  const env = envSchema.parse(process.env);
  const email = env.CP_ACCOUNT_EMAIL.trim().toLowerCase();
  const cipher = createFieldCipherFromConfig(env);
  const client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  try {
    const db = client.db(env.MONGODB_DB_NAME);
    await ensureControlPlaneIndexes(db);
    const accounts = createMongoCpAccountStore(db);
    if ((await accounts.findByEmail(email)) !== null) {
      process.stdout.write('Ya existe una cuenta con ese correo; no se cambió nada.\n');
      return;
    }
    const secret = generateTotpSecret();
    await accounts.insert({
      id: newId('cpa'),
      email,
      fullName: env.CP_ACCOUNT_NAME.trim(),
      role: env.CP_ACCOUNT_ROLE,
      extraPermissions: [],
      scopes: [{ kind: 'global' }],
      passwordHash: await hashPassword(env.CP_ACCOUNT_PASSWORD),
      totpSecretEnc: cipher.encrypt(TOTP_FIELD, secret),
      lastTotpStep: 0,
      mfaEnrollmentUntil: null,
      recoveryCodeHashes: [],
      disabled: false,
      createdAt: new Date(),
    });
    process.stdout.write(
      `Cuenta ${env.CP_ACCOUNT_ROLE} creada: ${email}\nSecreto TOTP (guárdalo ahora; no se vuelve a mostrar): ${secret}\n${otpauthUri(CP_TOTP_ISSUER, email, secret)}\n`,
    );
  } finally {
    await client.close();
  }
};

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Error desconocido'}\n`);
  process.exit(1);
});
