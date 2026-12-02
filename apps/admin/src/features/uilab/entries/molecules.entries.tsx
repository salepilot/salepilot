import { useState } from 'react';
import { Icon } from '@salepilot/ui';
import { Badge } from '@salepilot/ui/atoms/Badge';
import { Button } from '@salepilot/ui/atoms/Button';
import { Input } from '@salepilot/ui/atoms/Input';
import { Select } from '@salepilot/ui/atoms/Select';
import { useGridDensity } from '@salepilot/ui/hooks/useGridDensity';
import { toMetricCurrency, toMetricNumber } from '@salepilot/ui/i18n/formatters';
import { AlertBanner } from '@salepilot/ui/molecules/AlertBanner';
import { BackButton } from '@salepilot/ui/molecules/BackButton';
import { ChatBubble } from '@salepilot/ui/molecules/ChatBubble';
import { ChatComposer } from '@salepilot/ui/molecules/ChatComposer';
import { ChatDaySeparator } from '@salepilot/ui/molecules/ChatDaySeparator';
import { ChatSurface } from '@salepilot/ui/molecules/ChatSurface';
import { ChatTypingIndicator } from '@salepilot/ui/molecules/ChatTypingIndicator';
import { Chip } from '@salepilot/ui/molecules/Chip';
import { DetailHeader } from '@salepilot/ui/molecules/DetailHeader';
import { EmptyState } from '@salepilot/ui/molecules/EmptyState';
import { ErrorState } from '@salepilot/ui/molecules/ErrorState';
import { FormField } from '@salepilot/ui/molecules/FormField';
import { IconButton } from '@salepilot/ui/molecules/IconButton';
import { ImageUploadField, type ImageUploadItem } from '@salepilot/ui/molecules/ImageUploadField';
import { ListRowButton } from '@salepilot/ui/molecules/ListRowButton';
import { ListToolbar } from '@salepilot/ui/molecules/ListToolbar';
import { MaskedValue } from '@salepilot/ui/molecules/MaskedValue';
import { MoneyText } from '@salepilot/ui/molecules/MoneyText';
import { NoticeBar } from '@salepilot/ui/molecules/NoticeBar';
import { PageHeader } from '@salepilot/ui/molecules/PageHeader';
import { Pagination } from '@salepilot/ui/molecules/Pagination';
import { SectionHeader } from '@salepilot/ui/molecules/SectionHeader';
import { SegmentedControl } from '@salepilot/ui/molecules/SegmentedControl';
import { SmartLink } from '@salepilot/ui/molecules/SmartLink';
import { SourcesFooter } from '@salepilot/ui/molecules/SourcesFooter';
import { StatCard } from '@salepilot/ui/molecules/StatCard';
import { SubscriptionStatusChip } from '@salepilot/ui/molecules/SubscriptionStatusChip';
import { Tooltip } from '@salepilot/ui/molecules/Tooltip';
import { UsageMeter } from '@salepilot/ui/molecules/UsageMeter';
import { ViewModeToggle } from '@salepilot/ui/molecules/ViewModeToggle';
import { CP_PATHS } from '@/app/router/routes.constants';
import { t } from '@/shared/i18n';
import { LabBlock } from '../components/LabBlock';
import type { LabEntryDef } from '../lib/labEntry';
import { LAB_REQUEST_ID, LAB_SERVER_ERROR } from '../uilab.constants';
import { SAMPLE_CONTRACT } from '../uilab.contract.constants';
import { SAMPLE_BUTTON_SIZES, SAMPLE_BUTTON_VARIANTS, SAMPLE_IMAGES, SAMPLE_PAGINATION, SAMPLE_SELECT_SINGLE, SAMPLE_TEXT } from '../uilab.samples.constants';
import {
  SAMPLE_ALERT_VARIANTS,
  SAMPLE_CHAT_SIZES,
  SAMPLE_CHAT_STATUS,
  SAMPLE_CHAT_TONES,
  SAMPLE_HEADING_LEVELS,
  SAMPLE_ICON_BUTTONS,
  SAMPLE_IMAGE_UPLOAD_ALT,
  SAMPLE_MASKED_TYPES,
  SAMPLE_MONEY_AMOUNTS,
  SAMPLE_MONEY_MODES,
  SAMPLE_MONEY_SIZES,
  SAMPLE_NOTICE_TONES,
  SAMPLE_PAGINATION_MORE,
  SAMPLE_SEGMENT_OPTIONS,
  SAMPLE_SEGMENT_VIEWS,
  SAMPLE_STAT,
  SAMPLE_SUBSCRIPTION_LABELS,
  SAMPLE_SUBSCRIPTION_STATUSES,
  SAMPLE_TOOLTIP_POSITIONS,
  SAMPLE_USAGE,
} from '../uilab.samples.molecules.constants';

