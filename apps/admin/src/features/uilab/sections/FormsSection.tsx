import { useState } from 'react';
import { Button, FormField, Icon, Input } from '@salepilot/ui';
import { useMutation } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { Dialog, ReasonDialog, SELECT_CLASSES, Switch } from '@/shared/ui';
import { LabBlock } from '../components/LabBlock';

type OpenDialog = 'plain' | 'reason' | 'critical' | null;

/** Formularios: campos, selector, interruptor y los diálogos del Control Plane (con y sin motivo de auditoría). */
export const FormsSection = () => {
  const [checked, setChecked] = useState(false);
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = () => setOpen(null);
  // Sin red: la muestra confirma al instante y cierra, como lo haría una acción que el servidor aceptó.
  const mutation = useMutation<string, null>(
    () => Promise.resolve(null),
    () => close(),
  );

  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="uilab-forms" title={t('uiLab.forms.title')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label={t('uiLab.forms.normal')} hint={t('uiLab.forms.hint')}>
            <Input placeholder={t('uiLab.forms.placeholder')} />
          </FormField>
          <FormField label={t('uiLab.forms.error')} error={t('uiLab.forms.errorText')}>
            <Input defaultValue={t('uiLab.forms.errorValue')} error />
          </FormField>
          <FormField label={t('uiLab.forms.withIcon')}>
            <Input startIcon={<Icon name="Search" size="sm" />} placeholder={t('uiLab.forms.search')} />
          </FormField>
          <FormField label={t('uiLab.forms.select')}>
            <select className={SELECT_CLASSES} defaultValue="one">
              <option value="one">{t('uiLab.forms.selectOne')}</option>
              <option value="two">{t('uiLab.forms.selectTwo')}</option>
            </select>
          </FormField>
          <Switch label={t('uiLab.forms.switch')} description={t('uiLab.forms.switchHint')} checked={checked} onChange={setChecked} />
        </div>
      </LabBlock>

      <LabBlock id="uilab-dialogs" title={t('uiLab.dialogs.title')}>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setOpen('plain')}>
            <Icon name="Eye" size="sm" />
            {t('uiLab.dialogs.plainOpen')}
          </Button>
          <Button variant="outline" onClick={() => setOpen('reason')}>
            <Icon name="Pencil" size="sm" />
            {t('uiLab.dialogs.reasonOpen')}
          </Button>
          <Button variant="danger" onClick={() => setOpen('critical')}>
            <Icon name="Ban" size="sm" />
            {t('uiLab.dialogs.criticalOpen')}
          </Button>
        </div>
      </LabBlock>

      <Dialog open={open === 'plain'} onClose={close} title={t('uiLab.dialogs.plainTitle')} description={t('uiLab.dialogs.plainBody')}>
        <Button variant="outline" onClick={close}>
          <Icon name="X" size="sm" />
          {t('uiLab.dialogs.close')}
        </Button>
      </Dialog>
      <ReasonDialog
        open={open === 'reason'}
        onClose={close}
        title={t('uiLab.dialogs.reasonTitle')}
        description={t('uiLab.dialogs.reasonBody')}
        confirmLabel={t('uiLab.dialogs.reasonConfirm')}
        confirmIcon="Check"
        mutation={mutation}
      />
      <ReasonDialog
        open={open === 'critical'}
        onClose={close}
        title={t('uiLab.dialogs.criticalTitle')}
        description={t('uiLab.dialogs.criticalBody')}
        confirmLabel={t('uiLab.dialogs.criticalConfirm')}
        confirmIcon="Ban"
        critical
        mutation={mutation}
      />
    </div>
  );
};
