import { useState } from 'react';
import { Icon, type IconName } from '@salepilot/ui';
import {
  Avatar,
  Badge,
  BrandLogo,
  Button,
  Card,
  CardButton,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  ColorInput,
  ConfidenceBadge,
  FacebookBrandIcon,
  IconTile,
  InstagramBrandIcon,
  Input,
  LinkButton,
  LinkedInBrandIcon,
  SafeHtml,
  Select,
  Skeleton,
  SortableTableHead,
  SourceChip,
  Spinner,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader,
  Textarea,
  TextLink,
  TikTokBrandIcon,
  WhatsAppBrandIcon,
  XBrandIcon,
  YouTubeBrandIcon,
} from '@salepilot/ui/atoms/index';
import { CP_PATHS } from '@/app/router/routes.constants';
import { t } from '@/shared/i18n';
import { LabBlock } from '../components/LabBlock';
import type { LabEntryDef } from '../lib/labEntry';
import { SAMPLE_CONTRACT } from '../uilab.contract.constants';
import {
  SAMPLE_AVATAR_SIZES,
  SAMPLE_BADGE_SIZES,
  SAMPLE_BADGE_VARIANTS,
  SAMPLE_BUTTON_SIZES,
  SAMPLE_BUTTON_VARIANTS,
  SAMPLE_COLOR,
  SAMPLE_ICON_SIZES,
  SAMPLE_ICON_TILE_TONES,
  SAMPLE_ICON_VARIANTS,
  SAMPLE_ICONS,
  SAMPLE_IMAGES,
  SAMPLE_SELECT_OPTIONS,
  SAMPLE_SELECT_SINGLE,
  SAMPLE_SIZES,
  SAMPLE_SKELETON_VARIANTS,
  SAMPLE_TABLE_DENSITIES,
  SAMPLE_TENANTS,
  SAMPLE_TEXT,
} from '../uilab.samples.constants';

const ROW = 'flex flex-wrap items-center gap-3';
const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2';

const AvatarSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="atoms-avatar-sizes" title={t('uiLab.blocks.sizes')}>
      <div className={ROW}>
        {SAMPLE_AVATAR_SIZES.map((size) => (
          <Avatar key={size} name={SAMPLE_TEXT.person} src={SAMPLE_IMAGES.a} size={size} />
        ))}
      </div>
    </LabBlock>
    <LabBlock id="atoms-avatar-fallback" title={t('uiLab.blocks.fallback')}>
      <div className={ROW}>
        <Avatar name={SAMPLE_TEXT.person} />
        <Avatar name={SAMPLE_TEXT.personShort} />
        <Avatar />
        <Avatar name={SAMPLE_TEXT.business} src={SAMPLE_IMAGES.b} imageFit="contain" />
      </div>
    </LabBlock>
  </div>
);

const BadgeSample = () => (
  <LabBlock id="atoms-badge-variants" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-col gap-3">
      {SAMPLE_BADGE_SIZES.map((size) => (
        <div key={size} className={ROW}>
          {SAMPLE_BADGE_VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant} size={size}>
              {variant}
            </Badge>
          ))}
        </div>
      ))}
    </div>
  </LabBlock>
);

const BRAND_ICONS = [InstagramBrandIcon, FacebookBrandIcon, TikTokBrandIcon, XBrandIcon, YouTubeBrandIcon, WhatsAppBrandIcon, LinkedInBrandIcon];

const BrandIconsSample = () => (
  <LabBlock id="atoms-brandicons" title={t('uiLab.blocks.examples')}>
    <div className={ROW}>
      {BRAND_ICONS.map((BrandIcon, index) => (
        <BrandIcon key={index} className="h-6 w-6 text-[var(--color-text)]" />
      ))}
    </div>
  </LabBlock>
);

const BrandLogoSample = () => (
  <LabBlock id="atoms-brandlogo" title={t('uiLab.blocks.variants')}>
    <div className={ROW}>
      <BrandLogo variant="full" className="h-10 w-40" alt={t('common.appName')} />
      <BrandLogo variant="mark" className="h-10 w-10" alt={t('common.appName')} />
    </div>
  </LabBlock>
);

const ButtonSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="atoms-button-variants" title={t('uiLab.blocks.variants')}>
      <div className="flex flex-col gap-3">
        {SAMPLE_BUTTON_VARIANTS.map((variant) => (
          <div key={variant} className={ROW}>
            <span className="w-24 text-xs text-[var(--color-text-muted)]">{variant}</span>
            {SAMPLE_BUTTON_SIZES.map((size) => (
              <Button key={size} variant={variant} size={size}>
                <Icon name="Save" size="sm" />
                {size}
              </Button>
            ))}
          </div>
        ))}
      </div>
    </LabBlock>
    <LabBlock id="atoms-button-inverse" title={t('uiLab.blocks.onDark')}>
      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[var(--color-primary)] p-4">
        <Button variant="inverse">
          <Icon name="Plus" size="sm" />
          {SAMPLE_TEXT.action}
        </Button>
      </div>
    </LabBlock>
    <LabBlock id="atoms-button-states" title={t('uiLab.blocks.states')}>
      <div className={ROW}>
        <Button isLoading>{t('uiLab.blocks.loading')}</Button>
        <Button disabled>{t('uiLab.blocks.disabled')}</Button>
        <Button fullWidth variant="outline">
          {t('uiLab.blocks.fullWidth')}
        </Button>
      </div>
    </LabBlock>
  </div>
);

const CardSample = () => (
  <LabBlock id="atoms-card-composition" title={t('uiLab.blocks.composition')}>
    <Card>
      <CardHeader>
        <CardTitle>{SAMPLE_TEXT.title}</CardTitle>
        <CardDescription>{SAMPLE_TEXT.subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm">{SAMPLE_TEXT.body}</p>
      </CardContent>
      <CardFooter>
        <Button variant="outline" size="sm">
          {SAMPLE_TEXT.action}
        </Button>
      </CardFooter>
    </Card>
  </LabBlock>
);

const CardButtonSample = () => {
  const [selected, setSelected] = useState<string>(SAMPLE_TEXT.optionOne);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="atoms-cardbutton-filter" title={t('uiLab.blocks.interactive')}>
        <div className={GRID}>
          {[SAMPLE_TEXT.optionOne, SAMPLE_TEXT.optionTwo].map((option) => (
            <CardButton key={option} pressed={selected === option} onClick={() => setSelected(option)}>
              <span className="text-sm font-medium">{option}</span>
            </CardButton>
          ))}
        </div>
      </LabBlock>
      <LabBlock id="atoms-cardbutton-disabled" title={t('uiLab.blocks.disabled')}>
        <CardButton disabled>
          <span className="text-sm font-medium">{SAMPLE_TEXT.optionThree}</span>
        </CardButton>
      </LabBlock>
    </div>
  );
};

const CheckboxSample = () => {
  const [checked, setChecked] = useState(true);
  return (
    <LabBlock id="atoms-checkbox-states" title={t('uiLab.blocks.states')}>
      <Checkbox label={SAMPLE_TEXT.label} description={SAMPLE_TEXT.hint} checked={checked} onChange={(event) => setChecked(event.target.checked)} />
      <Checkbox label={t('uiLab.blocks.unchecked')} checked={false} onChange={() => undefined} />
      <Checkbox label={t('uiLab.blocks.error')} description={SAMPLE_TEXT.error} error checked={false} onChange={() => undefined} />
      <Checkbox label={t('uiLab.blocks.disabled')} disabled checked onChange={() => undefined} />
    </LabBlock>
  );
};

const ColorInputSample = () => {
  const [color, setColor] = useState<string>(SAMPLE_COLOR);
  return (
    <LabBlock id="atoms-colorinput-states" title={t('uiLab.blocks.states')}>
      <div className={ROW}>
        <ColorInput aria-label={SAMPLE_TEXT.label} value={color} onChange={(event) => setColor(event.target.value)} />
        <span className="font-mono text-sm">{color}</span>
        <ColorInput aria-label={t('uiLab.blocks.disabled')} value={SAMPLE_COLOR} disabled onChange={() => undefined} />
      </div>
    </LabBlock>
  );
};

