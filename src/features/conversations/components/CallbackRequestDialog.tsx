import React, { useState } from 'react';
import { Button, Dialog, FormField, Icon, Input, Textarea } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { LOCALE, TIME_ZONE } from '@/shared/i18n/format.constants';
import { withRequestId } from '@/shared/api/errors';
import { useRequestCallback } from '../api/useConversationMutations';

interface CallbackRequestDialogProps {
  conversationId: string;
  isOpen: boolean;
  onClose: () => void;
}

/** Colombia no tiene horario de verano: America/Bogota es UTC-5 todo el año. */
const BOGOTA_UTC_OFFSET = '-05:00';

/** Próxima hora en punto, en hora de Bogotá, con el formato de `datetime-local`. */
const nextHour = (): string => {
  const parts = new Intl.DateTimeFormat(LOCALE, {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(Date.now() + 60 * 60 * 1000));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '00';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:00`;
};

/** Agenda una devolución de llamada para una conversación con traspaso diferido. */
export const CallbackRequestDialog: React.FC<CallbackRequestDialogProps> = ({ conversationId, isOpen, onClose }) => {
  const { t } = useTranslation();
  const [preferredAt, setPreferredAt] = useState(nextHour);
  const [notes, setNotes] = useState('');
  const request = useRequestCallback();
  const close = () => {
    setPreferredAt(nextHour());
    setNotes('');
    request.reset();
    onClose();
  };

  const submit = () => {
    // El campo es hora de Bogotá; se envía con su desfase explícito.
    const date = new Date(`${preferredAt}${BOGOTA_UTC_OFFSET}`);
    if (Number.isNaN(date.getTime())) return;
    request.mutate({ conversationId, preferredAt: date.toISOString(), notes: notes.trim() });
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={close}
      title={t('conversations.handoff.callbackDialogTitle')}
      description={t('conversations.handoff.callbackDialogDesc')}
      maxWidth="sm"
      dismissible={false}
    >
      {request.isSuccess ? (
        <div className="space-y-4">
          <p role="status" className="flex items-center gap-2 rounded-xl bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]">
            <Icon name="CircleCheck" size={18} className="shrink-0" />
            <span>{t('conversations.handoff.callbackSuccess')}</span>
          </p>
          <div className="flex justify-end">
            <Button type="button" variant="primary" onClick={close}><Icon name="X" size="sm" />
              {t('common.close')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <FormField label={t('conversations.handoff.callbackDate')}>
            <Input
              type="datetime-local"
              value={preferredAt}
              onChange={(event) => setPreferredAt(event.target.value)}
              disabled={request.isPending}
            />
          </FormField>
          <FormField label={t('conversations.handoff.callbackNotes')}>
            <Textarea
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder={t('conversations.handoff.callbackNotesPlaceholder')}
              disabled={request.isPending}
            />
          </FormField>
          {request.isError && (
            <p role="alert" className="text-xs font-medium text-[var(--color-danger)]">
              {withRequestId(t('conversations.handoff.callbackError'), request.error, t('errors.requestId'))}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={close} disabled={request.isPending}><Icon name="X" size="sm" />
              {t('conversations.handoff.callbackCancel')}
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={submit}
              isLoading={request.isPending}
              disabled={!preferredAt}
              className="gap-1.5"
            >
              <Icon name="Phone" size={15} />
              <span>{t('conversations.handoff.callbackSubmit')}</span>
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
};
