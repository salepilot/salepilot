import { z } from 'zod';
import { UpstreamError, type HttpClient, type HttpResponse } from '../../../shared/http/httpClient.js';
import { SendRejected, type MessageTransport } from '../application/outbound.js';
import { ProviderRejected, ProviderUnavailable, type ChannelProvider } from '../application/ports.js';
import { META_SCOPES, isTrustedMediaUrl } from '../domain/rules.js';
import type { DiscoveredAccount } from '../domain/types.js';

export interface MetaGraphOptions {
  appId: string | undefined;
  appSecret: string | undefined;
  oauthUrl: string;
  graphUrl: string;
  redirectUri: string;
  http: HttpClient;
}

const trimSlash = (url: string): string => url.replace(/\/+$/, '');

const tokenResponse = z.object({ access_token: z.string().min(1) });
const pagesResponse = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      access_token: z.string().optional(),
      instagram_business_account: z.object({ id: z.string(), username: z.string().optional() }).optional(),
    }),
  ),
});
const debugResponse = z.object({
  data: z.object({ granular_scopes: z.array(z.object({ scope: z.string(), target_ids: z.array(z.string()).optional() })).optional() }),
});
const phonesResponse = z.object({ data: z.array(z.object({ id: z.string(), display_phone_number: z.string().optional() })) });
const whatsappSent = z.object({ messages: z.array(z.object({ id: z.string() })).min(1) });
const messengerSent = z.object({ message_id: z.string() });
const errorBody = z.object({ error: z.object({ code: z.number().optional() }).optional() });
const mediaInfo = z.object({ url: z.string().min(1), file_size: z.number().optional() });
const profileResponse = z.object({
  name: z.string().optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
});

const bearer = (token: string): Record<string, string> => ({ authorization: `Bearer ${token}` });

/**
 * Meta (Graph API) por el cliente HTTP común. Implementada, sin validar contra el proveedor: las rutas y los campos siguen la
 * documentación pública de WhatsApp Cloud API, Messenger e Instagram y se contrastan con la app de prueba (decisión 16).
 * Los tokens solo viajan en la cabecera `Authorization`: nunca en la dirección, para que ningún registro los guarde.
 * Los POST no se reintentan: repetirlos podría enviar un mensaje dos veces.
 */
