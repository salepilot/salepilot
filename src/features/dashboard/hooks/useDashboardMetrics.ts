import { useState } from 'react';
import Papa from 'papaparse';
import { useSubscription } from '@/shared/entitlements';
import type { SubscriptionPlan } from '@/shared/api';

export const useDashboardMetrics = () => {
  const [showTrial, setShowTrial] = useState(true);
  const [showUsageModal, setShowUsageModal] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);

  const { getUsageMetrics, isTrialActive, currentPlanConfig } = useSubscription();
  const incrementLeads = () => {};
  const resetDailyUsage = () => {};
  const metrics = getUsageMetrics();

  const funnelData = [
    { name: 'Contacto', value: 400 },
    { name: 'Interesado', value: 300 },
    { name: 'Negociación', value: 200 },
    { name: 'Cerrado', value: 100 }
  ];

  const exportCSV = () => {
    const csv = Papa.unparse(funnelData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'sales_funnel_report.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportPDF = () => {
    window.print();
  };

  return {
    showTrial,
    setShowTrial,
    showUsageModal,
    setShowUsageModal,
    checkoutPlan,
    setCheckoutPlan,
    metrics,
    isTrialActive,
    currentPlanConfig,
    funnelData,
    incrementLeads,
    resetDailyUsage,
    exportCSV,
    exportPDF,
  };
};
