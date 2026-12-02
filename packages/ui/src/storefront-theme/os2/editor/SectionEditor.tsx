import React, { useState } from 'react';
import { useTranslation } from '../../../i18n/index';
import { AlertBanner } from '../../../molecules/AlertBanner';
import { Badge } from '../../../atoms/Badge';
import { Button } from '../../../atoms/Button';
import { Dialog } from '../../../organisms/Dialog';
import { Icon } from '../../../atoms/Icon';
import { IconButton } from '../../../molecules/IconButton';
import { Switch } from '../../../atoms/Switch';
import type { SettingValue } from '../schema/field';
import type { BlockDefinition, SectionSchema } from '../schema/section';
import type { SectionInstance, TemplateDocument } from '../schema/template';
import { EditorDragHandle } from './EditorDragHandle';
import { settingsErrors, type SectionIssue } from './issues';
import {
  addBlock,
  availableBlockDefinitions,
  isSectionLocked,
  moveBlock,
  removeBlock,
  replaceSection,
  sectionBlockEntries,
  setBlockEnabled,
  updateBlockSettings,
  updateSectionSettings,
  type SectionBlockEntry,
} from './model';
import { SchemaForm } from './SchemaForm';
import { SectionJsonEditor } from './SectionJsonEditor';
import type { SchemaImagePickerRenderer } from './types';

interface SectionEditorProps {
  template: TemplateDocument;
  sectionId: string;
  section: SectionInstance;
  schema: SectionSchema | undefined;
  issues: readonly SectionIssue[];
  disabled: boolean;
  imagePicker?: SchemaImagePickerRenderer;
  onChange: (next: TemplateDocument) => void;
  onAnnounce: (message: string) => void;
  onRequestRemove: (sectionId: string) => void;
}

const blockPlainName = (entry: SectionBlockEntry, t: ReturnType<typeof useTranslation>['t']): string =>
  entry.definition ? t(entry.definition.nameKey) : t('storeSettings.os2.blockUnknown', { type: entry.block?.type ?? '' });

const blockLabel = (entry: SectionBlockEntry, t: ReturnType<typeof useTranslation>['t'], position: number): string =>
  entry.definition
    ? t('storeSettings.os2.blockNumber', { position, name: t(entry.definition.nameKey) })
    : t('storeSettings.os2.blockUnknown', { type: entry.block?.type ?? '' });

