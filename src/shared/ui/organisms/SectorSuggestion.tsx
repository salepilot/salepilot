import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { analytics } from '@/shared/analytics';
import { SECTOR_EVENTS, type SectorId, type SectorSuggestionSurface } from '@/shared/sectors';
import { Button, Icon } from '../atoms';
import { Dialog } from './Dialog';

interface SectorSuggestionConfirm {
  title: string;
  message: string;
}

interface SectorSuggestionProps {
  /** Sector del negocio y pantalla donde se ofrece; solo sirven para la analítica (sin datos personales). */
  sector: SectorId;
  surface: SectorSuggestionSurface;
  /** Nombre del sector del negocio (ya traducido). */
  sectorName: string;
  /** Qué valor se sugiere y qué pasa al aplicarlo (ya traducido). */
  summary: string;
  onApply: () => void;
  /** Si se entrega, aplicar pide confirmar (el valor actual se reemplaza). Sin ella se aplica al instante. */
  confirm?: SectorSuggestionConfirm;
  className?: string;
}

/**
 * Sugerencia de valores según el sector del negocio. Nunca se aplica sola: la persona pulsa «Aplicar sugerencia»
 * y, si hay algo que se reemplaza, confirma antes. Solo propone valores curados; no cambia permisos ni acceso.
 */
export const SectorSuggestion: React.FC<SectorSuggestionProps> = ({ sector, surface, sectorName, summary, onApply, confirm, className = '' }) => {
  const { t } = useTranslation();
  const [isConfirming, setIsConfirming] = useState(false);

  const apply = () => {
    analytics.track(SECTOR_EVENTS.suggestionApplied, { sector, surface });
    onApply();
  };

  return (
    <section
      aria-label={t('sectors.suggestion.title', { sector: sectorName })}
      className={`flex flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Icon name="Sparkles" size={18} className="mt-0.5 shrink-0 text-[var(--color-primary)]" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-bold text-[var(--color-text)]">{t('sectors.suggestion.title', { sector: sectorName })}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{summary}</p>
        </div>
      </div>
      <Button type="button" variant="outline" className="shrink-0" onClick={() => (confirm ? setIsConfirming(true) : apply())}>
        <Icon name="Check" size={16} />
        <span>{t('sectors.suggestion.apply')}</span>
      </Button>

      {confirm && (
        <Dialog isOpen={isConfirming} onClose={() => setIsConfirming(false)} title={confirm.title} description={confirm.message} maxWidth="sm" dismissible={false}>
          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              className="flex-1"
              onClick={() => {
                setIsConfirming(false);
                apply();
              }}
            >
              <Icon name="Check" size={16} />
              <span>{t('sectors.suggestion.confirmAction')}</span>
            </Button>
            <Button type="button" variant="secondary" className="flex-1" onClick={() => setIsConfirming(false)}>
              <Icon name="X" size={16} />
              <span>{t('sectors.suggestion.cancel')}</span>
            </Button>
          </div>
        </Dialog>
      )}
    </section>
  );
};

// eslint-disable-next-line i18next/no-literal-string -- nombre del componente para las herramientas de desarrollo
SectorSuggestion.displayName = 'SectorSuggestion';
