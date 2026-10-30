import React, { useState } from 'react';
import {
  Button,
  IconButton,
  Icon,
  Input,
  Textarea,
  Select,
  Checkbox,
  Switch,
  Badge,
  Avatar,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Skeleton,
  Spinner,
  FormField,
  Tooltip,
  EmptyState,
  ErrorState,
  Pagination,
  Tabs,
  Dialog,
  Sheet,
  PageShell,
  AlertBanner,
  useToast,
} from '../../shared/ui';
import {
  Price,
  AvailabilityBadge,
  ProductImage,
  FilterChip,
  StoreLogo,
} from '../../shared/ui/commerce/atoms';
import {
  PriceBlock,
  QuantityStepper,
  AddToCartButton,
  Breadcrumbs,
  CartIndicator,
  OptionCardGroup,
  SearchEmptyState,
  CategoryCard,
  PolicyHighlight,
  ProductSpecifications,
} from '../../shared/ui/commerce/molecules';
import { CheckoutSummary } from '../../shared/ui/commerce/organisms/CheckoutSummary';
import { OrderSummary } from '../../shared/ui/commerce/organisms/OrderSummary';
import { MiniCartDrawer } from '../../shared/ui/commerce/organisms/MiniCartDrawer';
import { StoreUnavailableState } from '../../shared/ui/commerce/organisms/StoreUnavailableState';
import { ResultStates } from '../../shared/ui/commerce/organisms/ResultStates';
import { CatalogListingLayout } from '../../shared/ui/commerce/templates/CatalogListingLayout';
import { useTheme } from '../../shared/theme/ThemeContext';
import { StoreThemeProvider } from '../../shared/theme/StoreThemeProvider';
import { useTranslation } from '../../shared/i18n';
import { mapToMoney } from '../../shared/commerce/mappers';
import {
  Check,
  Search,
  Bell,
  Heart,
  Sun,
  Moon,
  Monitor,
  Palette,
  Sparkles,
  Package,
  RefreshCw,
  Ruler,
  Smartphone,
  Tablet,
  Laptop,
  Layers,
  Sliders,
  Maximize2,
} from 'lucide-react';
import {
  DS_COMPONENTS,
  DS_COMPONENT_TITLES,
  DS_TAB_IDS,
  DS_AVATAR_NAMES,
  DS_CATEGORY_NAMES,
  DS_OPTION_GROUP_NAME,
  DS_TENANT_FONT_OPTIONS,
  DS_SELECT_OPTIONS,
  DS_SPEC_ROWS,
  DS_DELIVERY_OPTIONS,
  DS_CHECKOUT_CART,
  DS_ORDER_ITEMS,
  DS_ORDER_ADDRESS,
  DS_MINI_CART_ITEM,
  DS_BREADCRUMBS,
  DS_SAMPLE,
  DS_ICON_ACCESSIBILITY_DEMO,
  DS_ICON_SIZES_LIST,
  DS_ICON_VARIANTS_LIST,
  DS_FLUID_TOKENS,
  DS_SEMANTIC_STACK_TOKENS,
  DS_SIMULATOR_PRESETS,
  DS_SPACING_STRINGS,
  DS_STACK_SIZES,
  type StackDemoSize,
} from './designSystemShowcase.constants';

type AllowedShowcaseTypography = 'system' | 'inter' | 'roboto' | 'poppins';

const toAllowedTypography = (value: string): AllowedShowcaseTypography => {
  switch (value) {
    case 'inter':
      return 'inter';
    case 'roboto':
      return 'roboto';
    case 'poppins':
      return 'poppins';
    default:
      return 'system';
  }
};

const CHECKOUT_DEMO_STATE = {
  cart: 'cart',
  pending: 'pending',
  server: 'server',
} as const;

const SORT_DEMO = 'popular';

type CheckoutDemoState = (typeof CHECKOUT_DEMO_STATE)[keyof typeof CHECKOUT_DEMO_STATE];

