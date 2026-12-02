import { Button, Icon, IconButton } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { LabBlock } from '../components/LabBlock';
import { LAB_BUTTON_SIZES, LAB_BUTTON_VARIANTS, LAB_ICONS } from '../uilab.constants';

/** Acciones: botones y botones de solo icono del paquete compartido, con todas sus variantes. */
export const ActionsSection = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="uilab-buttons" title={t('uiLab.buttons.title')}>
      <div className="flex flex-col gap-3">
        {LAB_BUTTON_VARIANTS.map((variant) => (
          <div key={variant} className="flex flex-wrap items-center gap-2">
            <span className="w-24 text-xs text-[var(--color-text-muted)]">{variant}</span>
            {LAB_BUTTON_SIZES.map((size) => (
              <Button key={size} variant={variant} size={size}>
                <Icon name="Save" size="sm" />
                {t('uiLab.buttons.sample', { size })}
              </Button>
            ))}
            <Button variant={variant} disabled isLoading>
              {t('uiLab.buttons.loading')}
            </Button>
          </div>
        ))}
      </div>
    </LabBlock>

    <LabBlock id="uilab-iconbuttons" title={t('uiLab.iconButtons.title')}>
      <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.iconButtons.hint')}</p>
      <div className="flex flex-wrap gap-2">
        {LAB_ICONS.map((name) => (
          <IconButton key={name} aria-label={t('uiLab.iconButtons.label', { name })} variant="outline" icon={<Icon name={name} size="sm" />} />
        ))}
      </div>
    </LabBlock>
  </div>
);
