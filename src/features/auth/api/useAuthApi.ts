import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, setAccessToken } from '@/shared/api';
import { authKeys } from './queryKeys';
import { mapUserDtoToViewModel, type UserViewModel } from './mappers';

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

      if (response.error || !response.data) {
        throw new Error('Credenciales incorrectas');
      }

      setAccessToken(response.data.accessToken);
      return mapUserDtoToViewModel(response.data.user);
    },
    onSuccess: (user) => {
      queryClient.setQueryData(authKeys.me(), user);
    },
  });
};

export const useSignupMutation = () => {
  return useMutation({
    mutationFn: async (body: {
      companyName: string;
      fullName: string;
      email: string;
      password: string;
      acceptedTerms: boolean;
      captchaToken: string;
    }) => {
      const response = await apiClient.POST('/auth/signup', {
        body,
      });

      if (response.error || !response.data) {
        throw new Error('Error al registrar usuario');
      }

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
    mutationFn: async (email: string) => {
      const response = await apiClient.POST('/auth/forgot-password', {
        body: { email },
      });

      if (response.error || !response.data) {
        throw new Error('Error al solicitar recuperación');
      }

      return response.data;
    },
  });
};

export const useResetPasswordMutation = () => {
  return useMutation({
    mutationFn: async ({ token, password }: { token: string; password: string }) => {
      const response = await apiClient.POST('/auth/reset-password', {
        body: { token, newPassword: password },
      });

      if (response.error || !response.data) {
        throw new Error('Error al restablecer contraseña');
      }

      return response.data;
    },
  });
};

export const useVerifyEmailMutation = () => {
  return useMutation({
    mutationFn: async (token: string) => {
      const response = await apiClient.POST('/auth/verify-email', {
        body: { token },
      });

      if (response.error || !response.data) {
        throw new Error('Error al verificar correo');
      }

      return response.data;
    },
  });
};
