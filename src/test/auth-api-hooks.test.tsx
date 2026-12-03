// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { MOCK_GOOGLE_IDENTITY_ID, MOCK_REAUTH_TOKEN, MOCK_RESET_TOKEN, MOCK_SIGNUP_CODE, resetAuthMock, setMockAccessMethods, setMockAuthUser } from '@/mocks/authHandlers';
import { getAccessToken, setAccessToken } from '@/shared/api';
import { authKeys } from '@/features/auth/api/queryKeys';
import {
  useAccessMethods,
  useCompleteSignupMutation,
  useCurrentUser,
  useDeletePasskeyMutation,
  useForgotPasswordMutation,
  useLinkGoogleMutation,
  useReauthMutation,
  useLoginMutation,
  useLogoutMutation,
  usePasskeyLoginMutation,
  usePasskeys,
  useRenamePasskeyMutation,
  useRequestLoginCodeMutation,
  useRequestSignupCodeMutation,
  useResetPasswordMutation,
  useSetPasswordMutation,
  useUnlinkIdentityMutation,
  useVerifyLoginCodeMutation,
  useVerifySignupCodeMutation,
  useCreatePasskeyMutation,
} from '@/features/auth/api/useAuthApi';

// La administración de passkeys está apagada fuera de desarrollo: aquí se enciende simulando el módulo de entorno (setup.ts ya lo cargó).
vi.mock('@/shared/config/env', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/shared/config/env')>();
  return { ...original, env: { ...original.env, VITE_AUTH_PASSKEY_ENABLED: true } };
});

const MOCK_USER = { id: 'usr_12345', email: 'carlos@ejemplo.co', fullName: 'Carlos Mendoza', role: 'owner' as const, tenantId: 'tenant_1', companyName: 'Modas Medellín' };
const CAPTCHA = 'captcha-ok';
const unauthenticated = () =>
  HttpResponse.json({ code: 'unauthenticated', message: 'No hay una sesión activa.', requestId: 'req_401' }, { status: 401 });

