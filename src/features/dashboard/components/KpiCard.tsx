import { Card, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { toneClass } from './dashboard.styles';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  /** Variación porcentual frente al periodo anterior. */
  variation?: number | undefined;
  /** true cuando bajar es bueno (p. ej. tiempo de respuesta): invierte el color. */
  lowerIsBetter?: boolean;
  icon: React.ReactNode;
  iconColorClass?: string;
  isLoading?: boolean;
}

export const KpiCard = ({ title, value, variation, lowerIsBetter = false, icon, iconColorClass, isLoading }: KpiCardProps) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <Card className="p-5" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-3 w-24 mb-2" />
        <Skeleton className="h-7 w-28 mb-2" />
        <Skeleton className="h-3 w-20" />
      </Card>
    );
  }

  const isUp = variation !== undefined && variation > 0;
  const isDown = variation !== undefined && variation < 0;
  const isGood = (isUp && !lowerIsBetter) || (isDown && lowerIsBetter);
  const isBad = (isUp && lowerIsBetter) || (isDown && !lowerIsBetter);
  const tone = toneClass(isGood, isBad);
  const magnitude = variation === undefined ? 0 : Math.abs(variation);
  const variationLabel = isUp
    ? t('dashboard.variation.up', { value: magnitude })
    : isDown
      ? t('dashboard.variation.down', { value: magnitude })
      : t('dashboard.variation.flat');

  return (
    <Card className="p-5 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-[var(--color-text-muted)] mb-1">{title}</p>
        <p className="text-xl sm:text-2xl font-bold text-[var(--color-text)] break-words">{value}</p>
        {variation !== undefined && (
          <p className={`flex items-center gap-1 mt-1 text-xs font-medium ${tone}`}>
            {isUp && <TrendingUp size={14} aria-hidden="true" />}
            {isDown && <TrendingDown size={14} aria-hidden="true" />}
            {!isUp && !isDown && <Minus size={14} aria-hidden="true" />}
            <span aria-hidden="true">{magnitude} %</span>
            <span className="text-[var(--color-text-muted)] font-normal" aria-hidden="true">
              {t('dashboard.variation.vsPrevious')}
            </span>
            <span className="sr-only">{variationLabel}</span>
          </p>
        )}
      </div>
      <div aria-hidden="true" className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconColorClass || 'bg-[var(--color-primary-light)] text-[var(--color-primary)]'}`}>
        {icon}
      </div>
    </Card>
  );
};
