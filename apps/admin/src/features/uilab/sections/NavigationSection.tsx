import { Button, Icon, PageHeader } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { DetailHeader } from '@/shared/ui';
import { LabBlock } from '../components/LabBlock';
import { LAB_SAMPLE_ID } from '../uilab.constants';

/** Encabezados: el de pantalla de índice y el de ficha (retorno a la izquierda del título, acciones a la derecha). */
export const NavigationSection = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="uilab-detail" title={t('uiLab.navigation.detailTitle')}>
      <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.navigation.detailHint')}</p>
      <DetailHeader
        title={t('uiLab.navigation.sampleTitle')}
        subtitle={LAB_SAMPLE_ID}
        backTo="."
        actions={
          <Button size="sm">
            <Icon name="Save" size="sm" />
            {t('uiLab.navigation.sampleAction')}
          </Button>
        }
      />
      <p className="text-xs font-medium text-[var(--color-text-muted)]">{t('uiLab.navigation.detailLoading')}</p>
      <DetailHeader title="" backTo="." isLoading />
    </LabBlock>

    <LabBlock id="uilab-page" title={t('uiLab.navigation.pageTitle')}>
      <PageHeader title={t('uiLab.navigation.sampleTitle')} description={t('uiLab.navigation.sampleSubtitle')} />
    </LabBlock>
  </div>
);
