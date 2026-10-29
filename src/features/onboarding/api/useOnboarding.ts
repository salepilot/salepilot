import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { analytics } from '@/shared/analytics';

export interface OnboardingStepItem {
  id: string;
  label: string;
  description?: string;
  why: string;
  estimatedTime: string;
  link: string;
  completed: boolean;
  completedAt?: string | null;
  isAutomatic?: boolean;
}

export interface OnboardingProgressResponse {
  steps: OnboardingStepItem[];
  percentage: number;
  isCompleted: boolean;
}

const STEP_METADATA: Record<string, { why: string; estimatedTime: string; link: string; description: string }> = {
  connect_channel: {
    description: 'Vincula tu número de WhatsApp Business o cuenta de Instagram.',
    why: 'Permite que el bot reciba mensajes de tus clientes potenciales directamente.',
    estimatedTime: '2 min',
    link: '/settings',
  },
  sync_catalog: {
    description: 'Sube tus primeros productos o sincroniza con tu tienda.',
    why: 'El bot necesita conocer tus existencias y precios reales para recomendar y vender.',
    estimatedTime: '3 min',
    link: '/catalog',
  },
  configure_bot: {
    description: 'Define la personalidad, tono de voz y saludo de tu bot.',
    why: 'Asegura que las respuestas coincidan con la identidad de tu marca.',
    estimatedTime: '2 min',
    link: '/bots/config',
  },
  test_simulator: {
    description: 'Haz una prueba en el simulador sin enviar mensajes reales.',
    why: 'Verifica las respuestas y flujos antes de atender clientes en vivo.',
    estimatedTime: '1 min',
    link: '/bots/config',
  },
  invite_team: {
    description: 'Agrega a tus vendedores o asesores para traspasos de chats.',
    why: 'Permite que tu equipo humano tome las conversaciones que requieran atención personalizada.',
    estimatedTime: '1 min',
    link: '/team',
  },
  first_conversation: {
    description: 'Atiende tu primera consulta real o traspaso desde la bandeja.',
    why: 'Confirma que todo el flujo de ventas automatizado funciona de punta a punta.',
    estimatedTime: 'En curso',
    link: '/conversations',
  },
};

export const useOnboarding = () => {
  return useQuery<OnboardingProgressResponse, Error>({
    queryKey: ['onboarding', 'progress'],
    queryFn: async () => {
      const response = await apiClient.GET('/onboarding/progress');
      if (response.error || !response.data) {
        throw new Error('Error al cargar progreso de activación');
      }

      const rawSteps = (response.data.steps || []) as Array<{
        id: string;
        label: string;
        completed: boolean;
        completedAt?: string | null;
      }>;

      const steps: OnboardingStepItem[] = rawSteps.map((step) => {
        const meta = STEP_METADATA[step.id] || {
          description: step.label,
          why: 'Configuración recomendada para tu negocio.',
          estimatedTime: '2 min',
          link: '/',
        };
        return {
          id: step.id,
          label: step.label,
          description: meta.description,
          why: meta.why,
          estimatedTime: meta.estimatedTime,
          link: meta.link,
          completed: Boolean(step.completed),
          completedAt: step.completedAt,
        };
      });

      const completedCount = steps.filter((s) => s.completed).length;
      const percentage = steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;
      const isCompleted = steps.length > 0 && completedCount === steps.length;

      return {
        steps,
        percentage,
        isCompleted,
      };
    },
    staleTime: 60_000,
  });
};

export const useUpdateOnboardingStep = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ stepId, completed }: { stepId: string; completed: boolean }) => {
      const response = await apiClient.PATCH('/onboarding/steps/{id}', {
        params: { path: { id: stepId } },
        body: { completed },
      });

      if (response.error) {
        throw new Error('Error al actualizar paso de activación');
      }

      analytics.track('onboarding_step_completed', {
        stepId,
        completed,
      });

      return response.data;
    },
    onSuccess: (data, variables) => {
      queryClient.setQueryData<OnboardingProgressResponse | undefined>(
        ['onboarding', 'progress'],
        (prev) => {
          if (!prev) return prev;
          const updatedSteps = prev.steps.map((s) =>
            s.id === variables.stepId ? { ...s, completed: variables.completed } : s
          );
          const completedCount = updatedSteps.filter((s) => s.completed).length;
          const isCompleted = completedCount === updatedSteps.length;

          if (isCompleted && !prev.isCompleted) {
            analytics.track('activation_reached');
          }

          return {
            steps: updatedSteps,
            percentage: Math.round((completedCount / updatedSteps.length) * 100),
            isCompleted,
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: ['onboarding', 'progress'] });
    },
  });
};
