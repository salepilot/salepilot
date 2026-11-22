import { MongoClient } from 'mongodb';
import { z } from 'zod';
import { recordAudit } from '../src/modules/controlplane/application/audit.js';
import { CP_MFA_ENROLL_WINDOW_HOURS_DEFAULT } from '../src/modules/controlplane/domain/policy.js';
import {
  createMongoAuditStore,
  createMongoCpAccountStore,
  createMongoCpSessionStore,
  ensureControlPlaneIndexes,
} from '../src/modules/controlplane/infrastructure/mongoControlPlaneStore.js';

/**
 * Restablece el segundo factor de una cuenta del Control Plane cuando no queda ningún SUPER_ADMIN que pueda hacerlo desde
 * el producto (por ejemplo, el único SUPER_ADMIN perdió su teléfono y sus códigos de recuperación). Es una acción explícita
 * de quien opera el servidor: quita el TOTP y los códigos, cierra todas las sesiones de la cuenta y abre la ventana de
 * alta. La persona enrola el nuevo factor al iniciar sesión dentro de esa ventana. Nunca imprime secretos.
 * Deja registro `account.mfa_reset` en el Audit Log con el motivo.
 *
 *   CP_ACCOUNT_EMAIL=… CP_RESET_REASON="…" [CP_MFA_ENROLL_WINDOW_HOURS=24] npm run cp:reset-mfa -w @salepilot/api
 */
const envSchema = z.object({
  MONGODB_URI: z.string().min(1),
  MONGODB_DB_NAME: z.string().min(1),
  CP_ACCOUNT_EMAIL: z.string().email(),
  CP_RESET_REASON: z.string().trim().min(10).max(500),
  CP_MFA_ENROLL_WINDOW_HOURS: z.coerce.number().int().min(1).max(168).default(CP_MFA_ENROLL_WINDOW_HOURS_DEFAULT),
});

/** Actor del registro de auditoría cuando la acción la hace quien opera el servidor (no una cuenta del plano). */
const OPERATOR_ACTOR_ID = 'operator:cp-reset-mfa';

const main = async (): Promise<void> => {
  const env = envSchema.parse(process.env);
  const email = env.CP_ACCOUNT_EMAIL.trim().toLowerCase();
  const clock = { now: () => new Date() };
  const client = new MongoClient(env.MONGODB_URI);
  await client.connect();
  try {
    const db = client.db(env.MONGODB_DB_NAME);
    await ensureControlPlaneIndexes(db);
    const accounts = createMongoCpAccountStore(db);
    const account = await accounts.findByEmail(email);
    if (account === null) {
      process.stdout.write('No existe una cuenta con ese correo; no se cambió nada.\n');
      return;
    }
    const now = clock.now();
    const until = new Date(now.getTime() + env.CP_MFA_ENROLL_WINDOW_HOURS * 3_600_000);
    await accounts.resetMfa(account.id, until);
    await createMongoCpSessionStore(db).revokeAllForAccount(account.id, now);
    await recordAudit(
      { audit: createMongoAuditStore(db), clock },
      {
        actor: { accountId: OPERATOR_ACTOR_ID, role: 'SUPER_ADMIN' },
        action: 'account.mfa_reset',
        resource: { type: 'cp_account', id: account.id, tenantId: null },
        origin: { ip: 'script', userAgent: 'cp:reset-mfa' },
        impersonationId: null,
        reason: env.CP_RESET_REASON,
        summary: `Segundo factor restablecido por el operador; sesiones cerradas; ventana de alta de ${env.CP_MFA_ENROLL_WINDOW_HOURS} h.`,
      },
    );
    process.stdout.write(
      `Segundo factor restablecido para ${email}. Sesiones cerradas.\nVentana de alta abierta hasta ${until.toISOString()} (UTC): inicia sesión con la contraseña y enrola el nuevo factor.\n`,
    );
  } finally {
    await client.close();
  }
};

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Error desconocido'}\n`);
  process.exit(1);
});
