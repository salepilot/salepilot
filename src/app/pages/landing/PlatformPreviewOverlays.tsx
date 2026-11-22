import { useTranslation } from '@/shared/i18n';
import { Icon } from '@/shared/ui';

interface PlatformPreviewOverlaysProps {
  showSuccessOverlay: boolean;
  showPlayOverlay: boolean;
  onReplay: () => void;
}

/** Superposiciones del reproductor, sobre la conversación: éxito del pedido y repetir la demostración. */
export const PlatformPreviewOverlays = ({ showSuccessOverlay, showPlayOverlay, onReplay }: PlatformPreviewOverlaysProps) => {
  const { t } = useTranslation();
  return (
    <>
      {/* El éxito es decorativo (la transcripción ya lo dice) y solo existe mientras se muestra. */}
      {showSuccessOverlay && (
        <div
          aria-hidden="true"
          className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[var(--color-scrim)] backdrop-blur-xs pointer-events-auto"
        >
          <div className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-success-text)]/40 shadow-2xl">
            <div className="relative flex items-center justify-center h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-[var(--color-success-text)] text-[var(--color-surface)] shadow-xl shadow-[var(--color-success-text)]/30">
              <Icon size="xl" name="Check" className="sm:h-10 sm:w-10 stroke-[3]" />
              <span className="absolute -inset-1 rounded-full border-2 border-[var(--color-success-text)] motion-safe:animate-ping opacity-40" />
            </div>
            <span className="mt-2 text-sm sm:text-base font-extrabold text-[var(--color-success-text)] tracking-wide">
              {t('marketing.previewSuccessTitle')}
            </span>
            <span className="text-xs font-semibold text-[var(--color-text-muted)]">
              {t('marketing.previewChatOrderTitle')}
            </span>
          </div>
        </div>
      )}

        {showPlayOverlay && !showSuccessOverlay && (
          <button
            type="button"
            onClick={onReplay}
            aria-label={t('marketing.previewReplayAria')}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[var(--color-scrim)] backdrop-blur-xs transition-all duration-300 group cursor-pointer"
          >
            <div className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-primary)]/40 shadow-2xl group-hover:scale-105 transition-transform">
              <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[var(--color-primary)] text-[var(--color-primary-contrast)] shadow-lg shadow-[var(--color-primary)]/30 group-hover:bg-[var(--color-primary-hover)] transition-colors">
                <Icon size={28} name="Play" className="sm:h-8 sm:w-8 ml-1 fill-current" />
              </div>
              <span className="mt-2.5 text-xs sm:text-sm font-bold text-[var(--color-text)]">
                {t('marketing.previewReplay')}
              </span>
              <span className="text-xs font-medium text-[var(--color-text-muted)]">
                {t('marketing.previewReplayHint')}
              </span>
            </div>
          </button>
        )}
    </>
  );
};
