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
        <div
          className={`absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/40 dark:bg-black/60 backdrop-blur-xs transition-all duration-500 ${
            showSuccessOverlay ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div
            className={`flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-success-text)]/40 shadow-2xl transition-all duration-500 transform ${
              showSuccessOverlay ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
            }`}
          >
            <div className="relative flex items-center justify-center h-14 w-14 sm:h-16 sm:w-16 rounded-full bg-[var(--color-success-text)] text-[var(--color-surface)] shadow-xl shadow-[var(--color-success-text)]/30">
              <Icon size="xl" name="Check" className="sm:h-10 sm:w-10 stroke-[3]" />
              <span className="absolute -inset-1 rounded-full border-2 border-[var(--color-success-text)] animate-ping opacity-40" />
            </div>
            <span className="mt-2 text-sm sm:text-base font-extrabold text-[var(--color-success-text)] tracking-wide">
              {t('marketing.previewSuccessTitle')}
            </span>
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)]">
              {t('marketing.previewChatOrderTitle')}
            </span>
          </div>
        </div>

        {showPlayOverlay && !showSuccessOverlay && (
          <button
            type="button"
            onClick={onReplay}
            aria-label={t('marketing.previewReplayAria')}
            className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/50 dark:bg-black/70 backdrop-blur-xs transition-all duration-300 group cursor-pointer"
          >
            <div className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-primary)]/40 shadow-2xl group-hover:scale-105 transition-transform">
              <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[var(--color-primary)] text-white shadow-lg shadow-[var(--color-primary)]/30 group-hover:bg-[var(--color-primary-hover)] transition-colors">
                <Icon size={28} name="Play" className="sm:h-8 sm:w-8 ml-1 fill-white" />
              </div>
              <span className="mt-2.5 text-xs sm:text-sm font-bold text-[var(--color-text)]">
                {t('marketing.previewReplay')}
              </span>
              <span className="text-[10px] font-medium text-[var(--color-text-muted)]">
                {t('marketing.previewReplayHint')}
              </span>
            </div>
          </button>
        )}
    </>
  );
};
