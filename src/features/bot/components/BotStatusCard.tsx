import React, { useState } from 'react';
import { Badge, Button, Card, Dialog, ErrorState, Icon, Skeleton, Switch, useToast } from '@/shared/ui';
import { withRequestId } from '@/shared/api';
import { formatRelativeTime, useTranslation } from '@/shared/i18n';
import { useBotStatus, useUpdateBotStatus, type BotRunState } from '../api';

interface BotStatusCardProps {
  /** Quién puede pausar o reanudar; el servidor valida el rol de todos modos. */
  canEdit: boolean;
}

/** Estado del bot (activo o en pausa). Pausar pide confirmación; reanudar es directo. */
export const BotStatusCard: React.FC<BotStatusCardProps> = ({ canEdit }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();
  const status = useBotStatus();
  const update = useUpdateBotStatus();
  const [confirmingPause, setConfirmingPause] = useState(false);

  if (status.isLoading) {
    return (
      <div aria-hidden="true">
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (status.isError || !status.data) {
    return (
      <ErrorState
        title={t('botOverview.run.loadError')}
        message={t('botOverview.run.loadErrorMessage')}
        error={status.error}
        onRetry={() => void status.refetch()}
      />
    );
  }

  const isActive = status.data.status === 'active';

  const change = (next: BotRunState) => {
    update.mutate(next, {
      onSuccess: () => {
        setConfirmingPause(false);
        showSuccess(t(next === 'paused' ? 'botOverview.run.pausedToast' : 'botOverview.run.resumedToast'));
      },
      onError: (error) => showError(withRequestId(t('botOverview.run.updateError'), error, t('errors.requestId'))),
    });
  };

  const handleToggle = () => {
    if (isActive) setConfirmingPause(true);
    else change('active');
  };

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="flex items-center gap-2 font-bold text-base text-[var(--color-text)]">
          <Icon name={isActive ? 'Play' : 'Pause'} size={16} /> {t('botOverview.run.title')}
        </h2>
        <Badge variant={isActive ? 'success' : 'warning'}>
          {isActive ? t('botOverview.run.active') : t('botOverview.run.paused')}
        </Badge>
      </div>
      <p className="text-sm text-[var(--color-text-muted)]" aria-live="polite">
        {isActive ? t('botOverview.run.activeHint') : t('botOverview.run.pausedHint')}
      </p>
      {canEdit ? (
        <Switch
          label={t('botOverview.run.switchLabel')}
          description={t('botOverview.run.updatedAt', { when: formatRelativeTime(status.data.updatedAt) })}
          checked={isActive}
          disabled={update.isPending}
          onChange={handleToggle}
        />
      ) : (
        <p className="text-xs text-[var(--color-text-muted)]">{t('botOverview.run.readOnly')}</p>
      )}

      <Dialog
        isOpen={confirmingPause}
        onClose={() => setConfirmingPause(false)}
        dismissible={false}
        maxWidth="md"
        title={t('botOverview.run.pauseConfirmTitle')}
        description={t('botOverview.run.pauseConfirmMessage')}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <Button variant="secondary" onClick={() => setConfirmingPause(false)} disabled={update.isPending}>
            <Icon name="X" size={16} /> <span>{t('common.cancel')}</span>
          </Button>
          <Button variant="danger" onClick={() => change('paused')} disabled={update.isPending}>
            <Icon name="Pause" size={16} /> <span>{t('botOverview.run.pauseConfirm')}</span>
          </Button>
        </div>
      </Dialog>
    </Card>
  );
};
