import React from 'react';
import { Badge, Card } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { OpportunityDto } from '../api/opportunity.constants';
import {
  OPPORTUNITY_INTENT_LABEL,
  OPPORTUNITY_NEXT_ACTION_LABEL,
  OPPORTUNITY_SIGNAL_LABEL,
  OPPORTUNITY_STATUS_LABEL,
  OPPORTUNITY_STATUS_VARIANT,
} from '../api/opportunity.constants';

interface OpportunityCardProps {
  opportunity: OpportunityDto;
}

/** Resumen de la oportunidad: el front refleja los datos que el servidor clasificó. Sin título propio. */
export const OpportunityCard: React.FC<OpportunityCardProps> = ({ opportunity }) => {
  const { t } = useTranslation();

  const rows = [
    { label: t('opportunity.intentLabel'), value: t(OPPORTUNITY_INTENT_LABEL[opportunity.intent]) },
    { label: t('opportunity.signalLabel'), value: t(OPPORTUNITY_SIGNAL_LABEL[opportunity.signal]) },
    { label: t('opportunity.nextActionLabel'), value: t(OPPORTUNITY_NEXT_ACTION_LABEL[opportunity.nextAction]) },
  ];

  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{t('opportunity.statusLabel')}</span>
        <Badge variant={OPPORTUNITY_STATUS_VARIANT[opportunity.status]} size="sm">
          {t(OPPORTUNITY_STATUS_LABEL[opportunity.status])}
        </Badge>
      </div>
      <dl className="space-y-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-2 text-sm">
            <dt className="text-[var(--color-text-muted)]">{row.label}</dt>
            <dd className="text-[var(--color-text)] font-medium text-right">{row.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
};