const ROW = 'flex flex-wrap items-center gap-3';
const GRID = 'grid grid-cols-1 gap-3 sm:grid-cols-2';
const NOOP = () => undefined;

const AlertBannerSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-alert-variants" title={t('uiLab.blocks.variants')}>
      <div className="flex flex-col gap-3">
        {SAMPLE_ALERT_VARIANTS.map((variant) => (
          <AlertBanner key={variant} variant={variant} title={SAMPLE_TEXT.title} description={SAMPLE_TEXT.body} onDismiss={NOOP}>
            <Button size="sm" variant="outline">
              {SAMPLE_TEXT.action}
            </Button>
          </AlertBanner>
        ))}
      </div>
    </LabBlock>
    <LabBlock id="molecules-alert-minimal" title={t('uiLab.blocks.compact')}>
      <AlertBanner title={SAMPLE_TEXT.long} />
    </LabBlock>
  </div>
);

const BackButtonSample = () => (
  <LabBlock id="molecules-back" title={t('uiLab.blocks.variants')}>
    <div className={ROW}>
      {SAMPLE_BUTTON_SIZES.map((size) => (
        <BackButton key={size} fallback={CP_PATHS.uiLab} size={size} />
      ))}
      <BackButton fallback={CP_PATHS.uiLab} variant="ghost" label={SAMPLE_TEXT.action} />
    </div>
  </LabBlock>
);

const ChatBubbleSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-bubble-tones" title={t('uiLab.blocks.tones')}>
      <div className="flex flex-col gap-3">
        {SAMPLE_CHAT_TONES.map((tone) => (
          <ChatBubble key={tone} side={tone === 'surface' ? 'incoming' : 'outgoing'} tone={tone} author={SAMPLE_TEXT.person} time={SAMPLE_TEXT.time} tail status={<Icon name="Check" size="xs" />}>
            {tone === 'surface' ? SAMPLE_TEXT.chatIncoming : SAMPLE_TEXT.chatOutgoing}
          </ChatBubble>
        ))}
      </div>
    </LabBlock>
    <LabBlock id="molecules-bubble-sizes" title={t('uiLab.blocks.sizes')}>
      <div className="flex flex-col gap-3">
        {SAMPLE_CHAT_SIZES.map((size) => (
          <ChatBubble key={size} side="incoming" size={size} label={SAMPLE_TEXT.person} time={SAMPLE_TEXT.time} status={<span className="text-xs">{SAMPLE_CHAT_STATUS}</span>}>
            {SAMPLE_TEXT.long}
          </ChatBubble>
        ))}
      </div>
    </LabBlock>
  </div>
);

const ChatComposerSample = () => {
  const [value, setValue] = useState('');
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="molecules-composer-normal" title={t('uiLab.blocks.interactive')}>
        <ChatComposer
          value={value}
          onValueChange={setValue}
          onSubmit={(event) => {
            event.preventDefault();
            setValue('');
          }}
          label={SAMPLE_TEXT.label}
          sendLabel={SAMPLE_TEXT.action}
          placeholder={SAMPLE_TEXT.placeholder}
          maxLength={500}
          leading={<IconButton aria-label={SAMPLE_TEXT.action} variant="ghost" icon={<Icon name="Plus" size="sm" />} />}
        />
      </LabBlock>
      <LabBlock id="molecules-composer-disabled" title={t('uiLab.blocks.disabled')}>
        <ChatComposer value={SAMPLE_TEXT.value} onValueChange={NOOP} onSubmit={NOOP} label={SAMPLE_TEXT.label} sendLabel={SAMPLE_TEXT.action} disabled />
      </LabBlock>
    </div>
  );
};

const ChatDaySeparatorSample = () => (
  <LabBlock id="molecules-day" title={t('uiLab.blocks.examples')}>
    <ChatDaySeparator label={SAMPLE_TEXT.day} />
  </LabBlock>
);

