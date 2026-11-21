import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import { BrandLogo, Icon } from '@/shared/ui';
import { DEMO_PRODUCT } from './demo.constants';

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

/** Avatar del autor del mensaje. El cliente y el asesor tienen iniciales; el bot y el sistema, su marca. */
export const StepAvatar = ({ sender }: { sender: Sender }) => {
  const { t } = useTranslation();

  if (sender === 'customer') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] text-xs font-bold text-[var(--color-warning-text)] shadow-xs">
        {t('marketing.previewCustomerInitials')}
      </span>
    );
  }
  if (sender === 'advisor') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-light)] text-xs font-bold text-[var(--color-primary)] shadow-xs">
        {t('marketing.previewAdvisorInitials')}
      </span>
    );
  }
  if (sender === 'bot') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary-light)] p-1.5 shadow-xs">
        <BrandLogo variant="mark" className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] text-[var(--color-success-text)] shadow-xs">
      <Icon size="sm" name="Sparkles" />
    </span>
  );
};

/** Indicador de «escribiendo» del cliente o del bot. El asesor escribe en el compositor, no aquí. */
export const TypingBubble = ({ sender }: { sender: 'customer' | 'bot' }) => {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-2.5 py-1 transition-all duration-300 animate-fade-in">
      <StepAvatar sender={sender} />
      <div className="flex min-w-0 items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3.5 py-2 shadow-2xs">
        <span className="truncate text-xs font-semibold text-[var(--color-text)]">
          {sender === 'customer' ? t('marketing.previewCustomerName') : t('marketing.previewBotSender')}
        </span>
        <span className="shrink-0 text-[10px] text-[var(--color-text-muted)]">{t('marketing.flowTyping')}</span>
        <span className="ml-1 inline-flex shrink-0 items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:-0.3s]" />
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce [animation-delay:-0.15s]" />
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] animate-bounce" />
        </span>
      </div>
    </div>
  );
};

/** Aviso central del traspaso: el bot deja de responder y entra una persona. */
export const HandoffNotice = ({ text }: { text: string }) => (
  <div className="flex items-center justify-center gap-2 py-1 text-[10px] font-semibold text-[var(--color-text-muted)]">
    <span className="h-px flex-1 bg-[var(--color-border)]" aria-hidden="true" />
    <Icon size="xs" name="Users" className="shrink-0 text-[var(--color-primary)]" />
    <span className="text-center">{text}</span>
    <span className="h-px flex-1 bg-[var(--color-border)]" aria-hidden="true" />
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
          <p className="text-[10px] text-[var(--color-text-muted)]">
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
        <span className="shrink-0 rounded-md bg-[var(--color-success-bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-success-text)]">
          {t('marketing.previewOrderStatus')}
        </span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[var(--color-text-muted)]">
        <span>{t('marketing.previewOrderTotal')}</span>
        <span className="shrink-0 font-mono text-xs font-extrabold text-[var(--color-text)]">
          {formatCurrencyCOP(DEMO_PRODUCT.priceCop)}
        </span>
      </div>
    </div>
  );
};
