import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon, IconButton, RESPONSIVE_GRID } from '@salepilot/ui';
import { tenantPath } from '@/app/router/routes.constants';
import { formatCalendarDate, formatNumber, t } from '@/shared/i18n';
import type { Tenant } from '../api/tenantSchema';
import { planLabel } from '../lib/tenantFormat';
import { TenantStatusBadge } from './TenantStatusBadge';

/**
 * Vista de tarjetas del listado (hasta `lg`; en `xl` la reemplaza la tabla: una sola vista montada). Rejilla `entity`
 * (1→2→3→4). Nombres largos se truncan con `title`; la acción es solo icono con etiqueta (44×44).
 */
export const TenantCards = ({ tenants }: { tenants: readonly Tenant[] }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const from = `${location.pathname}${location.search}`;
  return (
    <ul className={RESPONSIVE_GRID.entity}>
      {tenants.map((tenant) => (
        <li key={tenant.id} className="min-w-0">
          <article className="flex h-full min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 shadow-sm">
            <div className="flex min-w-0 items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="min-w-0 text-base font-semibold">
                  <Link
                    to={tenantPath(tenant.id)}
                    state={{ from }}
                    title={tenant.name}
                    className="block truncate rounded text-[var(--color-text)] hover:text-[var(--color-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
                  >
                    {tenant.name}
                  </Link>
                </h2>
                <p className="truncate text-xs text-[var(--color-text-muted)]" title={tenant.slug}>
                  {tenant.slug === '' ? t('tenants.noSlug') : tenant.slug}
                </p>
              </div>
              <IconButton
                aria-label={t('tenants.openDetail', { name: tenant.name })}
                variant="ghost"
                className="-mr-2 -mt-2 shrink-0"
                icon={<Icon name="ChevronRight" size="sm" />}
                onClick={() => navigate(tenantPath(tenant.id), { state: { from } })}
              />
            </div>
            <div>
              <TenantStatusBadge status={tenant.status} />
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <div className="min-w-0">
                <dt className="text-xs text-[var(--color-text-muted)]">{t('tenants.columns.plan')}</dt>
                <dd className="truncate">{planLabel(tenant.plan)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-[var(--color-text-muted)]">{t('tenants.columns.users')}</dt>
                <dd className="tabular-nums">{formatNumber(tenant.usersCount)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-[var(--color-text-muted)]">{t('tenants.columns.openOrders')}</dt>
                <dd className="tabular-nums">{formatNumber(tenant.openOrdersCount)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-xs text-[var(--color-text-muted)]">{t('tenants.columns.createdAt')}</dt>
                <dd className="truncate">{formatCalendarDate(tenant.createdAt.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}</dd>
              </div>
            </dl>
          </article>
        </li>
      ))}
    </ul>
  );
};
