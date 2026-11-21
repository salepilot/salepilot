import React, { useState } from 'react';
import { useTranslation, formatDateTime } from '@/shared/i18n';
import { isAllowedCheckoutUrl } from '@/shared/entitlements';
import { withRequestId } from '@/shared/api/errors';
import { Button, Dialog, Icon, IconButton, MoneyText, useToast } from '@/shared/ui';
import { useOrderPaymentLink } from '../api/useOrderPaymentLink';
import { EXTERNAL_LINK_REL, EXTERNAL_LINK_TARGET, type ContactOrder } from '../api/contactOrders.constants';

interface ChargeOrderDialogProps {
  isOpen: boolean;
  onClose: () => void;
  order: ContactOrder;
  contactId: string;
  conversationId: string;
}

/**
 * Cobra un pedido desde el chat generando su enlace de pago en la pasarela del negocio. El front nunca
 * captura datos de tarjeta; solo muestra la URL y la deja copiar o abrir. El paso a «pagado» lo refleja
 * el servidor con `Message.orderEvent.payment_changed`, nunca lo confirma este diálogo.
 */
export const ChargeOrderDialog: React.FC<ChargeOrderDialogProps> = ({ isOpen, onClose, order, contactId, conversationId }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();
  const mutation = useOrderPaymentLink();
  const [copied, setCopied] = useState(false);

  // El diálogo se monta de nuevo por pedido (ver ContactOrdersPanel): el estado y la mutación arrancan limpios.
  const link = mutation.data;

  const handleGenerate = () => {
    mutation.mutate({ orderId: order.id, contactId, conversationId });
  };

  const handleCopy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      showSuccess(t('conversations.charge.copied'));
    } catch {
      showError(t('conversations.charge.copyError'));
    }
  };

  const handleOpen = () => {
    if (!link) return;
    if (!isAllowedCheckoutUrl(link.url)) {
      showError(t('conversations.charge.domainError'));
      return;
    }
    window.open(link.url, EXTERNAL_LINK_TARGET, EXTERNAL_LINK_REL);
  };

  const paymentPaid = link?.order.paymentStatus === 'paid';

  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={t('conversations.charge.title', { number: order.orderNumber })} description={t('conversations.charge.description')}>
      <div className="space-y-4 py-2">
        <div className="flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-3">
          <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('conversations.charge.total')}</span>
          <MoneyText amount={order.totalCop} mode="exact" size="lg" className="font-bold" />
        </div>

        {mutation.isError && (
          <div role="alert" className="flex items-center gap-2 rounded-xl bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger-text)]">
            <Icon name="CircleAlert" size={16} className="shrink-0" />
            <span>{withRequestId(t('conversations.charge.error'), mutation.error, t('errors.requestId'))}</span>
          </div>
        )}

        {link ? (
          <div className="space-y-3">
            <p role="status" className={`text-sm font-semibold ${paymentPaid ? 'text-[var(--color-success-text)]' : 'text-[var(--color-text)]'}`}>
              {paymentPaid ? t('conversations.charge.paid') : t('conversations.charge.pending', { expiresAt: formatDateTime(link.expiresAt) })}
            </p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg bg-[var(--color-surface-subtle)] px-3 py-2 text-xs text-[var(--color-text)]" title={link.url}>
                {link.url}
              </code>
              <IconButton
                icon={<Icon name={copied ? 'Check' : 'Copy'} size={16} />}
                variant="outline"
                onClick={() => void handleCopy()}
                aria-label={t('conversations.charge.copy')}
                tooltipPosition="top"
              />
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" size="sm" onClick={onClose}><Icon name="X" size="sm" />
                {t('conversations.charge.close')}
              </Button>
              <Button variant="primary" size="sm" onClick={handleOpen} className="flex items-center gap-1.5">
                <Icon name="ExternalLink" size={14} />
                <span>{t('conversations.charge.open')}</span>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" size="sm" onClick={onClose} disabled={mutation.isPending}><Icon name="X" size="sm" />
              {t('conversations.charge.cancel')}
            </Button>
            <Button variant="primary" size="sm" onClick={handleGenerate} isLoading={mutation.isPending} className="flex items-center gap-1.5">
              <Icon name="HandCoins" size={16} />
              <span>{t('conversations.charge.generate')}</span>
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
};
