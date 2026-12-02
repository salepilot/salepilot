import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { z } from 'zod';
import { newId } from '../src/shared/ids.js';
import { hashPassword } from '../src/modules/auth/infrastructure/crypto.js';
import { ensureAuthIndexes } from '../src/modules/auth/infrastructure/mongoAuthStore.js';

/** Documento con id de texto (el contrato usa ids opacos con prefijo, no ObjectId). */
type SeedDoc = { _id: string; [field: string]: unknown };

/**
 * Siembra una persona, un negocio y su pertenencia (rol `owner`) para desarrollo.
 * Es idempotente por correo. Se niega a correr con `NODE_ENV=production`: nunca siembra datos en producción.
 * La contraseña sale de `SEED_PASSWORD`; si falta, se genera una y se imprime una sola vez.
 */
const envSchema = z.object({
  NODE_ENV: z.string().optional(),
  MONGODB_URI: z.string().min(1),
  MONGODB_DB_NAME: z.string().min(1),
  SEED_EMAIL: z.string().email().default('dev@salepilot.local'),
  SEED_FULL_NAME: z.string().min(1).default('Persona de Desarrollo'),
  SEED_BUSINESS_NAME: z.string().min(1).default('Negocio de Desarrollo'),
  SEED_PASSWORD: z.string().min(8).optional(),
});

const main = async (): Promise<void> => {
  const env = envSchema.parse(process.env);
  if (env.NODE_ENV === 'production') {
    throw new Error('La semilla no se ejecuta con NODE_ENV=production.');
  }

  const password = env.SEED_PASSWORD ?? `Dev${randomBytes(9).toString('base64url')}1`;
  const email = env.SEED_EMAIL.toLowerCase();
  const client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  try {
    const db = client.db(env.MONGODB_DB_NAME);
    await ensureAuthIndexes(db);

    const users = db.collection<SeedDoc>('users');
    const existing = await users.findOne({ email });
    if (existing) {
      process.stdout.write(`Ya existe ${email}; no se cambió nada.\n`);
      return;
    }

    const userId = newId('usr');
    const tenantId = newId('ten');
    const now = new Date();
    await users.insertOne({
      _id: userId,
      email,
      fullName: env.SEED_FULL_NAME,
      passwordHash: await hashPassword(password),
      avatarUrl: null,
      identities: [],
      createdAt: now,
    });
    await db.collection<SeedDoc>('tenants').insertOne({ _id: tenantId, name: env.SEED_BUSINESS_NAME, onboardingStatus: 'not_started', createdAt: now });
    await db.collection<SeedDoc>('memberships').insertOne({
      _id: newId('mem'),
      tenantId,
      userId,
      role: 'owner',
      createdAt: now,
    });

    process.stdout.write(`Sembrado ${email} (negocio ${tenantId}).\n`);
    if (!env.SEED_PASSWORD) {
      process.stdout.write(`Contraseña generada (solo se muestra ahora): ${password}\n`);
    }
  } finally {
    await client.close();
  }
};

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'La semilla falló.'}\n`);
  process.exit(1);
});