/** Contenido de UNA sección: ajustes generados, bloques repetibles, JSON y eliminación. */
export const SectionEditor: React.FC<SectionEditorProps> = ({
  template,
  sectionId,
  section,
  schema,
  issues,
  disabled,
  imagePicker,
  onChange,
  onAnnounce,
  onRequestRemove,
}) => {
  const { t } = useTranslation();
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null);
  const [pendingBlockRemove, setPendingBlockRemove] = useState<string | null>(null);
  const [draggingBlockId, setDraggingBlockId] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);
  const sectionName = schema ? t(schema.nameKey) : t('storeSettings.os2.unknownSectionName', { type: section.type });
  const locked = isSectionLocked(schema);

  const translate = (entries: Readonly<Record<string, SectionIssue>>): Readonly<Record<string, string>> => {
    const messages: Record<string, string> = {};
    for (const [field, issue] of Object.entries(entries)) messages[field] = t(issue.messageKey);
    return messages;
  };

  const sectionErrors = translate(settingsErrors(issues, 'settings'));
  const generalIssues = issues.filter(
    (issue) => issue.severity === 'error' && !issue.path.startsWith('settings.') && !issue.path.startsWith('blocks.'),
  );
  const entries = schema ? sectionBlockEntries(section, schema) : [];
  const availableBlocks = schema ? availableBlockDefinitions(schema, section) : [];
  const pendingEntry = entries.find((entry) => entry.id === pendingBlockRemove);

  const updateBlockForm = (blockId: string, patch: Readonly<Record<string, SettingValue>>) => {
    const changed = updateBlockSettings(template, sectionId, blockId, patch);
    if (changed !== template) onChange(changed);
  };

  const moveBlockTo = (blockId: string, to: number) => {
    const changed = moveBlock(template, sectionId, blockId, to);
    if (changed === template) return;
    onChange(changed);
    const entry = entries.find((candidate) => candidate.id === blockId);
    const name = entry ? blockPlainName(entry, t) : t('storeSettings.os2.blocksTitle');
    onAnnounce(t('storeSettings.os2.blockMoved', { name, position: to + 1, total: entries.length }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="min-w-0 flex-1 text-sm font-bold text-[var(--color-text)]">{sectionName}</h4>
        {locked && <Badge variant="info">{t('storeSettings.os2.locked')}</Badge>}
      </div>

      {locked && <AlertBanner variant="info" title={t('storeSettings.os2.locked')} description={t('storeSettings.os2.sectionLocked')} />}

      {schema ? (
        <SchemaForm
          fields={schema.settings}
          values={section.settings}
          onChange={(id, value) => onChange(updateSectionSettings(template, sectionId, { [id]: value }))}
          idPrefix={`section-${sectionId}`}
          sectionType={section.type}
          disabled={disabled}
          errors={sectionErrors}
          {...(imagePicker ? { imagePicker } : {})}
        />
      ) : (
        <AlertBanner
          variant="warning"
          title={t('storeSettings.os2.unknownSectionTitle')}
          description={t('storeSettings.os2.unknownSectionBody', { type: section.type })}
        />
      )}

      {generalIssues.length > 0 && (
        <ul role="list" className="space-y-1 text-xs font-medium text-[var(--color-danger-text)]">
          {generalIssues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>{t(issue.messageKey)}</li>
          ))}
        </ul>
      )}

      {schema && (schema.blocks?.length ?? 0) > 0 && (
        <section aria-label={t('storeSettings.os2.blocksTitle')} className="space-y-3 pt-4">
          <div>
            <h4 className="text-sm font-bold text-[var(--color-text)]">{t('storeSettings.os2.blocksTitle')}</h4>
            <p className="text-xs text-[var(--color-text-muted)]">
              {t('storeSettings.os2.blocksHint')}
              {schema.maxBlocks !== undefined ? ` ${t('storeSettings.os2.blocksMax', { count: schema.maxBlocks })}` : ''}
            </p>
          </div>

          {entries.length === 0 && <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.os2.noBlocks')}</p>}

          <ul className="space-y-2">
            {entries.map((entry, index) => {
              const name = blockLabel(entry, t, index + 1);
              const block = entry.block;
              const definition: BlockDefinition | undefined = entry.definition;
              const blockErrors = definition && block ? translate(settingsErrors(issues, `blocks.${entry.id}.settings`)) : {};
              const blockGeneralIssues = issues.filter(
                (issue) =>
                  issue.severity === 'error' &&
                  issue.path.startsWith(`blocks.${entry.id}.`) &&
                  !issue.path.startsWith(`blocks.${entry.id}.settings.`),
              );
              const expanded = expandedBlockId === entry.id;
              const regionId = `block-settings-${sectionId}-${entry.id}`;
              return (
                <li
                  key={entry.id}
                  onDragOver={(event) => {
                    if (draggingBlockId === null || draggingBlockId === entry.id) return;
                    event.preventDefault();
                    setDragOverBlockId(entry.id);
                  }}
                  onDragLeave={(event) => {
                    const leaving = event.relatedTarget;
                    if (leaving instanceof Node && event.currentTarget.contains(leaving)) return;
                    setDragOverBlockId((current) => (current === entry.id ? null : current));
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (!disabled && draggingBlockId !== null) moveBlockTo(draggingBlockId, index);
                    setDraggingBlockId(null);
                    setDragOverBlockId(null);
                  }}
                  className={`rounded-xl border ${
                    dragOverBlockId === entry.id
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                      : 'border-[var(--color-border-subtle)]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1 pr-2">
                    <EditorDragHandle
                      label={t('storeSettings.os2.dragBlock', { name })}
                      disabled={disabled}
                      onDragStart={(event) => {
                        if (disabled) return;
                        setDraggingBlockId(entry.id);
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', entry.id);
                      }}
                      onDragEnd={() => {
                        setDraggingBlockId(null);
                        setDragOverBlockId(null);
                      }}
                    />
                    <div className="min-w-0 flex-1 py-1">
                      <p className="truncate text-sm font-medium text-[var(--color-text)]">{name}</p>
                      {block ? (
                        <Switch
                          label={t('storeSettings.os2.blockVisibleName', { name })}
                          checked={block.enabled}
                          disabled={disabled}
                          onChange={(event) => {
                            const changed = setBlockEnabled(template, sectionId, entry.id, event.target.checked);
                            if (changed !== template) onChange(changed);
                          }}
                        />
                      ) : (
                        <p className="text-xs font-medium text-[var(--color-danger-text)]">{t('storeSettings.os2.issueBlockMissing')}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center">
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={t('storeSettings.os2.moveUp', { name })}
                        disabled={disabled || index === 0}
                        onClick={() => moveBlockTo(entry.id, index - 1)}
                        icon={<Icon name="ChevronUp" size={16} />}
                      />
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={t('storeSettings.os2.moveDown', { name })}
                        disabled={disabled || index === entries.length - 1}
                        onClick={() => moveBlockTo(entry.id, index + 1)}
                        icon={<Icon name="ChevronDown" size={16} />}
                      />
                      <IconButton
                        size="sm"
                        variant="ghost"
                        aria-label={t('storeSettings.os2.editBlock', { name })}
                        aria-expanded={expanded}
                        aria-controls={regionId}
                        disabled={disabled}
                        onClick={() => setExpandedBlockId(expanded ? null : entry.id)}
                        icon={<Icon name={expanded ? 'ChevronUp' : 'Pencil'} size={16} />}
                      />
                    </div>
                  </div>

                  {expanded && (
                    <div id={regionId} className="space-y-3 px-3 pb-3">
                      {blockGeneralIssues.length > 0 && (
                        <ul role="list" className="space-y-1 text-xs font-medium text-[var(--color-danger-text)]">
                          {blockGeneralIssues.map((issue, issueIndex) => (
                            <li key={`${issue.code}-${issueIndex}`}>{t(issue.messageKey)}</li>
                          ))}
                        </ul>
                      )}
                      {definition && block ? (
                        <SchemaForm
                          fields={definition.settings}
                          values={block.settings}
                          onChange={(id, value) => updateBlockForm(entry.id, { [id]: value })}
                          idPrefix={`section-${sectionId}-block-${entry.id}`}
                          sectionType={section.type}
                          disabled={disabled}
                          errors={blockErrors}
                          {...(imagePicker ? { imagePicker } : {})}
                        />
                      ) : (
                        <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.os2.issueBlockUnknown')}</p>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={disabled}
                        onClick={() => setPendingBlockRemove(entry.id)}
                      >
                        <Icon name="Trash2" size={14} />
                        <span>{t('storeSettings.os2.removeBlock')}</span>
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap gap-2">
            {availableBlocks.map((definition) => (
              <Button
                key={definition.type}
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => {
                  const changed = addBlock(template, sectionId, definition);
                  if (changed === template) return;
                  onChange(changed);
                  onAnnounce(t('storeSettings.os2.blockAdded', { name: t(definition.nameKey) }));
                }}
              >
                <Icon name="Plus" size={14} />
                <span>{t('storeSettings.os2.addBlock', { name: t(definition.nameKey) })}</span>
              </Button>
            ))}
            {availableBlocks.length === 0 && <p className="text-xs text-[var(--color-text-muted)]">{t('storeSettings.os2.blockLimitReached')}</p>}
          </div>
        </section>
      )}

      <SectionJsonEditor
        instance={section}
        sectionName={sectionName}
        disabled={disabled}
        onApply={(next) => {
          onChange(replaceSection(template, sectionId, next));
          onAnnounce(t('storeSettings.os2.jsonApplied', { name: sectionName }));
        }}
      />

      {!locked && (
        <div className="pt-3">
          <Button type="button" size="sm" variant="danger" disabled={disabled} onClick={() => onRequestRemove(sectionId)}>
            <Icon name="Trash2" size={14} />
            <span>{t('storeSettings.os2.deleteSection')}</span>
          </Button>
        </div>
      )}

      <Dialog
        isOpen={pendingBlockRemove !== null}
        onClose={() => setPendingBlockRemove(null)}
        title={t('storeSettings.os2.removeBlockTitle', {
          name: pendingEntry ? blockLabel(pendingEntry, t, entries.findIndex((entry) => entry.id === pendingEntry.id) + 1) : '',
        })}
        description={t('storeSettings.os2.removeBlockMessage')}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            type="button"
            variant="danger"
            className="flex-1"
            onClick={() => {
              if (!pendingBlockRemove) return;
              const entry = entries.find((candidate) => candidate.id === pendingBlockRemove);
              const changed = removeBlock(template, sectionId, pendingBlockRemove);
              setPendingBlockRemove(null);
              if (changed === template) return;
              onChange(changed);
              onAnnounce(t('storeSettings.os2.blockRemoved', { name: entry ? blockPlainName(entry, t) : '' }));
            }}
          >
            <Icon name="Trash2" size={16} />
            <span>{t('storeSettings.os2.removeBlock')}</span>
          </Button>
          <Button type="button" variant="secondary" className="flex-1" onClick={() => setPendingBlockRemove(null)}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.os2.cancel')}</span>
          </Button>
        </div>
      </Dialog>
    </div>
  );
};
