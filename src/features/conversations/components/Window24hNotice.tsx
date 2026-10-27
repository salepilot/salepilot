import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Clock, Info } from 'lucide-react';
import { Button } from '@/shared/ui';

interface Window24hNoticeProps {
  onShowTemplates: () => void;
}

export const Window24hNotice: React.FC<Window24hNoticeProps> = ({ onShowTemplates }) => {
  const { t } = useTranslation();

  return (
    <div className="m-4 p-4 bg-slate-900 text-white rounded-2xl shadow-lg border border-slate-800 flex flex-col gap-3 animate-in fade-in slide-in-from-bottom-2">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
          <Clock size={20} />
        </div>
        <div className="flex-1">
          <h4 className="text-sm font-bold text-white mb-0.5">
            {t('conversations.window24.title', 'Ventana de 24h vencida')}
          </h4>
          <p className="text-xs text-slate-400 leading-relaxed">
            {t('conversations.window24.desc', 'Han pasado más de 24 horas desde el último mensaje del cliente. Solo puedes responder usando una plantilla aprobada.')}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-1">
        <Button 
          variant="primary" 
          size="sm" 
          onClick={onShowTemplates}
          className="flex-1 text-xs h-9 bg-indigo-600 hover:bg-indigo-700"
        >
          {t('conversations.window24.action', 'Usar plantilla')}
        </Button>
        <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-500 shrink-0 border border-slate-700">
          <Info size={16} />
        </div>
      </div>
    </div>
  );
};
