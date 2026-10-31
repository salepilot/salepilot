import React, { useState } from 'react';
import { Button, Input, Card, CardHeader, CardTitle, CardDescription, CardContent, FormField, Dialog, Sheet, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { DesignSystemOrganismSamples } from './DesignSystemOrganismSamples';
import { DesignSystemOrganismGuardSample } from './DesignSystemOrganismGuardSample';

export const DesignSystemOrganismsTab: React.FC = () => {
  const { t } = useTranslation();
  const { showSuccess, showError, showWarning, showInfo } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
        <div className="space-y-8 pt-2">
          <Card>
            <CardHeader>
              <CardTitle>{t('designSystem.organisms.title')}</CardTitle>
              <CardDescription>{t('designSystem.organisms.description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-wrap items-center gap-4">
                <Button variant="primary" onClick={() => setDialogOpen(true)}>
                  {t('designSystem.organisms.openDialog')}
                </Button>
                <Button variant="secondary" onClick={() => setSheetOpen(true)}>
                  {t('designSystem.organisms.openSheet')}
                </Button>
              </div>
  
              <div className="space-y-2 pt-4 border-t border-[var(--color-border)]">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.organisms.toastHeading')}</h4>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => showSuccess(t('designSystem.organisms.toastSuccessMessage'), t('designSystem.organisms.toastSuccessTitle'))}
                  >
                    {t('designSystem.organisms.toastSuccessButton')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => showError(t('designSystem.organisms.toastErrorMessage'), t('designSystem.organisms.toastErrorTitle'))}
                  >
                    {t('designSystem.organisms.toastErrorButton')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => showWarning(t('designSystem.organisms.toastWarningMessage'), t('designSystem.organisms.toastWarningTitle'))}
                  >
                    {t('designSystem.organisms.toastWarningButton')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => showInfo(t('designSystem.organisms.toastInfoMessage'), t('designSystem.organisms.toastInfoTitle'))}
                  >
                    {t('designSystem.organisms.toastInfoButton')}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
  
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
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  {t('designSystem.organisms.cancel')}
                </Button>
                <Button variant="primary" onClick={() => setDialogOpen(false)}>
                  {t('designSystem.organisms.accept')}
                </Button>
              </div>
            </div>
          </Dialog>
  
          <Sheet
            isOpen={sheetOpen}
            onClose={() => setSheetOpen(false)}
            title={t('designSystem.organisms.sheetTitle')}
          >
            <div className="space-y-4">
              <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.organisms.sheetBody')}</p>
              <div className="space-y-2">
                <Button fullWidth variant="outline" onClick={() => setSheetOpen(false)}>
                  {t('designSystem.organisms.sheetHistory')}
                </Button>
                <Button fullWidth variant="outline" onClick={() => setSheetOpen(false)}>
                  {t('designSystem.organisms.sheetWhatsApp')}
                </Button>
                <Button fullWidth variant="danger" onClick={() => setSheetOpen(false)}>
                  {t('designSystem.organisms.sheetBlock')}
                </Button>
              </div>
            </div>
          </Sheet>

          <DesignSystemOrganismSamples />

          <DesignSystemOrganismGuardSample />
        </div>
  );
};
