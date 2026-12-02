import { useState } from 'react';
import { Button, Icon, IconButton, Skeleton } from '@salepilot/ui';
import { CP_PATHS } from '@/app/router/routes.constants';
import { useMutation } from '@/shared/hooks';
import { formatCalendarDate, t } from '@/shared/i18n';
import {
  DetailHeader,
  Dialog,
  EnvironmentBanner,
  ErrorState,
  Fact,
  ListToolbar,
  LoadingRegion,
  Pagination,
  Pill,
  ReasonDialog,
  RoleBadge,
  SELECT_CLASSES,
  SortableTableHead,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
} from '@/shared/ui';
import { LabBlock } from '../components/LabBlock';
import type { LabEntryDef } from '../lib/labEntry';
import { LAB_ENVIRONMENTS, LAB_SAMPLE_DATE, LAB_SAMPLE_ID, LAB_SAMPLE_ROLES, LAB_SERVER_ERROR } from '../uilab.constants';
import { SAMPLE_PAGINATION, SAMPLE_SELECT_OPTIONS, SAMPLE_TENANTS, SAMPLE_TEXT, type SampleTenant } from '../uilab.samples.constants';

const NOOP = () => undefined;
const ROW = 'flex flex-wrap items-center gap-3';

const STATUS_ICONS = { success: 'CircleCheck', warning: 'Clock', danger: 'Ban', info: 'Info', neutral: 'Info' } as const;
const STATUS_TEXT_KEYS = {
  success: 'uiLab.status.toneSuccess',
  warning: 'uiLab.status.toneWarning',
  danger: 'uiLab.status.toneDanger',
  info: 'uiLab.status.toneInfo',
  neutral: 'uiLab.status.toneNeutral',
} as const;
const PILL_TONES = ['success', 'info', 'warning', 'danger', 'neutral'] as const;

const DetailHeaderSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="cp-detail-complete" title={t('uiLab.blocks.composition')}>
      <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.navigation.detailHint')}</p>
      <DetailHeader
        title={t('uiLab.navigation.sampleTitle')}
        subtitle={LAB_SAMPLE_ID}
        backTo={CP_PATHS.uiLab}
        badges={<Pill tone="success" icon="CircleCheck">{t('uiLab.status.toneSuccess')}</Pill>}
        actions={
          <Button size="sm">
            <Icon name="Save" size="sm" />
            {t('uiLab.navigation.sampleAction')}
          </Button>
        }
      />
    </LabBlock>
    <LabBlock id="cp-detail-loading" title={t('uiLab.blocks.loading')}>
      <DetailHeader title="" backTo={CP_PATHS.uiLab} isLoading />
    </LabBlock>
  </div>
);

type OpenDialog = 'plain' | 'locked' | null;

const DialogSample = () => {
  const [open, setOpen] = useState<OpenDialog>(null);
  const close = () => setOpen(null);
  return (
    <LabBlock id="cp-dialog" title={t('uiLab.blocks.interactive')}>
      <div className={ROW}>
        <Button variant="outline" onClick={() => setOpen('plain')}>
          <Icon name="Eye" size="sm" />
          {t('uiLab.dialogs.plainOpen')}
        </Button>
        <Button variant="danger" onClick={() => setOpen('locked')}>
          <Icon name="Ban" size="sm" />
          {t('uiLab.blocks.notDismissible')}
        </Button>
      </div>
      <Dialog open={open === 'plain'} onClose={close} title={t('uiLab.dialogs.plainTitle')} description={t('uiLab.dialogs.plainBody')}>
        <Button variant="outline" onClick={close}>
          <Icon name="X" size="sm" />
          {t('uiLab.dialogs.close')}
        </Button>
      </Dialog>
      <Dialog open={open === 'locked'} onClose={close} title={t('uiLab.dialogs.criticalTitle')} description={t('uiLab.dialogs.criticalBody')} dismissible={false}>
        <Button variant="outline" onClick={close}>
          <Icon name="X" size="sm" />
          {t('uiLab.dialogs.close')}
        </Button>
      </Dialog>
    </LabBlock>
  );
};

const EnvironmentBannerSample = () => (
  <LabBlock id="cp-environment" title={t('uiLab.status.environmentTitle')}>
    <div className="flex flex-col gap-2 overflow-hidden rounded-xl border border-[var(--color-border)]">
      {LAB_ENVIRONMENTS.map((environment) => (
        <EnvironmentBanner key={environment} environment={environment} />
      ))}
    </div>
  </LabBlock>
);

const ErrorStateSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="cp-error-server" title={t('uiLab.status.errorTitle')}>
      <ErrorState error={LAB_SERVER_ERROR} title={t('uiLab.status.errorRetry')} onRetry={NOOP} />
    </LabBlock>
    <LabBlock id="cp-error-plain" title={t('uiLab.blocks.compact')}>
      <ErrorState />
    </LabBlock>
  </div>
);

const FactSample = () => (
  <LabBlock id="cp-facts" title={t('uiLab.data.factsTitle')}>
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Fact label={t('uiLab.data.factOne')}>{LAB_SAMPLE_ID}</Fact>
      <Fact label={t('uiLab.data.factTwo')}>{formatCalendarDate(LAB_SAMPLE_DATE)}</Fact>
      <Fact label={t('uiLab.table.colName')}>{t('uiLab.data.factLong')}</Fact>
    </dl>
  </LabBlock>
);

const ListToolbarSample = () => (
  <LabBlock id="cp-toolbar" title={t('uiLab.data.toolbarTitle')}>
    <ListToolbar summary={t('uiLab.data.toolbarSummary', { count: SAMPLE_TENANTS.length })} />
    <ListToolbar summary="" isLoading>
      <span className="text-xs text-[var(--color-text-muted)]">{t('uiLab.data.toolbarLoading')}</span>
    </ListToolbar>
  </LabBlock>
);

const LoadingRegionSample = () => (
  <LabBlock id="cp-loading" title={t('uiLab.status.loadingTitle')}>
    <LoadingRegion className="space-y-2">
      <Skeleton className="h-10 rounded-xl" />
      <Skeleton className="h-10 w-2/3 rounded-xl" />
    </LoadingRegion>
  </LabBlock>
);

const PaginationSample = () => {
  const [page, setPage] = useState<number>(SAMPLE_PAGINATION.current);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="cp-pagination" title={t('uiLab.data.paginationTitle')}>
        <Pagination currentPage={page} totalPages={SAMPLE_PAGINATION.total} onPageChange={setPage} />
      </LabBlock>
      <LabBlock id="cp-pagination-busy" title={t('uiLab.blocks.loading')}>
        <Pagination currentPage={SAMPLE_PAGINATION.current} totalPages={SAMPLE_PAGINATION.total} onPageChange={NOOP} isBusy />
      </LabBlock>
    </div>
  );
};

const PillSample = () => (
  <LabBlock id="cp-pills" title={t('uiLab.status.pillsTitle')}>
    <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.status.pillsHint')}</p>
    <div className={ROW}>
      {PILL_TONES.map((tone) => (
        <Pill key={tone} tone={tone} icon={STATUS_ICONS[tone]}>
          {t(STATUS_TEXT_KEYS[tone])}
        </Pill>
      ))}
    </div>
  </LabBlock>
);

const ReasonDialogSample = () => {
  const [open, setOpen] = useState<'reason' | 'critical' | null>(null);
  const close = () => setOpen(null);
  // Sin red: la muestra confirma al instante y cierra, como lo haría una acción que el servidor aceptó.
  const mutation = useMutation<string, null>(
    () => Promise.resolve(null),
    () => close(),
  );
  return (
    <LabBlock id="cp-reason" title={t('uiLab.blocks.interactive')}>
      <div className={ROW}>
        <Button variant="outline" onClick={() => setOpen('reason')}>
          <Icon name="Pencil" size="sm" />
          {t('uiLab.dialogs.reasonOpen')}
        </Button>
        <Button variant="danger" onClick={() => setOpen('critical')}>
          <Icon name="Ban" size="sm" />
          {t('uiLab.dialogs.criticalOpen')}
        </Button>
      </div>
      <ReasonDialog
        open={open === 'reason'}
        onClose={close}
        title={t('uiLab.dialogs.reasonTitle')}
        description={t('uiLab.dialogs.reasonBody')}
        confirmLabel={t('uiLab.dialogs.reasonConfirm')}
        confirmIcon="Check"
        mutation={mutation}
      />
      <ReasonDialog
        open={open === 'critical'}
        onClose={close}
        title={t('uiLab.dialogs.criticalTitle')}
        description={t('uiLab.dialogs.criticalBody')}
        confirmLabel={t('uiLab.dialogs.criticalConfirm')}
        confirmIcon="Ban"
        critical
        mutation={mutation}
      />
    </LabBlock>
  );
};

const RoleBadgeSample = () => (
  <LabBlock id="cp-roles" title={t('uiLab.status.rolesTitle')}>
    <div className={ROW}>
      {LAB_SAMPLE_ROLES.map((role) => (
        <RoleBadge key={role} role={role} />
      ))}
    </div>
  </LabBlock>
);