export const DesignSystemShowcase: React.FC = () => {
  const { t } = useTranslation();
  const { themeMode, setThemeMode, primaryColor, setPrimaryColor, logo, setLogo, typography, setTypography } = useTheme();
  const { showSuccess, showError, showWarning, showInfo } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(DS_TAB_IDS.atoms);
  const [currentPage, setCurrentPage] = useState(1);
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState('');
  const [switchChecked, setSwitchChecked] = useState(true);
  const [checkboxChecked, setCheckboxChecked] = useState(true);

  const [commerceQuantity, setCommerceQuantity] = useState(1);
  const [commerceOption, setCommerceOption] = useState('');
  const [commerceCartCount, setCommerceCartCount] = useState(2);
  const [checkoutDemoState, setCheckoutDemoState] = useState<CheckoutDemoState>(CHECKOUT_DEMO_STATE.cart);
  const [miniCartDemoOpen, setMiniCartDemoOpen] = useState(false);
  const [simulatedPresetIndex, setSimulatedPresetIndex] = useState(0);
  const [selectedStackDemo, setSelectedStackDemo] = useState<StackDemoSize>(DS_STACK_SIZES[2]);

  const checkoutDemoShipping = checkoutDemoState === CHECKOUT_DEMO_STATE.cart ? null : 12000;
  const checkoutDemoTotal = checkoutDemoState === CHECKOUT_DEMO_STATE.server ? 9002000 : null;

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
            <Sun className="w-4 h-4 mr-1" />
            {t('designSystem.page.themeLight')}
          </Button>
          <Button
            variant={themeMode === 'dark' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setThemeMode('dark')}
            aria-label={t('designSystem.page.themeDark')}
          >
            <Moon className="w-4 h-4 mr-1" />
            {t('designSystem.page.themeDark')}
          </Button>
          <Button
            variant={themeMode === 'auto' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setThemeMode('auto')}
            aria-label={t('designSystem.page.themeSystem')}
          >
            <Monitor className="w-4 h-4 mr-1" />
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
              <Palette className="w-5 h-5 text-[var(--color-primary)]" />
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
                  <Sparkles className="w-4 h-4 mr-1.5" />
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
              content: (
                <div className="space-y-8 pt-2">
                  {/* Buttons Section */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('designSystem.atoms.buttons.title')}</CardTitle>
                      <CardDescription>{t('designSystem.atoms.buttons.description')}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.buttons.variants')}</h4>
                        <div className="flex flex-wrap items-center gap-3">
                          <Button variant="primary">{t('designSystem.atoms.buttons.primary')}</Button>
                          <Button variant="secondary">{t('designSystem.atoms.buttons.secondary')}</Button>
                          <Button variant="outline">{t('designSystem.atoms.buttons.outline')}</Button>
                          <Button variant="ghost">{t('designSystem.atoms.buttons.ghost')}</Button>
                          <Button variant="danger">{t('designSystem.atoms.buttons.danger')}</Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.buttons.states')}</h4>
                        <div className="flex flex-wrap items-center gap-3">
                          <Button size="sm">{t('designSystem.atoms.buttons.small')}</Button>
                          <Button size="md">{t('designSystem.atoms.buttons.medium')}</Button>
                          <Button size="lg">{t('designSystem.atoms.buttons.large')}</Button>
                          <Button isLoading>{t('designSystem.atoms.buttons.loading')}</Button>
                          <Button disabled>{t('designSystem.atoms.buttons.disabled')}</Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.buttons.iconButtons')}</h4>
                        <div className="flex flex-wrap items-center gap-3">
                          <IconButton aria-label={t('designSystem.atoms.buttons.search')} variant="primary">
                            <Search className="w-5 h-5" />
                          </IconButton>
                          <IconButton aria-label={t('designSystem.atoms.buttons.notifications')} variant="secondary">
                            <Bell className="w-5 h-5" />
                          </IconButton>
                          <IconButton aria-label={t('designSystem.atoms.buttons.favorite')} variant="outline">
                            <Heart className="w-5 h-5" />
                          </IconButton>
                          <IconButton aria-label={t('designSystem.atoms.buttons.save')} variant="ghost">
                            <Check className="w-5 h-5" />
                          </IconButton>
                          <IconButton aria-label={t('designSystem.atoms.buttons.loadingAction')} isLoading variant="primary" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Functional Iconography (Icon Atom) Section */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('designSystem.atoms.icons.title')}</CardTitle>
                      <CardDescription>{t('designSystem.atoms.icons.description')}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                          {t('designSystem.atoms.icons.sizes')}
                        </h4>
                        <div className="flex flex-wrap items-center gap-6 p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                          {DS_ICON_SIZES_LIST.map((item) => (
                            <div key={item.size} className="flex flex-col items-center gap-1.5">
                              <Icon icon={Sparkles} size={item.size} />
                              <span className="text-[11px] text-[var(--color-text-muted)]">{item.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                          {t('designSystem.atoms.icons.variants')}
                        </h4>
                        <div className="flex flex-wrap items-center gap-6 p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                          {DS_ICON_VARIANTS_LIST.map((item) => (
                            <div key={item.variant} className="flex items-center gap-2">
                              <Icon icon={Search} variant={item.variant} />
                              <span className="text-xs font-medium">{item.label}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                          {t('designSystem.atoms.icons.accessibleRole')}
                        </h4>
                        <div className="flex items-center gap-4 p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                          <Icon icon={Package} size="md" variant="primary" aria-label={DS_ICON_ACCESSIBILITY_DEMO.label} />
                          <span className="text-xs text-[var(--color-text-muted)]">
                            {DS_ICON_ACCESSIBILITY_DEMO.description}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Inputs Section */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('designSystem.atoms.forms.title')}</CardTitle>
                      <CardDescription>{t('designSystem.atoms.forms.description')}</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <FormField
                        label={t('designSystem.atoms.forms.inputLabel')}
                        hint={t('designSystem.atoms.forms.inputHint')}
                      >
                        <Input
                          value={inputValue}
                          onChange={(e) => setInputValue(e.target.value)}
                          placeholder={t('designSystem.atoms.forms.inputPlaceholder')}
                        />
                      </FormField>

                      <FormField label={t('designSystem.atoms.forms.inputErrorLabel')} error={inputError || undefined}>
                        <Input
                          startIcon={<Search className="w-5 h-5" />}
                          placeholder={t('designSystem.atoms.forms.inputErrorPlaceholder')}
                          onChange={(e) => setInputError(e.target.value ? '' : t('designSystem.atoms.forms.requiredError'))}
                        />
                      </FormField>

                      <FormField label={t('designSystem.atoms.forms.selectLabel')}>
                        <Select options={DS_SELECT_OPTIONS} />
                      </FormField>

                      <FormField label={t('designSystem.atoms.forms.textareaLabel')}>
                        <Textarea placeholder={t('designSystem.atoms.forms.textareaPlaceholder')} rows={3} />
                      </FormField>

                      <div className="space-y-3">
                        <Checkbox
                          label={t('designSystem.atoms.forms.checkboxLabel')}
                          description={t('designSystem.atoms.forms.checkboxDescription')}
                          checked={checkboxChecked}
                          onChange={(e) => setCheckboxChecked(e.target.checked)}
                        />
                        <Checkbox label={t('designSystem.atoms.forms.checkboxDisabled')} disabled checked />
                      </div>

                      <div className="space-y-3">
                        <Switch
                          label={t('designSystem.atoms.forms.switchLabel')}
                          description={t('designSystem.atoms.forms.switchDescription')}
                          checked={switchChecked}
                          onChange={(e) => setSwitchChecked(e.target.checked)}
                        />
                        <Switch label={t('designSystem.atoms.forms.switchDisabled')} disabled />
                      </div>
                    </CardContent>
                  </Card>

                  {/* Badges, Avatars & Feedback Atoms */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('designSystem.atoms.feedback.title')}</CardTitle>
                      <CardDescription>{t('designSystem.atoms.feedback.description')}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.feedback.badges')}</h4>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary">{t('designSystem.atoms.feedback.badgePrimary')}</Badge>
                          <Badge variant="success">{t('designSystem.atoms.feedback.badgeSuccess')}</Badge>
                          <Badge variant="warning">{t('designSystem.atoms.feedback.badgeWarning')}</Badge>
                          <Badge variant="danger">{t('designSystem.atoms.feedback.badgeDanger')}</Badge>
                          <Badge variant="info">{t('designSystem.atoms.feedback.badgeInfo')}</Badge>
                          <Badge variant="neutral">{t('designSystem.atoms.feedback.badgeNeutral')}</Badge>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.feedback.avatars')}</h4>
                        <div className="flex items-center gap-3">
                          <Avatar name={DS_AVATAR_NAMES[0]} size="sm" />
                          <Avatar name={DS_AVATAR_NAMES[1]} size="md" />
                          <Avatar name={DS_AVATAR_NAMES[2]} size="lg" />
                          <Avatar name={DS_AVATAR_NAMES[3]} size="xl" />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.feedback.loaders')}</h4>
                        <div className="flex items-center gap-6">
                          <Spinner size="sm" />
                          <Spinner size="md" />
                          <Spinner size="lg" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-4 w-1/2" />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ),
            },
            {
              id: DS_TAB_IDS.molecules,
              label: t('designSystem.tabs.molecules'),
              content: (
                <div className="space-y-8 pt-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('designSystem.molecules.title')}</CardTitle>
                      <CardDescription>{t('designSystem.molecules.description')}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.tooltip')}</h4>
                        <div className="flex items-center gap-4">
                          <Tooltip content={t('designSystem.molecules.tooltipContent')}>
                            <Button variant="outline" size="sm">{t('designSystem.molecules.tooltipButton')}</Button>
                          </Tooltip>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.empty')}</h4>
                        <EmptyState
                          title={t('designSystem.molecules.emptyTitle')}
                          description={t('designSystem.molecules.emptyDescription')}
                          actionLabel={t('designSystem.molecules.emptyAction')}
                          onAction={() => showInfo(t('designSystem.molecules.emptyToast'))}
                        />
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.error')}</h4>
                        <ErrorState
                          title={t('designSystem.molecules.errorTitle')}
                          message={t('designSystem.molecules.errorMessage')}
                          requestId={DS_SAMPLE.requestId}
                          onRetry={() => showWarning(t('designSystem.molecules.errorRetryToast'))}
                        />
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.molecules.pagination')}</h4>
                        <Pagination currentPage={currentPage} totalPages={5} onPageChange={setCurrentPage} />
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ),
            },
            {
              id: DS_TAB_IDS.commerce,
              label: t('designSystem.tabs.commerce'),
              content: (
                <div className="space-y-8 pt-2">
                  <Card className="border-[var(--color-primary)]/30 bg-[var(--color-primary-light)]/20">
                    <CardHeader>
                      <CardTitle>{t('designSystem.commerce.monitoringTitle')}</CardTitle>
                      <CardDescription>{t('designSystem.commerce.monitoringDescription')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <caption className="sr-only">{t('designSystem.commerce.tableCaption')}</caption>
                          <thead>
                            <tr className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-muted)]">
                              <th scope="col" className="py-2 pr-4">{t('designSystem.commerce.component')}</th>
                              <th scope="col" className="py-2 pr-4">{t('designSystem.commerce.layer')}</th>
                              <th scope="col" className="py-2 pr-4">{t('designSystem.commerce.where')}</th>
                              <th scope="col" className="py-2">{t('designSystem.commerce.status')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {DS_COMPONENTS.map((component) => (
                              <tr key={component.name} className="border-b border-[var(--color-border)] last:border-b-0">
                                <th scope="row" className="py-2 pr-4 font-semibold text-[var(--color-text)]">{component.name}</th>
                                <td className="py-2 pr-4 text-[var(--color-text-muted)]">{component.layer}</td>
                                <td className="py-2 pr-4 text-[var(--color-text-muted)]">{component.usedIn}</td>
                                <td className="py-2">
                                  <Badge variant="success">{component.status}</Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>

                  <StoreThemeProvider
                    theme={{
                      primaryColor,
                      typography: toAllowedTypography(typography),
                      ...(logo ? { logoUrl: logo } : {}),
                    }}
                    className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6 space-y-8"
                  >
                    <section aria-labelledby="commerce-atoms" className="space-y-4">
                      <div>
                        <h2 id="commerce-atoms" className="text-xl font-bold text-[var(--color-text)]">{t('designSystem.commerce.atomsTitle')}</h2>
                        <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.commerce.atomsDescription')}</p>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.price}</CardTitle></CardHeader>
                          <CardContent>
                            <Price currentPrice={mapToMoney(8990000)} previousPrice={mapToMoney(11990000)} />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.availability}</CardTitle></CardHeader>
                          <CardContent className="flex flex-wrap gap-2">
                            <AvailabilityBadge status="in_stock" />
                            <AvailabilityBadge status="low_stock" quantity={3} />
                            <AvailabilityBadge status="out_of_stock" />
                            <AvailabilityBadge status="on_order" />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.productImage}</CardTitle></CardHeader>
                          <CardContent className="grid grid-cols-2 gap-3">
                            <ProductImage src="/assets/brand/salepilot-mark-light.png" alt={DS_SAMPLE.productAlt} className="rounded-xl" />
                            <ProductImage src="" alt={DS_SAMPLE.missingImageAlt} className="rounded-xl" />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.filterChip}</CardTitle></CardHeader>
                          <CardContent className="flex flex-wrap items-center gap-2">
                            <FilterChip label={t('designSystem.commerce.filterSize')} onRemove={() => showInfo(t('designSystem.commerce.filterRemoved'))} />
                            <FilterChip label={t('designSystem.commerce.filterAvailable')} onRemove={() => showInfo(t('designSystem.commerce.filterRemoved'))} />
                          </CardContent>
                        </Card>

                        <Card className="lg:col-span-2">
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.storeLogo}</CardTitle></CardHeader>
                          <CardContent className="flex flex-wrap items-center gap-6">
                            <StoreLogo businessName={DS_SAMPLE.businessName} fallbackLabel={DS_SAMPLE.fallbackLabel} />
                            <span className="text-xs text-[var(--color-text-muted)]">{t('designSystem.commerce.storeLogoNote')}</span>
                          </CardContent>
                        </Card>
                      </div>
                    </section>

                    <section aria-labelledby="commerce-molecules" className="space-y-4">
                      <div>
                        <h2 id="commerce-molecules" className="text-xl font-bold text-[var(--color-text)]">{t('designSystem.commerce.moleculesTitle')}</h2>
                        <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.commerce.moleculesDescription')}</p>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.priceBlock}</CardTitle></CardHeader>
                          <CardContent>
                            <PriceBlock price={mapToMoney(8990000)} originalPrice={mapToMoney(11990000)} />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.quantity}</CardTitle></CardHeader>
                          <CardContent className="space-y-3">
                            <QuantityStepper quantity={commerceQuantity} min={1} max={10} onChange={setCommerceQuantity} />
                            <AddToCartButton status="idle" onClick={() => showSuccess(t('designSystem.commerce.productAdded'))} />
                            <div className="flex flex-wrap items-center gap-2">
                              <AddToCartButton status="loading" onClick={() => undefined} hideIcon />
                              <AddToCartButton status="success" onClick={() => undefined} hideIcon />
                              <AddToCartButton status="error" onClick={() => undefined} hideIcon />
                            </div>
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.breadcrumbs}</CardTitle></CardHeader>
                          <CardContent>
                            <Breadcrumbs items={DS_BREADCRUMBS} />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.cartIndicator}</CardTitle></CardHeader>
                          <CardContent className="space-y-4">
                            <div className="flex items-center gap-3">
                              <CartIndicator count={commerceCartCount} onClick={() => setCommerceCartCount((count) => count + 1)} />
                              <span className="text-xs text-[var(--color-text-muted)]">{t('designSystem.commerce.cartHint')}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <CategoryCard name={DS_CATEGORY_NAMES.toys} count={12} onClick={() => showInfo(t('designSystem.commerce.categorySelected'))} />
                              <CategoryCard name={DS_CATEGORY_NAMES.construction} count={8} onClick={() => showInfo(t('designSystem.commerce.categorySelected'))} />
                            </div>
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.optionCardGroup}</CardTitle></CardHeader>
                          <CardContent>
                            <OptionCardGroup
                              name={DS_OPTION_GROUP_NAME}
                              legend={t('designSystem.commerce.deliveryLegend')}
                              options={DS_DELIVERY_OPTIONS}
                              selectedValue={commerceOption}
                              onSelect={setCommerceOption}
                              emptyMessage={t('designSystem.commerce.deliveryEmpty')}
                              loadingMessage={t('designSystem.commerce.deliveryLoading')}
                            />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.searchEmpty}</CardTitle></CardHeader>
                          <CardContent>
                            <SearchEmptyState
                              query={DS_SAMPLE.searchQuery}
                              onClearFilters={() => showInfo(t('designSystem.commerce.filtersCleared'))}
                              onGoHome={() => showInfo(t('designSystem.commerce.goHome'))}
                            />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.policy}</CardTitle></CardHeader>
                          <CardContent className="space-y-3">
                            <PolicyHighlight
                              icon={<Package className="w-6 h-6" />}
                              title={t('designSystem.commerce.policyShippingTitle')}
                              text={t('designSystem.commerce.policyShippingText')}
                            />
                            <PolicyHighlight
                              variant="inline"
                              icon={<RefreshCw className="w-5 h-5" />}
                              title={t('designSystem.commerce.policyReturnsTitle')}
                              text={t('designSystem.commerce.policyReturnsText')}
                            />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>{DS_COMPONENT_TITLES.specifications}</CardTitle></CardHeader>
                          <CardContent>
                            <ProductSpecifications title={t('designSystem.commerce.specsTitle')} rows={DS_SPEC_ROWS} />
                          </CardContent>
                        </Card>

                        <Card className="lg:col-span-2">
                          <CardHeader>
                            <CardTitle>{DS_COMPONENT_TITLES.alert}</CardTitle>
                            <CardDescription>{t('designSystem.commerce.alertCardDescription')}</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <AlertBanner
                              variant="warning"
                              title={t('designSystem.commerce.alertTitle')}
                              description={t('designSystem.commerce.alertDescription')}
                              onDismiss={() => showInfo(t('designSystem.commerce.alertClosed'))}
                              dismissLabel={t('designSystem.commerce.alertDismiss')}
                            >
                              <Button size="sm" variant="outline" onClick={() => showInfo(t('designSystem.commerce.alertRefreshed'))}>
                                <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
                                {t('designSystem.commerce.alertRefresh')}
                              </Button>
                            </AlertBanner>
                            <AlertBanner
                              variant="info"
                              title={t('designSystem.commerce.alertInfoTitle')}
                              description={t('designSystem.commerce.alertInfoDescription')}
                            />
                          </CardContent>
                        </Card>
                      </div>
                    </section>

                    <section aria-labelledby="commerce-organisms" className="space-y-4">
                      <div>
                        <h2 id="commerce-organisms" className="text-xl font-bold text-[var(--color-text)]">{t('designSystem.commerce.organismsTitle')}</h2>
                        <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.commerce.organismsDescription')}</p>
                      </div>

                      <Card>
                        <CardHeader>
                          <CardTitle>{DS_COMPONENT_TITLES.checkoutSummary}</CardTitle>
                          <CardDescription>{t('designSystem.commerce.checkoutDescription')}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant={checkoutDemoState === CHECKOUT_DEMO_STATE.cart ? 'primary' : 'outline'}
                              size="sm"
                              onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.cart)}
                            >
                              {t('designSystem.commerce.checkoutCartState')}
                            </Button>
                            <Button
                              variant={checkoutDemoState === CHECKOUT_DEMO_STATE.pending ? 'primary' : 'outline'}
                              size="sm"
                              onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.pending)}
                            >
                              {t('designSystem.commerce.checkoutPendingState')}
                            </Button>
                            <Button
                              variant={checkoutDemoState === CHECKOUT_DEMO_STATE.server ? 'primary' : 'outline'}
                              size="sm"
                              onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.server)}
                            >
                              {t('designSystem.commerce.checkoutServerState')}
                            </Button>
                          </div>
                          <div className="max-w-md">
                            <CheckoutSummary
                              cart={DS_CHECKOUT_CART}
                              shippingCostCop={checkoutDemoShipping}
                              totalCop={checkoutDemoTotal}
                              {...(checkoutDemoState !== CHECKOUT_DEMO_STATE.cart
                                ? { deliveryEta: DS_SAMPLE.deliveryEta }
                                : {})}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>{DS_COMPONENT_TITLES.orderSummary}</CardTitle>
                          <CardDescription>{t('designSystem.commerce.orderDescription')}</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="max-w-md">
                            <OrderSummary
                              items={DS_ORDER_ITEMS}
                              taxAmountCop={1436000}
                              shippingCostCop={12000}
                              totalCop={9002000}
                              paymentStatusLabel={t('designSystem.commerce.orderPayment')}
                              shippingAddress={DS_ORDER_ADDRESS}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>{DS_COMPONENT_TITLES.catalogListing}</CardTitle>
                          <CardDescription>{t('designSystem.commerce.listingDescription')}</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <CatalogListingLayout
                            title={t('designSystem.commerce.listingTitle')}
                            breadcrumb={<Breadcrumbs items={DS_BREADCRUMBS} />}
                            loadingLabel={t('designSystem.commerce.listingLoading')}
                            errorTitle={t('designSystem.commerce.listingError')}
                            products={[]}
                            facets={[]}
                            isLoading={false}
                            error={null}
                            hasNextPage={false}
                            isFetchingNextPage={false}
                            onRetry={() => undefined}
                            onLoadMore={() => undefined}
                            sort={SORT_DEMO}
                            onSortChange={() => undefined}
                            activeFilters={{}}
                            onFilterChange={() => undefined}
                            onClearFilters={() => undefined}
                            focusHeading={false}
                            emptyState={
                              <ResultStates
                                type="no-results"
                                title={t('designSystem.commerce.listingEmptyTitle')}
                                description={t('designSystem.commerce.listingEmptyDescription')}
                              />
                            }
                          />
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>{DS_COMPONENT_TITLES.miniCart}</CardTitle>
                          <CardDescription>{t('designSystem.commerce.miniCartDescription')}</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <Button variant="primary" onClick={() => setMiniCartDemoOpen(true)}>
                            {t('designSystem.commerce.openMiniCart')}
                          </Button>
                        </CardContent>
                      </Card>

                      <MiniCartDrawer
                        isOpen={miniCartDemoOpen}
                        onClose={() => setMiniCartDemoOpen(false)}
                        addedItem={DS_MINI_CART_ITEM}
                        cartTotal={mapToMoney(8990000)}
                        totalItemsCount={2}
                        onViewCart={() => showInfo(t('designSystem.commerce.miniCartView'))}
                      />

                      <Card>
                        <CardHeader>
                          <CardTitle>{DS_COMPONENT_TITLES.unavailable}</CardTitle>
                          <CardDescription>{t('designSystem.commerce.unavailableDescription')}</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <StoreUnavailableState variant="inline" headingLevel="h2" />
                        </CardContent>
                      </Card>
                    </section>
                  </StoreThemeProvider>
                </div>
              ),
            },
            {
              id: DS_TAB_IDS.organisms,
              label: t('designSystem.tabs.organisms'),
              content: (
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
                </div>
              ),
            },
            {
              id: DS_TAB_IDS.spacing,
              label: t('designSystem.tabs.spacing'),
              content: (
                <div className="space-y-8 pt-2">
                  {/* Overview Card */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Ruler className="w-5 h-5 text-[var(--color-primary)]" />
                        <span>{t('designSystem.spacing.title')}</span>
                      </CardTitle>
                      <CardDescription>{t('designSystem.spacing.description')}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border-subtle)]">
                          <div className="flex items-center gap-2 mb-1">
                            <Layers className="w-4 h-4 text-[var(--color-primary)]" />
                            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-subtle)]">{DS_SPACING_STRINGS.gridCategory}</span>
                          </div>
                          <div className="text-xl font-bold text-[var(--color-text)]">{DS_SPACING_STRINGS.gridTitle}</div>
                          <p className="text-xs text-[var(--color-text-muted)] mt-1">{DS_SPACING_STRINGS.gridDesc}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border-subtle)]">
                          <div className="flex items-center gap-2 mb-1">
                            <Maximize2 className="w-4 h-4 text-[var(--color-primary)]" />
                            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-subtle)]">{DS_SPACING_STRINGS.fluidCategory}</span>
                          </div>
                          <div className="text-xl font-bold text-[var(--color-text)]">{DS_SPACING_STRINGS.fluidTitle}</div>
                          <p className="text-xs text-[var(--color-text-muted)] mt-1">{DS_SPACING_STRINGS.fluidDesc}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border-subtle)]">
                          <div className="flex items-center gap-2 mb-1">
                            <Sliders className="w-4 h-4 text-[var(--color-primary)]" />
                            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-subtle)]">{DS_SPACING_STRINGS.tokensCategory}</span>
                          </div>
                          <div className="text-xl font-bold text-[var(--color-text)]">{DS_SPACING_STRINGS.tokensTitle}</div>
                          <p className="text-xs text-[var(--color-text-muted)] mt-1">{DS_SPACING_STRINGS.tokensDesc}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Live Fluid Spacing Simulator */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Sliders className="w-5 h-5 text-[var(--color-primary)]" />
                        <span>{t('designSystem.spacing.demoTitle')}</span>
                      </CardTitle>
                      <CardDescription>{t('designSystem.spacing.demoDescription')}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Presets selector buttons */}
                      <div className="flex flex-wrap items-center gap-2">
                        {DS_SIMULATOR_PRESETS.map((preset, index) => {
                          const IconComp = index === 0 ? Smartphone : index === 1 ? Tablet : Laptop;
                          const isSelected = simulatedPresetIndex === index;
                          return (
                            <Button
                              key={preset.label}
                              variant={isSelected ? 'primary' : 'outline'}
                              size="sm"
                              onClick={() => setSimulatedPresetIndex(index)}
                              className="flex items-center gap-1.5"
                            >
                              <IconComp className="w-4 h-4" />
                              <span>{preset.label}</span>
                            </Button>
                          );
                        })}
                      </div>

                      {/* Active Metrics Bar */}
                      {(() => {
                        const activePreset = DS_SIMULATOR_PRESETS[simulatedPresetIndex] || DS_SIMULATOR_PRESETS[0];
                        return (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg bg-[var(--color-surface-subtle)] border border-[var(--color-border-subtle)] text-xs">
                            <div>
                              <span className="text-[var(--color-text-subtle)] block">{DS_SPACING_STRINGS.simulatedWidth}</span>
                              <span className="font-semibold text-[var(--color-text)] text-sm">{activePreset.width} {DS_SPACING_STRINGS.surfaceSuffix}</span>
                            </div>
                            <div>
                              <span className="text-[var(--color-text-subtle)] block">{DS_SPACING_STRINGS.gutterLabel}</span>
                              <span className="font-semibold text-[var(--color-primary)] text-sm">{activePreset.gutterPx} {DS_SPACING_STRINGS.surfaceSuffix}</span>
                            </div>
                            <div>
                              <span className="text-[var(--color-text-subtle)] block">{DS_SPACING_STRINGS.sectionLabel}</span>
                              <span className="font-semibold text-[var(--color-info)] text-sm">{activePreset.sectionPx} {DS_SPACING_STRINGS.surfaceSuffix}</span>
                            </div>
                            <div>
                              <span className="text-[var(--color-text-subtle)] block">{DS_SPACING_STRINGS.surfaceLabel}</span>
                              <span className="font-semibold text-[var(--color-success)] text-sm">{activePreset.surfacePx} {DS_SPACING_STRINGS.surfaceSuffix}</span>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Interactive Visual Container */}
                      <div className="w-full overflow-x-auto pb-2">
                        <div
                          className="mx-auto transition-all duration-300 border-2 border-dashed border-[var(--color-primary)]/40 rounded-xl bg-[var(--color-surface-subtle)]/60 relative"
                          style={{
                            maxWidth: `${DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.width || 375}px`,
                            paddingLeft: `${DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.gutterPx || 16}px`,
                            paddingRight: `${DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.gutterPx || 16}px`,
                            paddingTop: `${Math.round((DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.sectionPx || 32) * 0.4)}px`,
                            paddingBottom: `${Math.round((DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.sectionPx || 32) * 0.4)}px`,
                          }}
                        >
                          <div className="flex items-center justify-between text-[11px] text-[var(--color-text-subtle)] mb-2 font-mono">
                            <span>{DS_SPACING_STRINGS.viewportPrefix}{DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.width}{DS_SPACING_STRINGS.surfaceSuffix}</span>
                            <span>{DS_SPACING_STRINGS.gutterPrefix}{DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.gutterPx}{DS_SPACING_STRINGS.surfaceSuffix}</span>
                          </div>

                          {/* Inner Card consuming --space-surface-inset */}
                          <div
                            className="bg-[var(--color-surface-card)] rounded-lg border border-[var(--color-border)] shadow-sm transition-all"
                            style={{
                              padding: `${DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.surfacePx || 16}px`,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="text-xs font-bold text-[var(--color-text)]">{DS_SPACING_STRINGS.cardTitle}</span>
                              <Badge variant="primary" size="sm">{DS_SPACING_STRINGS.surfaceClassPrefix}{DS_SIMULATOR_PRESETS[simulatedPresetIndex]?.surfacePx}{DS_SPACING_STRINGS.surfaceSuffix})</Badge>
                            </div>
                            <p className="text-xs text-[var(--color-text-muted)] mb-3">
                              {DS_SPACING_STRINGS.cardDesc}
                            </p>
                            <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
                              <Button size="sm" variant="primary">{DS_SPACING_STRINGS.mainAction}</Button>
                              <Button size="sm" variant="outline">{DS_SPACING_STRINGS.detailsAction}</Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Fluid Tokens Table */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('designSystem.spacing.fluidTokensTitle')}</CardTitle>
                      <CardDescription>{t('designSystem.spacing.fluidTokensDescription')}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
                              <th className="py-3 px-3">{t('designSystem.spacing.tokenName')}</th>
                              <th className="py-3 px-3">{t('designSystem.spacing.utilityClass')}</th>
                              <th className="py-3 px-3">{t('designSystem.spacing.formula')}</th>
                              <th className="py-3 px-3 text-right">{t('designSystem.spacing.mobileValue')}</th>
                              <th className="py-3 px-3 text-right">{t('designSystem.spacing.desktopValue')}</th>
                              <th className="py-3 px-3">{DS_SPACING_STRINGS.proportionalVisual}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--color-border-subtle)]">
                            {DS_FLUID_TOKENS.map((token) => (
                              <tr key={token.variable} className="hover:bg-[var(--color-surface-hover)]">
                                <td className="py-3 px-3">
                                  <div className="font-semibold text-[var(--color-text)]">{token.token}</div>
                                  <code className="text-[11px] text-[var(--color-primary)] font-mono">{token.variable}</code>
                                </td>
                                <td className="py-3 px-3">
                                  <code className="px-1.5 py-0.5 rounded bg-[var(--color-surface-subtle)] border border-[var(--color-border-subtle)] font-mono text-[11px] text-[var(--color-text)]">
                                    {token.tailwindClass}
                                  </code>
                                </td>
                                <td className="py-3 px-3 font-mono text-[11px] text-[var(--color-text-muted)]">
                                  {token.formula}
                                </td>
                                <td className="py-3 px-3 text-right font-medium text-[var(--color-text)]">
                                  {token.mobileValue}
                                </td>
                                <td className="py-3 px-3 text-right font-medium text-[var(--color-text)]">
                                  {token.desktopValue}
                                </td>
                                <td className="py-3 px-3 w-44">
                                  <div className="w-full bg-[var(--color-surface-subtle)] rounded-full h-2.5 overflow-hidden border border-[var(--color-border-subtle)]">
                                    <div
                                      className="bg-[var(--color-primary)] h-full rounded-full transition-all"
                                      style={{ width: token.token === 'Layout Gutter' ? '40%' : token.token === 'Section Gap' ? '90%' : '30%' }}
                                    />
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Semantic Stacks & Micro-Spacing */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('designSystem.spacing.semanticStackTitle')}</CardTitle>
                      <CardDescription>{t('designSystem.spacing.semanticStackDescription')}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Stack selector buttons */}
                      <div className="flex flex-wrap items-center gap-2">
                        {DS_STACK_SIZES.map((size) => (
                          <Button
                            key={size}
                            size="sm"
                            variant={selectedStackDemo === size ? 'primary' : 'outline'}
                            onClick={() => setSelectedStackDemo(size)}
                          >
                            {DS_SPACING_STRINGS.stackPrefix}{size.toUpperCase()}
                          </Button>
                        ))}
                      </div>

                      {/* Interactive Stack preview box */}
                      <div className="p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
                        <div
                          className="flex flex-col transition-all duration-200"
                          style={{
                            gap:
                              selectedStackDemo === 'xs'
                                ? 'var(--space-stack-xs)'
                                : selectedStackDemo === 'sm'
                                  ? 'var(--space-stack-sm)'
                                  : selectedStackDemo === 'md'
                                    ? 'var(--space-stack-md)'
                                    : selectedStackDemo === 'lg'
                                      ? 'var(--space-stack-lg)'
                                      : 'var(--space-stack-xl)',
                          }}
                        >
                          <div className="p-3 bg-[var(--color-surface-card)] rounded-md border border-[var(--color-border)] flex items-center justify-between">
                            <span className="text-xs font-medium text-[var(--color-text)]">{DS_SPACING_STRINGS.item1Header}</span>
                            <span className="text-[11px] font-mono text-[var(--color-text-subtle)]">{DS_SPACING_STRINGS.gapClassPrefix}{selectedStackDemo}</span>
                          </div>
                          <div className="p-3 bg-[var(--color-surface-card)] rounded-md border border-[var(--color-border)] flex items-center justify-between">
                            <span className="text-xs font-medium text-[var(--color-text)]">{DS_SPACING_STRINGS.item2Body}</span>
                            <span className="text-[11px] font-mono text-[var(--color-text-subtle)]">{DS_SPACING_STRINGS.gapClassPrefix}{selectedStackDemo}</span>
                          </div>
                          <div className="p-3 bg-[var(--color-surface-card)] rounded-md border border-[var(--color-border)] flex items-center justify-between">
                            <span className="text-xs font-medium text-[var(--color-text)]">{DS_SPACING_STRINGS.item3Footer}</span>
                            <span className="text-[11px] font-mono text-[var(--color-text-subtle)]">{DS_SPACING_STRINGS.gapClassPrefix}{selectedStackDemo}</span>
                          </div>
                        </div>
                      </div>

                      {/* Stack table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[var(--color-border)] text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">
                              <th className="py-2.5 px-3">{DS_SPACING_STRINGS.levelTh}</th>
                              <th className="py-2.5 px-3">{DS_SPACING_STRINGS.variableTh}</th>
                              <th className="py-2.5 px-3">{DS_SPACING_STRINGS.fixedValueTh}</th>
                              <th className="py-2.5 px-3">{DS_SPACING_STRINGS.recommendedUseTh}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--color-border-subtle)]">
                            {DS_SEMANTIC_STACK_TOKENS.map((stack) => (
                              <tr key={stack.variable} className="hover:bg-[var(--color-surface-hover)]">
                                <td className="py-2.5 px-3 font-semibold text-[var(--color-text)]">{stack.token}</td>
                                <td className="py-2.5 px-3 font-mono text-[11px] text-[var(--color-primary)]">{stack.variable}</td>
                                <td className="py-2.5 px-3 font-medium text-[var(--color-text)]">{stack.fixedValue}</td>
                                <td className="py-2.5 px-3 text-[var(--color-text-muted)]">{stack.useCase}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Responsive Design Guidelines */}
                  <Card>
                    <CardHeader>
                      <CardTitle>{t('designSystem.spacing.guidelinesTitle')}</CardTitle>
                      <CardDescription>{DS_SPACING_STRINGS.guidelinesSubtitle}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] space-y-2">
                          <h4 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[var(--color-primary)]" />
                            <span>{DS_SPACING_STRINGS.rule1Title}</span>
                          </h4>
                          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                            {t('designSystem.spacing.gestaltRule')} {DS_SPACING_STRINGS.rule1Desc}
                          </p>
                        </div>
                        <div className="p-4 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] space-y-2">
                          <h4 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[var(--color-success)]" />
                            <span>{DS_SPACING_STRINGS.rule2Title}</span>
                          </h4>
                          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                            {t('designSystem.spacing.touchTargetRule')} {DS_SPACING_STRINGS.rule2Desc}
                          </p>
                        </div>
                        <div className="p-4 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] space-y-2">
                          <h4 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[var(--color-info)]" />
                            <span>{DS_SPACING_STRINGS.rule3Title}</span>
                          </h4>
                          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                            {t('designSystem.spacing.densityRule')} {DS_SPACING_STRINGS.rule3Desc}
                          </p>
                        </div>
                        <div className="p-4 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-subtle)] space-y-2">
                          <h4 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[var(--color-warning)]" />
                            <span>{DS_SPACING_STRINGS.rule4Title}</span>
                          </h4>
                          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                            {DS_SPACING_STRINGS.rule4Desc}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ),
            },
          ]}
        />
      </div>
    </PageShell>
  );
};
