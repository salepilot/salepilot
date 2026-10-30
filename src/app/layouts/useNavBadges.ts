import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import type { NavBadgeKind } from './navigation';

/** Resumen que pinta la insignia de cada enlace. El servidor es la fuente de verdad; aquí solo se refleja. */
export interface NavBadgeValue {
  kind: NavBadgeKind;
  /** Número a mostrar (no leídos, pendientes o canales con problemas). */
  count: number;
}

export type NavBadges = Partial<Record<NavBadgeKind, NavBadgeValue>>;

const BADGE_PAGE_SIZE = 50;
const BADGE_STALE_MS = 15_000;
const EMPTY_BADGES_ERROR = 'empty_nav_badges';

/* eslint-disable i18next/no-literal-string -- claves de caché, no son texto visible */
// Las claves cuelgan de las raíces que el canal en tiempo real invalida (`REALTIME_QUERY_ROOTS`),
// así que la insignia se actualiza sola cuando llega un mensaje o un pedido.
const badgeKeys = {
  unread: ['conversations', 'nav-badge'] as const,
  pending: ['orders', 'nav-badge'] as const,
  channels: ['channels', 'nav-badge'] as const,
};

/* eslint-enable i18next/no-literal-string */

interface NavBadgeFlags {
  unread: boolean;
  pending: boolean;
  channels: boolean;
}

/** Solo consulta lo que el menú va a mostrar a esta persona (`flags`), para no pedir datos que no verá. */
export const useNavBadges = (flags: NavBadgeFlags): NavBadges => {
  const unread = useQuery<number, Error>({
    queryKey: badgeKeys.unread,
    queryFn: async () => {
      const { data } = await apiClient.GET('/conversations', { params: { query: { limit: BADGE_PAGE_SIZE } } });
      if (!data) throw new Error(EMPTY_BADGES_ERROR);
      return data.items.reduce((total, conversation) => total + conversation.unreadCount, 0);
    },
    enabled: flags.unread,
    staleTime: BADGE_STALE_MS,
  });

  const pending = useQuery<number, Error>({
    queryKey: badgeKeys.pending,
    queryFn: async () => {
      const { data } = await apiClient.GET('/orders', {
        params: { query: { status: 'pending_confirmation', limit: BADGE_PAGE_SIZE } },
      });
      if (!data) throw new Error(EMPTY_BADGES_ERROR);
      return data.items.length;
    },
    enabled: flags.pending,
    staleTime: BADGE_STALE_MS,
  });

  const channels = useQuery<number, Error>({
    queryKey: badgeKeys.channels,
    queryFn: async () => {
      const { data } = await apiClient.GET('/channels');
      if (!data) throw new Error(EMPTY_BADGES_ERROR);
      return data.items.filter((channel) => channel.status !== 'connected').length;
    },
    enabled: flags.channels,
    staleTime: BADGE_STALE_MS * 4,
  });

  const badges: NavBadges = { ai: { kind: 'ai', count: 0 } };
  if (unread.data) badges.unread = { kind: 'unread', count: unread.data };
  if (pending.data) badges.pending = { kind: 'pending', count: pending.data };
  // Canales sí muestra estado también en 0 (conectado), siempre que ya se conozca.
  if (channels.data !== undefined) badges.channels = { kind: 'channels', count: channels.data };
  return badges;
};