const ChatSurfaceSample = () => (
  <div className="flex flex-col gap-6">
    {[true, false].map((pattern) => (
      <LabBlock key={String(pattern)} id={`molecules-surface-${pattern}`} title={t(pattern ? 'uiLab.blocks.withPattern' : 'uiLab.blocks.plain')}>
        <ChatSurface pattern={pattern} className="flex flex-col gap-2 rounded-xl p-4">
          <ChatBubble side="incoming" time={SAMPLE_TEXT.time} label={SAMPLE_TEXT.person}>
            {SAMPLE_TEXT.chatIncoming}
          </ChatBubble>
          <ChatBubble side="outgoing" tone="brand" time={SAMPLE_TEXT.time} label={SAMPLE_TEXT.business}>
            {SAMPLE_TEXT.chatOutgoing}
          </ChatBubble>
        </ChatSurface>
      </LabBlock>
    ))}
  </div>
);

const ChatTypingSample = () => (
  <LabBlock id="molecules-typing" title={t('uiLab.blocks.examples')}>
    <ChatTypingIndicator label={SAMPLE_TEXT.person} />
  </LabBlock>
);

const ChipSample = () => {
  const [pressed, setPressed] = useState(true);
  return (
    <LabBlock id="molecules-chip" title={t('uiLab.blocks.variants')}>
      <div className={ROW}>
        <Chip>{SAMPLE_TEXT.optionOne}</Chip>
        <Chip pressed={pressed} onClick={() => setPressed(!pressed)}>
          {SAMPLE_TEXT.optionTwo}
        </Chip>
        <Chip shape="pill" icon="Plus">
          {SAMPLE_TEXT.optionThree}
        </Chip>
        <Chip disabled>{t('uiLab.blocks.disabled')}</Chip>
      </div>
    </LabBlock>
  );
};

const DetailHeaderSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-detail-complete" title={t('uiLab.blocks.composition')}>
      <DetailHeader
        title={SAMPLE_TEXT.business}
        subtitle={SAMPLE_TEXT.subtitle}
        backFallback={CP_PATHS.uiLab}
        headingLevel="h3"
        badges={<Badge variant="success">{SAMPLE_TEXT.label}</Badge>}
        actions={
          <Button size="sm">
            <Icon name="Save" size="sm" />
            {SAMPLE_TEXT.save}
          </Button>
        }
      />
    </LabBlock>
    <LabBlock id="molecules-detail-loading" title={t('uiLab.blocks.loading')}>
      <DetailHeader title="" backFallback={CP_PATHS.uiLab} headingLevel="h3" isLoading />
    </LabBlock>
  </div>
);

const EmptyStateSample = () => (
  <LabBlock id="molecules-empty" title={t('uiLab.blocks.empty')}>
    <EmptyState title={SAMPLE_TEXT.title} description={SAMPLE_TEXT.body} icon={<Icon name="Inbox" size="lg" />} actionLabel={SAMPLE_TEXT.action} actionIcon={<Icon name="Plus" size="sm" />} onAction={NOOP} headingLevel="h3" />
    <EmptyState title={SAMPLE_TEXT.title} headingLevel="h3" />
  </LabBlock>
);

const ErrorStateSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-error-server" title={t('uiLab.blocks.error')}>
      <ErrorState error={LAB_SERVER_ERROR} title={SAMPLE_TEXT.title} onRetry={NOOP} />
    </LabBlock>
    <LabBlock id="molecules-error-plain" title={t('uiLab.blocks.compact')}>
      <ErrorState message={SAMPLE_TEXT.body} requestId={LAB_REQUEST_ID} />
    </LabBlock>
  </div>
);

const FormFieldSample = () => (
  <LabBlock id="molecules-field" title={t('uiLab.blocks.states')}>
    <div className={GRID}>
      <FormField label={SAMPLE_TEXT.label} hint={SAMPLE_TEXT.hint}>
        <Input placeholder={SAMPLE_TEXT.placeholder} />
      </FormField>
      <FormField label={SAMPLE_TEXT.label} required error={SAMPLE_TEXT.error}>
        <Input defaultValue={SAMPLE_TEXT.value} />
      </FormField>
      <FormField label={SAMPLE_TEXT.label}>
        <Select options={SAMPLE_SELECT_SINGLE} />
      </FormField>
    </div>
  </LabBlock>
);

const IconButtonSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-iconbutton-variants" title={t('uiLab.blocks.variants')}>
      <div className="flex flex-col gap-3">
        {SAMPLE_BUTTON_VARIANTS.map((variant) => (
          <div key={variant} className={ROW}>
            <span className="w-24 text-xs text-[var(--color-text-muted)]">{variant}</span>
            {SAMPLE_ICON_BUTTONS.map((button) => (
              <IconButton key={button.icon} aria-label={button.label} variant={variant} icon={<Icon name={button.icon} size="sm" />} />
            ))}
          </div>
        ))}
      </div>
    </LabBlock>
    <LabBlock id="molecules-iconbutton-states" title={t('uiLab.blocks.states')}>
      <div className={ROW}>
        {SAMPLE_BUTTON_SIZES.map((size) => (
          <IconButton key={size} aria-label={SAMPLE_TEXT.action} size={size} variant="outline" icon={<Icon name="Eye" size="sm" />} />
        ))}
        <IconButton aria-label={SAMPLE_TEXT.action} variant="outline" isLoading icon={<Icon name="Eye" size="sm" />} />
        <IconButton aria-label={SAMPLE_TEXT.action} variant="outline" disabled icon={<Icon name="Eye" size="sm" />} />
      </div>
    </LabBlock>
  </div>
);

const ImageUploadFieldSample = () => {
  const [items, setItems] = useState<ImageUploadItem[]>([
    { key: 'img-1', url: SAMPLE_IMAGES.a, altText: SAMPLE_IMAGE_UPLOAD_ALT },
    { key: 'img-2', url: SAMPLE_IMAGES.b, altText: '' },
  ]);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="molecules-upload-normal" title={t('uiLab.blocks.interactive')}>
        <ImageUploadField items={items} onChange={setItems} label={SAMPLE_TEXT.label} defaultAlt={SAMPLE_IMAGE_UPLOAD_ALT} max={4} altError />
      </LabBlock>
      <LabBlock id="molecules-upload-disabled" title={t('uiLab.blocks.disabled')}>
        <ImageUploadField items={[{ key: 'img-3', url: SAMPLE_IMAGES.c, altText: SAMPLE_IMAGE_UPLOAD_ALT }]} onChange={NOOP} label={SAMPLE_TEXT.label} disabled />
      </LabBlock>
    </div>
  );
};

const ListRowButtonSample = () => (
  <LabBlock id="molecules-row" title={t('uiLab.blocks.states')}>
    <div className="flex flex-col gap-1">
      <ListRowButton active>{SAMPLE_TEXT.optionOne}</ListRowButton>
      <ListRowButton>{SAMPLE_TEXT.optionTwo}</ListRowButton>
      <ListRowButton disabled>{SAMPLE_TEXT.optionThree}</ListRowButton>
    </div>
  </LabBlock>
);

const ListToolbarSample = () => (
  <LabBlock id="molecules-toolbar" title={t('uiLab.blocks.states')}>
    <ListToolbar summary={t('uiLab.data.toolbarSummary', { count: 12 })}>
      <IconButton aria-label={SAMPLE_TEXT.action} variant="outline" icon={<Icon name="Eye" size="sm" />} />
    </ListToolbar>
    <ListToolbar summary="" isLoading />
  </LabBlock>
);

const MaskedValueSample = () => {
  const sampleValue = (type: (typeof SAMPLE_MASKED_TYPES)[number]) => (type === 'phone' ? SAMPLE_TEXT.phone : type === 'email' ? SAMPLE_TEXT.email : SAMPLE_TEXT.person);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="molecules-masked-types" title={t('uiLab.blocks.variants')}>
        <div className="flex flex-col gap-3">
          {SAMPLE_MASKED_TYPES.map((type) => (
            <MaskedValue key={type} type={type} value={sampleValue(type)} label={`${type} ${SAMPLE_TEXT.person}`} copyable isMasked />
          ))}
        </div>
      </LabBlock>
      <LabBlock id="molecules-masked-noperm" title={t('uiLab.blocks.unavailable')}>
        <MaskedValue type="email" value={SAMPLE_TEXT.email} revealable={false} />
      </LabBlock>
    </div>
  );
};

const MoneyTextSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-money-sizes" title={t('uiLab.blocks.sizes')}>
      <div className="flex flex-col gap-2">
        {SAMPLE_MONEY_SIZES.map((size) => (
          <MoneyText key={size} amount={SAMPLE_MONEY_AMOUNTS.price} size={size} />
        ))}
      </div>
    </LabBlock>
    <LabBlock id="molecules-money-modes" title={t('uiLab.blocks.variants')}>
      <div className="flex flex-col gap-2">
        {SAMPLE_MONEY_MODES.map((mode) => (
          <MoneyText key={mode} amount={SAMPLE_MONEY_AMOUNTS.large} mode={mode} />
        ))}
      </div>
    </LabBlock>
  </div>
);

const NoticeBarSample = () => (
  <LabBlock id="molecules-notice" title={t('uiLab.blocks.tones')}>
    <div className="flex flex-col gap-3">
      {SAMPLE_NOTICE_TONES.map((tone) => (
        <NoticeBar key={tone} tone={tone} icon={<Icon name="Info" size="sm" />} message={SAMPLE_TEXT.body} onDismiss={NOOP} dismissLabel={t('common.close')} />
      ))}
      <NoticeBar tone="warning" message={SAMPLE_TEXT.long} action={<Button size="sm" variant="outline">{SAMPLE_TEXT.action}</Button>} />
    </div>
  </LabBlock>
);

const PageHeaderSample = () => (
  <LabBlock id="molecules-pageheader" title={t('uiLab.blocks.composition')}>
    <PageHeader
      title={SAMPLE_TEXT.title}
      description={SAMPLE_TEXT.body}
      headingLevel="h3"
      badges={<Badge variant="info">{SAMPLE_TEXT.label}</Badge>}
      actions={
        <Button size="sm">
          <Icon name="Plus" size="sm" />
          {SAMPLE_TEXT.action}
        </Button>
      }
    />
  </LabBlock>
);

const PaginationSample = () => {
  const [page, setPage] = useState<number>(SAMPLE_PAGINATION.current);
  return (
    <div className="flex flex-col gap-6">
      <LabBlock id="molecules-pagination-pages" title={t('uiLab.blocks.interactive')}>
        <Pagination currentPage={page} totalPages={SAMPLE_PAGINATION.total} onPageChange={setPage} />
      </LabBlock>
      <LabBlock id="molecules-pagination-busy" title={t('uiLab.blocks.loading')}>
        <Pagination currentPage={SAMPLE_PAGINATION.current} totalPages={SAMPLE_PAGINATION.total} onPageChange={NOOP} isLoading />
      </LabBlock>
      <LabBlock id="molecules-pagination-more" title={t('uiLab.blocks.loadMore')}>
        <Pagination mode="load-more" currentPage={SAMPLE_PAGINATION_MORE.current} totalPages={SAMPLE_PAGINATION_MORE.total} onPageChange={NOOP} hasMore onLoadMore={NOOP} />
      </LabBlock>
    </div>
  );
};

const SectionHeaderSample = () => (
  <LabBlock id="molecules-section" title={t('uiLab.blocks.variants')}>
    {SAMPLE_HEADING_LEVELS.map((level) => (
      <SectionHeader
        key={level}
        level={level}
        title={SAMPLE_TEXT.title}
        description={SAMPLE_TEXT.subtitle}
        actions={
          <Button size="sm" variant="outline">
            {SAMPLE_TEXT.action}
          </Button>
        }
      />
    ))}
  </LabBlock>
);

const SegmentedControlSample = () => {
  const [period, setPeriod] = useState<string>(SAMPLE_SEGMENT_OPTIONS[0].value);
  const [view, setView] = useState<string>(SAMPLE_SEGMENT_VIEWS[0].value);
  return (
    <LabBlock id="molecules-segmented" title={t('uiLab.blocks.variants')}>
      <SegmentedControl options={SAMPLE_SEGMENT_OPTIONS} value={period} onChange={setPeriod} label={SAMPLE_TEXT.label} />
      <SegmentedControl options={SAMPLE_SEGMENT_VIEWS} value={view} onChange={setView} label={SAMPLE_TEXT.label} semantics="pressed" fill />
    </LabBlock>
  );
};

const SmartLinkSample = () => (
  <LabBlock id="molecules-smartlink" title={t('uiLab.blocks.examples')}>
    <SmartLink to={CP_PATHS.uiLab} className="text-sm font-medium text-[var(--color-primary)] hover:underline">
      {SAMPLE_TEXT.open}
    </SmartLink>
  </LabBlock>
);

const SourcesFooterSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-sources-full" title={t('uiLab.blocks.composition')}>
      <SourcesFooter sources={SAMPLE_CONTRACT.sources} confidence={94} />
    </LabBlock>
    <LabBlock id="molecules-sources-empty" title={t('uiLab.blocks.empty')}>
      <SourcesFooter sources={[]} confidence={null} />
    </LabBlock>
  </div>
);

const StatCardSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-stat-layouts" title={t('uiLab.blocks.variants')}>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <StatCard label={SAMPLE_STAT.label} metric={toMetricCurrency(SAMPLE_STAT.amount)} icon={<Icon name="Store" size="md" />} trend={SAMPLE_STAT.trend} layout="showcase" />
        <StatCard label={SAMPLE_STAT.label} metric={toMetricNumber(SAMPLE_STAT.count)} icon={<Icon name="Users" size="md" />} layout="inline" tone="success" trend={SAMPLE_STAT.trendDown} />
        <StatCard label={SAMPLE_STAT.label} metric={toMetricNumber(SAMPLE_STAT.count)} icon={<Icon name="Package" size="md" />} layout="centered" description={SAMPLE_TEXT.hint} />
      </div>
    </LabBlock>
    <LabBlock id="molecules-stat-loading" title={t('uiLab.blocks.loading')}>
      <StatCard label={SAMPLE_STAT.label} isLoading />
    </LabBlock>
  </div>
);

const SubscriptionStatusChipSample = () => (
  <LabBlock id="molecules-subscription" title={t('uiLab.blocks.variants')}>
    <div className={ROW}>
      {SAMPLE_SUBSCRIPTION_STATUSES.map((status) => (
        <SubscriptionStatusChip key={status} status={status} label={SAMPLE_SUBSCRIPTION_LABELS[status]} {...(status === 'trialing' ? { daysRemaining: 7 } : {})} />
      ))}
    </div>
  </LabBlock>
);

const TooltipSample = () => (
  <LabBlock id="molecules-tooltip" title={t('uiLab.blocks.variants')}>
    <div className="flex flex-wrap items-center justify-center gap-8 py-8">
      {SAMPLE_TOOLTIP_POSITIONS.map((position) => (
        <Tooltip key={position} content={SAMPLE_TEXT.hint} position={position}>
          <Button variant="outline" size="sm">
            {position}
          </Button>
        </Tooltip>
      ))}
    </div>
  </LabBlock>
);

const UsageMeterSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="molecules-usage-tones" title={t('uiLab.blocks.tones')}>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <UsageMeter label={SAMPLE_TEXT.label} unit={SAMPLE_USAGE.unit} {...SAMPLE_USAGE.ok} tone="ok" />
        <UsageMeter label={SAMPLE_TEXT.label} unit={SAMPLE_USAGE.unit} {...SAMPLE_USAGE.warning} tone="warning" />
        <UsageMeter label={SAMPLE_TEXT.label} unit={SAMPLE_USAGE.unit} {...SAMPLE_USAGE.full} tone="exceeded" />
      </div>
    </LabBlock>
    <LabBlock id="molecules-usage-compact" title={t('uiLab.blocks.compact')}>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <UsageMeter label={SAMPLE_TEXT.label} unit={SAMPLE_USAGE.unit} {...SAMPLE_USAGE.ok} compact footer={<span className="text-xs">{SAMPLE_TEXT.hint}</span>} />
        <UsageMeter label={SAMPLE_TEXT.label} unit={SAMPLE_USAGE.unit} {...SAMPLE_USAGE.over} tone="exceeded" compact footer={<span className="text-xs">{SAMPLE_TEXT.hint}</span>} />
      </div>
    </LabBlock>
  </div>
);

const ViewModeToggleSample = () => {
  const [mode, setMode] = useState<'table' | 'cards'>('table');
  const density = useGridDensity('showcase');
  return (
    <LabBlock id="molecules-viewmode" title={t('uiLab.blocks.interactive')}>
      <ViewModeToggle mode={mode} onModeChange={setMode} tableAvailable density={density} />
      <ViewModeToggle mode="cards" onModeChange={NOOP} density={density} />
    </LabBlock>
  );
};

