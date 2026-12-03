import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, setAccessToken } from '@/shared/api';
import { authKeys } from './queryKeys';
import { mapUserDtoToViewModel, type UserViewModel } from './mappers';
import { parseAccessMethods } from '../model/accessMethods';
import { ACCESS_METHODS_PATH } from '../model/auth.constants';
import { isMfaChallenge } from '../model/mfa';
import { authenticateWithPasskey, isPasskeyAuthEnabled, registerPasskey } from '../model/passkey';

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
const EMPTY_AUTH_ERROR = 'Respuesta vacía del servidor (autenticación)';

export const useCurrentUser = () => {
  return useQuery<UserViewModel | null, Error>({
    queryKey: authKeys.me(),
    queryFn: async () => {
      const response = await apiClient.GET('/auth/me');
      if (response.error || !response.data) {
        return null;
      }
      return mapUserDtoToViewModel(response.data);
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
};

export const useLoginMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const response = await apiClient.POST('/auth/login', {
        body: { email, password },
      });

      if (response.error || !response.data || isMfaChallenge(response.data)) {
        throw new Error(EMPTY_AUTH_ERROR);
      }

      setAccessToken(response.data.accessToken);
      return mapUserDtoToViewModel(response.data.user);
    },
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me(), user);
    },
  });
};

/** Acceso sin contraseña: opciones, ceremonia WebAuthn (o simulación con mocks) y verificación. */
export const usePasskeyLoginMutation = () => {
  return useMutation({
    mutationFn: () => authenticateWithPasskey(),
  });
};

/** Passkeys registradas en la cuenta (Seguridad → Métodos de acceso). */
export const usePasskeys = () => {
  return useQuery({
    queryKey: authKeys.passkeys(),
    queryFn: async () => {
      const response = await apiClient.GET('/auth/passkeys');
      if (!response.data) throw new Error(EMPTY_AUTH_ERROR);
      return response.data.items;
    },
    enabled: isPasskeyAuthEnabled(),
    staleTime: 0,
    retry: false,
  });
};

/** Registra una passkey nueva con la ceremonia WebAuthn o la simulación de los mocks. */
export const useCreatePasskeyMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ name, reauthToken }: { name: string; reauthToken: string }) => registerPasskey(name, reauthToken),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.passkeys() }),
  });
};

export const useRenamePasskeyMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => {
      const response = await apiClient.PATCH('/auth/passkeys/{id}', {
        params: { path: { id } },
        body: { name },
      });
      if (!response.data) throw new Error(EMPTY_AUTH_ERROR);
      return response.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.passkeys() }),
  });
};

export const useDeletePasskeyMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // Eliminar una credencial exige confirmar la identidad (token de /auth/reauth) y viaja en la cabecera X-Reauth-Token.
    mutationFn: async ({ id, reauthToken }: { id: string; reauthToken: string }) => {
      await apiClient.DELETE('/auth/passkeys/{id}', { params: { path: { id }, header: { 'X-Reauth-Token': reauthToken } } });
      return true;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.passkeys() }),
  });
};

/** Credencial para restablecer la contraseña: enlace del correo o correo + código de 6 dígitos. */
export type ResetCredential = { token: string } | { email: string; code: string };

/** No inicia sesión: la persona entra después con contraseña o código. */
export const useResetPasswordMutation = () => {
  return useMutation({
    mutationFn: async ({ credential, password }: { credential: ResetCredential; password: string }) => {
      const response = await apiClient.POST('/auth/reset-password', {
        body: { ...credential, newPassword: password },
      });

      if (response.error || !response.data) {
        throw new Error(EMPTY_AUTH_ERROR);
      }

      return response.data;
    },
  });
};

/** Acceso con código, paso 1: respuesta neutra (no revela si el correo tiene cuenta). */
export const useRequestLoginCodeMutation = () => {
  return useMutation({
    mutationFn: async (body: { email: string; captchaToken: string }) => {
      await apiClient.POST('/auth/otp/request', { body: { ...body, purpose: 'login' } });
      return true;
    },
  });
};

/** Acceso con código, paso 2: devuelve la sesión (el refresh queda en cookie HttpOnly). */
export const useVerifyLoginCodeMutation = () => {
  return useMutation({
    mutationFn: async (body: { email: string; code: string }) => {
      const response = await apiClient.POST('/auth/otp/verify', { body: { ...body, purpose: 'login' } });

      if (!response.data) throw new Error(EMPTY_AUTH_ERROR);
      return response.data;
    },
  });
};

