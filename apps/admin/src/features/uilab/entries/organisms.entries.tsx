import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@salepilot/ui';
import { Button } from '@salepilot/ui/atoms/Button';
import { Input } from '@salepilot/ui/atoms/Input';
import { Switch } from '@salepilot/ui/atoms/Switch';
import { Accordion } from '@salepilot/ui/organisms/Accordion';
import { CookieBanner } from '@salepilot/ui/organisms/CookieBanner';
import { Dialog } from '@salepilot/ui/organisms/Dialog';
import { DraftVersionsSheet } from '@salepilot/ui/organisms/DraftVersionsSheet';
import { EditorTour } from '@salepilot/ui/organisms/EditorTour';
import { FilterSheet } from '@salepilot/ui/organisms/FilterSheet';
import { ImageEditorDialog } from '@salepilot/ui/organisms/imageEditor/ImageEditorDialog';
import { Sheet } from '@salepilot/ui/organisms/Sheet';
import { Tabs } from '@salepilot/ui/organisms/Tabs';
import { ToastProvider, useToast } from '@salepilot/ui/organisms/Toast';
import { UnsavedChangesGuard } from '@salepilot/ui/organisms/UnsavedChangesGuard';
import { t } from '@/shared/i18n';
import { LabBlock } from '../components/LabBlock';
import { IsolatedRouter } from '../lib/IsolatedRouter';
import type { LabEntryDef } from '../lib/labEntry';
import { LAB_SERVER_ERROR } from '../uilab.constants';
import { SAMPLE_IMAGES, SAMPLE_TEXT } from '../uilab.samples.constants';
import {
  SAMPLE_ACCORDION_ITEMS,
  SAMPLE_DIALOG_WIDTHS,
  SAMPLE_DRAFT_LABELS,
  SAMPLE_DRAFT_STATE_LABELS,
  SAMPLE_DRAFT_STATES,
  SAMPLE_DRAFT_VERSIONS,
  SAMPLE_FILTER_CHIPS,
  SAMPLE_IMAGE_EDITOR_MAX_BYTES,
  SAMPLE_SHEET_POSITIONS,
  SAMPLE_TAB_IDS,
  SAMPLE_TAB_LABELS,
  SAMPLE_TOAST_MESSAGES,
  SAMPLE_TOAST_TYPES,
  SAMPLE_TOUR_LABELS,
  SAMPLE_TOUR_STEPS,
  SAMPLE_TOUR_TARGET_ID,
  type SampleDraftState,
} from '../uilab.samples.organisms.constants';

const ROW = 'flex flex-wrap items-center gap-3';
const NOOP = () => undefined;

const AccordionSample = () => (
  <div className="flex flex-col gap-6">
    <LabBlock id="organisms-accordion-closed" title={t('uiLab.blocks.closed')}>
      <Accordion items={SAMPLE_ACCORDION_ITEMS} headingLevel="h4" />
    </LabBlock>
    <LabBlock id="organisms-accordion-open" title={t('uiLab.blocks.open')}>
      <Accordion items={SAMPLE_ACCORDION_ITEMS} defaultOpenId={SAMPLE_ACCORDION_ITEMS[1].id} headingLevel="h4" />
    </LabBlock>
  </div>
);

const CookieBannerSample = () => (
  <LabBlock id="organisms-cookie" title={t('uiLab.blocks.examples')}>
    <CookieBanner placement="inline" onAcceptAll={NOOP} onRejectAll={NOOP} onConfigure={NOOP} policyLink={<Link to="." className="underline">{SAMPLE_TEXT.open}</Link>} />
  </LabBlock>
);

const DialogSample = () => {
  const [width, setWidth] = useState<(typeof SAMPLE_DIALOG_WIDTHS)[number] | null>(null);
  const [locked, setLocked] = useState(false);
  return (
    <LabBlock id="organisms-dialog" title={t('uiLab.blocks.interactive')}>
      <div className={ROW}>
        {SAMPLE_DIALOG_WIDTHS.map((option) => (
          <Button key={option} variant="outline" onClick={() => setWidth(option)}>
            <Icon name="Eye" size="sm" />
            {option}
          </Button>
        ))}
        <Button variant="danger" onClick={() => setLocked(true)}>
          <Icon name="Ban" size="sm" />
          {t('uiLab.blocks.notDismissible')}
        </Button>
      </div>
      <Dialog isOpen={width !== null} onClose={() => setWidth(null)} title={SAMPLE_TEXT.title} description={SAMPLE_TEXT.subtitle} maxWidth={width ?? 'md'}>
        <p className="text-sm">{SAMPLE_TEXT.body}</p>
      </Dialog>
      <Dialog isOpen={locked} onClose={() => setLocked(false)} title={SAMPLE_TEXT.title} dismissible={false}>
        <p className="mb-4 text-sm">{SAMPLE_TEXT.body}</p>
        <Button variant="outline" onClick={() => setLocked(false)}>
          <Icon name="X" size="sm" />
          {t('common.close')}
        </Button>
      </Dialog>
    </LabBlock>
  );
};

