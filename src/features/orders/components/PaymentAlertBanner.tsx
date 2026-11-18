import React from 'react';
import { AlertBanner, Icon, LinkButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { panelPath } from '@/shared/navigation';
import type { OrderViewModel } from '../api/mappers';

/**
 * Aviso en el detalle del pedido cuando hay dinero por devolver sin resolver (se pagó estando cancelado o se cobró dos veces). Solo
 * lo ven owner y admin, que son quienes pueden actuar; el servidor ya limita la alerta al detalle del panel.
 */
export const PaymentAlertBanner: React.FC<{ order: OrderViewModel }> = ({ order }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  if (!order.paymentAlert || !can(user?.role, 'payments:refund')) return null;

  return (
    <AlertBanner
      variant="danger"
      title={t(`ordersUi.refund.alertTitle.${order.paymentAlert}`)}
      description={t(`ordersUi.refund.alertDescription.${order.paymentAlert}`)}
    >
      <LinkButton to={panelPath.paymentIncidents()} variant="outline" size="sm">
        <Icon name="ShieldAlert" size={14} />
        <span>{t('ordersUi.refund.alertView')}</span>
      </LinkButton>
    </AlertBanner>
  );
};