const CONFIDENCE_VALUES = [98, 72, 35] as const;

const ConfidenceBadgeSample = () => (
  <LabBlock id="atoms-confidencebadge" title={t('uiLab.blocks.examples')}>
    <div className={ROW}>
      {CONFIDENCE_VALUES.map((value) => (
        <ConfidenceBadge key={value} value={value} />
      ))}
    </div>
  </LabBlock>
);

const NAMED_ICONS: readonly IconName[] = [...SAMPLE_ICONS, 'Store', 'Users', 'Info'];

const IconSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="atoms-icon-sizes" title={t('uiLab.blocks.sizes')}>
      <div className={ROW}>
        {SAMPLE_ICON_SIZES.map((size) => (
          <Icon key={size} name="Store" size={size} />
        ))}
      </div>
    </LabBlock>
    <LabBlock id="atoms-icon-variants" title={t('uiLab.blocks.tones')}>
      <div className={ROW}>
        {SAMPLE_ICON_VARIANTS.map((variant) => (
          <Icon key={variant} name="Info" variant={variant} size="lg" />
        ))}
      </div>
    </LabBlock>
    <LabBlock id="atoms-icon-names" title={t('uiLab.blocks.examples')}>
      <div className={ROW}>
        {NAMED_ICONS.map((name) => (
          <Icon key={name} name={name} />
        ))}
      </div>
    </LabBlock>
  </div>
);

const IconTileSample = () => (
  <LabBlock id="atoms-icontile" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-col gap-3">
      {SAMPLE_ICON_TILE_TONES.map((tone) => (
        <div key={tone} className={ROW}>
          {SAMPLE_SIZES.map((size) => (
            <IconTile key={size} name="Package" size={size} tone={tone} />
          ))}
        </div>
      ))}
    </div>
  </LabBlock>
);

const InputSample = () => (
  <LabBlock id="atoms-input-states" title={t('uiLab.blocks.states')}>
    <div className={GRID}>
      <Input aria-label={t('uiLab.blocks.normal')} placeholder={SAMPLE_TEXT.placeholder} />
      <Input aria-label={t('uiLab.blocks.error')} defaultValue={SAMPLE_TEXT.value} error />
      <Input aria-label={t('uiLab.blocks.withIcon')} startIcon={<Icon name="Search" size="sm" />} placeholder={SAMPLE_TEXT.placeholder} />
      <Input aria-label={t('uiLab.blocks.withIcon')} endIcon={<Icon name="Eye" size="sm" />} defaultValue={SAMPLE_TEXT.value} />
      <Input aria-label={t('uiLab.blocks.disabled')} defaultValue={SAMPLE_TEXT.value} disabled />
    </div>
  </LabBlock>
);

const LinkButtonSample = () => (
  <LabBlock id="atoms-linkbutton-variants" title={t('uiLab.blocks.variants')}>
    <div className={ROW}>
      {SAMPLE_BUTTON_VARIANTS.map((variant) => (
        <LinkButton key={variant} to={CP_PATHS.uiLab} variant={variant} size="sm">
          {variant}
        </LinkButton>
      ))}
      <LinkButton to={SAMPLE_CONTRACT.externalUrl} variant="outline" size="sm">
        {t('uiLab.blocks.external')}
      </LinkButton>
    </div>
  </LabBlock>
);

const SafeHtmlSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="atoms-safehtml-source" title={t('uiLab.blocks.source')}>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl bg-[var(--color-surface-subtle)] p-3 text-xs">{SAMPLE_TEXT.sampleHtml}</pre>
    </LabBlock>
    <LabBlock id="atoms-safehtml-result" title={t('uiLab.blocks.sanitized')}>
      <SafeHtml html={SAMPLE_TEXT.sampleHtml} className="text-sm" />
    </LabBlock>
  </div>
);

