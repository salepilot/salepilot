import React, { useState } from 'react';
import {
  Button,
  IconButton,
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
import { mapToMoney } from '../../shared/commerce/mappers';
import type { Cart } from '../../shared/commerce/types';
import { Check, Search, Bell, Heart, Sun, Moon, Monitor, Palette, Sparkles, Package, RefreshCw } from 'lucide-react';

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

const COMMERCE_COMPONENTS = [
  { name: 'StoreLogo', layer: 'Átomo', usedIn: 'Cabecera y portada de la tienda', status: 'En uso' },
  { name: 'Price / PriceBlock', layer: 'Átomo / Molécula', usedIn: 'Tarjetas, ficha y resúmenes', status: 'En uso' },
  { name: 'AvailabilityBadge', layer: 'Átomo', usedIn: 'Ficha y tarjeta de producto', status: 'En uso' },
  { name: 'ProductImage', layer: 'Átomo', usedIn: 'Tarjetas, galería, carrito y mini-carrito', status: 'En uso' },
  { name: 'FilterChip', layer: 'Átomo', usedIn: 'Listado (categoría y búsqueda)', status: 'En uso' },
  { name: 'QuantityStepper', layer: 'Molécula', usedIn: 'Ficha y carrito', status: 'En uso' },
  { name: 'AddToCartButton', layer: 'Molécula', usedIn: 'Ficha y tarjeta de producto', status: 'En uso' },
  { name: 'Breadcrumbs', layer: 'Molécula', usedIn: 'Categoría y ficha', status: 'En uso' },
  { name: 'CartIndicator', layer: 'Molécula', usedIn: 'Cabecera de la tienda', status: 'En uso' },
  { name: 'OptionCardGroup', layer: 'Molécula', usedIn: 'Checkout (envío y pago)', status: 'En uso' },
  { name: 'SearchEmptyState', layer: 'Molécula', usedIn: 'Búsqueda sin resultados', status: 'En uso' },
  { name: 'CategoryCard', layer: 'Molécula', usedIn: 'Inicio (categorías destacadas)', status: 'En uso' },
  { name: 'PolicyHighlight', layer: 'Molécula', usedIn: 'Inicio y ficha (políticas)', status: 'En uso' },
  { name: 'ProductSpecifications', layer: 'Molécula', usedIn: 'Ficha (especificaciones)', status: 'En uso' },
  { name: 'AlertBanner', layer: 'Molécula', usedIn: 'Carrito (conflictos de stock y precio)', status: 'En uso' },
  { name: 'EmptyState', layer: 'Molécula', usedIn: 'Carrito vacío', status: 'En uso' },
] as const;

const COMMERCE_DELIVERY_OPTIONS = [
  { id: 'standard', value: 'standard', title: 'Envío nacional por transportadora', description: '3 a 5 días hábiles', trailing: '$ 12.000' },
  { id: 'pickup', value: 'pickup', title: 'Recoger en tienda', description: 'Disponible hoy', trailing: 'Gratis' },
] as const;

const COMMERCE_CHECKOUT_CART = {
  id: 'cart_demo',
  subtotalCop: 8990000,
  totalCop: 8990000,
  taxAmountCop: 1436000,
  lines: [
    {
      id: 'line_demo_1',
      productId: 'prod_demo_1',
      productSlug: 'torre-de-aros',
      productName: 'Torre de aros',
      quantity: 2,
      unitPriceCop: 4495000,
      totalPriceCop: 8990000,
    },
  ],
} satisfies Cart;

const CHECKOUT_DEMO_STATE = {
  cart: 'cart',
  pending: 'pending',
  server: 'server',
} as const;

type CheckoutDemoState = (typeof CHECKOUT_DEMO_STATE)[keyof typeof CHECKOUT_DEMO_STATE];

export const DesignSystemShowcase: React.FC = () => {
  const { themeMode, setThemeMode, primaryColor, setPrimaryColor, logo, setLogo, typography, setTypography } = useTheme();
  const { showSuccess, showError, showWarning, showInfo } = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('atoms');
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
    showSuccess('Configuración de marca/tenant aplicada con éxito', 'Sistema de Diseño');
  };

  return (
    <PageShell
      title="Catálogo del Sistema de Diseño (Mobile First & WCAG AA)"
      description="Documentación interactiva de tokens, componentes atómicos, estados, accesibilidad y personalización por tenant."
      actions={
        <div className="flex items-center gap-2">
          <Button
            variant={themeMode === 'light' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setThemeMode('light')}
            aria-label="Tema Claro"
          >
            <Sun className="w-4 h-4 mr-1" />
            Claro
          </Button>
          <Button
            variant={themeMode === 'dark' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setThemeMode('dark')}
            aria-label="Tema Oscuro"
          >
            <Moon className="w-4 h-4 mr-1" />
            Oscuro
          </Button>
          <Button
            variant={themeMode === 'auto' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setThemeMode('auto')}
            aria-label="Tema Automático"
          >
            <Monitor className="w-4 h-4 mr-1" />
            Sistema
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
              <span>Personalización de Tenant (Tema por Negocio)</span>
            </CardTitle>
            <CardDescription>
              Valida los tokens seguros permitidos por tenant (colores hexadecimales, logo https y tipografías).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleApplyTenant} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField label="Color Primario (Hex)">
                <Input
                  value={tenantHexInput}
                  onChange={(e) => setTenantHexInput(e.target.value)}
                  placeholder="#4F46E5"
                />
              </FormField>

              <FormField label="URL del Logo (HTTPS)">
                <Input
                  value={tenantLogoInput}
                  onChange={(e) => setTenantLogoInput(e.target.value)}
                  placeholder="https://ejemplo.com/logo.png"
                />
              </FormField>

              <FormField label="Tipografía Permitida">
                <Select
                  value={tenantFontInput}
                  onChange={(e) => setTenantFontInput(e.target.value)}
                  options={[
                    { value: 'system', label: 'Sistema (Nativo)' },
                    { value: 'inter', label: 'Inter' },
                    { value: 'roboto', label: 'Roboto' },
                    { value: 'poppins', label: 'Poppins' },
                  ]}
                />
              </FormField>

              <div className="sm:col-span-3 flex justify-end">
                <Button type="submit" variant="primary" size="md">
                  <Sparkles className="w-4 h-4 mr-1.5" />
                  Aplicar Configuración de Tenant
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
              id: 'atoms',
              label: 'Átomos (Atoms)',
              content: (
                <div className="space-y-8 pt-2">
                  {/* Buttons Section */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Button & IconButton</CardTitle>
                      <CardDescription>
                        <b>Responsabilidad:</b> Acciones primarias y secundarias con área táctil mínima de 44x44px.
                        <br />
                        <b>Accesibilidad:</b> Foco visible con anillo de contraste, soporte de estado ocupado (aria-busy) y deshabilitado.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Variantes de Botón</h4>
                        <div className="flex flex-wrap items-center gap-3">
                          <Button variant="primary">Primario</Button>
                          <Button variant="secondary">Secundario</Button>
                          <Button variant="outline">Borde (Outline)</Button>
                          <Button variant="ghost">Fantasma (Ghost)</Button>
                          <Button variant="danger">Peligro (Danger)</Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Estados & Tamaños</h4>
                        <div className="flex flex-wrap items-center gap-3">
                          <Button size="sm">Pequeño (sm)</Button>
                          <Button size="md">Mediano (md)</Button>
                          <Button size="lg">Grande (lg)</Button>
                          <Button isLoading>Cargando</Button>
                          <Button disabled>Deshabilitado</Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Botones de Ícono (IconButton)</h4>
                        <div className="flex flex-wrap items-center gap-3">
                          <IconButton aria-label="Buscar" variant="primary">
                            <Search className="w-5 h-5" />
                          </IconButton>
                          <IconButton aria-label="Notificaciones" variant="secondary">
                            <Bell className="w-5 h-5" />
                          </IconButton>
                          <IconButton aria-label="Favorito" variant="outline">
                            <Heart className="w-5 h-5" />
                          </IconButton>
                          <IconButton aria-label="Guardar" variant="ghost">
                            <Check className="w-5 h-5" />
                          </IconButton>
                          <IconButton aria-label="Cargando acción" isLoading variant="primary" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Inputs Section */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Form Elements (Input, Textarea, Select, Checkbox, Switch)</CardTitle>
                      <CardDescription>
                        <b>Responsabilidad:</b> Captura de datos con tamaño tipográfico de 16px en móvil para evitar zoom automático.
                        <br />
                        <b>Accesibilidad:</b> Asociación de labels, indicación visual de error con aria-invalid.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <FormField label="Input Estándar" hint="Escribe cualquier texto de prueba">
                        <Input
                          value={inputValue}
                          onChange={(e) => setInputValue(e.target.value)}
                          placeholder="Texto de ejemplo..."
                        />
                      </FormField>

                      <FormField label="Input con Ícono y Error" error={inputError || undefined}>
                        <Input
                          startIcon={<Search className="w-5 h-5" />}
                          placeholder="Buscar con error..."
                          onChange={(e) => setInputError(e.target.value ? '' : 'Campo requerido')}
                        />
                      </FormField>

                      <FormField label="Select Desplegable">
                        <Select
                          options={[
                            { value: 'opcion1', label: 'Opción 1 - Bogotá' },
                            { value: 'opcion2', label: 'Opción 2 - Medellín' },
                            { value: 'opcion3', label: 'Opción 3 - Cali' },
                          ]}
                        />
                      </FormField>

                      <FormField label="Textarea de Múltiples Líneas">
                        <Textarea placeholder="Escribe tus observaciones..." rows={3} />
                      </FormField>

                      <div className="space-y-3">
                        <Checkbox
                          label="Acepto los Términos y Condiciones"
                          description="Requerido para continuar con la suscripción"
                          checked={checkboxChecked}
                          onChange={(e) => setCheckboxChecked(e.target.checked)}
                        />
                        <Checkbox label="Opción deshabilitada" disabled checked />
                      </div>

                      <div className="space-y-3">
                        <Switch
                          label="Notificaciones Push"
                          description="Recibir alertas de nuevos mensajes de clientes"
                          checked={switchChecked}
                          onChange={(e) => setSwitchChecked(e.target.checked)}
                        />
                        <Switch label="Modo Mantenimiento" disabled />
                      </div>
                    </CardContent>
                  </Card>

                  {/* Badges, Avatars & Feedback Atoms */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Badge, Avatar, Spinner & Skeleton</CardTitle>
                      <CardDescription>
                        <b>Responsabilidad:</b> Indicadores visuales de estado, carga e identidad de usuario.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Badges Semánticos</h4>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary">Primario</Badge>
                          <Badge variant="success">Éxito</Badge>
                          <Badge variant="warning">Advertencia</Badge>
                          <Badge variant="danger">Peligro</Badge>
                          <Badge variant="info">Información</Badge>
                          <Badge variant="neutral">Neutral</Badge>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Avatares</h4>
                        <div className="flex items-center gap-3">
                          <Avatar name="Carlos Mendoza" size="sm" />
                          <Avatar name="Ana María" size="md" />
                          <Avatar name="Tienda Colombia" size="lg" />
                          <Avatar name="Julián Pérez" size="xl" />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Cargadores (Spinners & Skeletons)</h4>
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
              id: 'molecules',
              label: 'Moléculas (Molecules)',
              content: (
                <div className="space-y-8 pt-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Tooltip, EmptyState, ErrorState & Pagination</CardTitle>
                      <CardDescription>
                        <b>Responsabilidad:</b> Composiciones complejas que combinan varios átomos con lógica de interacción.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                      {/* Tooltips */}
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Tooltips Accesibles</h4>
                        <div className="flex items-center gap-4">
                          <Tooltip content="Información útil al pasar el cursor o enfocar">
                            <Button variant="outline" size="sm">Pasa el cursor aquí</Button>
                          </Tooltip>
                        </div>
                      </div>

                      {/* Empty State */}
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Estado Vacío (EmptyState)</h4>
                        <EmptyState
                          title="No hay pedidos registrados"
                          description="Los pedidos de la tienda aparecerán aquí cuando los clientes completen sus compras."
                          actionLabel="Crear Pedido Manual"
                          onAction={() => showInfo('Redirigiendo a creación de pedido...')}
                        />
                      </div>

                      {/* Error State */}
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Estado de Error (ErrorState)</h4>
                        <ErrorState
                          title="Error al sincronizar catálogo"
                          message="El servidor remoto no respondió a tiempo."
                          requestId="req_8f93a021b"
                          onRetry={() => showWarning('Reintentando conexión con servidor...')}
                        />
                      </div>

                      {/* Pagination */}
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Paginación & Cargar Más</h4>
                        <Pagination
                          currentPage={currentPage}
                          totalPages={5}
                          onPageChange={setCurrentPage}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>
              ),
            },
            {
              id: 'commerce',
              label: 'Tienda (Commerce)',
              content: (
                <div className="space-y-8 pt-2">
                  <Card className="border-[var(--color-primary)]/30 bg-[var(--color-primary-light)]/20">
                    <CardHeader>
                      <CardTitle>Monitoreo del Design System en la tienda</CardTitle>
                      <CardDescription>
                        Inventario vivo de los átomos y moléculas que consume la tienda pública. Cada ejemplo se
                        renderiza con el tema del tenant que configures arriba: al cambiar el color, el logo o la
                        tipografía, esta vista se actualiza en tiempo real.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <caption className="sr-only">Componentes de comercio y su uso en la tienda</caption>
                          <thead>
                            <tr className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-muted)]">
                              <th scope="col" className="py-2 pr-4">Componente</th>
                              <th scope="col" className="py-2 pr-4">Capa</th>
                              <th scope="col" className="py-2 pr-4">Dónde se usa</th>
                              <th scope="col" className="py-2">Estado</th>
                            </tr>
                          </thead>
                          <tbody>
                            {COMMERCE_COMPONENTS.map((component) => (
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
                        <h2 id="commerce-atoms" className="text-xl font-bold text-[var(--color-text)]">Átomos de comercio</h2>
                        <p className="text-sm text-[var(--color-text-muted)]">
                          Piezas mínimas: precio, disponibilidad, imagen, filtro y logotipo del negocio.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Card>
                          <CardHeader><CardTitle>Price</CardTitle></CardHeader>
                          <CardContent>
                            <Price currentPrice={mapToMoney(8990000)} previousPrice={mapToMoney(11990000)} />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>AvailabilityBadge</CardTitle></CardHeader>
                          <CardContent className="flex flex-wrap gap-2">
                            <AvailabilityBadge status="in_stock" />
                            <AvailabilityBadge status="low_stock" quantity={3} />
                            <AvailabilityBadge status="out_of_stock" />
                            <AvailabilityBadge status="on_order" />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>ProductImage</CardTitle></CardHeader>
                          <CardContent className="grid grid-cols-2 gap-3">
                            <ProductImage src="/assets/brand/salepilot-mark-light.png" alt="Producto de ejemplo" className="rounded-xl" />
                            <ProductImage src="" alt="Imagen no disponible" className="rounded-xl" />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>FilterChip</CardTitle></CardHeader>
                          <CardContent className="flex flex-wrap items-center gap-2">
                            <FilterChip label="Talla: M" onRemove={() => showInfo('Filtro quitado (demostración)')} />
                            <FilterChip label="Disponible" onRemove={() => showInfo('Filtro quitado (demostración)')} />
                          </CardContent>
                        </Card>

                        <Card className="lg:col-span-2">
                          <CardHeader><CardTitle>StoreLogo</CardTitle></CardHeader>
                          <CardContent className="flex flex-wrap items-center gap-6">
                            <StoreLogo businessName="Tienda de ejemplo" fallbackLabel="Mi tienda" />
                            <span className="text-xs text-[var(--color-text-muted)]">
                              Usa el logo validado del tema; si no hay logo, muestra el nombre del negocio.
                            </span>
                          </CardContent>
                        </Card>
                      </div>
                    </section>

                    <section aria-labelledby="commerce-molecules" className="space-y-4">
                      <div>
                        <h2 id="commerce-molecules" className="text-xl font-bold text-[var(--color-text)]">Moléculas de comercio</h2>
                        <p className="text-sm text-[var(--color-text-muted)]">
                          Composiciones con estado e interacción: compra, carrito, navegación, opciones y estados vacíos.
                        </p>
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Card>
                          <CardHeader><CardTitle>PriceBlock</CardTitle></CardHeader>
                          <CardContent>
                            <PriceBlock price={mapToMoney(8990000)} originalPrice={mapToMoney(11990000)} />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>QuantityStepper + AddToCartButton</CardTitle></CardHeader>
                          <CardContent className="space-y-3">
                            <QuantityStepper quantity={commerceQuantity} min={1} max={10} onChange={setCommerceQuantity} />
                            <AddToCartButton status="idle" onClick={() => showSuccess('Producto agregado (demostración)')} />
                            <div className="flex flex-wrap items-center gap-2">
                              <AddToCartButton status="loading" onClick={() => undefined} hideIcon />
                              <AddToCartButton status="success" onClick={() => undefined} hideIcon />
                              <AddToCartButton status="error" onClick={() => undefined} hideIcon />
                            </div>
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>Breadcrumbs</CardTitle></CardHeader>
                          <CardContent>
                            <Breadcrumbs items={[{ label: 'Inicio', href: '#' }, { label: 'Juguetes' }, { label: 'Torre de aros' }]} />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>CartIndicator + CategoryCard</CardTitle></CardHeader>
                          <CardContent className="space-y-4">
                            <div className="flex items-center gap-3">
                              <CartIndicator count={commerceCartCount} onClick={() => setCommerceCartCount((count) => count + 1)} />
                              <span className="text-xs text-[var(--color-text-muted)]">Toca el carrito: el contador se actualiza en vivo.</span>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <CategoryCard name="Juguetes" count={12} onClick={() => showInfo('Categoría seleccionada (demostración)')} />
                              <CategoryCard name="Construcción" count={8} onClick={() => showInfo('Categoría seleccionada (demostración)')} />
                            </div>
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>OptionCardGroup</CardTitle></CardHeader>
                          <CardContent>
                            <OptionCardGroup
                              name="commerceDeliveryDemo"
                              legend="Método de envío"
                              options={COMMERCE_DELIVERY_OPTIONS}
                              selectedValue={commerceOption}
                              onSelect={setCommerceOption}
                              emptyMessage="Sin métodos de envío"
                              loadingMessage="Cargando métodos de envío"
                            />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>SearchEmptyState</CardTitle></CardHeader>
                          <CardContent>
                            <SearchEmptyState
                              query="tractr"
                              onClearFilters={() => showInfo('Filtros limpios (demostración)')}
                              onGoHome={() => showInfo('Volver al inicio (demostración)')}
                            />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>PolicyHighlight</CardTitle></CardHeader>
                          <CardContent className="space-y-3">
                            <PolicyHighlight icon={<Package className="w-6 h-6" />} title="Envío seguro" text="Envíos nacionales en 2 a 5 días hábiles." />
                            <PolicyHighlight variant="inline" icon={<RefreshCw className="w-5 h-5" />} title="Devoluciones" text="Sin costo en los primeros 30 días." />
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader><CardTitle>ProductSpecifications</CardTitle></CardHeader>
                          <CardContent>
                            <ProductSpecifications
                              title="Especificaciones técnicas"
                              rows={[
                                { name: 'Material', value: 'Madera certificada' },
                                { name: 'Edad recomendada', value: '3 a 6 años' },
                              ]}
                            />
                          </CardContent>
                        </Card>

                        <Card className="lg:col-span-2">
                          <CardHeader>
                            <CardTitle>AlertBanner</CardTitle>
                            <CardDescription>Usado por el carrito para avisar conflictos de stock o de precio.</CardDescription>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <AlertBanner
                              variant="warning"
                              title="Uno o más productos superan el inventario disponible"
                              description="Ajusta la cantidad o quita el producto para continuar."
                              onDismiss={() => showInfo('Aviso cerrado (demostración)')}
                              dismissLabel="Cerrar aviso"
                            >
                              <Button size="sm" variant="outline" onClick={() => showInfo('Carrito actualizado (demostración)')}>
                                <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
                                Actualizar carrito
                              </Button>
                            </AlertBanner>
                            <AlertBanner variant="info" title="Los totales los calcula el servidor" description="El front solo refleja el valor vigente." />
                          </CardContent>
                        </Card>
                      </div>
                    </section>

                    <section aria-labelledby="commerce-organisms" className="space-y-4">
                      <div>
                        <h2 id="commerce-organisms" className="text-xl font-bold text-[var(--color-text)]">Organismos de comercio</h2>
                        <p className="text-sm text-[var(--color-text-muted)]">
                          Resumen del checkout: muestra solo valores del servidor y «Pendiente» mientras llega el total
                          del envío elegido. El front no suma nada.
                        </p>
                      </div>
                      <Card>
                        <CardHeader>
                          <CardTitle>CheckoutSummary</CardTitle>
                          <CardDescription>
                            Tres estados: carrito sin envío, esperando el total del servidor y total confirmado.
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              variant={checkoutDemoState === CHECKOUT_DEMO_STATE.cart ? 'primary' : 'outline'}
                              size="sm"
                              onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.cart)}
                            >
                              Sin envío
                            </Button>
                            <Button
                              variant={checkoutDemoState === CHECKOUT_DEMO_STATE.pending ? 'primary' : 'outline'}
                              size="sm"
                              onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.pending)}
                            >
                              Esperando total del servidor
                            </Button>
                            <Button
                              variant={checkoutDemoState === CHECKOUT_DEMO_STATE.server ? 'primary' : 'outline'}
                              size="sm"
                              onClick={() => setCheckoutDemoState(CHECKOUT_DEMO_STATE.server)}
                            >
                              Total confirmado
                            </Button>
                          </div>
                          <div className="max-w-md">
                            <CheckoutSummary
                              cart={COMMERCE_CHECKOUT_CART}
                              shippingCostCop={checkoutDemoShipping}
                              totalCop={checkoutDemoTotal}
                              {...(checkoutDemoState !== CHECKOUT_DEMO_STATE.cart
                                ? { deliveryEta: '3 a 5 días hábiles' }
                                : {})}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>OrderSummary</CardTitle>
                          <CardDescription>
                            Confirmación del pedido: productos, impuestos, envío, total, estado del pago y dirección.
                            Solo refleja los valores del servidor.
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="max-w-md">
                            <OrderSummary
                              items={[
                                { id: 'item_demo_1', name: 'Torre de aros', quantity: 2, totalPriceCop: 8990000 },
                              ]}
                              taxAmountCop={1436000}
                              shippingCostCop={12000}
                              totalCop={9002000}
                              paymentStatusLabel="Pago aprobado"
                              shippingAddress={{
                                addressLine: 'Calle 100 # 15-20',
                                city: 'Bogotá D.C.',
                                department: 'Bogotá D.C.',
                              }}
                            />
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>CatalogListingLayout</CardTitle>
                          <CardDescription>
                            Plantilla del listado (categoría y búsqueda): filtros, orden, resultados, paginación y
                            estado vacío. Aquí se muestra sin productos para no disparar consultas de catálogo.
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <CatalogListingLayout
                            title="Juguetes"
                            breadcrumb={
                              <Breadcrumbs items={[{ label: 'Inicio', href: '#' }, { label: 'Juguetes' }]} />
                            }
                            loadingLabel="Cargando categoría"
                            errorTitle="No pudimos cargar la categoría"
                            products={[]}
                            facets={[]}
                            isLoading={false}
                            error={null}
                            hasNextPage={false}
                            isFetchingNextPage={false}
                            onRetry={() => undefined}
                            onLoadMore={() => undefined}
                            sort="popular"
                            onSortChange={() => undefined}
                            activeFilters={{}}
                            onFilterChange={() => undefined}
                            onClearFilters={() => undefined}
                            focusHeading={false}
                            emptyState={
                              <ResultStates
                                type="no-results"
                                title="No hay productos en esta categoría"
                                description="La plantilla muestra el estado vacío cuando el servidor no devuelve productos."
                              />
                            }
                          />
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader>
                          <CardTitle>MiniCartDrawer</CardTitle>
                          <CardDescription>
                            Confirmación de producto agregado en un panel lateral sobre `Sheet` nativo: el foco queda
                            atrapado, `Esc` cierra y no hay overlay propio.
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <Button variant="primary" onClick={() => setMiniCartDemoOpen(true)}>
                            Abrir mini-carrito
                          </Button>
                        </CardContent>
                      </Card>

                      <MiniCartDrawer
                        isOpen={miniCartDemoOpen}
                        onClose={() => setMiniCartDemoOpen(false)}
                        addedItem={{
                          name: 'Torre de aros',
                          imageUrl: '/assets/brand/salepilot-mark-light.png',
                          variantName: 'Multicolor',
                          quantity: 2,
                          price: mapToMoney(8990000),
                        }}
                        cartTotal={mapToMoney(8990000)}
                        totalItemsCount={2}
                        onViewCart={() => showInfo('Ir al carrito (demostración)')}
                      />

                      <Card>
                        <CardHeader>
                          <CardTitle>StoreUnavailableState</CardTitle>
                          <CardDescription>
                            Tienda en borrador o suspendida. En la tienda reemplaza toda la pantalla; aquí se muestra
                            en línea para revisar el estado sin salir del catálogo.
                          </CardDescription>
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
              id: 'organisms',
              label: 'Organismos (Organisms)',
              content: (
                <div className="space-y-8 pt-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Dialog, Sheet (Bottom Sheet) & Toasts</CardTitle>
                      <CardDescription>
                        <b>Responsabilidad:</b> Paneles emergentes, notificaciones flotantes y diálogos nativos.
                        <br />
                        <b>Accesibilidad:</b> Uso de &lt;dialog&gt; nativo con trampa de foco y tecla Esc compatible con CSP estricta.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="flex flex-wrap items-center gap-4">
                        <Button variant="primary" onClick={() => setDialogOpen(true)}>
                          Abrir Modal (&lt;dialog&gt; Nativo)
                        </Button>

                        <Button variant="secondary" onClick={() => setSheetOpen(true)}>
                          Abrir Panel Inferior Móvil (Sheet)
                        </Button>
                      </div>

                      <div className="space-y-2 pt-4 border-t border-[var(--color-border)]">
                        <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">Probar Notificaciones Toast (aria-live)</h4>
                        <div className="flex flex-wrap items-center gap-3">
                          <Button variant="outline" size="sm" onClick={() => showSuccess('Operación completada con éxito', 'Éxito')}>
                            Toast Éxito
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => showError('No se pudo guardar el archivo', 'Error')}>
                            Toast Error
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => showWarning('La sesión expirará pronto', 'Advertencia')}>
                            Toast Advertencia
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => showInfo('Tienes 3 mensajes sin leer', 'Información')}>
                            Toast Info
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Native Dialog Modal */}
                  <Dialog
                    isOpen={dialogOpen}
                    onClose={() => setDialogOpen(false)}
                    title="Modal Accesible Nativo"
                    description="Implementado con la etiqueta HTML <dialog> sin scripts en línea"
                  >
                    <div className="space-y-4 py-2">
                      <p className="text-sm text-[var(--color-text-muted)]">
                        Este diálogo captura automáticamente el foco de teclado, permite cerrarse con la tecla ESC o haciendo clic en el fondo transparente y cumple con las reglas estrictas de CSP.
                      </p>
                      <FormField label="Observaciones">
                        <Input placeholder="Escribe algo aquí..." />
                      </FormField>
                      <div className="flex justify-end gap-2 pt-4">
                        <Button variant="outline" onClick={() => setDialogOpen(false)}>
                          Cancelar
                        </Button>
                        <Button variant="primary" onClick={() => setDialogOpen(false)}>
                          Aceptar y Guardar
                        </Button>
                      </div>
                    </div>
                  </Dialog>

                  {/* Bottom Sheet Mobile Overlay */}
                  <Sheet
                    isOpen={sheetOpen}
                    onClose={() => setSheetOpen(false)}
                    title="Opciones del Cliente"
                  >
                    <div className="space-y-4">
                      <p className="text-sm text-[var(--color-text-muted)]">
                        Sheet desplegable optimizado para teléfonos móviles con barra táctil y zonas de toque superiores a 44px.
                      </p>
                      <div className="space-y-2">
                        <Button fullWidth variant="outline" onClick={() => setSheetOpen(false)}>
                          Ver Historial de Pedidos
                        </Button>
                        <Button fullWidth variant="outline" onClick={() => setSheetOpen(false)}>
                          Enviar Mensaje por WhatsApp
                        </Button>
                        <Button fullWidth variant="danger" onClick={() => setSheetOpen(false)}>
                          Bloquear Contacto
                        </Button>
                      </div>
                    </div>
                  </Sheet>
                </div>
              ),
            },
          ]}
        />
      </div>
    </PageShell>
  );
};
