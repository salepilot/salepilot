import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Icon, IconButton } from '@/shared/ui';
import { BOT_TOUR_TARGETS, botTourTarget } from '../../model/botEditorTour.constants';

export const BOT_EDITOR_STATUS_ID = 'bot-editor-status';
/** Atajos de teclado (valores de ARIA, no texto visible). */
const UNDO_SHORTCUT = 'Control+Z Meta+Z';
const REDO_SHORTCUT = 'Control+Shift+Z Meta+Shift+Z';

interface BotEditorToolbarProps {
  canEdit: boolean;
  isDirty: boolean;
  hasUnpublished: boolean;
  isSaving: boolean;
  isPublishing: boolean;
  history: { canUndo: boolean; canRedo: boolean; undo: () => void; redo: () => void };
  onPreview: () => void;
  onSuggestions: () => void;
  onTour: () => void;
  onVersions: () => void;
  onSave: () => void;
  onPublish: () => void;
}

/** Barra de acciones del editor del bot: vista previa, historial, ayuda, versiones, guardar y publicar. */
export const BotEditorToolbar: React.FC<BotEditorToolbarProps> = ({
  canEdit,
  isDirty,
  hasUnpublished,
  isSaving,
  isPublishing,
  history,
  onPreview,
  onSuggestions,
  onTour,
  onVersions,
  onSave,
  onPublish,
}) => {
  const { t } = useTranslation();
  return (
    <div role="toolbar" aria-label={t('botEditor.toolbarLabel')} className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" className="lg:hidden" {...botTourTarget(BOT_TOUR_TARGETS.preview)} onClick={onPreview}>
        <Icon name="Eye" size={14} />
        <span>{t('botEditor.previewOpen')}</span>
      </Button>
      <div className="flex items-center">
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={t('botEditor.history.undo')}
          aria-keyshortcuts={UNDO_SHORTCUT}
          disabled={!history.canUndo}
          onClick={history.undo}
          icon={<Icon name="Undo2" size={16} />}
        />
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={t('botEditor.history.redo')}
          aria-keyshortcuts={REDO_SHORTCUT}
          disabled={!history.canRedo}
          onClick={history.redo}
          icon={<Icon name="Redo2" size={16} />}
        />
      </div>
      {canEdit && (
        <IconButton
          size="sm"
          variant="ghost"
          {...botTourTarget(BOT_TOUR_TARGETS.ai)}
          aria-label={t('botEditor.suggestions.open')}
          onClick={onSuggestions}
          icon={<Icon name="Sparkles" size={16} />}
        />
      )}
      <IconButton
        size="sm"
        variant="ghost"
        aria-label={t('botEditor.tour.open')}
        onClick={onTour}
        icon={<Icon name="CircleQuestionMark" size={16} />}
      />
      {canEdit && (
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={t('botEditor.versions.open')}
          onClick={onVersions}
          icon={<Icon name="History" size={16} />}
        />
      )}
      <Button
        type="button"
        size="sm"
        {...botTourTarget(BOT_TOUR_TARGETS.save)}
        variant={isDirty ? 'primary' : 'outline'}
        onClick={onSave}
        isLoading={isSaving}
        disabled={!canEdit || !isDirty}
      >
        <Icon name="Save" size={14} />
        <span>{t('botEditor.saveDraft')}</span>
      </Button>
      <Button
        type="button"
        size="sm"
        {...botTourTarget(BOT_TOUR_TARGETS.publish)}
        variant={!isDirty && hasUnpublished ? 'primary' : 'outline'}
        onClick={onPublish}
        isLoading={isPublishing}
        disabled={!canEdit || isDirty || !hasUnpublished}
        {...(isDirty ? { 'aria-describedby': BOT_EDITOR_STATUS_ID } : {})}
      >
        <Icon name="Upload" size={14} />
        <span>{t('botEditor.publish')}</span>
      </Button>
    </div>
  );
};
