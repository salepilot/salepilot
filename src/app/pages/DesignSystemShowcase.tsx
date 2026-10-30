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
  Input,
  PageShell,
  Select,
  Tabs,
  useToast,
} from '@/shared/ui';
import { useTheme } from '@/shared/theme/ThemeContext';
import { useTranslation } from '@/shared/i18n';
import { DS_SAMPLE, DS_TAB_IDS, DS_TENANT_FONT_OPTIONS } from './designSystemShowcase.constants';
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
            <form onSubmit={handleApplyTenant} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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

        {/* Main Tabs Navigation */}
        <Tabs
          activeTabId={activeTab}
          onChange={setActiveTab}
          items={[
            {
              id: DS_TAB_IDS.atoms,
              label: t('designSystem.tabs.atoms'),
              content: <DesignSystemAtomsTab />,
            },
            {
              id: DS_TAB_IDS.molecules,
              label: t('designSystem.tabs.molecules'),
              content: <DesignSystemMoleculesTab />,
            },
            {
              id: DS_TAB_IDS.commerce,
              label: t('designSystem.tabs.commerce'),
              content: <DesignSystemCommerceTab />,
            },
            {
              id: DS_TAB_IDS.organisms,
              label: t('designSystem.tabs.organisms'),
              content: <DesignSystemOrganismsTab />,
            },
            {
              id: DS_TAB_IDS.inventory,
              label: t('designSystem.tabs.inventory'),
              content: <DesignSystemInventoryTab />,
            },
          ]}
        />
      </div>
    </PageShell>
  );
};
