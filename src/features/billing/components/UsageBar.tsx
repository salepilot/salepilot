import React from 'react';
import { LimitMeter } from '@/shared/entitlements';

interface UsageBarProps {
  metricName: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
}

export const UsageBar: React.FC<UsageBarProps> = ({
  metricName,
  label,
  used,
  limit,
  unit,
}) => {
  return (
    <LimitMeter
      metricKey={metricName}
      label={label}
      used={used}
      limit={limit}
      unit={unit}
    />
  );
};
