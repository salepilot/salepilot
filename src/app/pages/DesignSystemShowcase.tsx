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
  useToast,
} from '../../shared/ui';
import { useTheme } from '../../shared/theme/ThemeContext';
import { Check, Search, Bell, Heart, Sun, Moon, Monitor, Palette, Sparkles } from 'lucide-react';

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
