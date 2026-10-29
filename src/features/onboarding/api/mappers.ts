export interface OnboardingStepViewModel {
  id: string;
  label: string;
  completed: boolean;
  completedAt?: Date | null;
}

export interface OnboardingProgressViewModel {
  steps: OnboardingStepViewModel[];
  percentage: number;
  isCompleted: boolean;
}

export function mapOnboardingProgressDtoToViewModel(dto: any): OnboardingProgressViewModel {
  return {
    steps: (dto.steps || []).map((s: any) => ({
      id: s.id,
      label: s.label,
      completed: Boolean(s.completed),
      completedAt: s.completedAt ? new Date(s.completedAt) : null,
    })),
    percentage: dto.percentage ?? 0,
    isCompleted: Boolean(dto.isCompleted),
  };
}
