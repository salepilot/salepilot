import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Clock } from 'lucide-react';

/** La ventana la calcula el servidor (`whatsappWindowEndsAt`); aquí solo se avisa. */
export const Window24hNotice: React.FC = () => {
  const { t } = useTranslation();

  return (
    <div role="status" className="m-4 p-4 bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] rounded-2xl border border-[var(--color-border)] flex items-start gap-3">
      <Clock size={20} aria-hidden="true" className="shrink-0 mt-0.5" />
      <div className="space-y-1">
        <h3 className="text-sm font-bold">{t('conversations.window24.title')}</h3>
        <p className="text-xs leading-relaxed">{t('conversations.window24.desc')}</p>
        <p className="text-xs leading-relaxed">{t('conversations.window24.noTemplates')}</p>
      </div>
    </div>
  );
};