const SelectSample = () => (
  <LabBlock id="atoms-select-states" title={t('uiLab.blocks.states')}>
    <div className={GRID}>
      <Select
        aria-label={t('uiLab.blocks.normal')}
        options={SAMPLE_SELECT_OPTIONS} />
      <Select aria-label={t('uiLab.blocks.error')} error options={SAMPLE_SELECT_SINGLE} />
      <Select aria-label={t('uiLab.blocks.disabled')} disabled options={SAMPLE_SELECT_SINGLE} />
    </div>
  </LabBlock>
);

const SKELETON_SIZES = { text: {}, circular: { width: 48, height: 48 }, rectangular: { height: 56 } } as const;

const SkeletonSample = () => (
  <LabBlock id="atoms-skeleton" title={t('uiLab.blocks.variants')}>
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{t('common.loading')}</span>
      {SAMPLE_SKELETON_VARIANTS.map((variant) => (
        <Skeleton key={variant} variant={variant} {...SKELETON_SIZES[variant]} />
      ))}
    </div>
  </LabBlock>
);

const SourceChipSample = () => (
  <LabBlock id="atoms-sourcechip" title={t('uiLab.blocks.examples')}>
    <div className={ROW}>
      {SAMPLE_CONTRACT.sources.map((source) => (
        <SourceChip key={source.id} source={source} />
      ))}
    </div>
  </LabBlock>
);

const SpinnerSample = () => (
  <LabBlock id="atoms-spinner" title={t('uiLab.blocks.sizes')}>
    <div className={ROW}>
      {SAMPLE_SIZES.map((size) => (
        <Spinner key={size} size={size} />
      ))}
    </div>
  </LabBlock>
);

const SwitchSample = () => {
  const [on, setOn] = useState(true);
  return (
    <LabBlock id="atoms-switch-states" title={t('uiLab.blocks.states')}>
      <Switch label={SAMPLE_TEXT.label} description={SAMPLE_TEXT.hint} checked={on} onChange={(event) => setOn(event.target.checked)} />
      <Switch label={t('uiLab.blocks.unchecked')} checked={false} onChange={() => undefined} />
      <Switch label={t('uiLab.blocks.disabled')} checked disabled onChange={() => undefined} />
    </LabBlock>
  );
};

type SortDirection = 'ascending' | 'descending';

