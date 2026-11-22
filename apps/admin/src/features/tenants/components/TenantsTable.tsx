import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Icon, IconButton } from '@salepilot/ui';
import { tenantPath } from '@/app/router/routes.constants';
import { formatNumber, t } from '@/shared/i18n';
import { SortableTableHead, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableRowHeader } from '@/shared/ui';
import type { Tenant } from '../api/tenantSchema';
import { formatTenantCreatedAt, planLabel } from '../lib/tenantFormat';
import type { TenantSortField } from '../lib/tenants.constants';
import type { TenantsParams } from '../lib/tenantsParams';
import { TenantStatusBadge } from './TenantStatusBadge';

export interface TenantsTableProps {
  tenants: readonly Tenant[];
  params: Pick<TenantsParams, 'sort' | 'dir'>;
  onSort: (field: TenantSortField) => void;
}

const ariaSortOf = (params: Pick<TenantsParams, 'sort' | 'dir'>, field: TenantSortField): 'ascending' | 'descending' | 'none' =>
  params.sort !== field ? 'none' : params.dir === 'asc' ? 'ascending' : 'descending';

/**
 * Tabla compacta del listado (desde `xl`, donde caben las 7 columnas sin scroll). Cabeceras ordenables con `aria-sort`
 * (el orden lo aplica el servidor sobre todo el resultado); la celda principal es un enlace a la ficha y la acción por
 * fila es solo icono (44×44). La ficha recuerda la URL del listado para volver a ella.
 */
export const TenantsTable = ({ tenants, params, onSort }: TenantsTableProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const from = `${location.pathname}${location.search}`;
  return (
    <Table aria-label={t('tenants.tableLabel')} density="compact" className="table-fixed">
      <colgroup>
        <col className="w-[28%]" />
        <col className="w-[9%]" />
        <col className="w-[14%]" />
        <col className="w-[10%]" />
        <col className="w-[13%]" />
        <col className="w-[16%]" />
        <col className="w-[10%]" />
      </colgroup>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <SortableTableHead sort={ariaSortOf(params, 'name')} onToggle={() => onSort('name')}>
            {t('tenants.columns.name')}
          </SortableTableHead>
          <TableHead>{t('tenants.columns.plan')}</TableHead>
          <SortableTableHead sort={ariaSortOf(params, 'status')} onToggle={() => onSort('status')}>
            {t('tenants.columns.status')}
          </SortableTableHead>
          <SortableTableHead sort={ariaSortOf(params, 'usersCount')} onToggle={() => onSort('usersCount')} align="right">
            {t('tenants.columns.users')}
          </SortableTableHead>
          <TableHead className="text-right">{t('tenants.columns.openOrders')}</TableHead>
          <SortableTableHead sort={ariaSortOf(params, 'createdAt')} onToggle={() => onSort('createdAt')}>
            {t('tenants.columns.createdAt')}
          </SortableTableHead>
          <TableHead className="text-right">
            <span className="sr-only">{t('tenants.columns.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tenants.map((tenant) => (
          <TableRow key={tenant.id}>
            <TableRowHeader className="min-w-0">
              <Link
                to={tenantPath(tenant.id)}
                state={{ from }}
                title={tenant.name}
                className="block truncate rounded font-semibold text-[var(--color-text)] hover:text-[var(--color-primary)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
              >
                {tenant.name}
              </Link>
              <span className="block truncate text-xs font-normal text-[var(--color-text-muted)]" title={tenant.slug}>
                {tenant.slug === '' ? t('tenants.noSlug') : tenant.slug}
              </span>
            </TableRowHeader>
            <TableCell className="truncate">{planLabel(tenant.plan)}</TableCell>
            <TableCell>
              <TenantStatusBadge status={tenant.status} />
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(tenant.usersCount)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(tenant.openOrdersCount)}</TableCell>
            <TableCell className="truncate">{formatTenantCreatedAt(tenant.createdAt)}</TableCell>
            <TableCell className="text-right">
              <IconButton
                aria-label={t('tenants.openDetail', { name: tenant.name })}
                variant="ghost"
                tabIndex={-1}
                icon={<Icon name="ChevronRight" size="sm" />}
                onClick={() => navigate(tenantPath(tenant.id), { state: { from } })}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
