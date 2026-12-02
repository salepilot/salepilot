import React from 'react';
import { Avatar } from '../../atoms/Avatar';
import { Icon } from '../../atoms/Icon';
import { useTranslation } from '../../i18n/index';

interface AssistantLauncherProps {
  onClick: () => void;
  isOpen: boolean;
  /** Imagen del asesor que eligió el negocio. Sin ella, el botón es solo un icono de mensaje. */
  avatarUrl?: string | null;
}

const LAUNCHER_BUTTON =
  'inline-flex size-16 items-center justify-center rounded-full text-[var(--color-primary)] [filter:drop-shadow(0_0_1px_var(--color-surface))_drop-shadow(0_0_2px_var(--color-surface))_drop-shadow(0_0_3px_var(--color-surface))_drop-shadow(0_2px_6px_rgb(0_0_0/0.3))] hover:text-[var(--color-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] active:scale-95 motion-safe:transition-transform';
/** Icono de mensaje 20 % más grande que el anterior (48 px). Va como número: una clase `size-*` pierde frente a la del `Icon`. */
const LAUNCHER_ICON_SIZE = 58;

/**
 * Botón flotante que abre y cierra el asesor. Solo icono (acción repetida), sin círculo de relleno: la imagen
 * del asesor si el negocio eligió una, o un globo de mensaje grande; una «X» cuando está abierto.
 */
export const AssistantLauncher: React.FC<AssistantLauncherProps> = ({ onClick, isOpen, avatarUrl }) => {
  const { t } = useTranslation();
  const showImage = Boolean(avatarUrl) && !isOpen;

  return (
    <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-[var(--z-sheet)] animate-bounce-in">
      <button
        type="button"
        onClick={onClick}
        aria-label={isOpen ? t('storefront.assistant.close') : t('storefront.assistant.open')}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className={LAUNCHER_BUTTON}
      >
        {showImage ? (
          <Avatar
            src={avatarUrl}
            size="xl"
            imageFit="cover"
            className="size-16 bg-[var(--color-surface)] shadow-2xl ring-4 ring-[var(--color-surface)]"
          />
        ) : (
          <Icon name={isOpen ? 'X' : 'MessageCircle'} size={LAUNCHER_ICON_SIZE} strokeWidth={2} />
        )}
      </button>
    </div>
  );
};
