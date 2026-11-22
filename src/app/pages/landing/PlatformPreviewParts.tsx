import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import type { ReactNode } from 'react';
import { Icon } from '@/shared/ui';
import { DEMO_PRODUCT } from './demo.constants';

/** Actores de la demo: la persona cliente, el asistente de IA, la asesora (persona) y el sistema (avisos del panel). */
export type Sender = 'customer' | 'bot' | 'advisor' | 'system';

export interface Step {
  id: string;
  sender: Sender;
  /** Aviso de sistema en el hilo (traspaso), sin burbuja ni avatar. */
  notice?: boolean;
  badgeText: string;
  senderName: string;
  message: string;
}

/** Aviso de sistema centrado en el hilo (traspaso, pago): perspectiva del panel del negocio, sin burbuja de autor. */
export const SystemNotice = ({ text, icon = 'Users', children }: { text: string; icon?: 'Users' | 'ShoppingBag'; children?: ReactNode }) => (
  <div className="my-2 space-y-2">
    <div className="flex items-center justify-center gap-2 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
      <span className="h-px flex-1 bg-[var(--color-border)]" aria-hidden="true" />
      <Icon size="xs" name={icon} className="shrink-0 text-[var(--color-primary)]" />
      <span className="text-center">{text}</span>
      <span className="h-px flex-1 bg-[var(--color-border)]" aria-hidden="true" />
    </div>
    {children}
  </div>
);

/** Adjunto de producto del paso «Catálogo recomendado», como una tarjeta del catálogo dentro del chat. */
export const ProductAttachment = () => {
  const { t } = useTranslation();
  return (
    <div className="mt-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-light)] text-[var(--color-primary)]">
          <Icon size="sm" name="Package" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-[var(--color-text)]">{t('marketing.previewProductName')}</p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {t('marketing.previewStockAvailable', { count: DEMO_PRODUCT.stock })}
          </p>
        </div>
        <span className="shrink-0 font-mono text-xs font-extrabold text-[var(--color-primary)]">
          {formatCurrencyCOP(DEMO_PRODUCT.priceCop)}
        </span>
      </div>
    </div>
  );
};

/** Adjunto de pedido del cierre: el mismo flujo conversacional termina en una orden, no en un texto. */
export const OrderAttachment = () => {
  const { t } = useTranslation();
  return (
    <div className="mt-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-surface)] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-bold text-[var(--color-text)]">
          <Icon size="xs" name="ShoppingBag" className="text-[var(--color-primary)]" />
          {t('marketing.previewChatOrderTitle')}
        </span>
        <span className="shrink-0 rounded-md bg-[var(--color-success-bg)] px-1.5 py-0.5 text-xs font-semibold text-[var(--color-success-text)]">
          {t('marketing.previewOrderStatus')}
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
        <span>{t('marketing.previewOrderTotal')}</span>
        <span className="shrink-0 font-mono text-xs font-extrabold text-[var(--color-text)]">
          {formatCurrencyCOP(DEMO_PRODUCT.priceCop)}
        </span>
      </div>
    </div>
  );
};