const DraftVersionsSheetSample = () => {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<SampleDraftState>('data');
  const error = state === 'error' ? LAB_SERVER_ERROR : null;
  return (
    <LabBlock id="organisms-draft" title={t('uiLab.blocks.interactive')}>
      <div className={ROW}>
        {SAMPLE_DRAFT_STATES.map((option) => (
          <Button key={option} size="sm" variant={option === state ? 'primary' : 'outline'} onClick={() => setState(option)}>
            {SAMPLE_DRAFT_STATE_LABELS[option]}
          </Button>
        ))}
        <Button onClick={() => setOpen(true)}>
          <Icon name="History" size="sm" />
          {t('uiLab.blocks.openSample')}
        </Button>
      </div>
      <DraftVersionsSheet
        isOpen={open}
        onClose={() => setOpen(false)}
        labels={SAMPLE_DRAFT_LABELS}
        versions={{ data: state === 'data' ? SAMPLE_DRAFT_VERSIONS : state === 'empty' ? [] : undefined, isLoading: state === 'loading', error, refetch: NOOP }}
        restore={{ mutateAsync: () => Promise.resolve(null), error: null, isPending: false, reset: NOOP }}
        onRestored={() => setOpen(false)}
      />
    </LabBlock>
  );
};

const EditorTourSample = () => {
  const [running, setRunning] = useState(false);
  return (
    <LabBlock id="organisms-tour" title={t('uiLab.blocks.interactive')}>
      <div className={ROW}>
        <Button onClick={() => setRunning(true)} disabled={running}>
          <Icon name="Play" size="sm" />
          {t('uiLab.blocks.openSample')}
        </Button>
        <div id={SAMPLE_TOUR_TARGET_ID} className="rounded-xl border border-dashed border-[var(--color-border-strong)] p-4 text-sm">
          {SAMPLE_TEXT.label}
        </div>
      </div>
      {running ? <EditorTour steps={SAMPLE_TOUR_STEPS} labels={SAMPLE_TOUR_LABELS} onFinish={() => setRunning(false)} onSkip={() => setRunning(false)} /> : null}
    </LabBlock>
  );
};

const FilterSheetSample = () => {
  const [chips, setChips] = useState<readonly string[]>(SAMPLE_FILTER_CHIPS);
  return (
    <LabBlock id="organisms-filter" title={t('uiLab.blocks.interactive')}>
      <FilterSheet
        title={SAMPLE_TEXT.label}
        search={<Input aria-label={SAMPLE_TEXT.label} placeholder={SAMPLE_TEXT.placeholder} startIcon={<Icon name="Search" size="sm" />} />}
        chips={chips.map((label) => ({ key: label, label, onRemove: () => setChips(chips.filter((chip) => chip !== label)) }))}
        onClear={() => setChips([])}
      >
        <Switch label={SAMPLE_TEXT.optionOne} />
        <Switch label={SAMPLE_TEXT.optionTwo} />
      </FilterSheet>
    </LabBlock>
  );
};

const ImageEditorDialogSample = () => {
  const [open, setOpen] = useState(false);
  return (
    <LabBlock id="organisms-imageeditor" title={t('uiLab.blocks.interactive')}>
      <Button onClick={() => setOpen(true)}>
        <Icon name="Pencil" size="sm" />
        {t('uiLab.blocks.openSample')}
      </Button>
      <ImageEditorDialog isOpen={open} preset="banner" source={SAMPLE_IMAGES.a} name={SAMPLE_TEXT.title} maxBytes={SAMPLE_IMAGE_EDITOR_MAX_BYTES} onCancel={() => setOpen(false)} onApply={() => setOpen(false)} />
    </LabBlock>
  );
};

