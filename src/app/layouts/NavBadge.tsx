import { useTranslation } from '@/shared/i18n';
import type { NavBadgeValue } from './useNavBadges';

const MAX_VISIBLE_COUNT = 99;

type Tone = 'primary' | 'warning' | 'success';

const TONE_CLASSES: Record<Tone, { pill: string; dot: string }> = {
  primary: {
    pill: 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]',
    dot: 'bg-[var(--color-primary)]',
  },
  warning: { pill: 'bg-[var(--color-warning-solid)] text-[var(--color-on-warning-solid)]', dot: 'bg-[var(--color-warning)]' },
  success: { pill: 'bg-[var(--color-success-solid)] text-[var(--color-on-success-solid)]', dot: 'bg-[var(--color-success)]' },
};

interface BadgeView {
  tone: Tone;
  /** Texto corto de la píldora (expandido); `null` si solo se pinta un punto. */
  text: string | null;
  /** Descripción completa para lectores de pantalla y tooltip. */
  label: string;
  /** En el menú colapsado solo se pinta el punto cuando hay algo que atender. */
  showDotWhenCollapsed: boolean;
}

/** Traduce el valor de la insignia a lo que se muestra; `null` si no hay nada que mostrar. */
export const useBadgeView = (badge: NavBadgeValue | undefined): BadgeView | null => {
  const { t } = useTranslation();
  if (!badge) return null;
  const shown = badge.count > MAX_VISIBLE_COUNT ? `${MAX_VISIBLE_COUNT}+` : String(badge.count);

  switch (badge.kind) {
    case 'unread':
      if (badge.count <= 0) return null;
      return { tone: 'primary', text: shown, label: t(badge.count === 1 ? 'layout.badge.unread_one' : 'layout.badge.unread_other', { count: badge.count }), showDotWhenCollapsed: true };
    case 'pending':
      if (badge.count <= 0) return null;
      return { tone: 'primary', text: shown, label: t(badge.count === 1 ? 'layout.badge.pending_one' : 'layout.badge.pending_other', { count: badge.count }), showDotWhenCollapsed: true };
    case 'channels':
      return badge.count > 0
        ? { tone: 'warning', text: shown, label: t('layout.badge.channelsAttention'), showDotWhenCollapsed: true }
        : { tone: 'success', text: null, label: t('layout.badge.channelsOk'), showDotWhenCollapsed: false };
    case 'ai':
      return { tone: 'primary', text: t('layout.badge.ai'), label: t('layout.badge.aiActive'), showDotWhenCollapsed: true };
  }
};

interface NavBadgeProps {
  view: BadgeView;
  collapsed: boolean;
}

/**
 * Expandido: píldora (o punto de estado) alineada a la derecha del enlace.
 * Colapsado: punto sutil en la esquina superior derecha del icono (el contenedor debe ser `relative`).
 */
export const NavBadge = ({ view, collapsed }: NavBadgeProps) => {
  const tone = TONE_CLASSES[view.tone];

  if (collapsed) {
    if (!view.showDotWhenCollapsed) return null;
    return (
      <span
        aria-hidden="true"
        className={`absolute right-1 top-0 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--color-surface)] ${tone.dot}`}
      />
    );
  }

  if (view.text === null) {
    return <span aria-hidden="true" className={`ml-auto h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />;
  }

  return (
    <span
      aria-hidden="true"
      className={`ml-auto inline-flex min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${tone.pill}`}
    >
      {view.text}
    </span>
  );
};
