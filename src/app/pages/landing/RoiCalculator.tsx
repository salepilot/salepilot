import { Icon, Input, LinkButton, StatCard, TextLink } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useId, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP, formatNumber, toMetricCurrency, toMetricNumber } from '@/shared/i18n/formatters';
import { panelOrigin } from '@/shared/navigation';
import { LANDING_SECTION_IDS } from './landingSections.constants';
import { LandingSectionIntro } from './LandingSectionIntro';
import { METRICS_SOURCE_URL } from './metrics.constants';
import { ROI_DEFAULTS, ROI_LIMITS, ROI_REFERENCE_TICKET_COP } from './roi.constants';
import { calculateRoi } from './roi.model';

interface RoiRangeProps {
  label: string;
  value: number;
  valueText: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

const RoiRange = ({ label, value, valueText, min, max, step, onChange }: RoiRangeProps) => {
  const id = useId();
  return (
    <div className="space-y-3">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <label htmlFor={id} className="text-sm font-bold text-[var(--color-text)]">
          {label}
        </label>
        <span className="w-fit rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary-light)] px-4 py-1.5 font-mono text-xl font-black tabular-nums text-[var(--color-primary)]">
          {valueText}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-3 w-full cursor-pointer appearance-none rounded-lg bg-[var(--color-border)] accent-[var(--color-primary)]"
      />
    </div>
  );
};

export const RoiCalculator = () => {
  const { t } = useTranslation();
  const [chats, setChats] = useState<number>(ROI_DEFAULTS.chats);
  const [ticketCop, setTicketCop] = useState<number>(ROI_DEFAULTS.ticketCop);
  const [closeRatePct, setCloseRatePct] = useState<number>(ROI_DEFAULTS.closeRatePct);
  const [improvementPct, setImprovementPct] = useState<number>(ROI_DEFAULTS.improvementPct);
  const ticketId = useId();
  const ticketHintId = useId();
  const appUrl = panelOrigin();

  const result = calculateRoi({ chats, ticketCop, closeRatePct, improvementPct });
  const percent = (value: number) => t('marketing.calcPercent', { value: formatNumber(value) });
  const liveSummary = t('marketing.calcLiveSummary', {
    orders: formatNumber(Math.round(result.currentOrders)),
    extraOrders: formatNumber(Math.round(result.extraOrders)),
    sales: formatCurrencyCOP(Math.round(result.extraSalesCop)),
  });

  return (
    <section
      id={LANDING_SECTION_IDS.calculator}
      aria-labelledby="calculator-title"
      className="scroll-mt-12 bg-[var(--color-surface)] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <LandingSectionIntro
          id="calculator-title"
          icon="Calculator"
          eyebrow={t('marketing.calcEyebrow')}
          title={t('marketing.calcTitle')}
          description={t('marketing.calcSubtitle')}
        />

        <div className="mx-auto max-w-5xl rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 shadow-lg sm:p-10">
          <div className={RESPONSIVE_GRID.split}>
            {/* Controles: a la izquierda en escritorio; el resultado se ve mientras se mueven */}
            <div className="space-y-6 lg:col-span-2">
              <RoiRange
                label={t('marketing.calcChatsLabel')}
                value={chats}
                valueText={`${formatNumber(chats)} ${t('marketing.calcChatsUnit')}`}
                {...ROI_LIMITS.chats}
                onChange={setChats}
              />
              <RoiRange
                label={t('marketing.calcCloseRateLabel')}
                value={closeRatePct}
                valueText={percent(closeRatePct)}
                {...ROI_LIMITS.closeRatePct}
                onChange={setCloseRatePct}
              />
              <RoiRange
                label={t('marketing.calcImprovementLabel')}
                value={improvementPct}
                valueText={`+${percent(improvementPct)}`}
                {...ROI_LIMITS.improvementPct}
                onChange={setImprovementPct}
              />

              <div className="space-y-2">
                <label htmlFor={ticketId} className="text-sm font-bold text-[var(--color-text)]">
                  {t('marketing.calcTicketLabel')}
                </label>
                <Input
                  id={ticketId}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={ROI_LIMITS.ticketStepCop}
                  value={ticketCop}
                  aria-describedby={ticketHintId}
                  onChange={(event) => setTicketCop(Number(event.target.value))}
                />
                <p id={ticketHintId} className="text-xs text-[var(--color-text-muted)]">
                  {t('marketing.calcTicketHint', { ticket: formatCurrencyCOP(ROI_REFERENCE_TICKET_COP) })}
                </p>
              </div>

              <p className="flex items-start gap-1.5 text-xs font-medium leading-relaxed text-[var(--color-text-muted)]">
                <Icon size={14} name="Info" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]" />
                <span>
                  {t('marketing.calcScenarioNote')} {t('marketing.metricsSourcePrefix')}{' '}
                  <TextLink href={METRICS_SOURCE_URL} external underline="always">
                    {t('marketing.metricsSourceLinkLabel')}
                  </TextLink>
                </span>
              </p>
            </div>

            {/* Resultado: columna propia y fija en escritorio, con el llamado a la acción */}
            <aside className="lg:sticky lg:top-24 lg:self-start" aria-labelledby="calculator-results-title">
              <h3 id="calculator-results-title" className="text-sm font-bold text-[var(--color-text)]">
                {t('marketing.calcResultsTitle')}
              </h3>
              <p className="sr-only" role="status" aria-live="polite">
                {liveSummary}
              </p>
              <div className="mt-3 space-y-3">
                <StatCard
                  layout="centered"
                  surface="subtle"
                  tone="primary"
                  icon={<Icon name="ShoppingBag" size={20} />}
                  metric={toMetricNumber(Math.round(result.currentOrders))}
                  label={t('marketing.calcCurrentOrdersLabel')}
                />
                <StatCard
                  layout="centered"
                  surface="subtle"
                  tone="warning"
                  icon={<Icon name="TrendingUp" size={20} />}
                  metric={toMetricNumber(Math.round(result.extraOrders))}
                  label={t('marketing.calcExtraOrdersLabel')}
                />
                <StatCard
                  layout="centered"
                  surface="subtle"
                  tone="success"
                  icon={<Icon name="DollarSign" size={20} />}
                  metric={toMetricCurrency(Math.round(result.extraSalesCop))}
                  label={t('marketing.calcExtraSalesLabel')}
                />
              </div>
              <LinkButton to={`${appUrl}/signup`} size="lg" fullWidth className="mt-4">
                {t('marketing.calcCta')}
                <Icon size={16} name="ArrowRight" />
              </LinkButton>
            </aside>
          </div>
        </div>
      </div>
    </section>
  );
};
