import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Dialog, EmptyState, ErrorState, Icon, Sheet, Skeleton, useToast } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import type { OpportunityDto } from '../api/opportunity.constants';
import { useMarkOpportunityLost } from '../api/useOpportunityMutations';
import { OpportunityCard } from './OpportunityCard';

interface ConversationOpportunityPanelProps {
  isOpen: boolean;
  onClose: () => void;
  contactName: string;
  opportunity: OpportunityDto | null | undefined;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
}

/** Oportunidad del pipeline de esta conversación, en una hoja lateral: no reduce la ventana del chat. */
export const ConversationOpportunityPanel: React.FC<ConversationOpportunityPanelProps> = ({
  isOpen,
  onClose,
  contactName,
  opportunity,
  isLoading,
  error,
  onRetry,
}) => {
  const { t } = useTranslation();
  const { user } = useRBAC();
  const { showSuccess, showError } = useToast();
  const markLost = useMarkOpportunityLost();
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Solo quien puede escribir en la conversación marca la oportunidad como perdida; `won` no se edita.
  const canMarkLost =
    Boolean(user?.role && can(user.role, 'conversations:write')) &&
    opportunity != null &&
    opportunity.status !== 'won' &&
    opportunity.status !== 'lost';

  const confirmMarkLost = () => {
    if (!opportunity) return;
    setConfirmOpen(false);
    markLost.mutate(
      { id: opportunity.id, conversationId: opportunity.conversationId },
      {
        onSuccess: () => showSuccess(t('opportunity.markLost.success')),
        onError: () => showError(t('opportunity.markLost.error')),
      },
    );
  };

  const body = () => {
    if (isLoading) {
      return (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-xl" />
          ))}
        </div>
      );
    }
    if (error) {
      return <ErrorState error={error} title={t('opportunity.loadError')} message={t('opportunity.loadErrorDesc')} onRetry={onRetry} />;
    }
    if (!opportunity) {
      return <EmptyState headingLevel="h3" title={t('opportunity.notFound')} />;
    }
    return <OpportunityCard opportunity={opportunity} />;
  };

  return (
    <>
      <Sheet isOpen={isOpen} onClose={onClose} position="right" title={t('opportunity.title')}>
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-text-muted)]">{t('opportunity.subtitle', { name: contactName })}</p>
          {body()}
          {canMarkLost && (
            <Button variant="danger" fullWidth onClick={() => setConfirmOpen(true)} className="flex items-center gap-1.5">
              <Icon name="CircleX" size={14} />
              <span>{t('opportunity.markLost.label')}</span>
            </Button>
          )}
        </div>
      </Sheet>

      <Dialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        maxWidth="sm"
        title={t('opportunity.markLost.title')}
        description={t('opportunity.markLost.description')}
        dismissible={false}
      >
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={markLost.isPending}>
            <Icon name="X" size={14} />
            <span>{t('opportunity.markLost.cancel')}</span>
          </Button>
          <Button variant="danger" onClick={confirmMarkLost} isLoading={markLost.isPending}>
            <Icon name="CircleX" size={14} />
            <span>{t('opportunity.markLost.confirm')}</span>
          </Button>
        </div>
      </Dialog>
    </>
  );
};
