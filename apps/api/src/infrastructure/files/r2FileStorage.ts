import { AwsClient } from 'aws4fetch';
import { UpstreamError, type HttpClient, type HttpRequest } from '../../shared/http/httpClient.js';
import {
  isValidStorageKey,
  isValidStoragePrefix,
  type FileStorage,
  type ObjectPage,
  type PresignOptions,
} from '../../shared/files/storage.js';

export interface R2Options {
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Con `accountId` se arma `https://{accountId}.r2.cloudflarestorage.com`. */
  accountId?: string;
  /** Otro S3 compatible o un servidor simulado. Tiene prioridad sobre `accountId`. */
  endpoint?: string;
  /** Dirección pública de los archivos (el CDN o un dominio propio). El bucket es privado. */
  publicBaseUrl: string;
  http: HttpClient;
}

const PROVIDER = 'R2';
const DEFAULT_LIST_LIMIT = 1000;
const MAX_PRESIGN_SECONDS = 7 * 86_400;

const decodeXml = (value: string): string =>
  value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

const tagOf = (block: string, tag: string): string | null => {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(block);
  return match?.[1] === undefined ? null : decodeXml(match[1]);
};

/** Respuesta `ListObjectsV2`: claves con su fecha y el token de continuación. */
export const parseListObjectsV2 = (xml: string): ObjectPage => {
  const items: ObjectPage['items'] = [];
  for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const key = tagOf(match[1] ?? '', 'Key');
    const modified = tagOf(match[1] ?? '', 'LastModified');
    const modifiedAt = modified === null ? null : new Date(modified);
    if (key !== null && modifiedAt !== null && !Number.isNaN(modifiedAt.getTime())) {
      items.push({ key, modifiedAt });
    }
  }
  return { items, next: tagOf(xml, 'IsTruncated') === 'true' ? tagOf(xml, 'NextContinuationToken') : null };
};

/**
 * Adaptador de Cloudflare R2 (o cualquier S3 compatible) con firma SigV4 de `aws4fetch`. Las peticiones salen por el
 * cliente HTTP común: tiempo límite y reintentos (PUT y DELETE son repetibles). El bucket es privado; los archivos
 * públicos se muestran por `publicBaseUrl` y los privados con `presign`.
 */
export const createR2FileStorage = (options: R2Options): FileStorage => {
  const aws = new AwsClient({
    accessKeyId: options.accessKeyId,
    secretAccessKey: options.secretAccessKey,
    service: 's3',
    region: 'auto',
  });
  const endpoint = (options.endpoint ?? `https://${options.accountId ?? ''}.r2.cloudflarestorage.com`).replace(/\/+$/, '');
  const bucketUrl = `${endpoint}/${options.bucket}`;
  const publicBaseUrl = options.publicBaseUrl.replace(/\/+$/, '');

  /** Firma y envía por el cliente común. El cuerpo firmado es el mismo que se envía. */
  const send = async (request: HttpRequest): Promise<Awaited<ReturnType<HttpClient['request']>>> => {
    const signed = await aws.sign(request.url, {
      method: request.method,
      headers: request.headers ? { ...request.headers } : undefined,
      body: request.body instanceof Uint8Array ? request.body : undefined,
    });
    const headers: Record<string, string> = {};
    signed.headers.forEach((value, key) => {
      if (key.toLowerCase() !== 'host') {
        headers[key] = value;
      }
    });
    return options.http.request({ ...request, headers });
  };

  const expectOk = (status: number, ok: boolean): void => {
    if (!ok) {
      throw new UpstreamError(PROVIDER, 'status', status);
    }
  };

  const objectUrl = (key: string): string => {
    if (!isValidStorageKey(key)) {
      throw new Error('Clave de archivo no válida.');
    }
    return `${bucketUrl}/${key}`;
  };

  return {
    publicBaseUrl,

    put: async (key, body, contentType) => {
      const response = await send({ method: 'PUT', url: objectUrl(key), headers: { 'content-type': contentType }, body });
      expectOk(response.status, response.ok);
    },

    remove: async (key) => {
      const response = await send({ method: 'DELETE', url: objectUrl(key) });
      // 404: ya no existe; el resultado es el mismo que se buscaba.
      expectOk(response.status, response.ok || response.status === 404);
    },

    urlFor: (key) => `${publicBaseUrl}/${key}`,

    list: async (prefix, listOptions) => {
      if (!isValidStoragePrefix(prefix)) {
        throw new Error('Prefijo de archivo no válido.');
      }
      const url = new URL(bucketUrl);
      url.searchParams.set('list-type', '2');
      url.searchParams.set('prefix', prefix);
      url.searchParams.set('max-keys', String(listOptions?.limit ?? DEFAULT_LIST_LIMIT));
      if (listOptions?.cursor) {
        url.searchParams.set('continuation-token', listOptions.cursor);
      }
      const response = await send({ method: 'GET', url: url.toString() });
      expectOk(response.status, response.ok);
      return parseListObjectsV2(response.text());
    },

    presign: async (key, presignOptions: PresignOptions) => {
      const url = new URL(objectUrl(key));
      url.searchParams.set('X-Amz-Expires', String(Math.min(Math.max(1, presignOptions.expiresSeconds), MAX_PRESIGN_SECONDS)));
      const headers: Record<string, string> = {};
      if (presignOptions.method === 'PUT' && presignOptions.contentType) {
        headers['content-type'] = presignOptions.contentType;
      }
      const signed = await aws.sign(url.toString(), { method: presignOptions.method, headers, aws: { signQuery: true } });
      return signed.url;
    },
  };
};