const SelectClassesSample = () => (
  <LabBlock id="cp-select" title={t('uiLab.forms.select')}>
    <select aria-label={t('uiLab.forms.select')} className={SELECT_CLASSES} defaultValue={SAMPLE_SELECT_OPTIONS[0]?.value}>
      {SAMPLE_SELECT_OPTIONS.map((option) => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
        </option>
      ))}
    </select>
    <select aria-label={t('uiLab.blocks.disabled')} className={`${SELECT_CLASSES} opacity-50`} disabled>
      <option>{SAMPLE_TEXT.optionOne}</option>
    </select>
  </LabBlock>
);

const SwitchSample = () => {
  const [checked, setChecked] = useState(false);
  return (
    <LabBlock id="cp-switch" title={t('uiLab.blocks.states')}>
      <Switch label={t('uiLab.forms.switch')} description={t('uiLab.forms.switchHint')} checked={checked} onChange={setChecked} />
      <Switch label={t('uiLab.blocks.disabled')} checked onChange={NOOP} disabled />
    </LabBlock>
  );
};

type SortDirection = 'ascending' | 'descending';

const TableSample = () => {
  const [direction, setDirection] = useState<SortDirection>('ascending');
  const rows: readonly SampleTenant[] = direction === 'ascending' ? SAMPLE_TENANTS : [...SAMPLE_TENANTS].reverse();
  return (
    <LabBlock id="cp-table" title={t('uiLab.data.tableTitle')}>
      <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.data.tableHint')}</p>
      <Table>
        <TableHeader>
          <TableRow>
            <SortableTableHead sort={direction} onToggle={() => setDirection(direction === 'ascending' ? 'descending' : 'ascending')}>
              {t('uiLab.table.colName')}
            </SortableTableHead>
            <TableHead>{t('uiLab.table.colPlan')}</TableHead>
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
                <IconButton aria-label={t('uiLab.data.rowOpen', { name: tenant.name })} variant="outline" icon={<Icon name="Eye" size="sm" />} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </LabBlock>
  );
};

export const CONTROL_PLANE_ENTRIES: readonly LabEntryDef[] = [
  { id: 'controlPlane-detailHeader', name: 'DetailHeader', layer: 'controlPlane', icon: 'ArrowLeft', Sample: DetailHeaderSample },
  { id: 'controlPlane-dialog', name: 'Dialog', layer: 'controlPlane', icon: 'Layers', Sample: DialogSample },
  { id: 'controlPlane-environmentBanner', name: 'EnvironmentBanner', layer: 'controlPlane', icon: 'Monitor', Sample: EnvironmentBannerSample },
  { id: 'controlPlane-errorState', name: 'ErrorState', layer: 'controlPlane', icon: 'TriangleAlert', Sample: ErrorStateSample },
  { id: 'controlPlane-fact', name: 'Fact', layer: 'controlPlane', icon: 'Info', Sample: FactSample },
  { id: 'controlPlane-listToolbar', name: 'ListToolbar', layer: 'controlPlane', icon: 'Table2', Sample: ListToolbarSample },
  { id: 'controlPlane-loadingRegion', name: 'LoadingRegion', layer: 'controlPlane', icon: 'RefreshCw', Sample: LoadingRegionSample },
  { id: 'controlPlane-pagination', name: 'Pagination', layer: 'controlPlane', icon: 'ChevronRight', Sample: PaginationSample },
  { id: 'controlPlane-pill', name: 'Pill', layer: 'controlPlane', icon: 'Tag', Sample: PillSample },
  { id: 'controlPlane-reasonDialog', name: 'ReasonDialog', layer: 'controlPlane', icon: 'ScrollText', Sample: ReasonDialogSample },
  { id: 'controlPlane-roleBadge', name: 'RoleBadge', layer: 'controlPlane', icon: 'UserCheck', Sample: RoleBadgeSample },
  { id: 'controlPlane-selectClasses', name: 'SELECT_CLASSES', layer: 'controlPlane', icon: 'ChevronDown', Sample: SelectClassesSample },
  { id: 'controlPlane-switch', name: 'Switch', layer: 'controlPlane', icon: 'Play', Sample: SwitchSample },
  { id: 'controlPlane-table', name: 'Table', layer: 'controlPlane', icon: 'Table2', Sample: TableSample, also: 'TableHeader TableBody TableRow TableHead SortableTableHead TableCell TableRowHeader' },
];
