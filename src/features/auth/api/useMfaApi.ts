import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { isTwoFactorAuthEnabled, type FactorProof } from '../model/mfa';
import { authKeys } from './queryKeys';

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
const EMPTY_MFA_ERROR = 'Respuesta vacía del servidor (verificación en dos pasos)';

export const useMfaStatus = () =>
  useQuery({
    queryKey: authKeys.mfa(),
    queryFn: async () => {
      const response = await apiClient.GET('/auth/mfa');
      if (!response.data) throw new Error(EMPTY_MFA_ERROR);
      return response.data;
    },
    enabled: isTwoFactorAuthEnabled(),
    staleTime: 0,
    retry: false,
  });

/** Segundo paso del acceso: el reto viaja en la cookie HttpOnly y devuelve la sesión. */
export const useVerifyMfaMutation = () =>
  useMutation({
    mutationFn: async (proof: FactorProof) => {
      const response = await apiClient.POST('/auth/mfa/verify', { body: proof });
      if (!response.data) throw new Error(EMPTY_MFA_ERROR);
      return response.data;
    },
  });

// Las respuestas con el secreto o los códigos no se conservan en la caché (`gcTime: 0`): viven solo en la pantalla que los muestra.

export const useTotpSetupMutation = () =>
  useMutation({
    mutationFn: async (reauthToken: string) => {
      const response = await apiClient.POST('/auth/mfa/totp/setup', { body: { reauthToken } });
      if (!response.data) throw new Error(EMPTY_MFA_ERROR);
      return response.data;
    },
    gcTime: 0,
  });

export const useTotpConfirmMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const response = await apiClient.POST('/auth/mfa/totp/confirm', { body: { code } });
      if (!response.data) throw new Error(EMPTY_MFA_ERROR);
      return response.data.recoveryCodes;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.mfa() }),
    gcTime: 0,
  });
};

export const useDisableTotpMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ reauthToken, proof }: { reauthToken: string; proof: FactorProof }) => {
      await apiClient.POST('/auth/mfa/totp/disable', { body: { reauthToken, ...proof } });
      return true;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.mfa() }),
  });
};

export const useRegenerateRecoveryCodesMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ reauthToken, proof }: { reauthToken: string; proof: FactorProof }) => {
      const response = await apiClient.POST('/auth/mfa/recovery-codes', { body: { reauthToken, ...proof } });
      if (!response.data) throw new Error(EMPTY_MFA_ERROR);
      return response.data.recoveryCodes;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.mfa() }),
    gcTime: 0,
  });
};
