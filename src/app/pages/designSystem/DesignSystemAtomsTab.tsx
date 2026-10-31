import React, { useState } from 'react';
import { Button, IconButton, Icon, Input, Textarea, Select, Checkbox, Switch, Badge, Avatar, Card, CardHeader, CardTitle, CardDescription, CardContent, Skeleton, Spinner, FormField, CardButton, IconTile, SectionHeader, TextLink, Chip, SegmentedControl, ViewModeToggle, ListRowButton, ColorInput } from '@/shared/ui';
import { panelPath } from '@/shared/navigation';
import { useGridDensity } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import type { ListViewMode } from '@/shared/ui';
import { DS_AVATAR_NAMES, DS_SAMPLE_COLOR, DS_SEGMENT, DS_SELECT_OPTIONS, DS_ICON_ACCESSIBILITY_DEMO, DS_ICON_SIZES_LIST, DS_ICON_VARIANTS_LIST } from '../designSystemShowcase.constants';

export const DesignSystemAtomsTab: React.FC = () => {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState('');
  const [switchChecked, setSwitchChecked] = useState(true);
  const [checkboxChecked, setCheckboxChecked] = useState(true);
  const [cardPressed, setCardPressed] = useState(false);
  const [chipPressed, setChipPressed] = useState(false);
  const [segment, setSegment] = useState<string>(DS_SEGMENT.month);
  const [listMode, setListMode] = useState<ListViewMode>('cards');
  const density = useGridDensity('showcase');
  const [rowActive, setRowActive] = useState(false);
  const [color, setColor] = useState(DS_SAMPLE_COLOR);

  return (
        <div className="space-y-8 pt-2">
          {/* Buttons Section */}
          <Card>
            <CardHeader>
              <CardTitle>{t('designSystem.atoms.buttons.title')}</CardTitle>
              <CardDescription>{t('designSystem.atoms.buttons.description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.buttons.variants')}</h4>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary">{t('designSystem.atoms.buttons.primary')}</Button>
                  <Button variant="secondary">{t('designSystem.atoms.buttons.secondary')}</Button>
                  <Button variant="outline">{t('designSystem.atoms.buttons.outline')}</Button>
                  <Button variant="ghost">{t('designSystem.atoms.buttons.ghost')}</Button>
                  <Button variant="danger">{t('designSystem.atoms.buttons.danger')}</Button>
                </div>
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.buttons.states')}</h4>
                <div className="flex flex-wrap items-center gap-3">
                  <Button size="sm">{t('designSystem.atoms.buttons.small')}</Button>
                  <Button size="md">{t('designSystem.atoms.buttons.medium')}</Button>
                  <Button size="lg">{t('designSystem.atoms.buttons.large')}</Button>
                  <Button isLoading>{t('designSystem.atoms.buttons.loading')}</Button>
                  <Button disabled>{t('designSystem.atoms.buttons.disabled')}</Button>
                </div>
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.buttons.iconButtons')}</h4>
                <div className="flex flex-wrap items-center gap-3">
                  <IconButton aria-label={t('designSystem.atoms.buttons.search')} variant="primary">
                    <Icon name="Search" className="w-5 h-5" />
                  </IconButton>
                  <IconButton aria-label={t('designSystem.atoms.buttons.notifications')} variant="secondary">
                    <Icon name="Bell" className="w-5 h-5" />
                  </IconButton>
                  <IconButton aria-label={t('designSystem.atoms.buttons.favorite')} variant="outline">
                    <Icon name="Heart" className="w-5 h-5" />
                  </IconButton>
                  <IconButton aria-label={t('designSystem.atoms.buttons.save')} variant="ghost">
                    <Icon name="Check" className="w-5 h-5" />
                  </IconButton>
                  <IconButton aria-label={t('designSystem.atoms.buttons.loadingAction')} isLoading variant="primary" />
                </div>
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.labelRule.title')}</h4>
                <p className="text-sm text-[var(--color-text-muted)]">{t('designSystem.atoms.labelRule.description')}</p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{t('designSystem.atoms.labelRule.iconOnly')}</p>
                    <div className="flex items-center gap-2">
                      <IconButton aria-label={t('designSystem.atoms.labelRule.edit')} title={t('designSystem.atoms.labelRule.edit')} variant="ghost">
                        <Icon name="Pencil" />
                      </IconButton>
                      <IconButton aria-label={t('designSystem.atoms.labelRule.copy')} title={t('designSystem.atoms.labelRule.copy')} variant="ghost">
                        <Icon name="Copy" />
                      </IconButton>
                      <IconButton aria-label={t('designSystem.atoms.labelRule.export')} title={t('designSystem.atoms.labelRule.export')} variant="ghost">
                        <Icon name="Download" />
                      </IconButton>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{t('designSystem.atoms.labelRule.primary')}</p>
                    <Button className="inline-flex items-center gap-2">
                      <Icon name="Save" size="sm" />
                      {t('designSystem.atoms.labelRule.save')}
                    </Button>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm font-medium">{t('designSystem.atoms.labelRule.destructive')}</p>
                    <Button variant="danger" className="inline-flex items-center gap-2">
                      <Icon name="Trash2" size="sm" />
                      {t('designSystem.atoms.labelRule.delete')}
                    </Button>
                    <p className="text-xs text-[var(--color-text-muted)]">{t('designSystem.atoms.labelRule.destructiveHint')}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
  
          {/* Functional Iconography (Icon Atom) Section */}
          <Card>
            <CardHeader>
              <CardTitle>{t('designSystem.atoms.icons.title')}</CardTitle>
              <CardDescription>{t('designSystem.atoms.icons.description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                  {t('designSystem.atoms.icons.sizes')}
                </h4>
                <div className="flex flex-wrap items-center gap-6 p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                  {DS_ICON_SIZES_LIST.map((item) => (
                    <div key={item.size} className="flex flex-col items-center gap-1.5">
                      <Icon name="Sparkles" size={item.size} />
                      <span className="text-[11px] text-[var(--color-text-muted)]">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                  {t('designSystem.atoms.icons.variants')}
                </h4>
                <div className="flex flex-wrap items-center gap-6 p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                  {DS_ICON_VARIANTS_LIST.map((item) => (
                    <div key={item.variant} className="flex items-center gap-2">
                      <Icon name="Search" variant={item.variant} />
                      <span className="text-xs font-medium">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                  {t('designSystem.atoms.icons.accessibleRole')}
                </h4>
                <div className="flex items-center gap-4 p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
                  <Icon name="Package" size="md" variant="primary" aria-label={DS_ICON_ACCESSIBILITY_DEMO.label} />
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {DS_ICON_ACCESSIBILITY_DEMO.description}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
  
          {/* Inputs Section */}
          <Card>
            <CardHeader>
              <CardTitle>{t('designSystem.atoms.forms.title')}</CardTitle>
              <CardDescription>{t('designSystem.atoms.forms.description')}</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <FormField
                label={t('designSystem.atoms.forms.inputLabel')}
                hint={t('designSystem.atoms.forms.inputHint')}
              >
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={t('designSystem.atoms.forms.inputPlaceholder')}
                />
              </FormField>
  
              <FormField label={t('designSystem.atoms.forms.inputErrorLabel')} error={inputError || undefined}>
                <Input
                  startIcon={<Icon name="Search" className="w-5 h-5" />}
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
                <Switch label={t('designSystem.atoms.forms.switchDisabled')} disabled />
              </div>
            </CardContent>
          </Card>
  
          {/* Badges, Avatars & Feedback Atoms */}
          <Card>
            <CardHeader>
              <CardTitle>{t('designSystem.atoms.feedback.title')}</CardTitle>
              <CardDescription>{t('designSystem.atoms.feedback.description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.feedback.badges')}</h4>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary">{t('designSystem.atoms.feedback.badgePrimary')}</Badge>
                  <Badge variant="success">{t('designSystem.atoms.feedback.badgeSuccess')}</Badge>
                  <Badge variant="warning">{t('designSystem.atoms.feedback.badgeWarning')}</Badge>
                  <Badge variant="danger">{t('designSystem.atoms.feedback.badgeDanger')}</Badge>
                  <Badge variant="info">{t('designSystem.atoms.feedback.badgeInfo')}</Badge>
                  <Badge variant="neutral">{t('designSystem.atoms.feedback.badgeNeutral')}</Badge>
                </div>
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.feedback.avatars')}</h4>
                <div className="flex items-center gap-3">
                  <Avatar name={DS_AVATAR_NAMES[0]} size="sm" />
                  <Avatar name={DS_AVATAR_NAMES[1]} size="md" />
                  <Avatar name={DS_AVATAR_NAMES[2]} size="lg" />
                  <Avatar name={DS_AVATAR_NAMES[3]} size="xl" />
                </div>
              </div>
  
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.feedback.loaders')}</h4>
                <div className="flex items-center gap-6">
                  <Spinner size="sm" />
                  <Spinner size="md" />
                  <Spinner size="lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>{t('designSystem.atoms.cards.title')}</CardTitle>
              <CardDescription>{t('designSystem.atoms.cards.description')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className={RESPONSIVE_GRID.form}>
                <Card>
                  <p className="text-sm font-semibold text-[var(--color-text)]">{t('designSystem.atoms.cards.passiveTitle')}</p>
                  <p className="text-xs text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.passiveHint')}</p>
                </Card>
                <CardButton pressed={cardPressed} onClick={() => setCardPressed((value) => !value)}>
                  <span className="block text-sm font-semibold text-[var(--color-text)]">{t('designSystem.atoms.cards.buttonTitle')}</span>
                  <span className="block text-xs text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.buttonHint')}</span>
                </CardButton>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.tiles')}</h4>
                <div className="flex flex-wrap items-center gap-3">
                  <IconTile name="Rocket" size="sm" />
                  <IconTile name="Package" size="md" />
                  <IconTile name="Store" size="lg" />
                  <IconTile name="ShieldCheck" tone="neutral" />
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.sectionHeader')}</h4>
                <SectionHeader
                  title={t('designSystem.atoms.cards.sectionTitle')}
                  description={t('designSystem.atoms.cards.sectionDescription')}
                  actions={<Badge variant="info" size="sm">{t('designSystem.atoms.cards.sectionBadge')}</Badge>}
                />
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.segmented')}</h4>
                <SegmentedControl
                  label={t('designSystem.atoms.cards.segmentedLabel')}
                  value={segment}
                  onChange={setSegment}
                  options={[
                    { value: DS_SEGMENT.month, label: t('designSystem.atoms.cards.segmentMonth') },
                    { value: DS_SEGMENT.year, label: t('designSystem.atoms.cards.segmentYear') },
                  ]}
                />
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.viewToggle')}</h4>
                <ViewModeToggle mode={listMode} onModeChange={setListMode} tableAvailable density={density} />
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.row')}</h4>
                <div className="overflow-hidden rounded-xl border border-[var(--color-border)]">
                  <ListRowButton active={rowActive} onClick={() => setRowActive((value) => !value)} className="p-3 text-sm">
                    {t('designSystem.atoms.cards.rowLabel')}
                  </ListRowButton>
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.color')}</h4>
                <ColorInput aria-label={t('designSystem.atoms.cards.color')} value={color} onChange={(event) => setColor(event.target.value)} />
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.chip')}</h4>
                <div className="flex flex-wrap items-center gap-2">
                  <Chip icon="Moon" pressed={chipPressed} onClick={() => setChipPressed((value) => !value)}>
                    {t('designSystem.atoms.cards.chipToggle')}
                  </Chip>
                  <Chip shape="pill">{t('designSystem.atoms.cards.chipPill')}</Chip>
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">{t('designSystem.atoms.cards.link')}</h4>
                <TextLink to={panelPath.help()} trailingIcon="ArrowRight" standalone>{t('designSystem.atoms.cards.linkLabel')}</TextLink>
              </div>
            </CardContent>
          </Card>
        </div>
  );
};
