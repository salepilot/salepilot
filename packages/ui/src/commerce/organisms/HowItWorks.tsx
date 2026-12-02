import React, { useId } from 'react';
import { useTranslation } from '../../i18n/index';
import { Card } from '../../atoms/Card';
import { RESPONSIVE_GRID } from '../../responsive.constants';

export interface HowItWorksStep {
  title: string;
  description: string;
}

interface HowItWorksProps {
  title: string;
  steps: readonly HowItWorksStep[];
  className?: string;
}

/** Pasos numerados que escribe el negocio (de 1 a 4). Sin pasos no se muestra. */
export const HowItWorks: React.FC<HowItWorksProps> = ({ title, steps, className = '' }) => {
  const { t } = useTranslation();
  const headingId = useId();
  if (steps.length === 0) return null;

  return (
    <section aria-labelledby={headingId} className={`flex flex-col gap-6 ${className}`}>
      <h2 id={headingId} className="text-2xl font-bold text-[var(--color-text)]">
        {title}
      </h2>
      <ol className={RESPONSIVE_GRID.entity}>
        {steps.map((step, index) => (
          <li key={step.title}>
            <Card className="flex h-full flex-col gap-2">
              <span
                aria-label={t('storefront.home.stepNumber', { number: index + 1 })}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--color-primary)] text-sm font-bold text-[var(--color-primary-contrast)]"
              >
                <span aria-hidden="true">{index + 1}</span>
              </span>
              <h3 className="font-bold text-[var(--color-text)]">{step.title}</h3>
              <p className="text-sm text-[var(--color-text-muted)]">{step.description}</p>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
};
