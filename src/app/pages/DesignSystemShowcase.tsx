import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import React, { useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  Icon,
  IconButton,
  Input,
  PageShell,
  Select,
  SegmentedControl,
  Tabs,
  useToast,
} from '@/shared/ui';
import { useTheme } from '@/shared/theme/ThemeContext';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { DS_LAB_STATE, DS_PREVIEW_FULL, DS_PREVIEW_PARAMS, DS_PREVIEW_WIDTHS, DS_SAMPLE, DS_TAB_IDS, DS_TENANT_FONT_OPTIONS } from './designSystemShowcase.constants';
import { DesignSystemAtomsTab } from './designSystem/DesignSystemAtomsTab';
import { DesignSystemMoleculesTab } from './designSystem/DesignSystemMoleculesTab';
import { DesignSystemCommerceTab } from './designSystem/DesignSystemCommerceTab';
import { DesignSystemInventoryTab } from './designSystem/DesignSystemInventoryTab';
import { DesignSystemOrganismsTab } from './designSystem/DesignSystemOrganismsTab';

export const DesignSystemShowcase: React.FC = () => {
  const { t } = useTranslation();
  const { themeMode, setThemeMode, primaryColor, setPrimaryColor, logo, setLogo, typography, setTypography } = useTheme();
  const { showSuccess } = useToast();

  const [activeTab, setActiveTab] = useState<string>(DS_TAB_IDS.atoms);
  // Banco de pruebas: el ancho se emula con un iframe porque los breakpoints responden al ancho de la ventana, no del contenedor.
  const [previewWidth, setPreviewWidth] = useState<string>(DS_PREVIEW_FULL);
  const [forceDisabled, setForceDisabled] = useState(false);
  const isFramed = previewWidth !== DS_PREVIEW_FULL;
  const previewSrc = `${panelPath.designSystemPreview()}?${new URLSearchParams({
    [DS_PREVIEW_PARAMS.tab]: activeTab,
    [DS_PREVIEW_PARAMS.disabled]: String(forceDisabled),
  }).toString()}`;
  const widthOptions = [
    { value: DS_PREVIEW_FULL, label: t('designSystem.lab.widthFull') },
    ...DS_PREVIEW_WIDTHS.map((width) => ({ value: String(width), label: t('designSystem.lab.widthPx', { width }) })),
  ];
  const stateOptions = [
    { value: DS_LAB_STATE.normal, label: t('designSystem.lab.stateNormal') },
    { value: DS_LAB_STATE.disabled, label: t('designSystem.lab.stateDisabled') },
  ];
  const resetLab = () => {
    setPreviewWidth(DS_PREVIEW_FULL);
    setForceDisabled(false);
  };
  const tabBody = (content: React.ReactNode) => (isFramed ? null : <fieldset disabled={forceDisabled} className="contents">{content}</fieldset>);

  const [tenantHexInput, setTenantHexInput] = useState(primaryColor);
  const [tenantLogoInput, setTenantLogoInput] = useState(logo || '');
  const [tenantFontInput, setTenantFontInput] = useState(typography);

  const handleApplyTenant = (e: React.FormEvent) => {
    e.preventDefault();
    setPrimaryColor(tenantHexInput);
    setLogo(tenantLogoInput || null);
    setTypography(tenantFontInput);
    showSuccess(t('designSystem.tenant.appliedMessage'), t('designSystem.tenant.appliedTitle'));
  };

  return (
    <PageShell
      title={t('designSystem.page.title')}
      description={t('designSystem.page.description')}
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant={themeMode === 'light' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setThemeMode('light')}
            aria-label={t('designSystem.page.themeLight')}
          >
            <Icon name="Sun" className="w-4 h-4 mr-1" />
            {t('designSystem.page.themeLight')}
          </Button>
          <Button
            variant={themeMode === 'dark' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setThemeMode('dark')}
            aria-label={t('designSystem.page.themeDark')}
          >
            <Icon name="Moon" className="w-4 h-4 mr-1" />
            {t('designSystem.page.themeDark')}
          </Button>
          <Button
            variant={themeMode === 'auto' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setThemeMode('auto')}
            aria-label={t('designSystem.page.themeSystem')}
          >
            <Icon name="Monitor" className="w-4 h-4 mr-1" />
            {t('designSystem.page.themeSystem')}
          </Button>
        </div>
      }
    >
      <div className="space-y-8">
        {/* Tenant Customization Live Sandbox */}
        <Card className="border-[var(--color-primary)]/30 bg-[var(--color-primary-light)]/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Icon name="Palette" className="w-5 h-5 text-[var(--color-primary)]" />
              <span>{t('designSystem.tenant.title')}</span>
            </CardTitle>
            <CardDescription>{t('designSystem.tenant.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleApplyTenant} className={RESPONSIVE_GRID.form}>
              <FormField label={t('designSystem.tenant.colorLabel')}>
                <Input
                  value={tenantHexInput}
                  onChange={(e) => setTenantHexInput(e.target.value)}
                  placeholder={DS_SAMPLE.hexPlaceholder}
                />
              </FormField>

              <FormField label={t('designSystem.tenant.logoLabel')}>
                <Input
                  value={tenantLogoInput}
                  onChange={(e) => setTenantLogoInput(e.target.value)}
                  placeholder={DS_SAMPLE.logoPlaceholder}
                />
              </FormField>

              <FormField label={t('designSystem.tenant.typographyLabel')}>
                <Select
                  value={tenantFontInput}
                  onChange={(e) => setTenantFontInput(e.target.value)}
                  options={DS_TENANT_FONT_OPTIONS}
                />
              </FormField>

              <div className="sm:col-span-3 flex justify-end">
                <Button type="submit" variant="primary" size="md">
                  <Icon name="Sparkles" className="w-4 h-4 mr-1.5" />
                  {t('designSystem.tenant.apply')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Icon name="SlidersHorizontal" className="w-5 h-5 text-[var(--color-primary)]" />
              <span>{t('designSystem.lab.title')}</span>
            </CardTitle>
            <CardDescription>{t('designSystem.lab.description')}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-4">
            <SegmentedControl options={widthOptions} value={previewWidth} onChange={setPreviewWidth} label={t('designSystem.lab.widthLabel')} semantics="pressed" />
            <SegmentedControl
              options={stateOptions}
              value={forceDisabled ? DS_LAB_STATE.disabled : DS_LAB_STATE.normal}
              onChange={(value) => setForceDisabled(value === DS_LAB_STATE.disabled)}
              label={t('designSystem.lab.stateLabel')}
              semantics="pressed"
            />
            <IconButton aria-label={t('designSystem.lab.reset')} variant="outline" icon={<Icon name="RotateCcw" size={16} />} onClick={resetLab} />
          </CardContent>
        </Card>

        {/* Main Tabs Navigation */}
        <Tabs
          activeTabId={activeTab}
          onChange={setActiveTab}
          items={[
            {
              id: DS_TAB_IDS.atoms,
              label: t('designSystem.tabs.atoms'),
              content: tabBody(<DesignSystemAtomsTab />),
            },
            {
              id: DS_TAB_IDS.molecules,
              label: t('designSystem.tabs.molecules'),
              content: tabBody(<DesignSystemMoleculesTab />),
            },
            {
              id: DS_TAB_IDS.commerce,
              label: t('designSystem.tabs.commerce'),
              content: tabBody(<DesignSystemCommerceTab />),
            },
            {
              id: DS_TAB_IDS.organisms,
              label: t('designSystem.tabs.organisms'),
              content: tabBody(<DesignSystemOrganismsTab />),
            },
            {
              id: DS_TAB_IDS.inventory,
              label: t('designSystem.tabs.inventory'),
              content: tabBody(<DesignSystemInventoryTab />),
            },
          ]}
        />

        {isFramed && (
          <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2">
            <iframe
              title={t('designSystem.lab.frameTitle', { width: previewWidth })}
              src={previewSrc}
              width={Number(previewWidth)}
              className="mx-auto block h-[70vh] max-w-none rounded-lg border-0 bg-[var(--color-background)]"
            />
          </div>
        )}
      </div>
    </PageShell>
  );
};