const TableSample = () => {
  const [direction, setDirection] = useState<SortDirection>('ascending');
  const rows = direction === 'ascending' ? SAMPLE_TENANTS : [...SAMPLE_TENANTS].reverse();
  return (
    <div className="flex flex-col gap-6">
      {SAMPLE_TABLE_DENSITIES.map((density) => (
        <LabBlock key={density} id={`atoms-table-${density}`} title={t(density === 'compact' ? 'uiLab.blocks.compact' : 'uiLab.blocks.normal')}>
          <Table density={density}>
            <TableHeader>
              <TableRow>
                <SortableTableHead sort={direction} onToggle={() => setDirection(direction === 'ascending' ? 'descending' : 'ascending')}>
                  {t('uiLab.table.colName')}
                </SortableTableHead>
                <TableHead>{t('uiLab.table.colPlan')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((tenant) => (
                <TableRow key={tenant.id}>
                  <TableRowHeader className="break-words">{tenant.name}</TableRowHeader>
                  <TableCell>{tenant.plan}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </LabBlock>
      ))}
    </div>
  );
};

const TextareaSample = () => (
  <LabBlock id="atoms-textarea-states" title={t('uiLab.blocks.states')}>
    <div className={GRID}>
      <Textarea aria-label={t('uiLab.blocks.normal')} placeholder={SAMPLE_TEXT.placeholder} />
      <Textarea aria-label={t('uiLab.blocks.error')} defaultValue={SAMPLE_TEXT.value} error />
      <Textarea aria-label={t('uiLab.blocks.disabled')} defaultValue={SAMPLE_TEXT.value} disabled />
    </div>
  </LabBlock>
);

const TextLinkSample = () => (
  <LabBlock id="atoms-textlink-variants" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-col gap-3">
      <TextLink to={CP_PATHS.uiLab} standalone>
        {SAMPLE_TEXT.open}
      </TextLink>
      <TextLink to={CP_PATHS.uiLab} standalone trailingIcon="ArrowRight">
        {SAMPLE_TEXT.action}
      </TextLink>
      <p className="text-sm">
        {SAMPLE_TEXT.body}{' '}
        <TextLink to={CP_PATHS.uiLab} underline="always">
          {SAMPLE_TEXT.open}
        </TextLink>
      </p>
      <TextLink href={SAMPLE_CONTRACT.externalUrl} external standalone>
        {t('uiLab.blocks.external')}
      </TextLink>
    </div>
  </LabBlock>
);

export const ATOM_ENTRIES: readonly LabEntryDef[] = [
  { id: 'atoms-avatar', name: 'Avatar', layer: 'atoms', icon: 'Users', Sample: AvatarSample },
  { id: 'atoms-badge', name: 'Badge', layer: 'atoms', icon: 'Tag', Sample: BadgeSample },
  { id: 'atoms-brandIcons', name: 'BrandIcons', layer: 'atoms', icon: 'Shapes', Sample: BrandIconsSample, also: 'InstagramBrandIcon FacebookBrandIcon TikTokBrandIcon XBrandIcon YouTubeBrandIcon WhatsAppBrandIcon LinkedInBrandIcon' },
  { id: 'atoms-brandLogo', name: 'BrandLogo', layer: 'atoms', icon: 'Store', Sample: BrandLogoSample },
  { id: 'atoms-button', name: 'Button', layer: 'atoms', icon: 'Play', Sample: ButtonSample },
  { id: 'atoms-card', name: 'Card', layer: 'atoms', icon: 'Layers', Sample: CardSample, also: 'CardHeader CardTitle CardDescription CardContent CardFooter' },
  { id: 'atoms-cardButton', name: 'CardButton', layer: 'atoms', icon: 'Layers', Sample: CardButtonSample },
  { id: 'atoms-checkbox', name: 'Checkbox', layer: 'atoms', icon: 'Check', Sample: CheckboxSample },
  { id: 'atoms-colorInput', name: 'ColorInput', layer: 'atoms', icon: 'Palette', Sample: ColorInputSample },
  { id: 'atoms-confidenceBadge', name: 'ConfidenceBadge', layer: 'atoms', icon: 'BadgeCheck', Sample: ConfidenceBadgeSample },
  { id: 'atoms-icon', name: 'Icon', layer: 'atoms', icon: 'Shapes', Sample: IconSample },
  { id: 'atoms-iconTile', name: 'IconTile', layer: 'atoms', icon: 'Package', Sample: IconTileSample },
  { id: 'atoms-input', name: 'Input', layer: 'atoms', icon: 'Pencil', Sample: InputSample },
  { id: 'atoms-linkButton', name: 'LinkButton', layer: 'atoms', icon: 'ExternalLink', Sample: LinkButtonSample },
  { id: 'atoms-safeHtml', name: 'SafeHtml', layer: 'atoms', icon: 'ShieldCheck', Sample: SafeHtmlSample },
  { id: 'atoms-select', name: 'Select', layer: 'atoms', icon: 'ChevronDown', Sample: SelectSample },
  { id: 'atoms-skeleton', name: 'Skeleton', layer: 'atoms', icon: 'Layers', Sample: SkeletonSample },
  { id: 'atoms-sourceChip', name: 'SourceChip', layer: 'atoms', icon: 'Package', Sample: SourceChipSample },
  { id: 'atoms-spinner', name: 'Spinner', layer: 'atoms', icon: 'RefreshCw', Sample: SpinnerSample },
  { id: 'atoms-switch', name: 'Switch', layer: 'atoms', icon: 'Play', Sample: SwitchSample },
  { id: 'atoms-table', name: 'Table', layer: 'atoms', icon: 'Table2', Sample: TableSample, also: 'TableHeader TableBody TableRow TableHead SortableTableHead TableCell TableRowHeader' },
  { id: 'atoms-textarea', name: 'Textarea', layer: 'atoms', icon: 'Pencil', Sample: TextareaSample },
  { id: 'atoms-textLink', name: 'TextLink', layer: 'atoms', icon: 'ExternalLink', Sample: TextLinkSample },
];
