import { Icon, useSideTooltip } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { requestDevPanelToggle } from '@/shared/config/devPanel';

interface SidebarDevPanelButtonProps {
  isOpen: boolean;
}

/** Abre el panel de desarrollo del mock desde el menú lateral (solo se monta en `npm run dev`). */
export const SidebarDevPanelButton = ({ isOpen }: SidebarDevPanelButtonProps) => {
  const { t } = useTranslation();
  const label = t('layout.badge.devPanel');
  const { triggerRef, triggerProps, tooltip } = useSideTooltip<HTMLButtonElement>(label, !isOpen);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        onClick={requestDevPanelToggle}
        {...triggerProps}
        className={`flex min-h-11 w-full items-center gap-3 rounded-lg text-sm font-medium text-[var(--color-text-muted)] transition-all duration-300 hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
          isOpen ? 'px-3' : 'justify-center px-0'
        }`}
      >
        <Icon name="Cog" size="md" variant="muted" className="shrink-0" />
        {isOpen && <span className="truncate">{label}</span>}
      </button>
      {tooltip}
    </>
  );
};
