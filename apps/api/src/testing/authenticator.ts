import { createHash, createSign, generateKeyPairSync, randomBytes, type KeyObject } from 'node:crypto';

/**
 * Autenticador WebAuthn simulado (ES256, atestación `none`): hace de navegador y llave de seguridad en las pruebas.
 * Produce las mismas credenciales JSON que `navigator.credentials.create` y `.get` entregan al panel.
 */

// ---- CBOR mínimo: enteros, bytes, texto y mapas (lo que necesita la atestación) ----

type CborValue = number | string | Buffer | Map<CborValue, CborValue>;

const head = (major: number, value: number): Buffer => {
  if (value < 24) return Buffer.from([(major << 5) | value]);
  if (value < 256) return Buffer.from([(major << 5) | 24, value]);
  if (value < 65_536) return Buffer.from([(major << 5) | 25, value >> 8, value & 0xff]);
  throw new Error('Valor CBOR demasiado grande para la simulación.');
};

const cbor = (value: CborValue): Buffer => {
  if (typeof value === 'number') return value >= 0 ? head(0, value) : head(1, -1 - value);
  if (typeof value === 'string') {
    const text = Buffer.from(value, 'utf8');
    return Buffer.concat([head(3, text.length), text]);
  }
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value]);
  return Buffer.concat([head(5, value.size), ...[...value.entries()].flatMap(([key, entry]) => [cbor(key), cbor(entry)])]);
};

const sha256 = (data: Buffer | string): Buffer => createHash('sha256').update(data).digest();
const counterBytes = (counter: number): Buffer => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(counter);
  return bytes;
};

const FLAG_USER_PRESENT = 0x01;
const FLAG_USER_VERIFIED = 0x04;
const FLAG_ATTESTED = 0x40;

export interface CeremonyInput {
  challenge: string;
  rpId: string;
  origin: string;
}

export interface Tamper {
  /** `webauthn.get` en vez de `webauthn.create` (o al revés). */
  type?: string;
  /** Sin verificación de usuario (bit UV apagado). */
  userNotVerified?: boolean;
  /** Firmar con otra llave. */
  wrongKey?: boolean;
  /** Contador a escribir en lugar del propio (solo en `get`). */
  counter?: number;
}

export interface PasskeyAttestation {
  id: string;
  rawId: string;
  type: 'public-key';
  response: { clientDataJSON: string; attestationObject: string; transports: string[] };
  authenticatorAttachment: 'platform';
}

export interface PasskeyAssertion {
  id: string;
  rawId: string;
  type: 'public-key';
  response: { clientDataJSON: string; authenticatorData: string; signature: string; userHandle: string | null };
  authenticatorAttachment: 'platform';
}

export interface SimAuthenticator {
  /** Identificador de la credencial (base64url), el mismo que guarda el servidor. */
  readonly credentialId: string;
  /** Contador de firmas propio: sube con cada `get`. */
  counter: number;
  create(input: CeremonyInput, tamper?: Tamper): PasskeyAttestation;
  get(input: CeremonyInput & { userHandle?: string | null }, tamper?: Tamper): PasskeyAssertion;
}

export const createSimAuthenticator = (): SimAuthenticator => {
  const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const other = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const rawId = randomBytes(32);
  const credentialId = rawId.toString('base64url');

  const coseKey = (key: KeyObject): Buffer => {
    const jwk = key.export({ format: 'jwk' });
    const x = Buffer.from(jwk.x ?? '', 'base64url');
    const y = Buffer.from(jwk.y ?? '', 'base64url');
    return cbor(new Map<CborValue, CborValue>([[1, 2], [3, -7], [-1, 1], [-2, x], [-3, y]]));
  };

  const clientData = (type: string, input: CeremonyInput): Buffer =>
    Buffer.from(JSON.stringify({ type, challenge: input.challenge, origin: input.origin, crossOrigin: false }));

  const sim: SimAuthenticator = {
    credentialId,
    counter: 0,

    create: (input, tamper = {}) => {
      const flags = FLAG_USER_PRESENT | FLAG_ATTESTED | (tamper.userNotVerified === true ? 0 : FLAG_USER_VERIFIED);
      const credentialIdLength = Buffer.alloc(2);
      credentialIdLength.writeUInt16BE(rawId.length);
      const authData = Buffer.concat([
        sha256(input.rpId),
        Buffer.from([flags]),
        counterBytes(0),
        Buffer.alloc(16),
        credentialIdLength,
        rawId,
        coseKey(pair.publicKey),
      ]);
      const attestation = cbor(new Map<CborValue, CborValue>([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]));
      return {
        id: credentialId,
        rawId: credentialId,
        type: 'public-key',
        response: {
          clientDataJSON: clientData(tamper.type ?? 'webauthn.create', input).toString('base64url'),
          attestationObject: attestation.toString('base64url'),
          transports: ['internal'],
        },
        authenticatorAttachment: 'platform',
      };
    },

    get: (input, tamper = {}) => {
      sim.counter += 1;
      const flags = FLAG_USER_PRESENT | (tamper.userNotVerified === true ? 0 : FLAG_USER_VERIFIED);
      const authData = Buffer.concat([sha256(input.rpId), Buffer.from([flags]), counterBytes(tamper.counter ?? sim.counter)]);
      const data = clientData(tamper.type ?? 'webauthn.get', input);
      const signature = createSign('sha256')
        .update(Buffer.concat([authData, sha256(data)]))
        .sign(tamper.wrongKey === true ? other.privateKey : pair.privateKey);
      return {
        id: credentialId,
        rawId: credentialId,
        type: 'public-key',
        response: {
          clientDataJSON: data.toString('base64url'),
          authenticatorData: authData.toString('base64url'),
          signature: signature.toString('base64url'),
          userHandle: input.userHandle ?? null,
        },
        authenticatorAttachment: 'platform',
      };
    },
  };
  return sim;
};
