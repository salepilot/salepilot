import { Dashboard } from '@/features/dashboard';
import { AttentionList } from '@/features/conversations';
import { OnboardingChecklist } from '@/features/onboarding';

/** Compone el panel de inicio con piezas de otras features (esa composición vive en la capa de aplicación). */
export const DashboardRoute = () => <Dashboard onboardingSlot={<OnboardingChecklist compact defaultExpanded={false} />} attentionSlot={<AttentionList />} />;