export const MOLECULE_ENTRIES: readonly LabEntryDef[] = [
  { id: 'molecules-alertBanner', name: 'AlertBanner', layer: 'molecules', icon: 'TriangleAlert', Sample: AlertBannerSample },
  { id: 'molecules-backButton', name: 'BackButton', layer: 'molecules', icon: 'ArrowLeft', Sample: BackButtonSample },
  { id: 'molecules-chatBubble', name: 'ChatBubble', layer: 'molecules', icon: 'MessageSquare', Sample: ChatBubbleSample },
  { id: 'molecules-chatComposer', name: 'ChatComposer', layer: 'molecules', icon: 'Send', Sample: ChatComposerSample },
  { id: 'molecules-chatDaySeparator', name: 'ChatDaySeparator', layer: 'molecules', icon: 'MessageSquare', Sample: ChatDaySeparatorSample },
  { id: 'molecules-chatSurface', name: 'ChatSurface', layer: 'molecules', icon: 'MessageSquare', Sample: ChatSurfaceSample },
  { id: 'molecules-chatTypingIndicator', name: 'ChatTypingIndicator', layer: 'molecules', icon: 'MessageSquare', Sample: ChatTypingSample },
  { id: 'molecules-chip', name: 'Chip', layer: 'molecules', icon: 'Tag', Sample: ChipSample },
  { id: 'molecules-detailHeader', name: 'DetailHeader', layer: 'molecules', icon: 'ArrowLeft', Sample: DetailHeaderSample },
  { id: 'molecules-emptyState', name: 'EmptyState', layer: 'molecules', icon: 'Inbox', Sample: EmptyStateSample },
  { id: 'molecules-errorState', name: 'ErrorState', layer: 'molecules', icon: 'TriangleAlert', Sample: ErrorStateSample },
  { id: 'molecules-formField', name: 'FormField', layer: 'molecules', icon: 'Pencil', Sample: FormFieldSample },
  { id: 'molecules-iconButton', name: 'IconButton', layer: 'molecules', icon: 'Play', Sample: IconButtonSample },
  { id: 'molecules-imageUploadField', name: 'ImageUploadField', layer: 'molecules', icon: 'Upload', Sample: ImageUploadFieldSample },
  { id: 'molecules-listRowButton', name: 'ListRowButton', layer: 'molecules', icon: 'Table2', Sample: ListRowButtonSample },
  { id: 'molecules-listToolbar', name: 'ListToolbar', layer: 'molecules', icon: 'Table2', Sample: ListToolbarSample },
  { id: 'molecules-maskedValue', name: 'MaskedValue', layer: 'molecules', icon: 'EyeOff', Sample: MaskedValueSample },
  { id: 'molecules-moneyText', name: 'MoneyText', layer: 'molecules', icon: 'Wallet', Sample: MoneyTextSample },
  { id: 'molecules-noticeBar', name: 'NoticeBar', layer: 'molecules', icon: 'Info', Sample: NoticeBarSample },
  { id: 'molecules-pageHeader', name: 'PageHeader', layer: 'molecules', icon: 'LayoutDashboard', Sample: PageHeaderSample },
  { id: 'molecules-pagination', name: 'Pagination', layer: 'molecules', icon: 'ChevronRight', Sample: PaginationSample },
  { id: 'molecules-sectionHeader', name: 'SectionHeader', layer: 'molecules', icon: 'LayoutDashboard', Sample: SectionHeaderSample },
  { id: 'molecules-segmentedControl', name: 'SegmentedControl', layer: 'molecules', icon: 'Layers', Sample: SegmentedControlSample },
  { id: 'molecules-smartLink', name: 'SmartLink', layer: 'molecules', icon: 'ExternalLink', Sample: SmartLinkSample },
  { id: 'molecules-sourcesFooter', name: 'SourcesFooter', layer: 'molecules', icon: 'Package', Sample: SourcesFooterSample },
  { id: 'molecules-statCard', name: 'StatCard', layer: 'molecules', icon: 'Gauge', Sample: StatCardSample },
  { id: 'molecules-subscriptionStatusChip', name: 'SubscriptionStatusChip', layer: 'molecules', icon: 'BadgeCheck', Sample: SubscriptionStatusChipSample },
  { id: 'molecules-tooltip', name: 'Tooltip', layer: 'molecules', icon: 'Info', Sample: TooltipSample },
  { id: 'molecules-usageMeter', name: 'UsageMeter', layer: 'molecules', icon: 'Gauge', Sample: UsageMeterSample },
  { id: 'molecules-viewModeToggle', name: 'ViewModeToggle', layer: 'molecules', icon: 'Table2', Sample: ViewModeToggleSample },
];