const SheetSample = () => {
  const [position, setPosition] = useState<(typeof SAMPLE_SHEET_POSITIONS)[number] | null>(null);
  return (
    <LabBlock id="organisms-sheet" title={t('uiLab.blocks.interactive')}>
      <div className={ROW}>
        {SAMPLE_SHEET_POSITIONS.map((option) => (
          <Button key={option} variant="outline" onClick={() => setPosition(option)}>
            <Icon name="Eye" size="sm" />
            {option}
          </Button>
        ))}
      </div>
      <Sheet
        isOpen={position !== null}
        onClose={() => setPosition(null)}
        position={position ?? 'bottom'}
        title={SAMPLE_TEXT.title}
        footer={
          <Button onClick={() => setPosition(null)}>
            <Icon name="Check" size="sm" />
            {SAMPLE_TEXT.save}
          </Button>
        }
      >
        <p className="text-sm">{SAMPLE_TEXT.body}</p>
      </Sheet>
    </LabBlock>
  );
};

const TabsSample = () => {
  const items = SAMPLE_TAB_IDS.map((id) => ({
    id,
    label: SAMPLE_TAB_LABELS[id],
    content: <p className="py-3 text-sm">{`${SAMPLE_TAB_LABELS[id]}: ${SAMPLE_TEXT.body}`}</p>,
    disabled: id === 'history',
  }));
  return (
    <LabBlock id="organisms-tabs" title={t('uiLab.blocks.interactive')}>
      <Tabs items={items} defaultTabId={SAMPLE_TAB_IDS[0]} ariaLabel={SAMPLE_TEXT.label} />
    </LabBlock>
  );
};

const ToastButtons = () => {
  const { toast } = useToast();
  return (
    <div className={ROW}>
      {SAMPLE_TOAST_TYPES.map((type) => (
        <Button key={type} variant="outline" size="sm" onClick={() => toast({ type, message: SAMPLE_TOAST_MESSAGES[type], title: SAMPLE_TEXT.title })}>
          {type}
        </Button>
      ))}
    </div>
  );
};

const ToastSample = () => (
  <LabBlock id="organisms-toast" title={t('uiLab.blocks.interactive')}>
    <ToastProvider>
      <ToastButtons />
    </ToastProvider>
  </LabBlock>
);

const GUARD_PATHS = { start: '/', other: '/otra' } as const;

const GuardContent = () => {
  const [dirty, setDirty] = useState(true);
  return (
    <div className="flex flex-col gap-3">
      <Switch label={SAMPLE_TEXT.label} description={SAMPLE_TEXT.hint} checked={dirty} onChange={(event) => setDirty(event.target.checked)} />
      <Link to={GUARD_PATHS.other} className="text-sm font-medium text-[var(--color-primary)] underline">
        {SAMPLE_TEXT.open}
      </Link>
      <UnsavedChangesGuard isDirty={dirty} onDiscard={() => setDirty(false)} onSave={() => setDirty(false)} />
    </div>
  );
};

const UnsavedChangesGuardSample = () => (
  <LabBlock id="organisms-guard" title={t('uiLab.blocks.interactive')}>
    <IsolatedRouter Content={GuardContent} initialPath={GUARD_PATHS.start} />
  </LabBlock>
);

export const ORGANISM_ENTRIES: readonly LabEntryDef[] = [
  { id: 'organisms-accordion', name: 'Accordion', layer: 'organisms', icon: 'ChevronDown', Sample: AccordionSample },
  { id: 'organisms-cookieBanner', name: 'CookieBanner', layer: 'organisms', icon: 'ShieldCheck', Sample: CookieBannerSample },
  { id: 'organisms-dialog', name: 'Dialog', layer: 'organisms', icon: 'Layers', Sample: DialogSample },
  { id: 'organisms-draftVersionsSheet', name: 'DraftVersionsSheet', layer: 'organisms', icon: 'History', Sample: DraftVersionsSheetSample },
  { id: 'organisms-editorTour', name: 'EditorTour', layer: 'organisms', icon: 'Play', Sample: EditorTourSample },
  { id: 'organisms-filterSheet', name: 'FilterSheet', layer: 'organisms', icon: 'Search', Sample: FilterSheetSample },
  { id: 'organisms-imageEditorDialog', name: 'ImageEditorDialog', layer: 'organisms', icon: 'Pencil', Sample: ImageEditorDialogSample, also: 'ImageEditorDialog' },
  { id: 'organisms-sheet', name: 'Sheet', layer: 'organisms', icon: 'Layers', Sample: SheetSample },
  { id: 'organisms-tabs', name: 'Tabs', layer: 'organisms', icon: 'Table2', Sample: TabsSample },
  { id: 'organisms-toast', name: 'Toast', layer: 'organisms', icon: 'Info', Sample: ToastSample, also: 'ToastProvider useToast' },
  { id: 'organisms-unsavedChangesGuard', name: 'UnsavedChangesGuard', layer: 'organisms', icon: 'TriangleAlert', Sample: UnsavedChangesGuardSample },
];
