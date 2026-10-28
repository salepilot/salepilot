import { useSession } from '@/shared/session';
import { useOnboarding } from './useOnboarding';
import { SETUP_GUIDE_ROLES } from './onboarding.constants';

export interface SetupGuideStatus {
  /** Hay pasos pendientes y la persona puede seguirlos. */
  isVisible: boolean;
  done: number;
  total: number;
}

const HIDDEN: SetupGuideStatus = { isVisible: false, done: 0, total: 0 };

/**
 * Estado de la guía de configuración para el panel. El servidor es la fuente de verdad: mientras carga,
 * si falla o si la persona no es owner/admin, no se muestra nada (nunca se inventa progreso).
 */
export const useSetupGuideStatus = (): SetupGuideStatus => {
  const { user } = useSession();
  const canFollow = user !== null && SETUP_GUIDE_ROLES.some((role) => role === user.role);
  const { data } = useOnboarding({ enabled: canFollow });

  if (!canFollow || !data || data.steps.length === 0 || data.isCompleted) return HIDDEN;
  return { isVisible: true, done: data.steps.filter((step) => step.completed).length, total: data.steps.length };
};
