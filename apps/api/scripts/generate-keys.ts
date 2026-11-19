import { generateKeyPairSync, randomBytes } from 'node:crypto';

/**
 * Genera el par de claves EdDSA (Ed25519) del JWT. Imprime las dos variables listas para pegar en el
 * gestor de secretos (Railway) o en un `.env` local. La privada no se guarda en el repositorio ni en el chat.
 */
const { privateKey, publicKey } = generateKeyPairSync('ed25519', {
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

const oneLine = (pem: string): string => pem.trim().replace(/\n/g, '\\n');

process.stdout.write(`JWT_PRIVATE_KEY="${oneLine(privateKey)}"\n`);
process.stdout.write(`JWT_PUBLIC_KEY="${oneLine(publicKey)}"\n`);

// Secretos aleatorios del API: se imprimen para pegarlos en el gestor de secretos (Railway). Guarda una copia de ENCRYPTION_MASTER_KEY: perderla
// deja ilegibles las credenciales guardadas de los negocios.
process.stdout.write(`CODE_HASH_SECRET=${randomBytes(48).toString('base64url')}\n`);
process.stdout.write(`ENCRYPTION_MASTER_KEY=${randomBytes(32).toString('base64')}\n`);
process.stdout.write(`JOBS_SECRET=${randomBytes(48).toString('base64url')}\n`);
process.stdout.write(`META_VERIFY_TOKEN=${randomBytes(24).toString('base64url')}\n`);
