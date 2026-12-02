import { useState } from 'react';
import { Icon, IconButton } from '@salepilot/ui';
import { formatCalendarDate, t } from '@/shared/i18n';
import { Fact, ListToolbar, Pagination, Pill, SortableTableHead, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableRowHeader } from '@/shared/ui';
import { LabBlock } from '../components/LabBlock';
import { LAB_PAGINATION, LAB_SAMPLE_DATE, LAB_SAMPLE_ID, LAB_TENANTS } from '../uilab.constants';

type SortDirection = 'ascending' | 'descending';

const STATUS_ICONS = { success: 'CircleCheck', warning: 'Clock', danger: 'Ban', info: 'Info', neutral: 'Info' } as const;
const STATUS_TEXT_KEYS = {
  success: 'uiLab.status.toneSuccess',
  warning: 'uiLab.status.toneWarning',
  danger: 'uiLab.status.toneDanger',
  info: 'uiLab.status.toneInfo',
  neutral: 'uiLab.status.toneNeutral',
} as const;

/** Datos: la tabla compacta del Control Plane, la paginación, la barra de listado y los pares de una ficha. */
export const DataSection = () => {
  const [direction, setDirection] = useState<SortDirection>('ascending');
  const [page, setPage] = useState<number>(LAB_PAGINATION.current);
  const rows = direction === 'ascending' ? LAB_TENANTS : [...LAB_TENANTS].reverse();

  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="uilab-table" title={t('uiLab.data.tableTitle')}>
        <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.data.tableHint')}</p>
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead sort={direction} onToggle={() => setDirection(direction === 'ascending' ? 'descending' : 'ascending')}>
                {t('uiLab.data.colName')}
              </SortableTableHead>
              <TableHead>{t('uiLab.data.colPlan')}</TableHead>
              <TableHead>{t('uiLab.data.colStatus')}</TableHead>
              <TableHead className="w-16 text-right">{t('uiLab.data.colAction')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((tenant) => (
              <TableRow key={tenant.id}>
                <TableRowHeader className="break-words">{tenant.name}</TableRowHeader>
                <TableCell>{tenant.plan}</TableCell>
                <TableCell>
                  <Pill tone={tenant.tone} icon={STATUS_ICONS[tenant.tone]}>
                    {t(STATUS_TEXT_KEYS[tenant.tone])}
                  </Pill>
                </TableCell>
                <TableCell className="text-right">
                  <IconButton
                    aria-label={t('uiLab.data.rowOpen', { name: tenant.name })}
                    variant="outline"
                    icon={<Icon name="Eye" size="sm" />}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </LabBlock>

      <LabBlock id="uilab-pagination" title={t('uiLab.data.paginationTitle')}>
        <Pagination currentPage={page} totalPages={LAB_PAGINATION.total} onPageChange={setPage} />
      </LabBlock>

      <LabBlock id="uilab-toolbar" title={t('uiLab.data.toolbarTitle')}>
        <ListToolbar summary={t('uiLab.data.toolbarSummary', { count: LAB_TENANTS.length })} />
        <ListToolbar summary="" isLoading>
          <span className="text-xs text-[var(--color-text-muted)]">{t('uiLab.data.toolbarLoading')}</span>
        </ListToolbar>
      </LabBlock>

      <LabBlock id="uilab-facts" title={t('uiLab.data.factsTitle')}>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Fact label={t('uiLab.data.factOne')}>{LAB_SAMPLE_ID}</Fact>
          <Fact label={t('uiLab.data.factTwo')}>{formatCalendarDate(LAB_SAMPLE_DATE)}</Fact>
          <Fact label={t('uiLab.data.colName')}>{t('uiLab.data.factLong')}</Fact>
        </dl>
      </LabBlock>
    </div>
  );
};
