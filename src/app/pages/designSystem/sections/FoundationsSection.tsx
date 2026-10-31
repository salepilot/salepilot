import React from 'react';
import { Button, Icon, IconButton } from '@/shared/ui';
import { BrandLogo } from '@/shared/ui/atoms/BrandLogo';
import { FacebookBrandIcon, InstagramBrandIcon } from '@/shared/ui/atoms/BrandIcons';
import { useTranslation } from '@/shared/i18n';
import { DS_ICON_ACCESSIBILITY_DEMO, DS_ICON_SIZES_LIST, DS_ICON_VARIANTS_LIST, DS_LAYERS } from '../../designSystemShowcase.constants';
import { DsBlock, DsSample } from '../DsBlock';

const ICON_PANEL = 'flex flex-wrap items-center gap-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4';

/** Base visual: iconografía, regla de etiquetas y marca. Lo que todo lo demás da por hecho. */
export const FoundationsSection: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div className="space-y-6">
      <DsBlock title={t('designSystem.atoms.icons.title')} description={t('designSystem.atoms.icons.description')} layers={[DS_LAYERS.atom]}>
        <DsSample title={t('designSystem.atoms.icons.sizes')}>
          <div className={ICON_PANEL}>
            {DS_ICON_SIZES_LIST.map((item) => (
              <div key={item.size} className="flex flex-col items-center gap-1.5">
                <Icon name="Sparkles" size={item.size} />
                <span className="text-[11px] text-[var(--color-text-muted)]">{item.label}</span>
              </div>
            ))}
          </div>
        </DsSample>
        <DsSample title={t('designSystem.atoms.icons.variants')}>
          <div className={ICON_PANEL}>
            {DS_ICON_VARIANTS_LIST.map((item) => (
              <div key={item.variant} className="flex items-center gap-2">
                <Icon name="Search" variant={item.variant} />
                <span className="text-xs font-medium">{item.label}</span>
              </div>
            ))}
          </div>
        </DsSample>
        <DsSample title={t('designSystem.atoms.icons.accessibleRole')}>
          <div className="flex items-center gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
            <Icon name="Package" size="md" variant="primary" aria-label={DS_ICON_ACCESSIBILITY_DEMO.label} />
            <span className="text-xs text-[var(--color-text-muted)]">{DS_ICON_ACCESSIBILITY_DEMO.description}</span>
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock
        title={t('designSystem.atoms.labelRule.title')}
        description={t('designSystem.atoms.labelRule.description')}
        layers={[DS_LAYERS.atom]}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <DsSample title={t('designSystem.atoms.labelRule.iconOnly')}>
            <div className="flex items-center gap-2">
              <IconButton aria-label={t('designSystem.atoms.labelRule.edit')} title={t('designSystem.atoms.labelRule.edit')} variant="ghost">
                <Icon name="Pencil" />
              </IconButton>
              <IconButton aria-label={t('designSystem.atoms.labelRule.copy')} title={t('designSystem.atoms.labelRule.copy')} variant="ghost">
                <Icon name="Copy" />
              </IconButton>
              <IconButton aria-label={t('designSystem.atoms.labelRule.export')} title={t('designSystem.atoms.labelRule.export')} variant="ghost">
                <Icon name="Download" />
              </IconButton>
            </div>
          </DsSample>
          <DsSample title={t('designSystem.atoms.labelRule.primary')}>
            <Button className="inline-flex items-center gap-2">
              <Icon name="Save" size="sm" />
              {t('designSystem.atoms.labelRule.save')}
            </Button>
          </DsSample>
          <DsSample title={t('designSystem.atoms.labelRule.destructive')} description={t('designSystem.atoms.labelRule.destructiveHint')}>
            <Button variant="danger" className="inline-flex items-center gap-2">
              <Icon name="Trash2" size="sm" />
              {t('designSystem.atoms.labelRule.delete')}
            </Button>
          </DsSample>
        </div>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.brand')} description={t('designSystem.blocks.brandDescription')} layers={[DS_LAYERS.atom]}>
        <DsSample title={t('designSystem.samples.atoms.brandLogo')}>
          <div className="flex flex-wrap items-center gap-6">
            <BrandLogo variant="full" className="h-8 w-auto" alt={t('designSystem.samples.atoms.brandLogoAlt')} />
            <BrandLogo variant="mark" className="h-8 w-8" alt={t('designSystem.samples.atoms.brandMarkAlt')} />
          </div>
        </DsSample>
        <DsSample title={t('designSystem.samples.atoms.brandIcons')}>
          <div className="flex items-center gap-4">
            <InstagramBrandIcon className="h-6 w-6" aria-hidden="true" />
            <FacebookBrandIcon className="h-6 w-6" aria-hidden="true" />
          </div>
        </DsSample>
      </DsBlock>
    </div>
  );
};