/** Registro paso 1: pide el código. La respuesta es neutra (no revela si el correo ya tiene cuenta). */
export const useRequestSignupCodeMutation = () => {
  return useMutation({
    mutationFn: async (body: { email: string; captchaToken: string }) => {
      await apiClient.POST('/auth/signup', { body });
      return true;
    },
  });
};

/** Registro paso 2: valida el código; el servidor deja la cookie de registro (HttpOnly). */
export const useVerifySignupCodeMutation = () => {
  return useMutation({
    mutationFn: async (body: { email: string; code: string }) => {
      await apiClient.POST('/auth/signup/verify', { body });
      return true;
    },
  });
};

/**
 * Registro paso 3: crea el negocio y la sesión. Con `invitationToken` no se crea negocio: la persona entra al de la
 * invitación con el rol invitado (y `businessName` se omite).
 */
export const useCompleteSignupMutation = () => {
  return useMutation({
    mutationFn: async (body: { fullName: string; businessName?: string; invitationToken?: string; acceptTerms: true; password?: string }) => {
      const response = await apiClient.POST('/auth/signup/complete', { body });

      if (!response.data) throw new Error(EMPTY_AUTH_ERROR);
      return response.data;
    },
  });
};

/**
 * Acepta una invitación del equipo estando con sesión (POST /team/invitations/accept). El correo de la sesión debe ser
 * el invitado; si no, el servidor responde 404 igual que para una invitación inválida (no revela cuál fue el caso).
 */
export const useAcceptInvitationMutation = () => {
  return useMutation({
    mutationFn: async (invitationToken: string) => {
      const response = await apiClient.POST('/team/invitations/accept', { body: { invitationToken } });

      if (!response.data) throw new Error(EMPTY_AUTH_ERROR);
      return response.data;
    },
  });
};

export const useLogoutMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      await apiClient.POST('/auth/logout');
      setAccessToken(null);
      return true;
    },
    onSuccess: () => {
      queryClient.setQueryData(authKeys.me(), null);
      queryClient.clear();
    },
  });
};

export const useForgotPasswordMutation = () => {
  return useMutation({
    mutationFn: async ({ email, captchaToken }: { email: string; captchaToken: string }) => {
      const response = await apiClient.POST('/auth/forgot-password', {
        body: { email, captchaToken },
      });

      if (response.error || !response.data) {
        throw new Error(EMPTY_AUTH_ERROR);
      }

      return response.data;
    },
  });
};


/** Métodos de acceso de la sesión actual (GET /auth/me → methods). */
export const useAccessMethods = () => {
  return useQuery({
    queryKey: authKeys.methods(),
    queryFn: async () => {
      const response = await apiClient.GET('/auth/me');
      const methods = parseAccessMethods(response.data?.methods);
      if (!methods) throw new Error(EMPTY_AUTH_ERROR);
      return methods;
    },
    staleTime: 0,
    retry: false,
  });
};

/** Credencial de reautenticación: contraseña actual, o el código que llegó al correo si no hay contraseña. */
export type PasswordProof = { currentPassword: string } | { reauthCode: string };

/** Pone o cambia la contraseña (204 sin cuerpo). */
export const useSetPasswordMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ proof, newPassword }: { proof: PasswordProof; newPassword: string }) => {
      await apiClient.PUT('/auth/password', { body: { ...proof, newPassword } });
      return true;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.methods() }),
  });
};

/**
 * Confirma la identidad (contraseña o código) antes de una acción sensible y devuelve el token de 5 minutos.
 * El token vive solo en memoria, en el diálogo que lo pidió: no se guarda en el navegador.
 */
export const useReauthMutation = () => {
  return useMutation({
    mutationFn: async (proof: PasswordProof) => {
      const response = await apiClient.POST('/auth/reauth', { body: proof });
      if (!response.data) throw new Error(EMPTY_AUTH_ERROR);
      return response.data.reauthToken;
    },
  });
};

/** Pide la URL de autorización para vincular Google a la sesión actual. */
export const useLinkGoogleMutation = () => {
  return useMutation({
    mutationFn: async (reauthToken: string) => {
      const response = await apiClient.POST('/auth/google/link', { body: { returnTo: ACCESS_METHODS_PATH, reauthToken } });
      if (!response.data) throw new Error(EMPTY_AUTH_ERROR);
      return response.data.authorizationUrl;
    },
  });
};

/** Quita una identidad; el servidor responde 409 AUTH_LAST_METHOD si era el último método. */
export const useUnlinkIdentityMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ identityId, reauthToken }: { identityId: string; reauthToken: string }) => {
      await apiClient.DELETE('/auth/identities/{id}', { params: { path: { id: identityId }, header: { 'X-Reauth-Token': reauthToken } } });
      return true;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.methods() }),
  });
};
