import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Icon, IconButton, LinkButton, Tooltip } from '@/shared/ui';
import { useBackNavigation } from '@/shared/navigation';
import type { TranslationKey } from '@/shared/i18n/types';
import { resolveBackOrigin, type BackOrigin } from '../api/conversations.constants';

const BACK_LABEL: Record<BackOrigin, TranslationKey> = {
  conversations: 'conversations.detail.backAria',
  order: 'conversations.detail.backToOrder',
  orders: 'conversations.detail.backToOrders',
  contact: 'conversations.detail.backToContact',
  contacts: 'conversations.detail.backToContacts',
  other: 'common.back',
};

interface ChatActionRailProps {
  /** La lista con los filtros con que se llegó: «Volver» siempre va ahí, no a la pantalla anterior. */
  listHref: string;
  /** Dirección de la conversación anterior o siguiente de la lista (reemplaza la entrada del historial); `null` si no hay. */
  previousHref: string | null;
  nextHref: string | null;
  /** La conversación consta en la lista cargada: solo entonces tienen sentido anterior y siguiente. */
  showNeighbors: boolean;
  /** Detalle real del contacto (Contactos): etiquetas, pedidos y datos completos. */
  contactHref: string;
  /** Abre los pedidos del cliente; ausente si la persona no puede ver pedidos (el botón no se muestra). */
  onOpenOrders?: () => void;
  /** Cantidad de pedidos del cliente; `null` mientras carga o si no se pudo leer. */
  ordersCount?: number | null;
  /** Abre la oportunidad del pipeline; ausente si la función no está en el plan (el botón no se muestra). */
  onOpenOpportunity?: () => void;
  canRelease: boolean;
  canClose: boolean;
  onRelease: () => void;
  onClose: () => void;
  isReleasing: boolean;
  isClosing: boolean;
}

/**
 * Barra de acciones del chat, solo con iconos (estilo WhatsApp Web): a la izquierda desde `md` y en
 * fila sobre la cabecera en móvil. Cerrar es una acción crítica: abre siempre la confirmación.
 */
export const ChatActionRail: React.FC<ChatActionRailProps> = ({
  listHref,
  previousHref,
  nextHref,
  showNeighbors,
  contactHref,
  onOpenOrders,
  ordersCount = null,
  onOpenOpportunity,
  canRelease,
  canClose,
  onRelease,
  onClose,
  isReleasing,
  isClosing,
}) => {
  const { t } = useTranslation();
  const { goBack, previous } = useBackNavigation();
  // Se llegó desde pedidos, un contacto u otra pantalla: «Volver» regresa allí por el historial.
  // Los chats vecinos se abren con `replace`, así que el origen no se pierde al recorrerlos.
  const origin = resolveBackOrigin(previous?.pathname);
  const backLabel = t(BACK_LABEL[origin]);

  const neighbor = (href: string | null, label: string, icon: 'ChevronUp' | 'ChevronDown') =>
    href ? (
      <Tooltip content={label} position="right">
        <LinkButton to={href} replace variant="ghost" size="md" aria-label={label}>
          <Icon name={icon} size={20} />
        </LinkButton>
      </Tooltip>
    ) : (
      <IconButton icon={<Icon name={icon} size={20} />} variant="ghost" disabled aria-label={label} tooltipPosition="right" />
    );

  return (
    <nav
      aria-label={t('conversations.rail.label')}
      className="flex shrink-0 items-center gap-px bg-[var(--color-surface)] p-1 sm:gap-1 sm:p-1.5 md:w-14 md:flex-col md:py-3"
    >
      {origin === 'conversations' ? (
        <Tooltip content={backLabel} position="right">
          <LinkButton to={listHref} variant="ghost" size="md" aria-label={backLabel}>
            <Icon name="ArrowLeft" size={20} />
          </LinkButton>
        </Tooltip>
      ) : (
        <IconButton
          icon={<Icon name="ArrowLeft" size={20} />}
          variant="ghost"
          onClick={() => goBack(listHref)}
          aria-label={backLabel}
          tooltipPosition="right"
        />
      )}
      {showNeighbors && (
        <>
          {neighbor(previousHref, t('conversations.detail.previous'), 'ChevronUp')}
          {neighbor(nextHref, t('conversations.detail.next'), 'ChevronDown')}
        </>
      )}
      <Tooltip content={t('conversations.detail.viewContact')} position="right">
        <LinkButton to={contactHref} variant="ghost" size="md" aria-label={t('conversations.detail.viewContact')}>
          <Icon name="UserRound" size={20} />
        </LinkButton>
      </Tooltip>
      {onOpenOrders && (
        <div className="relative">
          <IconButton
            icon={<Icon name="ShoppingBag" size={20} />}
            variant="ghost"
            onClick={onOpenOrders}
            aria-haspopup="dialog"
            aria-label={ordersCount ? t('conversations.orders.openRailCount', { count: ordersCount }) : t('conversations.orders.openRail')}
            tooltipPosition="right"
          />
          {ordersCount ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-[var(--color-primary)] px-1 text-center text-[11px] font-bold leading-5 text-[var(--color-primary-contrast)]"
            >
              {ordersCount}
            </span>
          ) : null}
        </div>
      )}
      {onOpenOpportunity && (
        <Tooltip content={t('opportunity.title')} position="right">
          <IconButton
            icon={<Icon name="Target" size={20} />}
            variant="ghost"
            onClick={onOpenOpportunity}
            aria-haspopup="dialog"
            aria-label={t('opportunity.title')}
            tooltipPosition="right"
          />
        </Tooltip>
      )}

      <div className="ml-auto flex items-center gap-px sm:gap-1 md:ml-0 md:mt-auto md:flex-col">
        {canRelease && (
          <IconButton
            icon={<Icon name="UserMinus" size={20} />}
            variant="ghost"
            onClick={onRelease}
            isLoading={isReleasing}
            data-write
            aria-label={t('conversations.handoff.release')}
            tooltipPosition="right"
          />
        )}
        {canClose && (
          <IconButton
            icon={<Icon name="CircleCheck" size={20} />}
            variant="ghost"
            onClick={onClose}
            isLoading={isClosing}
            aria-haspopup="dialog"
            className="text-[var(--color-danger-text)]"
            aria-label={t('conversations.actions.closeTitle')}
            tooltipPosition="right"
          />
        )}
      </div>
    </nav>
  );
};
