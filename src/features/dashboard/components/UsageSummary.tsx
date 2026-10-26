import { LimitMeter } from '@/shared/entitlements';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/shared/api';
import { Card } from '@/shared/ui';

export const UsageSummary = () => {
  const { data: entitlements, isLoading } = useQuery({
    queryKey: ['billing', 'entitlements'],
    queryFn: async () => {
      const res = await apiClient.GET('/billing/entitlements');
      return res.data;
    },
    staleTime: 30_000,
  });

  if (isLoading) {
    return (
      <Card className="p-4 h-28 animate-pulse bg-[var(--color-border)]/20">
        <div className="h-full w-full bg-[var(--color-border)]/20 rounded-xl" />
      </Card>
    );
  }

  const current = entitlements?.usage?.messages_month || 0;
  const limit = entitlements?.limits?.messages_month || 2500;

  return (
    <LimitMeter
      metricKey="messages_month"
      label="Consumo de Mensajes este Mes"
      used={current}
      limit={limit}
      unit="mensajes"
    />
  );
};
