import React, { useMemo } from 'react';
import { useTranslation, type TranslationKey } from '@/shared/i18n';
import { EditorTour, type EditorTourLabels } from '@/shared/ui';

export interface AppearanceTourStep {
  id: string;
  /** Valor de data-tour del control que se resalta. Si no está visible, el paso se muestra centrado. */
  target: string;
  /** Claves del catálogo i18n. */
  title: TranslationKey;
  body: TranslationKey;
  /** Si su destino no está en pantalla (p. ej. la banda de ideas ya descartada), el paso se omite. */
  optional?: boolean;
}

interface AppearanceTourProps {
  steps: readonly AppearanceTourStep[];
  onFinish: () => void;
  onSkip: () => void;
}

/** Recorrido de ayuda del editor de apariencia: delega en el patrón P11 compartido. */
export const AppearanceTour: React.FC<AppearanceTourProps> = ({ steps, onFinish, onSkip }) => {
  const { t } = useTranslation();
  const labels = useMemo<EditorTourLabels>(
    () => ({
      progress: (current, total) => t('storeSettings.appearanceTour.progress', { current, total }),
      skip: t('storeSettings.appearanceTour.skip'),
      previous: t('storeSettings.appearanceTour.previous'),
      next: t('storeSettings.appearanceTour.next'),
      finish: t('storeSettings.appearanceTour.finish'),
    }),
    [t],
  );
  const resolved = useMemo(() => steps.map((step) => ({ ...step, title: t(step.title), body: t(step.body) })), [steps, t]);
  return <EditorTour steps={resolved} labels={labels} onFinish={onFinish} onSkip={onSkip} />;
};
