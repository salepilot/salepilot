import {
  Badge,
  Button,
  Icon,
  IconButton,
  Input,
  Select,
  Skeleton,
  SortableTableHead,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  type IconName,
} from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { CatalogEntry } from '../lib/catalog.types';
import { LoadingRegion } from '@/shared/ui';
import { sampleColumn, sampleOption, sampleRow, Sample, VariantGroup } from './CatalogParts';

const BUTTON_VARIANTS = ['primary', 'secondary', 'danger', 'outline', 'ghost'] as const;
const BUTTON_SIZES = ['sm', 'md', 'lg'] as const;
const ICON_BUTTON_VARIANTS = ['primary', 'secondary', 'danger', 'outline', 'ghost'] as const;
const BADGE_VARIANTS = ['success', 'warning', 'info', 'danger', 'primary', 'neutral'] as const;
const ICON_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
const ICON_TONES = ['default', 'muted', 'primary', 'success', 'warning', 'danger'] as const;
const SKELETON_VARIANTS = ['text', 'circular', 'rectangular'] as const;
const SAMPLE_ICON: IconName = 'Search';
const OPTIONS = [1, 2, 3].map((n) => ({ value: String(n), label: sampleOption(n) }));

const sampleOptions = OPTIONS;

export const ATOM_ENTRIES: readonly CatalogEntry[] = [
  {
    id: 'button',
    name: 'Button',
    layer: 'atom',
    description: t('uiLab.components.button.description'),
    render: ({ disabled }) => (
      <div className="flex flex-col gap-4">
        <VariantGroup title="variant">
          {BUTTON_VARIANTS.map((variant) => (
            <Sample key={variant} name={variant}>
              <Button variant={variant} disabled={disabled}>
                <Icon name="Check" size="sm" />
                {t('uiLab.sample.action')}
              </Button>
            </Sample>
          ))}
        </VariantGroup>
        <VariantGroup title="size">
          {BUTTON_SIZES.map((size) => (
            <Sample key={size} name={size}>
              <Button size={size} variant="secondary" disabled={disabled}>
                {t('uiLab.sample.action')}
              </Button>
            </Sample>
          ))}
        </VariantGroup>
        <VariantGroup title="isLoading">
          <Sample name="isLoading">
            <Button isLoading disabled={disabled}>
              {t('uiLab.sample.save')}
            </Button>
          </Sample>
          <Sample name="fullWidth" className="w-full">
            <Button fullWidth disabled={disabled}>
              {t('uiLab.sample.longText')}
            </Button>
          </Sample>
        </VariantGroup>
      </div>
    ),
  },
  {
    id: 'iconButton',
    name: 'IconButton',
    layer: 'molecule',
    description: t('uiLab.components.iconButton.description'),
    render: ({ disabled }) => (
      <div className="flex flex-col gap-4">
        <VariantGroup title="variant">
          {ICON_BUTTON_VARIANTS.map((variant) => (
            <Sample key={variant} name={variant}>
              <IconButton aria-label={t('uiLab.sample.iconAction')} variant={variant} disabled={disabled} icon={<Icon name={SAMPLE_ICON} size="sm" />} />
            </Sample>
          ))}
        </VariantGroup>
        <VariantGroup title="isLoading">
          <Sample name="isLoading">
            <IconButton aria-label={t('uiLab.sample.iconAction')} isLoading disabled={disabled} />
          </Sample>
        </VariantGroup>
      </div>
    ),
  },
  {
    id: 'badge',
    name: 'Badge',
    layer: 'atom',
    description: t('uiLab.components.badge.description'),
    render: () => (
      <div className="flex flex-col gap-4">
        <VariantGroup title="variant">
          {BADGE_VARIANTS.map((variant) => (
            <Sample key={variant} name={variant}>
              <Badge variant={variant}>
                <Icon name="CircleCheck" size="xs" />
                {t('uiLab.sample.label')}
              </Badge>
            </Sample>
          ))}
        </VariantGroup>
        <VariantGroup title="size">
          <Sample name="sm">
            <Badge size="sm">{t('uiLab.sample.label')}</Badge>
          </Sample>
          <Sample name="md">
            <Badge size="md">{t('uiLab.sample.label')}</Badge>
          </Sample>
        </VariantGroup>
      </div>
    ),
  },
  {
    id: 'input',
    name: 'Input',
    layer: 'atom',
    description: t('uiLab.components.input.description'),
    render: ({ disabled }) => (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Sample name="default">
          <Input aria-label={t('uiLab.sample.label')} placeholder={t('uiLab.sample.text')} disabled={disabled} />
        </Sample>
        <Sample name="error">
          <Input aria-label={t('uiLab.sample.error')} defaultValue={t('uiLab.sample.text')} error disabled={disabled} />
        </Sample>
        <Sample name="startIcon">
          <Input aria-label={t('uiLab.sample.label')} placeholder={t('uiLab.sample.text')} startIcon={<Icon name={SAMPLE_ICON} size="sm" />} disabled={disabled} />
        </Sample>
        <Sample name="disabled">
          <Input aria-label={t('uiLab.sample.label')} defaultValue={t('uiLab.sample.text')} disabled />
        </Sample>
      </div>
    ),
  },
  {
    id: 'select',
    name: 'Select',
    layer: 'atom',
    description: t('uiLab.components.select.description'),
    render: ({ disabled }) => (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Sample name="default">
          <Select aria-label={t('uiLab.sample.label')} options={sampleOptions} disabled={disabled} />
        </Sample>
        <Sample name="error">
          <Select aria-label={t('uiLab.sample.error')} options={sampleOptions} error disabled={disabled} />
        </Sample>
      </div>
    ),
  },
  {
    id: 'textarea',
    name: 'Textarea',
    layer: 'atom',
    description: t('uiLab.components.textarea.description'),
    render: ({ disabled }) => (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Sample name="default">
          <Textarea aria-label={t('uiLab.sample.label')} rows={3} defaultValue={t('uiLab.sample.longText')} disabled={disabled} />
        </Sample>
        <Sample name="error">
          <Textarea aria-label={t('uiLab.sample.error')} rows={3} error disabled={disabled} />
        </Sample>
      </div>
    ),
  },
  {
    id: 'icon',
    name: 'Icon',
    layer: 'atom',
    description: t('uiLab.components.icon.description'),
    render: () => (
      <div className="flex flex-col gap-4">
        <VariantGroup title="size">
          {ICON_SIZES.map((size) => (
            <Sample key={size} name={size}>
              <Icon name={SAMPLE_ICON} size={size} />
            </Sample>
          ))}
        </VariantGroup>
        <VariantGroup title="variant">
          {ICON_TONES.map((variant) => (
            <Sample key={variant} name={variant}>
              <Icon name="Info" size="md" variant={variant} />
            </Sample>
          ))}
        </VariantGroup>
      </div>
    ),
  },
  {
    id: 'skeleton',
    name: 'Skeleton',
    layer: 'atom',
    description: t('uiLab.components.skeleton.description'),
    render: () => (
      <LoadingRegion>
        <div className="flex flex-col gap-3">
          {SKELETON_VARIANTS.map((variant) => (
            <Sample key={variant} name={variant}>
              <Skeleton variant={variant} className={variant === 'circular' ? 'size-10' : variant === 'rectangular' ? 'h-16 w-full' : ''} />
            </Sample>
          ))}
        </div>
      </LoadingRegion>
    ),
  },
  {
    id: 'table',
    name: 'Table',
    layer: 'atom',
    description: t('uiLab.components.table.description'),
    render: () => (
      <div className="flex flex-col gap-4">
        {(['comfortable', 'compact'] as const).map((density) => (
          <Sample key={density} name={`density="${density}"`}>
            <Table density={density}>
              <TableHeader>
                <TableRow>
                  <SortableTableHead sort="ascending" onToggle={() => undefined}>
                    {sampleColumn(1)}
                  </SortableTableHead>
                  <SortableTableHead sort="none" onToggle={() => undefined}>
                    {sampleColumn(2)}
                  </SortableTableHead>
                  <TableHead>{sampleColumn(3)}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[1, 2].map((n) => (
                  <TableRow key={n}>
                    <TableCell>{sampleRow(n)}</TableCell>
                    <TableCell>{t('uiLab.sample.value')}</TableCell>
                    <TableCell>{t('uiLab.sample.text')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Sample>
        ))}
      </div>
    ),
  },
];
