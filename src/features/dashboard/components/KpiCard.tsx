import { Card } from '@/shared/ui';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  variation?: number;
  icon: React.ReactNode;
  iconColorClass?: string;
  isLoading?: boolean;
}

export const KpiCard = ({ title, value, variation, icon, iconColorClass, isLoading }: KpiCardProps) => {

  if (isLoading) {
    return (
      <Card className="p-5 animate-pulse">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <div className="h-3 w-20 bg-[var(--color-border)] rounded" />
            <div className="h-6 w-24 bg-[var(--color-border)] rounded" />
            <div className="h-3 w-16 bg-[var(--color-border)] rounded" />
          </div>
          <div className="w-10 h-10 bg-[var(--color-border)] rounded-xl" />
        </div>
      </Card>
    );
  }

  const isPositive = variation !== undefined && variation > 0;
  const isNegative = variation !== undefined && variation < 0;

  return (
    <Card className="p-5 flex items-center justify-between group hover:shadow-lg transition-all duration-300">
      <div className="min-w-0">
        <p className="text-[10px] sm:text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider mb-1 truncate">
          {title}
        </p>
        <h3 className="text-xl sm:text-2xl font-bold text-[var(--color-text)] truncate">
          {value}
        </h3>
        {variation !== undefined && (
          <div className={`flex items-center gap-1 mt-1 text-[10px] sm:text-xs font-medium ${
            isPositive ? 'text-[var(--color-success)]' : isNegative ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-muted)]'
          }`}>
            {isPositive && <TrendingUp size={14} aria-hidden="true" />}
            {isNegative && <TrendingDown size={14} aria-hidden="true" />}
            {!isPositive && !isNegative && <Minus size={14} aria-hidden="true" />}
            <span>{Math.abs(variation)}%</span>
            <span className="text-[var(--color-text-subtle)] font-normal ml-0.5">vs prev</span>
          </div>
        )}
      </div>
      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0 ${iconColorClass || 'bg-[var(--color-primary-light)] text-[var(--color-primary)]'}`}>
        {icon}
      </div>
    </Card>
  );
};
