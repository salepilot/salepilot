import React, { useEffect } from 'react';
import { useBlocker } from 'react-router-dom';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { Dialog } from './Dialog';
import { useTranslation } from '@/shared/i18n';

interface UnsavedChangesGuardProps {
  isDirty: boolean;
  onDiscard: () => void;
  onSave?: () => void;
  isSaving?: boolean;
}

export const UnsavedChangesGuard: React.FC<UnsavedChangesGuardProps> = ({ isDirty, onDiscard, onSave, isSaving = false }) => {
  const { t } = useTranslation();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  return (
    <>
      {isDirty && (
        <div
          role="region"
          aria-label={t('ui.unsaved.region')}
          className="fixed bottom-20 lg:bottom-4 left-4 right-4 sm:left-auto sm:right-8 z-40 bg-[var(--color-warning-bg)] border border-[var(--color-border)] p-4 rounded-2xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-3 max-w-lg"
        >
          <div className="flex items-center gap-3 text-[var(--color-warning-text)] text-sm">
            <Icon size={20} name="TriangleAlert" className="w-5 h-5 shrink-0" />
            <span className="font-medium">{t('ui.unsaved.message')}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
            <Button type="button" variant="outline" size="sm" onClick={onDiscard} className="text-xs">
              <Icon name="Undo2" size={14} />
              <span>{t('ui.unsaved.discard')}</span>
            </Button>
            {onSave && (
              <Button type="button" variant="primary" size="sm" isLoading={isSaving} onClick={onSave} className="text-xs">
                <Icon name="Save" size={14} />
                <span>{t('ui.unsaved.save')}</span>
              </Button>
            )}
          </div>
        </div>
      )}
      <Dialog
        isOpen={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title={t('ui.unsaved.leave.title')}
        description={t('ui.unsaved.leave.body')}
        dismissible={false}
        showCloseButton={false}
      >
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => blocker.proceed?.()}>
            <Icon name="LogOut" size={16} />
            <span>{t('ui.unsaved.leave.confirm')}</span>
          </Button>
          <Button type="button" variant="primary" onClick={() => blocker.reset?.()}>
            <Icon name="Pencil" size={16} />
            <span>{t('ui.unsaved.leave.stay')}</span>
          </Button>
        </div>
      </Dialog>
    </>
  );
};
