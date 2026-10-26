import React from 'react';
import { useTranslation } from 'react-i18next';
import { UserPlus, UserMinus, CheckCircle, AlertCircle } from 'lucide-react';
import { Button } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { type ConversationViewModel } from '../api/mappers';

interface HandoffBannerProps {
  conversation: ConversationViewModel;
  onTake: () => void;
  onRelease: () => void;
  onClose: () => void;
  isTaking: boolean;
  isReleasing: boolean;
  isClosing: boolean;
}

export const HandoffBanner: React.FC<HandoffBannerProps> = ({
  conversation,
  onTake,
  onRelease,
  onClose,
  isTaking,
  isReleasing,
  isClosing,
}) => {
  const { t } = useTranslation();
  const { checkPermission } = useRBAC();
  const canTake = checkPermission('take_conversations').allowed;
  const isAssignedToMe = conversation.status === 'open' && conversation.assigneeId; // Simulating assigned to me
  const isWaiting = conversation.status === 'pending';

  if (conversation.status === 'closed') {
    return (
      <div className="bg-gray-100 border-b border-gray-200 p-3 flex items-center justify-center gap-2 text-xs text-gray-500 font-medium">
        <CheckCircle size={14} />
        {t('conversations.handoff.closed', 'Esta conversación está cerrada.')}
      </div>
    );
  }

  if (isWaiting) {
    return (
      <div className="bg-amber-50 border-b border-amber-100 p-4 flex flex-col sm:flex-row items-center justify-between gap-4 animate-in slide-in-from-top duration-300">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
            <AlertCircle size={20} />
          </div>
          <div>
            <p className="text-sm font-bold text-amber-900">
              {t('conversations.handoff.waiting_title', 'El bot requiere intervención')}
            </p>
            <p className="text-xs text-amber-700">
              {canTake 
                ? t('conversations.handoff.waiting_desc', 'Toma esta conversación para responder manualmente.')
                : t('conversations.handoff.no_permission', 'No tienes permiso para tomar esta conversación.')}
            </p>
          </div>
        </div>
        {canTake && (
          <Button 
            onClick={onTake} 
            isLoading={isTaking}
            size="sm"
            className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white"
          >
            <UserPlus size={16} className="mr-2" />
            {t('conversations.handoff.take', 'Tomar conversación')}
          </Button>
        )}
      </div>
    );
  }

  if (isAssignedToMe) {
    return (
      <div className="bg-primary/5 border-b border-primary/10 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          {t('conversations.handoff.active_me', 'Atendiendo esta conversación')}
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onRelease} 
            isLoading={isReleasing}
            className="flex-1 sm:flex-none h-8 text-[11px]"
          >
            <UserMinus size={14} className="mr-1.5" />
            {t('conversations.handoff.release', 'Devolver al bot')}
          </Button>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onClose} 
            isLoading={isClosing}
            className="flex-1 sm:flex-none h-8 text-[11px] border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <CheckCircle size={14} className="mr-1.5" />
            {t('conversations.handoff.close', 'Cerrar')}
          </Button>
        </div>
      </div>
    );
  }

  return null;
};
