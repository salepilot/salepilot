import React from 'react';
import type { components } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { ConfidenceBadge } from '../atoms/ConfidenceBadge';
import { SourceChip } from '../atoms/SourceChip';

type BotSource = components['schemas']['BotSource'];

export interface SourcesFooterProps {
  sources?: BotSource[] | null | undefined;
  confidence?: number | null | undefined;
  className?: string | undefined;
}

/**
 * Pie de la respuesta del bot o del asistente (patrón de citas): la fuente consultada y la confianza.
 * Sin fuentes ni confianza no se pinta nada; el valor de confianza lo decide el servidor, nunca el front.
 */
export const SourcesFooter: React.FC<SourcesFooterProps> = ({ sources, confidence, className = '' }) => {
  const { t } = useTranslation();
  const list = sources ?? [];
  const hasConfidence = confidence !== null && confidence !== undefined;
  if (list.length === 0 && !hasConfidence) return null;

  return (
    <div
      role="group"
      aria-label={t('common.sources.verified')}
      className={`mt-2 flex min-w-0 flex-wrap items-center gap-1.5 border-t border-[var(--color-border)] pt-1.5 ${className}`}
    >
      <span className="shrink-0 text-xs font-semibold text-[var(--color-text-muted)]">
        {t('common.sources.sourceLabel')}
      </span>
      {list.map((source) => (
        <SourceChip key={source.id} source={source} />
      ))}
      {hasConfidence && <ConfidenceBadge value={confidence} />}
    </div>
  );
};
