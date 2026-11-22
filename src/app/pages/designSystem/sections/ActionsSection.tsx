import React, { useState } from 'react';
import {
  Button,
  Checkbox,
  Chip,
  ColorInput,
  FormField,
  Icon,
  IconButton,
  ImageEditorDialog,
  ImageUploadField,
  type ImageUploadItem,
  Input,
  LinkButton,
  PasswordInput,
  SectorPicker,
  SectorSuggestion,
  Select,
  SegmentedControl,
  SmartLink,
  Switch,
  Textarea,
  TextLink,
} from '@/shared/ui';
import { panelPath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import type { SectorId } from '@/shared/sectors';
import { DS_IMAGE_SAMPLE_MAX_BYTES, DS_IMAGE_SAMPLE_URL, DS_LAYERS, DS_SAMPLE_COLOR, DS_SEGMENT, DS_SELECT_OPTIONS } from '../../designSystemShowcase.constants';
import { DsBlock, DsSample } from '../DsBlock';
import { DesignSystemContactFormSample } from '../DesignSystemContactFormSample';

/** Cómo se pide algo a la persona: botones, enlaces, campos y controles de elección. */
export const ActionsSection: React.FC = () => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState('');
  const [switchChecked, setSwitchChecked] = useState(true);
  const [checkboxChecked, setCheckboxChecked] = useState(true);
  const [color, setColor] = useState(DS_SAMPLE_COLOR);
  const [chipPressed, setChipPressed] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [logoEditorOpen, setLogoEditorOpen] = useState(false);
  const [editedUrl, setEditedUrl] = useState<string | null>(null);
  const [segment, setSegment] = useState<string>(DS_SEGMENT.month);
  const [sector, setSector] = useState<SectorId | ''>('');
  const [uploadImages, setUploadImages] = useState<ImageUploadItem[]>([]);

  return (
    <div className="space-y-6">
      <DsBlock title={t('designSystem.atoms.buttons.title')} description={t('designSystem.atoms.buttons.description')} layers={[DS_LAYERS.atom]}>
        <DsSample title={t('designSystem.atoms.buttons.variants')}>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">{t('designSystem.atoms.buttons.primary')}</Button>
            <Button variant="secondary">{t('designSystem.atoms.buttons.secondary')}</Button>
            <Button variant="outline">{t('designSystem.atoms.buttons.outline')}</Button>
            <Button variant="ghost">{t('designSystem.atoms.buttons.ghost')}</Button>
            <Button variant="danger">{t('designSystem.atoms.buttons.danger')}</Button>
            <span className="inline-flex rounded-xl bg-[var(--primary-color)] p-2">
              <Button variant="inverse">{t('designSystem.atoms.buttons.inverse')}</Button>
            </span>
          </div>
        </DsSample>
        <DsSample title={t('designSystem.atoms.buttons.states')}>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">{t('designSystem.atoms.buttons.small')}</Button>
            <Button size="md">{t('designSystem.atoms.buttons.medium')}</Button>
            <Button size="lg">{t('designSystem.atoms.buttons.large')}</Button>
            <Button isLoading>{t('designSystem.atoms.buttons.loading')}</Button>
            <Button isLoading><Icon name="ArrowRight" size={16} />{t('designSystem.atoms.buttons.loadingWithIcon')}</Button>
            <Button disabled>{t('designSystem.atoms.buttons.disabled')}</Button>
          </div>
        </DsSample>
        <DsSample title={t('designSystem.atoms.buttons.iconButtons')} description={t('designSystem.molecules.iconButtonDescription')}>
          <div className="flex flex-wrap items-center gap-3">
            <IconButton aria-label={t('designSystem.atoms.buttons.search')} variant="primary">
              <Icon name="Search" className="h-5 w-5" />
            </IconButton>
            <IconButton aria-label={t('designSystem.atoms.buttons.notifications')} variant="secondary">
              <Icon name="Bell" className="h-5 w-5" />
            </IconButton>
            <IconButton aria-label={t('designSystem.atoms.buttons.favorite')} variant="outline">
              <Icon name="Heart" className="h-5 w-5" />
            </IconButton>
            <IconButton aria-label={t('designSystem.atoms.buttons.save')} variant="ghost">
              <Icon name="Check" className="h-5 w-5" />
            </IconButton>
            <IconButton aria-label={t('designSystem.atoms.buttons.loadingAction')} isLoading variant="primary" />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.imageEditor.title')} description={t('designSystem.imageEditor.description')} layers={[DS_LAYERS.organism]}>
        <DsSample title={t('designSystem.imageEditor.sample')}>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={() => setEditorOpen(true)}>
              <Icon name="Crop" size={16} />
              <span>{t('designSystem.imageEditor.open')}</span>
            </Button>
            <Button type="button" variant="outline" onClick={() => setLogoEditorOpen(true)}>
              <Icon name="Pipette" size={16} />
              <span>{t('designSystem.imageEditor.openLogo')}</span>
            </Button>
            {editedUrl && <img src={editedUrl} alt={t('designSystem.imageEditor.resultAlt')} className="h-20 w-32 rounded-lg border border-[var(--color-border-subtle)] object-cover" />}
          </div>
          <ImageEditorDialog
            isOpen={logoEditorOpen}
            preset="logo"
            source={DS_IMAGE_SAMPLE_URL}
            name={t('designSystem.imageEditor.logoName')}
            maxBytes={DS_IMAGE_SAMPLE_MAX_BYTES}
            onCancel={() => setLogoEditorOpen(false)}
            onApply={(file) => {
              setEditedUrl((previous) => {
                if (previous) URL.revokeObjectURL(previous);
                return URL.createObjectURL(file);
              });
              setLogoEditorOpen(false);
            }}
          />
          <ImageEditorDialog
            isOpen={editorOpen}
            preset="hero"
            source={DS_IMAGE_SAMPLE_URL}
            name={t('designSystem.imageEditor.name')}
            maxBytes={DS_IMAGE_SAMPLE_MAX_BYTES}
            onCancel={() => setEditorOpen(false)}
            onApply={(file) => {
              setEditedUrl((previous) => {
                if (previous) URL.revokeObjectURL(previous);
                return URL.createObjectURL(file);
              });
              setEditorOpen(false);
            }}
          />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.links')} description={t('designSystem.blocks.linksDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.samples.atoms.linkButton')}>
          <div className="flex flex-wrap items-center gap-3">
            <LinkButton to={panelPath.help()} variant="primary">{t('designSystem.samples.atoms.linkPrimary')}</LinkButton>
            <LinkButton to={panelPath.help()} variant="outline">{t('designSystem.samples.atoms.linkOutline')}</LinkButton>
            <LinkButton to={panelPath.help()} variant="ghost">{t('designSystem.samples.atoms.linkGhost')}</LinkButton>
          </div>
        </DsSample>
        <DsSample title={t('designSystem.atoms.cards.link')}>
          <TextLink to={panelPath.help()} trailingIcon="ArrowRight" standalone>{t('designSystem.atoms.cards.linkLabel')}</TextLink>
        </DsSample>
        <DsSample title={t('designSystem.samples.molecules.smartLink')}>
          <SmartLink to={panelPath.help()} className="text-sm font-semibold text-[var(--color-primary)] underline">
            {t('designSystem.samples.molecules.smartLinkLabel')}
          </SmartLink>
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.atoms.forms.title')} description={t('designSystem.atoms.forms.description')} layers={[DS_LAYERS.atom, DS_LAYERS.molecule]}>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <FormField label={t('designSystem.atoms.forms.inputLabel')} hint={t('designSystem.atoms.forms.inputHint')}>
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={t('designSystem.atoms.forms.inputPlaceholder')}
            />
          </FormField>
          <FormField label={t('designSystem.atoms.forms.inputErrorLabel')} error={inputError || undefined}>
            <Input
              startIcon={<Icon name="Search" className="h-5 w-5" />}
              placeholder={t('designSystem.atoms.forms.inputErrorPlaceholder')}
              onChange={(e) => setInputError(e.target.value ? '' : t('designSystem.atoms.forms.requiredError'))}
            />
          </FormField>
          <FormField label={t('designSystem.atoms.forms.selectLabel')}>
            <Select options={DS_SELECT_OPTIONS} />
          </FormField>
          <FormField label={t('designSystem.atoms.forms.textareaLabel')}>
            <Textarea placeholder={t('designSystem.atoms.forms.textareaPlaceholder')} rows={3} />
          </FormField>
          <FormField label={t('designSystem.molecules.passwordInputLabel')} hint={t('designSystem.molecules.passwordInputDescription')}>
            <PasswordInput autoComplete="new-password" />
          </FormField>
          <FormField label={t('designSystem.molecules.passwordInputDisabledLabel')}>
            <PasswordInput autoComplete="new-password" disabled defaultValue={t('designSystem.molecules.passwordInputDisabledValue')} />
          </FormField>
          <div className="space-y-3">
            <Checkbox
              label={t('designSystem.atoms.forms.checkboxLabel')}
              description={t('designSystem.atoms.forms.checkboxDescription')}
              checked={checkboxChecked}
              onChange={(e) => setCheckboxChecked(e.target.checked)}
            />
            <Checkbox label={t('designSystem.atoms.forms.checkboxDisabled')} disabled checked />
          </div>
          <div className="space-y-3">
            <Switch
              label={t('designSystem.atoms.forms.switchLabel')}
              description={t('designSystem.atoms.forms.switchDescription')}
              checked={switchChecked}
              onChange={(e) => setSwitchChecked(e.target.checked)}
            />
            <Switch label={t('designSystem.atoms.forms.switchDisabled')} disabled checked={false} />
          </div>
        </div>
        <DsSample title={t('designSystem.atoms.cards.color')}>
          <ColorInput aria-label={t('designSystem.atoms.cards.color')} value={color} onChange={(event) => setColor(event.target.value)} />
        </DsSample>
      </DsBlock>

      <DsBlock title={t('designSystem.blocks.choice')} description={t('designSystem.blocks.choiceDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={t('designSystem.molecules.segmented')}>
          <SegmentedControl
            label={t('designSystem.molecules.segmentedLabel')}
            value={segment}
            onChange={setSegment}
            options={[
              { value: DS_SEGMENT.month, label: t('designSystem.molecules.segmentMonth') },
              { value: DS_SEGMENT.year, label: t('designSystem.molecules.segmentYear') },
            ]}
          />
        </DsSample>
        <DsSample title={t('designSystem.molecules.sectorPicker')} description={t('designSystem.molecules.sectorPickerLabel')}>
          <SectorPicker selectedValue={sector} onSelect={setSector} />
        </DsSample>
        <DsSample title={t('designSystem.molecules.sectorSuggestion')} description={t('designSystem.molecules.sectorSuggestionLabel')}>
          <SectorSuggestion
            sector="apparel"
            surface="store"
            sectorName={t('sectors.apparel.name')}
            summary={t('sectors.suggestion.demoSummary')}
            confirm={{ title: t('sectors.suggestion.confirmTitle'), message: t('sectors.suggestion.demoConfirmMessage') }}
            onApply={() => setSector('apparel')}
          />
        </DsSample>
        <DsSample title={t('designSystem.molecules.imageUpload')} description={t('designSystem.molecules.imageUploadLabel')}>
          <ImageUploadField
            label={t('designSystem.molecules.imageUpload')}
            items={uploadImages}
            onChange={setUploadImages}
            defaultAlt={t('designSystem.molecules.imageUploadAlt')}
            max={4}
          />
        </DsSample>
        <DsSample title={t('designSystem.molecules.chip')}>
          <div className="flex flex-wrap items-center gap-2">
            <Chip icon="Moon" pressed={chipPressed} onClick={() => setChipPressed((value) => !value)}>
              {t('designSystem.molecules.chipToggle')}
            </Chip>
            <Chip shape="pill">{t('designSystem.molecules.chipPill')}</Chip>
          </div>
        </DsSample>
      </DsBlock>

      <DesignSystemContactFormSample />
    </div>
  );
};
