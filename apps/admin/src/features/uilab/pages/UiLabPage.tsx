import { useState, type ReactNode } from 'react';
import { Button, EmptyState, FormField, Icon, IconButton, Input, PageHeader, RESPONSIVE_BREAKPOINTS, Skeleton, type IconName } from '@salepilot/ui';
import type { CpRole } from '@salepilot/auth-rbac';
import { useSession } from '@/features/auth';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { RoleBadge, Switch, SELECT_CLASSES } from '@/shared/ui';

const VARIANTS = ['primary', 'secondary', 'danger', 'outline', 'ghost'] as const;
const SIZES = ['sm', 'md', 'lg'] as const;
const ICONS: readonly IconName[] = ['Search', 'Plus', 'Save', 'Trash2', 'RefreshCw', 'Eye', 'Lock'];
/** Anchos de verificación del Control Plane (los 6 que exige la regla de responsive). */
const WIDTHS = [360, 640, 768, 1024, 1280, 1536] as const;
const SAMPLE_ROLES: readonly CpRole[] = ['SUPER_ADMIN', 'DESIGN_ADMIN'];
const BREAKPOINT_NAMES = Object.keys(RESPONSIVE_BREAKPOINTS);

const Block = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id} className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
    <h2 id={id} className="text-base font-semibold">
      {title}
    </h2>
    {children}
  </section>
);

/**
 * Laboratorio UI (patrón 1F «catálogo»): los componentes reales de `packages/ui` con sus variantes, sin copias de
 * demostración, y un banco de pruebas que verifica ancho (360 a 1536 px) y estado deshabilitado. Es de solo lectura:
 * exige `uilab:read` y no llama a ninguna operación del API.
 */
const UiLabPage = () => {
  usePageTitle('routeTitles.uiLab');
  const { can } = useSession();
  const [disabled, setDisabled] = useState(false);
  const [width, setWidth] = useState<number>(WIDTHS[0]);
  const [checked, setChecked] = useState(false);

  if (!can('uilab:read')) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t('routeTitles.uiLab')} description={t('uiLab.subtitle')} />
        <EmptyState title={t('uiLab.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.uiLab')} description={t('uiLab.subtitle')} />

      <Block id="uilab-bench" title={t('uiLab.bench.title')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <FormField label={t('uiLab.bench.width')} hint={t('uiLab.bench.widthHint', { breakpoints: BREAKPOINT_NAMES.join(', ') })}>
            <select className={SELECT_CLASSES} value={width} onChange={(event) => setWidth(Number(event.target.value))}>
              {WIDTHS.map((option) => (
                <option key={option} value={option}>
                  {t('uiLab.bench.widthOption', { px: option })}
                </option>
              ))}
            </select>
          </FormField>
          <Switch label={t('uiLab.bench.disabled')} checked={disabled} onChange={setDisabled} />
        </div>
      </Block>

      {/* El ancho de la muestra es un valor calculado: se asigna por CSSOM (única excepción de estilos en línea). */}
      <div className="max-w-full overflow-x-auto rounded-2xl border border-dashed border-[var(--color-border)] p-3">
        <div className="mx-auto flex flex-col gap-6" style={{ width, maxWidth: '100%' }}>
          <Block id="uilab-buttons" title={t('uiLab.buttons.title')}>
            <div className="flex flex-col gap-3">
              {VARIANTS.map((variant) => (
                <div key={variant} className="flex flex-wrap items-center gap-2">
                  <span className="w-24 text-xs text-[var(--color-text-muted)]">{variant}</span>
                  {SIZES.map((size) => (
                    <Button key={size} variant={variant} size={size} disabled={disabled}>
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
          </Block>

          <Block id="uilab-iconbuttons" title={t('uiLab.iconButtons.title')}>
            <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.iconButtons.hint')}</p>
            <div className="flex flex-wrap gap-2">
              {ICONS.map((name) => (
                <IconButton key={name} aria-label={t('uiLab.iconButtons.label', { name })} variant="outline" icon={<Icon name={name} size="sm" />} disabled={disabled} />
              ))}
            </div>
          </Block>

          <Block id="uilab-forms" title={t('uiLab.forms.title')}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label={t('uiLab.forms.normal')} hint={t('uiLab.forms.hint')}>
                <Input placeholder={t('uiLab.forms.placeholder')} disabled={disabled} />
              </FormField>
              <FormField label={t('uiLab.forms.error')} error={t('uiLab.forms.errorText')}>
                <Input defaultValue={t('uiLab.forms.errorValue')} error disabled={disabled} />
              </FormField>
              <FormField label={t('uiLab.forms.withIcon')}>
                <Input startIcon={<Icon name="Search" size="sm" />} placeholder={t('uiLab.forms.search')} disabled={disabled} />
              </FormField>
              <Switch label={t('uiLab.forms.switch')} description={checked ? t('flags.globalOn') : t('flags.globalOff')} checked={checked} onChange={setChecked} disabled={disabled} />
            </div>
          </Block>

          <Block id="uilab-status" title={t('uiLab.status.title')}>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_ROLES.map((role) => (
                <RoleBadge key={role} role={role} />
              ))}
            </div>
            <div role="status" aria-busy="true">
              <span className="sr-only">{t('common.loading')}</span>
              <Skeleton className="h-10 rounded-xl" />
            </div>
            <EmptyState title={t('uiLab.status.emptyTitle')} description={t('uiLab.status.emptyBody')} icon={<Icon name="Inbox" size="lg" />} />
          </Block>
        </div>
      </div>
    </div>
  );
};

export default UiLabPage;
