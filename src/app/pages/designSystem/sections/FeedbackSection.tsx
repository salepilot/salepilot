import React, { useState } from 'react';
import {
  AlertBanner,
  BackToTopButton,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  FormAlert,
  FormField,
  Icon,
  Input,
  LoadingRegion,
  NoticeBar,
  PaymentCheckoutModal,
  PlanGateModal,
  Sheet,
  Skeleton,
  Spinner,
  SubscriptionStatusChip,
  Tooltip,
  TrialBanner,
  TrialStatus,
  useToast,
} from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { DS_LAYERS, DS_SAMPLE, DS_TRIAL_DETAIL_IDS } from '../../designSystemShowcase.constants';
import { DS_SAMPLE_PAYMENT_PLAN } from '../storeSamples.constants';
import { DsBlock, DsSample } from '../DsBlock';
import { DesignSystemOrganismGuardSample } from '../DesignSystemOrganismGuardSample';

const SAMPLE_DAYS_LEFT = 2;

/** Qué le pasa al sistema y cómo se lo decimos: carga, vacío, error, avisos, diálogos y plan. */
export const FeedbackSection: React.FC = () => {
  const { t } = useTranslation();
  const { showSuccess, showError, showWarning, showInfo } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);

  return (
    <div className="space-y-6">
      <DsBlock title={t('designSystem.blocks.loading')} description={t('designSystem.blocks.loadingDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.atoms.feedback.loaders')}>
          <div className="flex items-center gap-6">
            <Spinner size="sm" />
            <Spinner size="md" />
            <Spinner size="lg" />
            {/* LoadingRegion (packages/ui): UN role="status" con «Cargando» sr-only que envuelve los Skeleton decorativos. */}
            <LoadingRegion className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </LoadingRegion>
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.emptyError')} description={t('designSystem.blocks.emptyErrorDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.molecules.empty')}>
          <EmptyState
            title={t('designSystem.molecules.emptyTitle')}
            description={t('designSystem.molecules.emptyDescription')}
            actionLabel={t('designSystem.molecules.emptyAction')}
            onAction={() => showInfo(t('designSystem.molecules.emptyToast'))}
          />
        </DsSample>
        <DsSample title={t('designSystem.molecules.error')}>
          <ErrorState
            title={t('designSystem.molecules.errorTitle')}
            message={t('designSystem.molecules.errorMessage')}
            requestId={DS_SAMPLE.requestId}
            onRetry={() => showWarning(t('designSystem.molecules.errorRetryToast'))}
          />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.inline')} description={t('designSystem.blocks.inlineDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.molecules.alertBanner')} description={t('designSystem.molecules.alertBannerDescription')}>
          <div className="space-y-3">
            <AlertBanner variant="info" title={t('designSystem.molecules.alertBannerTitle')} description={t('designSystem.molecules.alertBannerText')} />
            <AlertBanner
              variant="warning"
              title={t('designSystem.commerce.alertTitle')}
              description={t('designSystem.commerce.alertDescription')}
              onDismiss={() => showInfo(t('designSystem.commerce.alertClosed'))}
              dismissLabel={t('designSystem.commerce.alertDismiss')}
            >
              <Button size="sm" variant="outline" onClick={() => showInfo(t('designSystem.commerce.alertRefreshed'))}>
                <Icon name="RefreshCw" className="h-3.5 w-3.5" />
                {t('designSystem.commerce.alertRefresh')}
              </Button>
            </AlertBanner>
          </div>
        </DsSample>
        <DsSample title={t('designSystem.molecules.formAlert')} description={t('designSystem.molecules.formAlertDescription')}>
          <div className="space-y-3">
            <FormAlert message={t('designSystem.molecules.formAlertDanger')} />
            <FormAlert variant="warning" message={t('errors.offline')} />
            <FormAlert variant="success" message={t('designSystem.molecules.formAlertSuccess')} />
            <FormAlert variant="info" message={t('designSystem.molecules.formAlertDescription')}>
              <Button size="sm" variant="outline" onClick={() => showInfo(t('designSystem.commerce.alertRefreshed'))}>
                {t('designSystem.molecules.formAlertAction')}
              </Button>
            </FormAlert>
          </div>
        </DsSample>
        <DsSample title={t('designSystem.molecules.noticeBar')} description={t('designSystem.molecules.noticeBarDescription')}>
          <NoticeBar tone="info" icon={<Icon name="Info" size={16} />} message={t('designSystem.molecules.noticeBarTitle')} />
        </DsSample>
        <DsSample title={t('designSystem.molecules.backToTop')} description={t('designSystem.molecules.backToTopDescription')}>
          <BackToTopButton position="static" alwaysVisible />
        </DsSample>
        <DsSample title={t('designSystem.molecules.tooltip')}>
          <Tooltip content={t('designSystem.molecules.tooltipContent')}>
            <Button variant="outline" size="sm">{t('designSystem.molecules.tooltipButton')}</Button>
          </Tooltip>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.organisms.title')} description={t('designSystem.organisms.description')} layers={[DS_LAYERS.organism]}>
        <DsSample title={t('designSystem.organisms.toastHeading')}>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => showSuccess(t('designSystem.organisms.toastSuccessMessage'), t('designSystem.organisms.toastSuccessTitle'))}>
              {t('designSystem.organisms.toastSuccessButton')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => showError(t('designSystem.organisms.toastErrorMessage'), t('designSystem.organisms.toastErrorTitle'))}>
              {t('designSystem.organisms.toastErrorButton')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => showWarning(t('designSystem.organisms.toastWarningMessage'), t('designSystem.organisms.toastWarningTitle'))}>
              {t('designSystem.organisms.toastWarningButton')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => showInfo(t('designSystem.organisms.toastInfoMessage'), t('designSystem.organisms.toastInfoTitle'))}>
              {t('designSystem.organisms.toastInfoButton')}
            </Button>
          </div>
        </DsSample>
        <DsSample title={t('designSystem.blocks.overlays')}>
          <div className="flex flex-wrap items-center gap-4">
            <Button variant="primary" onClick={() => setDialogOpen(true)}>{t('designSystem.organisms.openDialog')}</Button>
            <Button variant="secondary" onClick={() => setSheetOpen(true)}>{t('designSystem.organisms.openSheet')}</Button>
          </div>
        </DsSample>
        <Dialog
          isOpen={dialogOpen}
          onClose={() => setDialogOpen(false)}
          title={t('designSystem.organisms.dialogTitle')}
          description={t('designSystem.organisms.dialogDescription')}
        >
          <div className="space-y-4 py-2">
            <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.organisms.dialogBody')}</p>
            <FormField label={t('designSystem.organisms.dialogFieldLabel')}>
              <Input placeholder={t('designSystem.organisms.dialogFieldPlaceholder')} />
            </FormField>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>{t('designSystem.organisms.cancel')}</Button>
              <Button variant="primary" onClick={() => setDialogOpen(false)}>{t('designSystem.organisms.accept')}</Button>
            </div>
          </div>
        </Dialog>
        <Sheet isOpen={sheetOpen} onClose={() => setSheetOpen(false)} title={t('designSystem.organisms.sheetTitle')}>
          <div className="space-y-4">
            <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.organisms.sheetBody')}</p>
            <div className="space-y-2">
              <Button fullWidth variant="outline" onClick={() => setSheetOpen(false)}>{t('designSystem.organisms.sheetHistory')}</Button>
              <Button fullWidth variant="outline" onClick={() => setSheetOpen(false)}>{t('designSystem.organisms.sheetWhatsApp')}</Button>
              <Button fullWidth variant="danger" onClick={() => setSheetOpen(false)}>{t('designSystem.organisms.sheetBlock')}</Button>
            </div>
          </div>
        </Sheet>
      </DsBlock>

      <DesignSystemOrganismGuardSample />

      <DsBlock title={t('designSystem.organismSamples.trialTitle')} description={t('designSystem.organismSamples.trialDescription')} layers={[DS_LAYERS.molecule, DS_LAYERS.organism]}>
        <DsSample title={t('designSystem.samples.molecules.statusChip')}>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <SubscriptionStatusChip status="trialing" daysRemaining={SAMPLE_DAYS_LEFT} label={t('designSystem.samples.molecules.chipTrialing')} size="expanded" />
            <SubscriptionStatusChip status="active" label={t('designSystem.samples.molecules.chipActive')} size="expanded" />
            <SubscriptionStatusChip status="past_due" label={t('designSystem.samples.molecules.chipPastDue')} size="expanded" />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.organismSamples.trialCard')}>
          <div className="max-w-xs"><TrialStatus detailId={DS_TRIAL_DETAIL_IDS.card} /></div>
        </DsSample>
        <DsSample title={t('designSystem.organismSamples.trialCollapsed')}>
          <div className="w-20"><TrialStatus collapsed detailId={DS_TRIAL_DETAIL_IDS.collapsed} /></div>
        </DsSample>
        <DsSample title={t('designSystem.organismSamples.trialBanner')} description={t('designSystem.organismSamples.trialBannerHint')}>
          <TrialBanner />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.organismSamples.gateTitle')} description={t('designSystem.organismSamples.gateDescription')} layers={[DS_LAYERS.organism]}>
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="primary" onClick={() => setGateOpen(true)}>
            <Icon name="Sparkles" size={16} />
            <span>{t('designSystem.organismSamples.gateOpen')}</span>
          </Button>
          <Button variant="primary" onClick={() => setPaymentOpen(true)}>
            <Icon name="CreditCard" size={16} />
            <span>{t('designSystem.organismSamples.paymentOpen')}</span>
          </Button>
        </div>
        <PlanGateModal isOpen={gateOpen} onClose={() => setGateOpen(false)} featureName={t('designSystem.organismSamples.gateFeature')} />
        <PaymentCheckoutModal isOpen={paymentOpen} onClose={() => setPaymentOpen(false)} targetPlan={DS_SAMPLE_PAYMENT_PLAN} />
      </DsBlock>
    </div>
  );
};
