import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button, Icon, IconButton } from '@/shared/ui';
import { tourTarget, TOUR_TARGETS } from '../../../model/appearanceTour.constants';

/** Ideas de arranque: cada una se envía a la IA como descripción del estilo (solo valores curados). */
export const STARTER_IDEAS = [
  { id: 'elegant', label: 'storeSettings.appearanceStarter.ideaElegant', prompt: 'storeSettings.appearanceStarter.promptElegant' },
  { id: 'colorful', label: 'storeSettings.appearanceStarter.ideaColorful', prompt: 'storeSettings.appearanceStarter.promptColorful' },
  { id: 'minimal', label: 'storeSettings.appearanceStarter.ideaMinimal', prompt: 'storeSettings.appearanceStarter.promptMinimal' },
] as const;

interface AppearanceStarterBandProps {
  /** Envía una de las ideas a la IA. */
  onPick: (prompt: string) => void;
  /** Abre las sugerencias para escribir una descripción propia. */
  onWrite: () => void;
  onDismiss: () => void;
}

/**
 * Punto de partida con IA: en lugar de pedir una descripción desde cero, ofrece ideas de un clic. Solo propone
 * (nada se aplica sin que la persona lo confirme) y desaparece al primer cambio o al descartarla.
 */
export const AppearanceStarterBand: React.FC<AppearanceStarterBandProps> = ({ onPick, onWrite, onDismiss }) => {
  const { t } = useTranslation();
  return (
    <section
      aria-labelledby="appearance-starter-title"
      {...tourTarget(TOUR_TARGETS.starter)}
      className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h3 id="appearance-starter-title" className="text-sm font-bold text-[var(--color-text)]">
            {t('storeSettings.appearanceStarter.title')}
          </h3>
          <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceStarter.description')}</p>
        </div>
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={t('storeSettings.appearanceStarter.dismiss')}
          onClick={onDismiss}
          icon={<Icon name="X" size={16} />}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {STARTER_IDEAS.map((idea) => (
          <Button key={idea.id} type="button" size="sm" variant="outline" onClick={() => onPick(t(idea.prompt))}>
            <Icon name="Sparkles" size={14} />
            <span>{t(idea.label)}</span>
          </Button>
        ))}
        <Button type="button" size="sm" variant="ghost" onClick={onWrite}>
          <Icon name="Pencil" size={14} />
          <span>{t('storeSettings.appearanceStarter.write')}</span>
        </Button>
      </div>
    </section>
  );
};
