import React from 'react';
import { CheckCircle2, Clock, ChevronRight, Sparkles } from 'lucide-react';
import { Card, Badge } from '@/shared/ui';
import type { StoreReadinessDto } from '../api/types';

interface ReadinessChecklistProps {
  readiness: StoreReadinessDto;
  onSelectSection: (sectionKey: string) => void;
}

export const ReadinessChecklist: React.FC<ReadinessChecklistProps> = ({
  readiness,
  onSelectSection,
}) => {
  const { isReady, score, total, requirements } = readiness;

  return (
    <Card className="p-4 sm:p-6 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-[var(--color-text)] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--color-primary)]" aria-hidden="true" />
            Lista para publicar
          </h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Cumple todos los requisitos legales y comerciales para abrir tu tienda a tus clientes.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-[var(--color-text)]">
            {score} de {total} listos
          </span>
          <Badge variant={isReady ? 'success' : 'warning'}>
            {isReady ? 'Lista para publicar' : 'Incompleta'}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4" role="list" aria-label="Requisitos para publicación">
        {requirements.map((req) => {
          const isDone = req.status === 'completed';

          return (
            <div
              key={req.id}
              role="listitem"
              className={`p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 text-xs ${
                isDone
                  ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50 text-emerald-950 dark:text-emerald-200'
                  : 'bg-[var(--color-surface-subtle)] border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-primary)]/40 cursor-pointer'
              }`}
              onClick={() => {
                if (!isDone) {
                  onSelectSection(req.sectionKey);
                }
              }}
              tabIndex={!isDone ? 0 : undefined}
              onKeyDown={(e) => {
                if (!isDone && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectSection(req.sectionKey);
                }
              }}
              aria-label={`${req.title}: ${isDone ? 'completado' : 'pendiente'}`}
            >
              <div className="flex items-start gap-2.5">
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <h4 className="font-bold text-xs">{req.title}</h4>
                  <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-snug">
                    {req.description}
                  </p>
                </div>
              </div>

              {!isDone && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectSection(req.sectionKey);
                  }}
                  className="text-[11px] font-bold text-[var(--color-primary)] hover:underline flex items-center shrink-0 gap-0.5 mt-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-primary)] rounded"
                  aria-label={`Completar requisito: ${req.title}`}
                >
                  <span>Completar</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
};
