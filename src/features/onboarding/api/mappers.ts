import type { paths } from '@salepilot/contract';
import { STEP_GUIDES, FALLBACK_STEP_GUIDE } from './onboarding.constants';
import type { TranslationKey } from '@/shared/i18n/types';

type ProgressDto = paths['/onboarding/progress']['get']['responses'][200]['content']['application/json'];

export interface OnboardingStepViewModel {
  id: string;
  label: string;
  completed: boolean;
  completedAt: Date | null;
  link: string;
  description: TranslationKey;
  why: TranslationKey;
}

export interface OnboardingProgressViewModel {
  steps: OnboardingStepViewModel[];
  percentage: number;
  isCompleted: boolean;
}

export const mapOnboardingProgressDtoToViewModel = (dto: ProgressDto): OnboardingProgressViewModel => {
  const steps = dto.steps.map((step) => {
    const guide = STEP_GUIDES[step.id] ?? FALLBACK_STEP_GUIDE;
    return {
      id: step.id,
      label: step.label,
      completed: step.completed,
      completedAt: step.completedAt ? new Date(step.completedAt) : null,
      link: guide.link,
      description: guide.description,
      why: guide.why,
    };
  });
  const done = steps.filter((step) => step.completed).length;
  return {
    steps,
    percentage: steps.length > 0 ? Math.round((done / steps.length) * 100) : 0,
    isCompleted: steps.length > 0 && done === steps.length,
  };
};
