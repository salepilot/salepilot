import { createHash, randomBytes, type webcrypto } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { SignJWT, exportJWK, generateKeyPair, type JWK } from 'jose';

/** Persona que Google "autentica" en una prueba. */
export interface GoogleIdentityInput {
  email: string;
  sub: string;
  name?: string;
  emailVerified?: boolean;
}

/** Cambios para fabricar un `id_token` defectuoso. */
export interface TokenTweaks {
  /** `nonce` distinto del que pidió el API. */
  nonce?: string;
  audience?: string;
  issuer?: string;
  /** Segundos de vigencia (negativo = ya vencido). */
  expiresInSeconds?: number;
  /** Firmar con otra llave que la publicada en el JWKS. */
  signWithOtherKey?: boolean;
}

interface IssuedCode {
  identity: GoogleIdentityInput;
  nonce: string;
  codeChallenge: string;
  tweaks: TokenTweaks;
  used: boolean;
}

export interface GoogleSim {
  clientId: string;
  clientSecret: string;
  issuer: string;
  authUrl: string;
  tokenUrl: string;
  jwksUrl: string;
  /** Llamadas al endpoint de tokens, con el cuerpo ya leído. */
  tokenCalls: Array<Record<string, string>>;
  /** `true`: el endpoint de tokens responde 503. */
  down: boolean;
  /**
   * Como el navegador: toma la dirección de autorización que devolvió el API, y devuelve el `code` y el `state` que Google
   * entregaría al callback. El `nonce` y el desafío PKCE salen de esa dirección.
   */
  authorize(authorizationUrl: string, identity: GoogleIdentityInput, tweaks?: TokenTweaks): { code: string; state: string };
  reset(): void;
  stop(): Promise<void>;
}

const readBody = (request: import('node:http').IncomingMessage): Promise<string> =>
  new Promise((resolve) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });

/** Google simulado: JWKS y endpoint de tokens con PKCE verificado. Nada sale a la red. */
export const startGoogleSim = async (): Promise<GoogleSim> => {
  const clientId = 'cliente-prueba.apps.googleusercontent.com';
  const clientSecret = 'secreto-de-prueba';
  const redirectUri = 'https://api.test/api/v1/auth/google/callback';
  const issuer = 'https://accounts.google.com';
  const kid = 'llave-prueba-1';

  const pair = await generateKeyPair('RS256');
  const other = await generateKeyPair('RS256');
  const publicJwk: JWK = { ...(await exportJWK(pair.publicKey)), kid, alg: 'RS256', use: 'sig' };

  const codes = new Map<string, IssuedCode>();
  const sim: GoogleSim = {
    clientId,
    clientSecret,
    issuer,
    authUrl: '',
    tokenUrl: '',
    jwksUrl: '',
    tokenCalls: [],
    down: false,
    authorize: (authorizationUrl, identity, tweaks = {}) => {
      const url = new URL(authorizationUrl);
      const state = url.searchParams.get('state') ?? '';
      const nonce = url.searchParams.get('nonce') ?? '';
      const codeChallenge = url.searchParams.get('code_challenge') ?? '';
      const code = 'code_' + randomBytes(12).toString('hex');
      codes.set(code, { identity, nonce, codeChallenge, tweaks, used: false });
      return { code, state };
    },
    reset: () => {
      codes.clear();
      sim.tokenCalls.length = 0;
      sim.down = false;
    },
    stop: () => Promise.resolve(),
  };

  const sign = async (issued: IssuedCode): Promise<string> => {
    const key: webcrypto.CryptoKey = issued.tweaks.signWithOtherKey === true ? other.privateKey : pair.privateKey;
    const now = Math.floor(Date.now() / 1000);
    return new SignJWT({
      email: issued.identity.email,
      email_verified: issued.identity.emailVerified ?? true,
      name: issued.identity.name ?? 'Persona de Prueba',
      nonce: issued.tweaks.nonce ?? issued.nonce,
    })
      .setProtectedHeader({ alg: 'RS256', kid })
      .setSubject(issued.identity.sub)
      .setIssuer(issued.tweaks.issuer ?? issuer)
      .setAudience(issued.tweaks.audience ?? clientId)
      .setIssuedAt(now - 30)
      .setExpirationTime(now + (issued.tweaks.expiresInSeconds ?? 3600))
      .sign(key);
  };

  const server: Server = createServer(async (request, response) => {
    const send = (status: number, body: unknown, headers: Record<string, string> = {}): void => {
      response.writeHead(status, { 'content-type': 'application/json', ...headers });
      response.end(JSON.stringify(body));
    };
    const path = request.url ?? '';
    if (request.method === 'GET' && path === '/certs') {
      return send(200, { keys: [publicJwk] }, { 'cache-control': 'public, max-age=3600' });
    }
    if (request.method === 'POST' && path === '/token') {
      const form = new URLSearchParams(await readBody(request));
      sim.tokenCalls.push(Object.fromEntries(form.entries()));
      if (sim.down) return send(503, {});
      const issued = codes.get(form.get('code') ?? '');
      const verifier = form.get('code_verifier') ?? '';
      const challenge = createHash('sha256').update(verifier).digest('base64url');
      const valid =
        issued !== undefined &&
        !issued.used &&
        form.get('grant_type') === 'authorization_code' &&
        form.get('client_id') === clientId &&
        form.get('client_secret') === clientSecret &&
        form.get('redirect_uri') === redirectUri &&
        challenge === issued.codeChallenge;
      if (!issued || !valid) return send(400, { error: 'invalid_grant' });
      issued.used = true;
      return send(200, { id_token: await sign(issued), token_type: 'Bearer', expires_in: 3600 });
    }
    return send(404, {});
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('El Google simulado no abrió un puerto.');
  const base = `http://127.0.0.1:${address.port}`;
  sim.authUrl = `${base}/auth`;
  sim.tokenUrl = `${base}/token`;
  sim.jwksUrl = `${base}/certs`;
  sim.stop = () => new Promise<void>((resolve) => server.close(() => resolve()));
  return sim;
};
