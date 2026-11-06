import React from 'react';
import { Button, Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { tourTarget, TOUR_TARGETS } from '../../../model/appearanceTour.constants';
import {
  AppearanceDeviceControl,
  type AppearancePreviewDevice,
  type AppearancePreviewOrientation,
  type AppearancePreviewOrientations,
  type AppearanceRotatableDevice,
} from '../AppearanceDeviceControl';

/** Atajos de teclado (valores de ARIA, no texto visible). */
const UNDO_SHORTCUT = 'Control+Z Meta+Z';
const REDO_SHORTCUT = 'Control+Shift+Z Meta+Shift+Z';

interface AppearanceEditorToolbarProps {
  device: AppearancePreviewDevice;
  onDeviceChange: (device: AppearancePreviewDevice) => void;
  orientations: AppearancePreviewOrientations;
  onOrientationChange: (device: AppearanceRotatableDevice, orientation: AppearancePreviewOrientation) => void;
  isDirty: boolean;
  hasUnpublished: boolean;
  isSaving: boolean;
  isPublishing: boolean;
  canEdit: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onPublish: () => void;
  /** Abre la lista de versiones publicadas. */
  onVersions: () => void;
  /** Abre las sugerencias de estilo con IA. */
  onSuggestions: () => void;
  /** Acciones de restaurar (volver a lo publicado, restablecer plantilla), junto al historial. */
  restoreActions?: React.ReactNode;
  /** Inicia el recorrido de ayuda. */
  onHelp: () => void;
  /** Solo en pantallas pequeñas: abre la hoja con la vista previa. */
  onPreview?: () => void;
  /** Id del texto de estado: explica por qué «Publicar» está deshabilitado mientras hay cambios sin guardar. */
  statusId?: string;
}

/** Acciones del editor: historial, ancho de la vista previa y los dos pasos de publicación. */
export const AppearanceEditorToolbar: React.FC<AppearanceEditorToolbarProps> = ({
  device,
  onDeviceChange,
  orientations,
  onOrientationChange,
  isDirty,
  hasUnpublished,
  isSaving,
  isPublishing,
  canEdit,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSave,
  onPublish,
  onVersions,
  onSuggestions,
  restoreActions,
  onHelp,
  onPreview,
  statusId,
}) => {
  const { t } = useTranslation();

  return (
    <div role="toolbar" aria-label={t('storeSettings.appearanceEditor.toolbarLabel')} className="flex flex-wrap items-center gap-2">
      {onPreview && (
        <Button type="button" size="sm" variant="outline" className="lg:hidden" {...tourTarget(TOUR_TARGETS.preview)} onClick={onPreview}>
          <Icon name="Eye" size={14} />
          <span>{t('storeSettings.appearanceEditor.previewOpen')}</span>
        </Button>
      )}

      <div className="flex items-center">
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={t('storeSettings.appearanceHistory.undo')}
          aria-keyshortcuts={UNDO_SHORTCUT}
          disabled={!canUndo}
          onClick={onUndo}
          icon={<Icon name="Undo2" size={16} />}
        />
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={t('storeSettings.appearanceHistory.redo')}
          aria-keyshortcuts={REDO_SHORTCUT}
          disabled={!canRedo}
          onClick={onRedo}
          icon={<Icon name="Redo2" size={16} />}
        />
      </div>

      {canEdit && (
        <IconButton
          size="sm"
          variant="ghost"
          {...tourTarget(TOUR_TARGETS.ai)}
          aria-label={t('storeSettings.appearanceSuggestions.open')}
          onClick={onSuggestions}
          icon={<Icon name="Sparkles" size={16} />}
        />
      )}

      <IconButton
        size="sm"
        variant="ghost"
        aria-label={t('storeSettings.appearanceTour.open')}
        onClick={onHelp}
        icon={<Icon name="CircleQuestionMark" size={16} />}
      />

      {canEdit && (
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={t('storeSettings.appearanceVersions.open')}
          onClick={onVersions}
          icon={<Icon name="History" size={16} />}
        />
      )}

      {restoreActions}

      {/* Por debajo de lg la vista previa vive en una hoja, que lleva su propio selector. */}
      <div className="hidden lg:block">
        <AppearanceDeviceControl
          device={device}
          onChange={onDeviceChange}
          orientations={orientations}
          onOrientationChange={onOrientationChange}
        />
      </div>

      <Button
        type="button"
        size="sm"
        {...tourTarget(TOUR_TARGETS.save)}
        variant={isDirty ? 'primary' : 'outline'}
        onClick={onSave}
        isLoading={isSaving}
        disabled={!canEdit || !isDirty}
      >
        <Icon name="Save" size={14} />
        <span>{t('storeSettings.appearanceEditor.saveDraft')}</span>
      </Button>

      <Button
        type="button"
        size="sm"
        variant={!isDirty && hasUnpublished ? 'primary' : 'outline'}
        {...tourTarget(TOUR_TARGETS.publish)}
        onClick={onPublish}
        isLoading={isPublishing}
        disabled={!canEdit || isDirty || !hasUnpublished}
        {...(isDirty && statusId ? { 'aria-describedby': statusId } : {})}
      >
        <Icon name="Upload" size={14} />
        <span>{t('storeSettings.appearance.publish')}</span>
      </Button>
    </div>
  );
};
