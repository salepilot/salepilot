import { useTranslation } from '@/shared/i18n';
import { Icon, IconButton, Tooltip } from '@/shared/ui';
import type { Step } from './PlatformPreviewParts';

interface PlatformPreviewPlayerBarProps {
  steps: readonly Step[];
  currentStep: number;
  isPlaying: boolean;
  isFinished: boolean;
  onSelectStep: (index: number) => void;
  onToggle: () => void;
}

/** Barra del reproductor: los controles de la demo, fuera del producto simulado. */
export const PlatformPreviewPlayerBar = ({ steps, currentStep, isPlaying, isFinished, onSelectStep, onToggle }: PlatformPreviewPlayerBarProps) => {
  const { t } = useTranslation();
  const stepData = steps.at(currentStep);
  const stepIndicator = t('marketing.flowStepIndicator', { current: currentStep + 1, total: steps.length });
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 shadow-sm">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center" role="group" aria-label={t('marketing.previewStepsLabel')}>
          {steps.map((st, idx) => (
            <Tooltip key={st.id} content={st.badgeText}>
              <button
                type="button"
                aria-label={st.badgeText}
                aria-current={idx === currentStep ? 'step' : undefined}
                onClick={() => onSelectStep(idx)}
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full transition-colors hover:bg-[var(--color-surface-subtle)]"
              >
                <span
                  className={`block h-2.5 rounded-full transition-all duration-300 ${
                    idx === currentStep ? 'w-6 bg-[var(--color-primary)]' : 'w-2.5 bg-[var(--color-border)]'
                  }`}
                />
              </button>
            </Tooltip>
          ))}
        </div>
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">
          {isFinished ? (
            t('marketing.flowSuccessStatus')
          ) : (
            <>
              {stepIndicator}
              {/* eslint-disable-next-line i18next/no-literal-string -- separador tipográfico, no texto */}
              <span aria-hidden="true"> · </span>
              <span>{isPlaying ? stepData?.badgeText : t('marketing.flowPaused')}</span>
            </>
          )}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <span className="hidden text-xs italic text-[var(--color-text-muted)] sm:inline">
          {isPlaying ? t('marketing.previewPlayingHelp') : t('marketing.previewPausedHelp')}
        </span>
        <IconButton
          variant="ghost"
          size="sm"
          onClick={onToggle}
          aria-label={isPlaying ? t('marketing.previewPause') : t('marketing.previewResume')}
          title={isPlaying ? t('marketing.previewPause') : t('marketing.previewResume')}
          tooltipPosition="top"
        >
          <Icon size="sm" name={isPlaying ? 'Pause' : 'Play'} />
        </IconButton>
      </div>
    </div>
  );
};
