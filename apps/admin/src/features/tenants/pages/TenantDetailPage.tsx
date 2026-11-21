import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { Button, EmptyState, Icon, RESPONSIVE_GRID } from '@salepilot/ui';
import { PAGE_WIDTH_CLASSES } from '@salepilot/ui';
import { CP_PATHS } from '@/app/router/routes.constants';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useDynamicPageTitle, useOnlineStatus } from '@/shared/hooks';
import { formatDateTime, formatNumber, t } from '@/shared/i18n';
import { DetailHeader, ErrorState } from '@/shared/ui';
import type { TenantTransition } from '../api/tenantsApi';
import type { Tenant } from '../api/tenantSchema';
import { TenantDetailSkeleton } from '../components/TenantsSkeleton';
import { TenantStatusBadge } from '../components/TenantStatusBadge';
import { TenantTransitionDialog } from '../components/TenantTransitionDialog';
import { useTenant } from '../hooks/useTenant';
import { useTenantTransition } from '../hooks/useTenantTransition';
import { formatTenantCreatedAt, planLabel } from '../lib/tenantFormat';

/** El retorno solo acepta una dirección interna del listado (con su búsqueda, filtros y página); cualquier otra cosa vuelve a `/negocios`. */
const originSchema = z.object({ from: z.string().startsWith(CP_PATHS.tenants).max(300) });

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-[var(--color-text-muted)]">{label}</dt>
    <dd className="break-words text-sm font-medium text-[var(--color-text)]">{children}</dd>
  </div>
);

/**
 * Ficha de un negocio (patrón 1F «ficha con acciones»): `DetailHeader` con retorno a la izquierda, estado con icono +
 * texto, datos y agregados (sin datos de personas), advertencia de pedidos abiertos y acciones según permiso. El
 * servidor decide el acceso: ocultar «Suspender» sin `tenant:suspend` es UX, y un 403 se trata igual.
 */
