import { StatCard, type StatTrend } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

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
  const isUp = variation !== undefined && variation > 0;
  const isDown = variation !== undefined && variation < 0;
  const isGood = (isUp && !lowerIsBetter) || (isDown && lowerIsBetter);
  const isBad = (isUp && lowerIsBetter) || (isDown && !lowerIsBetter);
  const magnitude = variation === undefined ? 0 : Math.abs(variation);
  const variationLabel = isUp
    ? t('dashboard.variation.up', { value: magnitude })
    : isDown
      ? t('dashboard.variation.down', { value: magnitude })
      : t('dashboard.variation.flat');

  const trend: StatTrend | undefined =
    variation === undefined
      ? undefined
      : {
          value: `${magnitude} %`,
          direction: isUp ? 'up' : isDown ? 'down' : 'flat',
          sentiment: isGood ? 'good' : isBad ? 'bad' : 'neutral',
          caption: t('dashboard.variation.vsPrevious'),
          srLabel: variationLabel,
        };

  return (
    <StatCard
      layout="showcase"
      label={title}
      value={value}
      icon={icon}
      iconClassName={iconColorClass}
      trend={trend}
      isLoading={isLoading}
    />
  );
};
