import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Phone, StickyNote, Tag, ExternalLink } from 'lucide-react';
import { Badge, Card } from '@/shared/ui';
import { MaskedValue } from './MaskedValue';
import { useRBAC } from '@/shared/entitlements';
import { type ConversationViewModel } from '../api/mappers';

interface ContactPanelProps {
  conversation: ConversationViewModel;
}

export const ContactPanel: React.FC<ContactPanelProps> = ({ conversation }) => {
  const { t } = useTranslation();
  const { checkPermission } = useRBAC();
  const canSeeFullPii = checkPermission('see_full_pii').allowed;

  return (
    <div className="w-full lg:w-80 border-l border-gray-100 flex flex-col bg-white h-full overflow-y-auto no-scrollbar animate-in slide-in-from-right duration-300">
      {/* Header Profile */}
      <div className="p-6 flex flex-col items-center border-b border-gray-50 bg-linear-to-b from-gray-50 to-white">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-gray-100 to-gray-200 text-gray-500 font-bold flex items-center justify-center text-3xl shadow-sm border-2 border-white mb-4 uppercase">
          {conversation.contactName.charAt(0)}
        </div>
        <h2 className="font-bold text-gray-900 text-lg text-center">{conversation.contactName}</h2>
        <p className="text-xs text-gray-400 mt-1">Lead ID: {conversation.contactId.slice(-6)}</p>
      </div>

      <div className="p-4 space-y-6">
        {/* Contact Info */}
        <div className="space-y-4">
          <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
            {t('contacts.detail.info_title', 'Información de contacto')}
          </h3>
          <div className="space-y-3 px-1">
            <div className="flex items-center gap-3 text-sm">
              <div className="p-2 bg-gray-50 rounded-xl text-gray-400 border border-gray-100">
                <Phone size={14} />
              </div>
              <div className="flex-1">
                <p className="text-[10px] text-gray-400 font-medium leading-none mb-1">{t('common.phone', 'Teléfono')}</p>
                <MaskedValue 
                  value={conversation.contactPhone} 
                  type="phone" 
                  isMasked={!canSeeFullPii} 
                />
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <div className="p-2 bg-gray-50 rounded-xl text-gray-400 border border-gray-100">
                <Tag size={14} />
              </div>
              <div className="flex-1">
                <p className="text-[10px] text-gray-400 font-medium leading-none mb-1">{t('contacts.detail.labels', 'Etiquetas')}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  <Badge variant="info" className="text-[9px] px-1.5 py-0">Interesado</Badge>
                  <Badge variant="outline" className="text-[9px] px-1.5 py-0">Vip</Badge>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity / Orders */}
        <div className="space-y-4 pt-2 border-t border-gray-50">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              {t('contacts.detail.orders_title', 'Pedidos recientes')}
            </h3>
            <ExternalLink size={12} className="text-primary cursor-pointer hover:scale-110 transition-transform" />
          </div>
          <div className="space-y-2">
            <Card className="p-3 bg-gray-50/50 border-gray-100 shadow-none hover:bg-white hover:shadow-xs transition-all cursor-pointer group">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold text-gray-900 group-hover:text-primary transition-colors">PED-1024</span>
                <span className="text-[10px] text-gray-400">Hace 2 días</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-600">Chaqueta Cuero...</span>
                <span className="text-[10px] font-bold text-green-600">$185.000</span>
              </div>
            </Card>
          </div>
        </div>

        {/* Internal Notes */}
        <div className="space-y-4 pt-2 border-t border-gray-50">
          <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest px-1">
            {t('contacts.detail.notes_title', 'Notas internas')}
          </h3>
          <div className="relative">
            <textarea 
              placeholder={t('contacts.detail.notes_placeholder', 'Escribe una nota...')}
              className="w-full p-3 text-xs bg-amber-50/30 border border-amber-100 rounded-xl min-h-[80px] focus:outline-hidden focus:ring-1 focus:ring-amber-200 resize-none italic text-amber-900"
            />
            <StickyNote size={14} className="absolute bottom-3 right-3 text-amber-200" />
          </div>
        </div>
      </div>
    </div>
  );
};
