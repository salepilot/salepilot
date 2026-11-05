import React from 'react';
import { Badge, Card, Icon, LinkButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { panelPath } from '@/shared/navigation';
import type { StoreSettings } from '../../api/useStoreSettings';
import { isSameAppearance } from '../../model/appearanceForm';

const SWATCH = 'h-6 w-6 rounded-full border border-[var(--color-border)]';

/** Nombres de plantilla del catálogo i18n; el contrato entrega el id y aquí se elige su texto. */
const TEMPLATE_NAME_KEYS: Readonly<Record<string, TranslationKey>> = {
  essential: 'storeSettings.appearanceTemplate.essentialName',
  showcase: 'storeSettings.appearanceTemplate.showcaseName',
  services: 'storeSettings.appearanceTemplate.servicesName',
};

/** Acceso al editor visual desde el resumen de «Mi tienda», con el estado real de la apariencia. */
export const AppearanceAccessCard: React.FC<{ settings: StoreSettings }> = ({ settings }) => {
  const { t } = useTranslation();
  const { appearance, publishedAppearance } = settings;
  const hasUnpublished = !isSameAppearance(appearance, publishedAppearance);
  const templateName = t(TEMPLATE_NAME_KEYS[appearance.templateId] ?? 'storeSettings.appearanceTemplate.essentialName');

  return (
    <Card className="p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
            <Icon name="Palette" size={20} />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[var(--color-text)]">{t('storeSettings.appearanceAccess.title')}</h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceAccess.description')}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-[var(--color-text)]">{templateName}</span>
              <span className="flex items-center gap-1" aria-hidden="true">
                <span className={SWATCH} style={{ backgroundColor: appearance.colors.primary }} />
                {appearance.colors.accent && <span className={SWATCH} style={{ backgroundColor: appearance.colors.accent }} />}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <Badge variant={hasUnpublished ? 'warning' : 'success'}>
            {hasUnpublished
              ? t('storeSettings.appearance.statusBadgePending')
              : t('storeSettings.appearance.statusBadgePublished')}
          </Badge>
          <LinkButton to={panelPath.storeAppearance()} size="sm" variant="primary">
            <Icon name="ArrowRight" size={14} />
            <span>{t('storeSettings.appearanceAccess.open')}</span>
          </LinkButton>
        </div>
      </div>
    </Card>
  );
};