const TenantDetailPage = () => {
  const { tenantId = '' } = useParams<{ tenantId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('tenant:read');
  const canChangeState = can('tenant:suspend');
  const { data, error, isLoading, isRefreshing, refresh, apply, reload: fetchFresh } = useTenant(tenantId, canRead);
  const [notice, setNotice] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const origin = originSchema.safeParse(location.state);
  const backTo = origin.success ? origin.data.from : CP_PATHS.tenants;

  const onDone = useCallback(
    (tenant: Tenant, transition: TenantTransition): void => {
      apply(tenant);
      setNotice(transition === 'suspend' ? t('tenants.detail.success.suspended') : t('tenants.detail.success.activated'));
      // El botón que abrió el diálogo desaparece al cambiar el estado: el foco pasa al título (el aviso lo anuncia).
      setFocusTick((tick) => tick + 1);
    },
    [apply],
  );
  const transition = useTenantTransition(tenantId, onDone);
  const { transition: openTransition, close: closeTransition, clearConflict } = transition;

  // Tras un conflicto (409) se recarga la ficha conservando el motivo escrito. Si el estado ya es el que se buscaba, el
  // diálogo se cierra con un aviso; si no, sigue abierto con el estado actual y una clave nueva.
  const reload = useCallback((): void => {
    clearConflict();
    void fetchFresh().then((fresh) => {
      if (fresh === null || openTransition === null) return;
      if (openTransition === 'suspend' && fresh.status === 'suspended') {
        closeTransition();
        setNotice(t('tenants.detail.success.alreadySuspended'));
      } else if (openTransition === 'activate' && fresh.status !== 'suspended') {
        closeTransition();
        setNotice(t('tenants.detail.success.alreadyActive'));
      }
    });
  }, [clearConflict, fetchFresh, openTransition, closeTransition]);

  // Título propio también en rutas dinámicas y foco al h1 cuando la ficha termina de cargar.
  useDynamicPageTitle(data ? `${data.name} · ${t('routeTitles.tenants')}` : t('routeTitles.tenants'));
  const focusedFor = useRef<string | null>(null);
  useEffect(() => {
    if (data && focusedFor.current !== data.id) {
      focusedFor.current = data.id;
      headingRef.current?.focus({ preventScroll: true });
    }
  }, [data]);

  useEffect(() => {
    if (focusTick > 0) headingRef.current?.focus({ preventScroll: true });
  }, [focusTick]);

  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';
  const notFound = kind === 'not_found';
  const isSuspended = data?.status === 'suspended';
  const actions = data && canChangeState ? (
    isSuspended ? (
      <Button variant="primary" onClick={() => transition.open('activate')}>
        <Icon name="Play" size="sm" />
        {t('tenants.detail.actions.activate')}
      </Button>
    ) : (
      <Button variant="danger" onClick={() => transition.open('suspend')}>
        <Icon name="Pause" size="sm" />
        {t('tenants.detail.actions.suspend')}
      </Button>
    )
  ) : undefined;

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} flex flex-col gap-6`}>
      <DetailHeader
        backTo={backTo}
        headingRef={headingRef}
        isLoading={isLoading}
        title={data?.name ?? t('routeTitles.tenants')}
        badges={data ? <TenantStatusBadge status={data.status} /> : undefined}
        subtitle={data ? (data.slug === '' ? t('tenants.noSlug') : data.slug) : undefined}
        actions={actions}
      />

      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>

      {forbidden ? (
        <EmptyState title={t('tenants.detail.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : null}
      {!forbidden && notFound ? (
        <EmptyState
          title={t('tenants.detail.notFoundTitle')}
          description={t('tenants.detail.notFoundBody')}
          icon={<Icon name="Store" size="lg" />}
          actionLabel={t('tenants.detail.backToList')}
          actionIcon={<Icon name="ArrowLeft" size="sm" />}
          onAction={() => navigate(CP_PATHS.tenants)}
        />
      ) : null}
      {!forbidden && !notFound && error !== null && !isLoading && !isRefreshing ? (
        <ErrorState error={error} title={t('tenants.detail.loadErrorTitle')} onRetry={refresh} />
      ) : null}
      {isLoading ? <TenantDetailSkeleton /> : null}

      {data ? (
        <div aria-busy={isRefreshing} className={`flex flex-col gap-6 ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          {!isSuspended && data.openOrdersCount > 0 && canChangeState ? (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
              <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
              <p>{t('tenants.detail.openOrdersWarning', { count: data.openOrdersCount })}</p>
            </div>
          ) : null}

          <section aria-labelledby="tenant-data-title" className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 id="tenant-data-title" className="text-base font-semibold">
                {t('tenants.detail.data.title')}
              </h2>
              {/* Enlace al panel con el id opaco ya puesto: nadie tiene que copiarlo. El permiso real lo impone el servidor. */}
              {can('metrics:read_aggregate') ? (
                <Link
                  to={`${CP_PATHS.dashboard}?tenantId=${encodeURIComponent(data.id)}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-[var(--color-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                >
                  <Icon name="ChartLine" size="sm" />
                  {t('tenants.detail.viewMetrics')}
                </Link>
              ) : null}
            </div>
            <dl className={RESPONSIVE_GRID.form}>
              <Fact label={t('tenants.detail.data.plan')}>{planLabel(data.plan)}</Fact>
              <Fact label={t('tenants.detail.data.users')}>{formatNumber(data.usersCount)}</Fact>
              <Fact label={t('tenants.detail.data.openOrders')}>{formatNumber(data.openOrdersCount)}</Fact>
              <Fact label={t('tenants.detail.data.createdAt')}>{formatTenantCreatedAt(data.createdAt)}</Fact>
              <Fact label={t('tenants.detail.data.slug')}>{data.slug === '' ? t('tenants.detail.none') : data.slug}</Fact>
              {/* Solo la versión enmascarada: el catálogo de permisos del Control Plane no tiene `see_full_pii`, así que no hay revelar ni copiar. */}
              <Fact label={t('tenants.detail.data.owner')}>{data.ownerContactMasked ?? t('tenants.detail.none')}</Fact>
            </dl>
          </section>

          {isSuspended ? (
            <section aria-labelledby="tenant-change-title" className="rounded-2xl border border-[var(--color-danger-text)]/30 bg-[var(--color-surface-card)] p-5">
              <h2 id="tenant-change-title" className="mb-4 text-base font-semibold">
                {t('tenants.detail.lastChange.title')}
              </h2>
              <dl className="flex flex-col gap-3">
                <Fact label={t('tenants.detail.lastChange.reason')}>{data.suspendedReason ?? t('tenants.detail.none')}</Fact>
                <div className={RESPONSIVE_GRID.form}>
                  <Fact label={t('tenants.detail.lastChange.at')}>{data.suspendedAt ? formatDateTime(data.suspendedAt) : t('tenants.detail.none')}</Fact>
                  {/* De quien lo hizo, solo el rol: nunca su nombre ni su identificador. */}
                  <Fact label={t('tenants.detail.lastChange.by')}>{data.suspendedByRole ? t(`roles.${data.suspendedByRole}`) : t('tenants.detail.none')}</Fact>
                </div>
              </dl>
            </section>
          ) : null}
        </div>
      ) : null}

      {data ? <TenantTransitionDialog tenant={data} state={transition} onReload={reload} /> : null}
    </div>
  );
};

export default TenantDetailPage;
