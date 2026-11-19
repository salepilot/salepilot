import { Dialog, Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { COUNTDOWN_ANNOUNCE_STEP_S } from '../model/auth.session.constants';

type InactivityDialogProps = {
  /** Segundos para el cierre; null = sin aviso (diálogo cerrado). */
  secondsLeft: number | null;
  onKeepWorking: () => void;
  onLogout: () => void;
};

const SECONDS_PER_MINUTE = 60;

const toClock = (totalSeconds: number): string => {
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};

/** Aviso previo al cierre por inactividad, con cuenta regresiva. Solo Escape equivale a «Continuar». */
export const InactivityDialog = ({ secondsLeft, onKeepWorking, onLogout }: InactivityDialogProps) => {
  const { t } = useTranslation();
  const isOpen = secondsLeft !== null;
  const seconds = secondsLeft ?? 0;
  // Los lectores de pantalla oyen la cuenta cada 30 s, no cada segundo.
  const announced = Math.min(seconds, Math.ceil(seconds / COUNTDOWN_ANNOUNCE_STEP_S) * COUNTDOWN_ANNOUNCE_STEP_S);

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onKeepWorking}
      maxWidth="sm"
      title={t('session.inactivityTitle')}
      description={t('session.inactivityBody')}
      showCloseButton={false}
    >
      <p className="text-center text-3xl font-extrabold tabular-nums text-[var(--color-text)] py-2" aria-hidden="true">
        {toClock(seconds)}
      </p>
      <p role="status" className="sr-only">
        {t('session.inactivityCountdown', { time: toClock(announced) })}
      </p>
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
        <Button variant="outline" onClick={onLogout}><Icon name="LogOut" size="sm" />
          {t('session.logout')}
        </Button>
        <Button variant="primary" onClick={onKeepWorking}><Icon name="Check" size="sm" />
          {t('session.keepWorking')}
        </Button>
      </div>
    </Dialog>
  );
};
