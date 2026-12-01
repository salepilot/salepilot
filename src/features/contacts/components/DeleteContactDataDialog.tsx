import React, { useCallback, useState } from 'react';
import { Dialog, Button, FormField, Input, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { useEraseContactData } from '../api/useContactMutations';
import type { ContactViewModel } from '../api/mappers';

interface DeleteContactDataDialogProps {
  contact: ContactViewModel;
  isOpen: boolean;
  onClose: () => void;
  /** Se llama al cerrar tras una supresión exitosa (p. ej. volver a la lista). */
  onDeleted?: () => void;
}

export const DeleteContactDataDialog: React.FC<DeleteContactDataDialogProps> = ({ contact, isOpen, onClose, onDeleted }) => {
  // El campo de confirmación recibe el foco al abrirse el diálogo (sin `autoFocus`, que no avisa a quien usa lector de pantalla).
  const focusOnMount = useCallback((node: HTMLInputElement | null) => {
    node?.focus();
  }, []);
  const { t } = useTranslation();
  const eraseMutation = useEraseContactData();
  const [step, setStep] = useState<1 | 2>(1);
  const [confirmationInput, setConfirmationInput] = useState('');
  const [isDone, setIsDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const keyword = t('contacts.erasure.keyword');

  const resetState = () => {
    setStep(1);
    setConfirmationInput('');
    setIsDone(false);
    setErrorMsg(null);
  };

  const handleClose = () => {
    const wasDone = isDone;
    resetState();
    onClose();
    if (wasDone) onDeleted?.();
  };

  const handleErase = async () => {
    if (confirmationInput.trim() !== keyword) return;
    setErrorMsg(null);
    try {
      await eraseMutation.mutateAsync(contact.id);
      setIsDone(true);
    } catch (error) {
      setErrorMsg(withRequestId(t('contacts.erasure.error'), error, t('errors.requestId')));
    }
  };

  return (
    <Dialog isOpen={isOpen} onClose={handleClose} title={t('contacts.erasure.title')} dismissible={false}>
      <div className="space-y-4 text-sm text-[var(--color-text)]">
        {isDone ? (
          <>
            <div role="status" className="p-4 bg-[var(--color-success-bg)] text-[var(--color-success-text)] rounded-xl flex items-center gap-2">
              <Icon name="CircleCheck" size={18} />
              <p className="font-medium text-sm">{t('contacts.erasure.done')}</p>
            </div>
            <div className="flex flex-col gap-2 pt-3 border-t border-[var(--color-border)] sm:flex-row sm:justify-end">
              <Button variant="primary" onClick={handleClose}>
                <Icon name="Check" size={14} />
                <span>{t('common.close')}</span>
              </Button>
            </div>
          </>
        ) : step === 1 ? (
          <>
            <div className="p-3 bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] rounded-xl flex items-start gap-2.5">
              <Icon name="TriangleAlert" size={20} className="shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-semibold">{t('contacts.erasure.warningTitle')}</p>
                <p>{t('contacts.erasure.warningBody', { name: contact.name })}</p>
              </div>
            </div>

            <p className="text-sm text-[var(--color-text-muted)]">{t('contacts.erasure.retention')}</p>

            <div className="flex flex-col gap-2 pt-3 border-t border-[var(--color-border)] sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={handleClose}>
                <Icon name="X" size={14} />
                <span>{t('contacts.erasure.cancel')}</span>
              </Button>
              <Button variant="danger" onClick={() => setStep(2)}>
                <Icon name="ArrowRight" size={14} />
                <span>{t('contacts.erasure.next')}</span>
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-sm space-y-2">
              <p className="font-semibold">{t('contacts.erasure.step2Title')}</p>
              <p>{t('contacts.erasure.step2Body', { name: contact.name, keyword })}</p>
            </div>

            <FormField label={t('contacts.erasure.inputLabel')}>
              <Input
                value={confirmationInput}
                onChange={(event) => setConfirmationInput(event.target.value)}
                placeholder={t('contacts.erasure.placeholder')}
                autoComplete="off"
                ref={focusOnMount}
              />
            </FormField>

            {errorMsg && (
              <p role="alert" className="text-sm text-[var(--color-danger-text)]">
                {errorMsg}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-3 border-t border-[var(--color-border)] sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={() => setStep(1)}>
                <Icon name="ArrowLeft" size={14} />
                <span>{t('contacts.erasure.back')}</span>
              </Button>
              <Button
                variant="danger"
                disabled={confirmationInput.trim() !== keyword}
                isLoading={eraseMutation.isPending}
                onClick={() => void handleErase()}
                className="flex items-center gap-1"
              >
                <Icon name="Trash2" size={14} />
                <span>{t('contacts.erasure.confirm')}</span>
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};
