import React, { useMemo, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { AlertBanner, Badge, Button, Dialog, Icon, IconButton, Switch } from '@/shared/ui';
import { SECTION_SCHEMAS, sectionSchemaFor } from '../registry/schemas';
import { TEMPLATE_SECTION_LIMIT, type TemplateDocument } from '../schema/template';
import { validateTemplateDocument } from '../schema/validate';
import { EditorDragHandle } from './EditorDragHandle';
import { issuesForSection } from './issues';
import {
  addSection,
  canAddSection,
  duplicateSection,
  isSectionLocked,
  moveSection,
  removeSection,
  removeSectionReference,
  sectionInstanceCount,
  setSectionEnabled,
} from './model';
import { SectionEditor } from './SectionEditor';
import type { SchemaImagePickerRenderer } from './types';

interface SectionsPanelProps {
  template: TemplateDocument;
  onChange: (next: TemplateDocument) => void;
  disabled?: boolean;
  imagePicker?: SchemaImagePickerRenderer;
  /** En la tarea «Portada y banners» solo se muestran y agregan estos tipos. */
  focusTypes?: readonly string[];
  /** Atajo a la tarea con todas las secciones, solo en la vista enfocada. */
  onShowAll?: () => void;
}

/**
 * Panel de estructura del documento. Lista, agrega, duplica, oculta, reordena y elimina secciones con
 * drag and drop y una alternativa completa de teclado; el contenido de cada sección se genera desde su schema.
 */
export const SectionsPanel: React.FC<SectionsPanelProps> = ({
  template,
  onChange,
  disabled = false,
  imagePicker,
  focusTypes,
  onShowAll,
}) => {
  const { t } = useTranslation();
  const [announcement, setAnnouncement] = useState('');
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);
  const [draggingSectionId, setDraggingSectionId] = useState<string | null>(null);
  const [dragOverSectionId, setDragOverSectionId] = useState<string | null>(null);

  const issues = useMemo(
    () =>
      validateTemplateDocument(template, SECTION_SCHEMAS, {
        allowLocalImages: true,
        allowBlobImages: false,
        requireAlt: true,
      }),
    [template],
  );
  const errorCount = issues.filter((issue) => issue.severity === 'error').length;
  const warningCount = issues.filter((issue) => issue.severity === 'warning').length;
  const visibleOrder = focusTypes
    ? template.order.filter((id) => {
        const type = template.sections[id]?.type;
        return type !== undefined && focusTypes.includes(type);
      })
    : template.order;
  const pageSchemas = Object.values(SECTION_SCHEMAS).filter(
    (schema) => schema.enabledOn.includes(template.page) && (!focusTypes || focusTypes.includes(schema.type)),
  );
  const orphanIds = Object.keys(template.sections).filter(
    (id) =>
      !template.order.includes(id) &&
      (!focusTypes || (template.sections[id]?.type !== undefined && focusTypes.includes(template.sections[id]?.type ?? ''))),
  );
  const pendingSection = pendingRemoveId ? template.sections[pendingRemoveId] : undefined;
  const pendingSchema = pendingSection ? sectionSchemaFor(pendingSection.type) : undefined;
  const pendingName = pendingSection
    ? pendingSchema
      ? t(pendingSchema.nameKey)
      : t('storeSettings.os2.unknownSectionName', { type: pendingSection.type })
    : '';
  const isProduct = template.page === 'product';
  const panelLabel = t(isProduct ? 'storeSettings.os2.productPanelLabel' : 'storeSettings.os2.panelLabel');
  const panelHint = t(isProduct ? 'storeSettings.os2.productHint' : 'storeSettings.os2.hint');

  const sectionName = (sectionId: string): string => {
    const section = template.sections[sectionId];
    if (!section) return t('storeSettings.os2.sectionMissing');
    const schema = sectionSchemaFor(section.type);
    return schema ? t(schema.nameKey) : t('storeSettings.os2.unknownSectionName', { type: section.type });
  };

  const moveTo = (sectionId: string, to: number) => {
    const changed = moveSection(template, sectionId, to);
    if (changed === template) return;
    onChange(changed);
    const position = changed.order.indexOf(sectionId) + 1;
    setAnnouncement(
      t('storeSettings.os2.sectionMoved', {
        name: sectionName(sectionId),
        position,
        total: changed.order.length,
      }),
    );
  };

  // Una página que solo admite su sección del sistema (búsqueda, carrito) no tiene nada que agregar: el botón se apaga y se explica.
  // En las demás, el diálogo se conserva porque explica con "1 de 1" por qué una sección ya no se puede agregar.
  const systemOnly = pageSchemas.length > 0 && pageSchemas.every((schema) => schema.locked === true);

  return (
    <section aria-label={panelLabel} className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-[var(--color-text-muted)]">{panelHint}</p>
        </div>
        {onShowAll && (
          <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={onShowAll}>
            <Icon name="LayoutList" size={14} />
            <span>{t('storeSettings.os2.showAllSections')}</span>
          </Button>
        )}
        <Button type="button" size="sm" variant="outline" disabled={disabled || systemOnly} onClick={() => setAddOpen(true)}>
          <Icon name="Plus" size={14} />
          <span>{t('storeSettings.os2.addSection')}</span>
        </Button>
      </div>

      {systemOnly && <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.os2.addSectionNone')}</p>}

      {errorCount > 0 && (
        <AlertBanner
          variant="danger"
          title={t('storeSettings.os2.errorsTitle', { count: errorCount })}
          description={t('storeSettings.os2.errorsHint')}
        />
      )}
      {warningCount > 0 && (
        <AlertBanner
          variant="info"
          title={t('storeSettings.os2.warningsTitle', { count: warningCount })}
          description={t('storeSettings.os2.warningsHint')}
        />
      )}

      <ul className="space-y-2">
        {visibleOrder.map((sectionId, index) => {
          const section = template.sections[sectionId];
          if (!section) {
            return (
              <li key={sectionId} className="rounded-xl border border-[var(--color-danger)] p-3">
                <p className="text-sm font-medium text-[var(--color-danger-text)]">{t('storeSettings.os2.sectionMissing')}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  disabled={disabled}
                  onClick={() => {
                    onChange(removeSectionReference(template, sectionId));
                    setAnnouncement(t('storeSettings.os2.sectionReferenceRemoved'));
                  }}
                >
                  <Icon name="X" size={14} />
                  <span>{t('storeSettings.os2.removeFromOrder')}</span>
                </Button>
              </li>
            );
          }

          const schema = sectionSchemaFor(section.type);
          const name = schema ? t(schema.nameKey) : t('storeSettings.os2.unknownSectionName', { type: section.type });
          // Con dos instancias del mismo tipo, "Editar Banners" no dice cuál: añade la posición al nombre accesible.
          const instanceName =
            sectionInstanceCount(template, section.type) > 1
              ? t('storeSettings.os2.namedInstance', { name, position: index + 1 })
              : name;
          const locked = isSectionLocked(schema);
          const sectionIssues = issuesForSection(issues, sectionId);
          const hasErrors = sectionIssues.some((issue) => issue.severity === 'error');
          const expanded = openSectionId === sectionId;
          const regionId = `section-editor-${sectionId}`;
          const visibleIndex = visibleOrder.indexOf(sectionId);
          const canMoveUp = visibleIndex > 0;
          const canMoveDown = visibleIndex >= 0 && visibleIndex < visibleOrder.length - 1;
          const canDuplicate = !schema || canAddSection(schema, template);
          const description = [
            t('storeSettings.os2.sectionPosition', { position: index + 1 }),
            (schema?.blocks?.length ?? 0) > 0
              ? t('storeSettings.os2.blocksCount', { count: section.blockOrder.length })
              : '',
            locked ? t('storeSettings.os2.locked') : '',
            hasErrors ? t('storeSettings.os2.sectionNeedsReview') : '',
          ]
            .filter((part) => part !== '')
            .join(' · ');

          return (
            <li
              key={sectionId}
              onDragOver={(event) => {
                if (draggingSectionId === null || draggingSectionId === sectionId) return;
                event.preventDefault();
                setDragOverSectionId(sectionId);
              }}
              onDragLeave={(event) => {
                const leaving = event.relatedTarget;
                if (leaving instanceof Node && event.currentTarget.contains(leaving)) return;
                setDragOverSectionId((current) => (current === sectionId ? null : current));
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (!disabled && draggingSectionId !== null) moveTo(draggingSectionId, template.order.indexOf(sectionId));
                setDraggingSectionId(null);
                setDragOverSectionId(null);
              }}
              className={`rounded-xl border ${
                dragOverSectionId === sectionId
                  ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]'
                  : 'border-[var(--color-border-subtle)] bg-[var(--color-surface)]'
              }`}
            >
              <div className="flex flex-wrap items-center gap-1 pr-2">
                <EditorDragHandle
                  label={t('storeSettings.os2.dragSection', { name: instanceName })}
                  disabled={disabled}
                  onDragStart={(event) => {
                    setDraggingSectionId(sectionId);
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', sectionId);
                  }}
                  onDragEnd={() => {
                    setDraggingSectionId(null);
                    setDragOverSectionId(null);
                  }}
                />
                {/* Base mínima: a 360 px los botones pasan a una segunda línea en lugar de montarse sobre el interruptor. */}
                <div className="min-w-0 flex-[1_1_8rem] py-1">
                  <Switch
                    label={name}
                    description={
                      <span className="line-clamp-2" title={description}>
                        {description}
                      </span>
                    }
                    aria-label={instanceName}
                    checked={section.enabled}
                    disabled={disabled || locked}
                    onChange={(event) => {
                      const changed = setSectionEnabled(template, sectionId, event.target.checked);
                      if (changed === template) return;
                      onChange(changed);
                      setAnnouncement(
                        t(event.target.checked ? 'storeSettings.os2.sectionShown' : 'storeSettings.os2.sectionHidden', {
                          name: instanceName,
                        }),
                      );
                    }}
                  />
                  <div className="flex flex-wrap gap-1">
                    {!schema && <Badge variant="warning">{t('storeSettings.os2.unknownSectionShort')}</Badge>}
                    {hasErrors && <Badge variant="danger">{t('storeSettings.os2.sectionNeedsReview')}</Badge>}
                  </div>
                </div>
                <div className="ml-auto flex shrink-0 items-center">
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label={t('storeSettings.os2.moveUp', { name: instanceName })}
                    disabled={disabled || !canMoveUp}
                    onClick={() => {
                      if (canMoveUp) moveTo(sectionId, template.order.indexOf(visibleOrder[visibleIndex - 1] ?? ''));
                    }}
                    icon={<Icon name="ChevronUp" size={16} />}
                  />
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label={t('storeSettings.os2.moveDown', { name: instanceName })}
                    disabled={disabled || !canMoveDown}
                    onClick={() => {
                      if (canMoveDown) moveTo(sectionId, template.order.indexOf(visibleOrder[visibleIndex + 1] ?? ''));
                    }}
                    icon={<Icon name="ChevronDown" size={16} />}
                  />
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label={t('storeSettings.os2.duplicate', { name: instanceName })}
                    disabled={disabled || !canDuplicate}
                    onClick={() => {
                      const changed = duplicateSection(template, sectionId);
                      if (changed === template) return;
                      onChange(changed);
                      setAnnouncement(t('storeSettings.os2.sectionDuplicated', { name: instanceName }));
                    }}
                    icon={<Icon name="Copy" size={16} />}
                  />
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label={t('storeSettings.os2.edit', { name: instanceName })}
                    aria-expanded={expanded}
                    aria-controls={regionId}
                    disabled={disabled}
                    onClick={() => setOpenSectionId(expanded ? null : sectionId)}
                    icon={<Icon name={expanded ? 'ChevronUp' : 'Pencil'} size={16} />}
                  />
                </div>
              </div>

              {expanded && (
                <div id={regionId} className="px-3 pb-3 pt-3">
                  <SectionEditor
                    template={template}
                    sectionId={sectionId}
                    section={section}
                    schema={schema}
                    issues={sectionIssues}
                    disabled={disabled}
                    {...(imagePicker ? { imagePicker } : {})}
                    onChange={onChange}
                    onAnnounce={setAnnouncement}
                    onRequestRemove={setPendingRemoveId}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {orphanIds.length > 0 && (
        <div className="space-y-2 rounded-xl border border-[var(--color-warning)] p-3">
          <p className="text-sm font-medium text-[var(--color-warning-text)]">{t('storeSettings.os2.orphansTitle')}</p>
          {orphanIds.map((sectionId) => (
            <Button
              key={sectionId}
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled || template.order.length >= TEMPLATE_SECTION_LIMIT}
              onClick={() => {
                onChange({ ...template, order: [...template.order, sectionId] });
                setAnnouncement(t('storeSettings.os2.sectionRecovered', { name: sectionName(sectionId) }));
              }}
            >
              <Icon name="Plus" size={14} />
              <span>{t('storeSettings.os2.recoverSection', { name: sectionName(sectionId) })}</span>
            </Button>
          ))}
        </div>
      )}

      <p role="status" className="sr-only">
        {announcement}
      </p>

      <Dialog
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        title={t('storeSettings.os2.addSectionTitle')}
        description={t('storeSettings.os2.addSectionHint')}
        maxWidth="md"
      >
        <div className="space-y-2">
          {pageSchemas.map((schema) => {
            const count = sectionInstanceCount(template, schema.type);
            const available = canAddSection(schema, template);
            return (
              <Button
                key={schema.type}
                type="button"
                variant="outline"
                fullWidth
                disabled={disabled || !available}
                className="[&>span]:w-full"
                onClick={() => {
                  const changed = addSection(template, schema);
                  if (changed === template) return;
                  onChange(changed);
                  setAddOpen(false);
                  setAnnouncement(t('storeSettings.os2.sectionAdded', { name: t(schema.nameKey) }));
                }}
              >
                <span className="flex min-w-0 items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon name="Plus" size={14} />
                    <span className="truncate">{t(schema.nameKey)}</span>
                  </span>
                  {schema.limit !== undefined && (
                    <span className="shrink-0 text-xs font-normal text-[var(--color-text-muted)]">
                      {t('storeSettings.os2.sectionLimitCount', { count, limit: schema.limit })}
                    </span>
                  )}
                </span>
              </Button>
            );
          })}
          {pageSchemas.length === 0 && <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.os2.addSectionEmpty')}</p>}
        </div>
      </Dialog>

      <Dialog
        isOpen={pendingRemoveId !== null}
        onClose={() => setPendingRemoveId(null)}
        title={t('storeSettings.os2.deleteSectionTitle', { name: pendingName })}
        description={t('storeSettings.os2.deleteSectionMessage')}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            type="button"
            variant="danger"
            className="flex-1"
            onClick={() => {
              if (!pendingRemoveId) return;
              const changed = removeSection(template, pendingRemoveId);
              const removedName = sectionName(pendingRemoveId);
              setPendingRemoveId(null);
              if (changed === template) return;
              onChange(changed);
              setOpenSectionId((current) => (current === pendingRemoveId ? null : current));
              setAnnouncement(t('storeSettings.os2.sectionRemoved', { name: removedName }));
            }}
          >
            <Icon name="Trash2" size={16} />
            <span>{t('storeSettings.os2.deleteSection')}</span>
          </Button>
          <Button type="button" variant="secondary" className="flex-1" onClick={() => setPendingRemoveId(null)}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.os2.cancel')}</span>
          </Button>
        </div>
      </Dialog>
    </section>
  );
};