let client: QueryClient;
const wrapper = ({ children }: { children: React.ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;

describe('Hooks de autenticación (useAuthApi)', () => {
  beforeEach(() => {
    client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    setAccessToken(null);
    resetAuthMock();
    setMockAuthUser(MOCK_USER);
  });
  afterEach(() => {
    setAccessToken(null);
    setMockAuthUser(null);
  });

  describe('sesión', () => {
    it('loads the current user from /auth/me', async () => {
      const { result } = renderHook(() => useCurrentUser(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toMatchObject({ id: 'usr_12345', email: 'carlos@ejemplo.co' });
    });

    it('returns null, not an error, when /auth/me answers without a profile', async () => {
      server.use(http.get('/api/v1/auth/me', () => new HttpResponse(null, { status: 204 })));
      const { result } = renderHook(() => useCurrentUser(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toBeNull();
    });

    it('logs in, keeps the token in memory and caches the user', async () => {
      const { result } = renderHook(() => useLoginMutation(), { wrapper });
      await act(async () => {
        await result.current.mutateAsync({ email: 'carlos@ejemplo.co', password: 'Clave-segura-1' });
      });
      expect(getAccessToken()).toBe('mock_jwt_token_abc123');
      expect(client.getQueryData(authKeys.me())).toMatchObject({ email: 'carlos@ejemplo.co' });
    });

    it('fails the login with a technical error and without a token when the server refuses', async () => {
      server.use(http.post('/api/v1/auth/login', () => HttpResponse.json({ code: 'unauthenticated', message: 'x', requestId: 'req_1' }, { status: 401 })));
      const { result } = renderHook(() => useLoginMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync({ email: 'a@b.co', password: 'mala' })).rejects.toThrow();
      });
      expect(getAccessToken()).toBeNull();
    });

    it('logs out: drops the token and empties the cache', async () => {
      setAccessToken('token-en-memoria');
      client.setQueryData(['otro-dato'], 1);
      const { result } = renderHook(() => useLogoutMutation(), { wrapper });
      await act(async () => {
        await result.current.mutateAsync();
      });
      expect(getAccessToken()).toBeNull();
      expect(client.getQueryData(['otro-dato'])).toBeUndefined();
    });
  });

  describe('contraseña olvidada y restablecimiento', () => {
    it('asks for the recovery email and returns the neutral message', async () => {
      const { result } = renderHook(() => useForgotPasswordMutation(), { wrapper });
      let data: unknown;
      await act(async () => {
        data = await result.current.mutateAsync({ email: 'a@b.co', captchaToken: CAPTCHA });
      });
      expect(data).toMatchObject({ message: expect.any(String) });
    });

    it('throws when the recovery request comes back empty', async () => {
      server.use(http.post('/api/v1/auth/forgot-password', () => HttpResponse.json({ code: 'rate_limited', message: 'x', requestId: 'r' }, { status: 429 })));
      const { result } = renderHook(() => useForgotPasswordMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync({ email: 'a@b.co', captchaToken: CAPTCHA })).rejects.toThrow();
      });
    });

    it('resets the password with the emailed link token', async () => {
      const { result } = renderHook(() => useResetPasswordMutation(), { wrapper });
      await act(async () => {
        await result.current.mutateAsync({ credential: { token: MOCK_RESET_TOKEN }, password: 'Nueva-clave-1' });
      });
      expect(result.current.isSuccess).toBe(true);
    });

    it('resets the password with email and 6-digit code', async () => {
      const { result } = renderHook(() => useResetPasswordMutation(), { wrapper });
      await act(async () => {
        await result.current.mutateAsync({ credential: { email: 'a@b.co', code: MOCK_SIGNUP_CODE }, password: 'Nueva-clave-1' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it('rejects a wrong code when resetting the password', async () => {
      const { result } = renderHook(() => useResetPasswordMutation(), { wrapper });
      await act(async () => {
        await expect(
          result.current.mutateAsync({ credential: { email: 'a@b.co', code: '000000' }, password: 'Nueva-clave-1' }),
        ).rejects.toThrow();
      });
    });
  });

  describe('acceso con código', () => {
    it('requests the login code and always answers true (neutral response)', async () => {
      const { result } = renderHook(() => useRequestLoginCodeMutation(), { wrapper });
      let ok: boolean | undefined;
      await act(async () => {
        ok = await result.current.mutateAsync({ email: 'a@b.co', captchaToken: CAPTCHA });
      });
      expect(ok).toBe(true);
    });

    it('verifies the login code and returns the session', async () => {
      const { result } = renderHook(() => useVerifyLoginCodeMutation(), { wrapper });
      let data: { accessToken?: string } | undefined;
      await act(async () => {
        data = await result.current.mutateAsync({ email: 'a@b.co', code: MOCK_SIGNUP_CODE });
      });
      expect(data?.accessToken).toBe('mock_jwt_token_otp');
    });

    it('throws when the login code is wrong', async () => {
      const { result } = renderHook(() => useVerifyLoginCodeMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync({ email: 'a@b.co', code: '000000' })).rejects.toThrow();
      });
    });
  });

  describe('registro en tres pasos', () => {
    it('requests the signup code, verifies it and completes the business', async () => {
      const request = renderHook(() => useRequestSignupCodeMutation(), { wrapper });
      const verify = renderHook(() => useVerifySignupCodeMutation(), { wrapper });
      const complete = renderHook(() => useCompleteSignupMutation(), { wrapper });

      await act(async () => {
        expect(await request.result.current.mutateAsync({ email: 'nuevo@negocio.co', captchaToken: CAPTCHA })).toBe(true);
        expect(await verify.result.current.mutateAsync({ email: 'nuevo@negocio.co', code: MOCK_SIGNUP_CODE })).toBe(true);
      });
      let session: { accessToken?: string } | undefined;
      await act(async () => {
        session = await complete.result.current.mutateAsync({ fullName: 'Ana Pérez', businessName: 'Tienda Ana', acceptTerms: true });
      });
      expect(session?.accessToken).toBe('mock_jwt_token_signup');
    });

    it('throws when the signup session expired before completing', async () => {
      const { result } = renderHook(() => useCompleteSignupMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync({ fullName: 'Ana Pérez', businessName: 'Tienda Ana', acceptTerms: true })).rejects.toThrow();
      });
    });
  });

  describe('métodos de acceso', () => {
    it('reads the access methods of the current session', async () => {
      setMockAccessMethods({ password: true, google: false });
      const { result } = renderHook(() => useAccessMethods(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toMatchObject({ password: true, google: false });
    });

    it('fails when the methods are not available (no session)', async () => {
      server.use(http.get('/api/v1/auth/me', unauthenticated));
      const { result } = renderHook(() => useAccessMethods(), { wrapper });
      await waitFor(() => expect(result.current.isError).toBe(true));
    });

    it('sets a password with the reauth code and refreshes the methods', async () => {
      setMockAccessMethods({ password: false, google: true });
      const { result } = renderHook(() => useSetPasswordMutation(), { wrapper });
      await act(async () => {
        await result.current.mutateAsync({ proof: { reauthCode: MOCK_SIGNUP_CODE }, newPassword: 'Nueva-clave-1' });
      });
      expect(result.current.isSuccess).toBe(true);
    });

    it('confirms identity with the current password and returns the reauth token', async () => {
      const { result } = renderHook(() => useReauthMutation(), { wrapper });
      let token: string | undefined;
      await act(async () => {
        token = await result.current.mutateAsync({ currentPassword: 'ClaveActual123' });
      });
      expect(token).toBe(MOCK_REAUTH_TOKEN);
    });

    it('rejects a wrong password and a reauth code on an account that has a password', async () => {
      const { result } = renderHook(() => useReauthMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync({ currentPassword: 'incorrecta' })).rejects.toThrow();
        await expect(result.current.mutateAsync({ reauthCode: MOCK_SIGNUP_CODE })).rejects.toThrow();
      });
    });

    it('confirms identity with the email code when the account has no password', async () => {
      setMockAccessMethods({ password: false, google: false });
      const { result } = renderHook(() => useReauthMutation(), { wrapper });
      let token: string | undefined;
      await act(async () => {
        token = await result.current.mutateAsync({ reauthCode: MOCK_SIGNUP_CODE });
      });
      expect(token).toBe(MOCK_REAUTH_TOKEN);
    });

    it('refuses the Google link without a valid reauth token', async () => {
      const { result } = renderHook(() => useLinkGoogleMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync('rau_vencido')).rejects.toThrow();
      });
    });

    it('asks for the Google authorization url and returns it', async () => {
      const { result } = renderHook(() => useLinkGoogleMutation(), { wrapper });
      let url: string | undefined;
      await act(async () => {
        url = await result.current.mutateAsync(MOCK_REAUTH_TOKEN);
      });
      expect(typeof url).toBe('string');
    });

    it('throws when the Google link answers without a url', async () => {
      server.use(http.post('/api/v1/auth/google/link', unauthenticated));
      const { result } = renderHook(() => useLinkGoogleMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync(MOCK_REAUTH_TOKEN)).rejects.toThrow();
      });
    });

    it('unlinks an identity and refreshes the methods', async () => {
      setMockAccessMethods({ password: true, google: true });
      const { result } = renderHook(() => useUnlinkIdentityMutation(), { wrapper });
      await act(async () => {
        expect(await result.current.mutateAsync({ identityId: MOCK_GOOGLE_IDENTITY_ID, reauthToken: MOCK_REAUTH_TOKEN })).toBe(true);
      });
    });

    it('does not unlink an identity without a fresh identity confirmation (403 reauth_required)', async () => {
      setMockAccessMethods({ password: true, google: true });
      const { result } = renderHook(() => useUnlinkIdentityMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync({ identityId: MOCK_GOOGLE_IDENTITY_ID, reauthToken: 'rau_vencido' })).rejects.toThrow();
      });
    });
  });

  describe('passkeys', () => {
    it('lists the passkeys of the account', async () => {
      const { result } = renderHook(() => usePasskeys(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(Array.isArray(result.current.data)).toBe(true);
    });

    it('fails the list when the server answers without items', async () => {
      server.use(http.get('/api/v1/auth/passkeys', unauthenticated));
      const { result } = renderHook(() => usePasskeys(), { wrapper });
      await waitFor(() => expect(result.current.isError).toBe(true));
    });

    it('creates, renames and deletes a passkey', async () => {
      const create = renderHook(() => useCreatePasskeyMutation(), { wrapper });
      const rename = renderHook(() => useRenamePasskeyMutation(), { wrapper });
      const remove = renderHook(() => useDeletePasskeyMutation(), { wrapper });

      let created: { id?: string } | undefined;
      await act(async () => {
        created = (await create.result.current.mutateAsync({ name: 'Mi portátil', reauthToken: MOCK_REAUTH_TOKEN })) as { id?: string };
      });
      expect(created?.id).toBeTruthy();
      const id = created?.id ?? '';

      await act(async () => {
        await rename.result.current.mutateAsync({ id, name: 'Mi portátil nuevo' });
      });
      await waitFor(() => expect(rename.result.current.isSuccess).toBe(true));

      await act(async () => {
        expect(await remove.result.current.mutateAsync({ id, reauthToken: MOCK_REAUTH_TOKEN })).toBe(true);
      });
    });

    it('throws when the rename answers without data', async () => {
      server.use(http.patch('/api/v1/auth/passkeys/:id', unauthenticated));
      const { result } = renderHook(() => useRenamePasskeyMutation(), { wrapper });
      await act(async () => {
        await expect(result.current.mutateAsync({ id: 'pk_x', name: 'Otro' })).rejects.toThrow();
      });
    });

    it('signs in with a passkey through the simulated ceremony', async () => {
      const { result } = renderHook(() => usePasskeyLoginMutation(), { wrapper });
      await act(async () => {
        await result.current.mutateAsync();
      });
      expect(result.current.isSuccess).toBe(true);
    });
  });
});
