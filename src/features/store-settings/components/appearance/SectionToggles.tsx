import React, { useState } from 'react';
import { Icon, IconButton, Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { sectionsForAppearance, type StoreSectionKey } from '@/shared/storefront-theme';
import { useAppearanceValue, type SettingsForm } from '../../hooks/useAppearanceValue';

/** Activa, apaga y ordena las secciones del inicio. Las obligatorias no se pueden apagar; las demás sí. */
export const SectionToggles: React.FC<{
  form: SettingsForm;
  canEdit: boolean;
  /** Textos e imágenes de la sección; si devuelve null la fila no se despliega. */
  renderDetails?: (key: StoreSectionKey) => React.ReactNode;
}> = ({ form, canEdit, renderDetails }) => {
  const { t } = useTranslation();
  const { appearance, update, errors } = useAppearanceValue(form);
  const [announcement, setAnnouncement] = useState('');
  const [draggingKey, setDraggingKey] = useState<StoreSectionKey | null>(null);
  const [dragOverKey, setDragOverKey] = useState<StoreSectionKey | null>(null);
  const [openKey, setOpenKey] = useState<StoreSectionKey | null>(null);
  const templateSections = sectionsForAppearance(appearance);
  const sectionsError = errors?.sections?.message ?? errors?.sections?.root?.message;

  const setEnabled = (key: StoreSectionKey, enabled: boolean) =>
    update({ ...appearance, sections: appearance.sections.map((section) => (section.key === key ? { ...section, enabled } : section)) });

  /** Reordena y anuncia el resultado a lectores de pantalla. */
  const moveTo = (key: StoreSectionKey, to: number) => {
    const from = appearance.sections.findIndex((section) => section.key === key);
    if (from < 0 || to < 0 || to >= appearance.sections.length || from === to) return;

    const sections = [...appearance.sections];
    const [moved] = sections.splice(from, 1);
    if (!moved) return;
    sections.splice(to, 0, moved);
    update({ ...appearance, sections });
    setAnnouncement(
      t('storeSettings.appearanceSections.moved', {
        name: t(`storeSettings.appearanceSections.${key}`),
        position: to + 1,
        total: sections.length,
      }),
    );
  };

  const move = (key: StoreSectionKey, offset: -1 | 1) => {
    const from = appearance.sections.findIndex((section) => section.key === key);
    moveTo(key, from + offset);
  };

  return (
    <section aria-labelledby="appearance-sections" className="space-y-2">
      <div>
        <h3 id="appearance-sections" className="text-base font-bold text-[var(--color-text)]">
          {t('storeSettings.appearanceSections.title')}
        </h3>
        <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceSections.hint')}</p>
      </div>
      <ul className="divide-y divide-[var(--color-border-subtle)]">
        {appearance.sections.map((section, index) => {
          const definition = templateSections.find((candidate) => candidate.key === section.key);
          const name = t(`storeSettings.appearanceSections.${section.key}`);
          const isFirst = index === 0;
          const isLast = index === appearance.sections.length - 1;
          const isEnabled = definition?.required === true || section.enabled;
          const details = isEnabled ? renderDetails?.(section.key) : null;
          const isOpen = details != null && openKey === section.key;
          const detailsId = `appearance-section-details-${section.key}`;
          return (
            <li
              key={section.key}
              onDragOver={(event) => {
                if (draggingKey === null || draggingKey === section.key) return;
                event.preventDefault();
                setDragOverKey(section.key);
              }}
              onDragLeave={(event) => {
                const leaving = event.relatedTarget;
                if (leaving instanceof Node && event.currentTarget.contains(leaving)) return;
                setDragOverKey((current) => (current === section.key ? null : current));
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (canEdit && draggingKey !== null) moveTo(draggingKey, index);
                setDraggingKey(null);
                setDragOverKey(null);
              }}
              className={`rounded-lg py-1 ${dragOverKey === section.key ? 'bg-[var(--color-primary-light)]' : ''}`}
            >
              <div className="flex items-center gap-1">
              <span
                draggable={canEdit}
                aria-hidden="true"
                title={t('storeSettings.appearanceSections.drag', { name })}
                onDragStart={(event) => {
                  setDraggingKey(section.key);
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', section.key);
                }}
                onDragEnd={() => {
                  setDraggingKey(null);
                  setDragOverKey(null);
                }}
                className="-ml-1 cursor-grab p-2 text-[var(--color-text-subtle)] active:cursor-grabbing"
              >
                <Icon name="GripVertical" size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <Switch
                  label={name}
                  {...(definition?.required ? { description: t('storeSettings.appearanceSections.required') } : {})}
                  checked={definition?.required === true || section.enabled}
                  disabled={definition?.required === true}
                  onChange={(event) => setEnabled(section.key, event.target.checked)}
                />
              </div>
              <div className="flex shrink-0 items-center">
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label={t('storeSettings.appearanceSections.moveUp', { name })}
                  disabled={isFirst}
                  onClick={() => move(section.key, -1)}
                  icon={<Icon name="ChevronUp" size={16} />}
                />
                <IconButton
                  size="sm"
                  variant="ghost"
                  aria-label={t('storeSettings.appearanceSections.moveDown', { name })}
                  disabled={isLast}
                  onClick={() => move(section.key, 1)}
                  icon={<Icon name="ChevronDown" size={16} />}
                />
                {details != null && (
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label={t('storeSettings.appearanceSections.edit', { name })}
                    aria-expanded={isOpen}
                    aria-controls={detailsId}
                    onClick={() => setOpenKey(isOpen ? null : section.key)}
                    icon={<Icon name={isOpen ? 'ChevronUp' : 'Pencil'} size={16} />}
                  />
                )}
              </div>
              </div>
              {isOpen && (
                <div id={detailsId} className="space-y-4 px-2 pb-3 pt-2">
                  {details}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {sectionsError && (
        <p role="alert" className="text-sm text-[var(--color-danger-text)]">
          {sectionsError}
        </p>
      )}
    </section>
  );
};