export const createMetaGraph = (options: MetaGraphOptions): ChannelProvider & MessageTransport => {
  const graph = trimSlash(options.graphUrl);

  /** 429 y 5xx son fallo del proveedor; el resto de 4xx, rechazo de la solicitud. */
  const checked = (response: HttpResponse): HttpResponse => {
    if (response.ok) return response;
    if (response.status === 429 || response.status >= 500) throw new ProviderUnavailable();
    throw new ProviderRejected();
  };

  const call = async (request: Parameters<HttpClient['request']>[0]): Promise<HttpResponse> => {
    try {
      return checked(await options.http.request(request));
    } catch (error) {
      if (error instanceof UpstreamError) throw new ProviderUnavailable();
      throw error;
    }
  };

  const parse = <T>(schema: z.ZodType<T>, response: HttpResponse): T => {
    let body: unknown;
    try {
      body = response.json();
    } catch {
      throw new ProviderUnavailable();
    }
    const result = schema.safeParse(body);
    if (!result.success) throw new ProviderUnavailable();
    return result.data;
  };

  return {
    isConfigured: () => options.appId !== undefined && options.appSecret !== undefined,

    authorizationUrl: (type, state) => {
      const url = new URL(options.oauthUrl);
      url.searchParams.set('client_id', options.appId ?? '');
      url.searchParams.set('redirect_uri', options.redirectUri);
      url.searchParams.set('state', state);
      url.searchParams.set('response_type', 'code');
      url.searchParams.set('scope', META_SCOPES[type].join(','));
      return url.toString();
    },

    exchangeCode: async (code) => {
      const response = await call({
        method: 'POST',
        url: `${graph}/oauth/access_token`,
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: options.appId ?? '', client_secret: options.appSecret ?? '', redirect_uri: options.redirectUri, code }),
      });
      return parse(tokenResponse, response).access_token;
    },

    discoverAccount: async (type, accessToken): Promise<DiscoveredAccount | null> => {
      if (type === 'whatsapp') {
        const debug = parse(
          debugResponse,
          await call({
            method: 'GET',
            url: `${graph}/debug_token?input_token=${encodeURIComponent(accessToken)}`,
            headers: bearer(`${options.appId ?? ''}|${options.appSecret ?? ''}`),
          }),
        );
        const wabaId = debug.data.granular_scopes?.find((scope) => scope.scope === 'whatsapp_business_management')?.target_ids?.[0];
        if (wabaId === undefined) return null;
        const phones = parse(
          phonesResponse,
          await call({ method: 'GET', url: `${graph}/${encodeURIComponent(wabaId)}/phone_numbers?fields=id,display_phone_number`, headers: bearer(accessToken) }),
        );
        const phone = phones.data[0];
        if (phone === undefined) return null;
        const digits = phone.display_phone_number?.replace(/\D/g, '') ?? '';
        return { externalId: phone.id, sendId: phone.id, subscribeId: wabaId, accessToken, phoneNumber: digits === '' ? null : `+${digits}`, accountLabel: null };
      }
      const pages = parse(
        pagesResponse,
        await call({
          method: 'GET',
          url: `${graph}/me/accounts?fields=${type === 'instagram' ? 'id,name,access_token,instagram_business_account%7Bid,username%7D' : 'id,name,access_token'}`,
          headers: bearer(accessToken),
        }),
      );
      const page = pages.data.find((candidate) => candidate.access_token !== undefined && (type === 'messenger' || candidate.instagram_business_account !== undefined));
      if (page === undefined || page.access_token === undefined) return null;
      if (type === 'instagram') {
        const instagram = page.instagram_business_account;
        if (instagram === undefined) return null;
        return { externalId: instagram.id, sendId: page.id, subscribeId: page.id, accessToken: page.access_token, phoneNumber: null, accountLabel: instagram.username ? `@${instagram.username}` : null };
      }
      return { externalId: page.id, sendId: page.id, subscribeId: page.id, accessToken: page.access_token, phoneNumber: null, accountLabel: page.name ?? null };
    },

    subscribe: async (type, account) => {
      await call({
        method: 'POST',
        url: `${graph}/${encodeURIComponent(account.subscribeId)}/subscribed_apps${type === 'whatsapp' ? '' : '?subscribed_fields=messages'}`,
        headers: bearer(account.accessToken),
      });
    },

    unsubscribe: async (_type, subscribeId, accessToken) => {
      try {
        await options.http.request({ method: 'DELETE', url: `${graph}/${encodeURIComponent(subscribeId)}/subscribed_apps`, headers: bearer(accessToken) });
      } catch {
        // Mejor esfuerzo.
      }
    },

    downloadMedia: async ({ type, accessToken, ref, maxBytes }) => {
      let url = ref;
      if (type === 'whatsapp') {
        const info = parse(mediaInfo, await call({ method: 'GET', url: `${graph}/${encodeURIComponent(ref)}`, headers: bearer(accessToken), retries: 1 }));
        if (info.file_size !== undefined && info.file_size > maxBytes) throw new ProviderRejected();
        url = info.url;
      }
      // La dirección sale de un evento o de una respuesta de Meta: solo se visita si es de un dominio de Meta, y solo allí viaja el token.
      if (!isTrustedMediaUrl(url, options.graphUrl)) throw new ProviderRejected();
      const response = await call({ method: 'GET', url, headers: type === 'whatsapp' ? bearer(accessToken) : {}, retries: 1, maxBytes });
      return { bytes: response.bytes() };
    },

    fetchProfileName: async ({ type, accessToken, personId }) => {
      const fields = type === 'instagram' ? 'name,username' : 'name,first_name,last_name';
      const profile = parse(profileResponse, await call({ method: 'GET', url: `${graph}/${encodeURIComponent(personId)}?fields=${fields}`, headers: bearer(accessToken), retries: 0 }));
      const joined = [profile.first_name, profile.last_name].filter((part): part is string => part !== undefined && part !== '').join(' ');
      return profile.name ?? (joined === '' ? null : joined) ?? profile.username ?? null;
    },

    send: async ({ type, sendId, accessToken, recipient, text }) => {
      const body =
        type === 'whatsapp'
          ? { messaging_product: 'whatsapp', to: recipient, type: 'text', text: { body: text } }
          : { recipient: { id: recipient }, message: { text }, messaging_type: 'RESPONSE' };
      let response: HttpResponse;
      try {
        response = await options.http.request({
          method: 'POST',
          url: `${graph}/${encodeURIComponent(sendId)}/messages`,
          headers: { ...bearer(accessToken), 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
      } catch {
        throw new ProviderUnavailable();
      }
      if (!response.ok) {
        if (response.status === 429 || response.status >= 500) throw new ProviderUnavailable();
        let code: number | null = null;
        try {
          code = errorBody.parse(response.json()).error?.code ?? null;
        } catch {
          code = null;
        }
        throw new SendRejected(code);
      }
      if (type === 'whatsapp') return { providerMessageId: parse(whatsappSent, response).messages[0]?.id ?? '' };
      return { providerMessageId: parse(messengerSent, response).message_id };
    },
  };
};
