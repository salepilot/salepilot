import React from 'react';
import { panelPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';
import { Phone, Tag } from 'lucide-react';
import { Badge } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useRBAC } from '@/shared/entitlements';
import type { ConversationViewModel } from '../api/mappers';
import { contactPath } from '../api/conversations.constants';
import { CONTACT_LINK_CLASS } from './conversations.styles';

interface ContactPanelProps {
  conversation: ConversationViewModel;
}

/** Solo muestra datos que trae la conversación; el detalle completo vive en Contactos. */
export const ContactPanel: React.FC<ContactPanelProps> = ({ conversation }) => {
  const { t } = useTranslation();
  const { checkPermission } = useRBAC();
  const canSeeFullPii = checkPermission('see_full_pii').allowed;

  return (
    <aside aria-label={t('conversations.contactPanel.title')} className="w-full lg:w-80 border-l border-[var(--color-border)] flex flex-col bg-[var(--color-surface)] h-full overflow-y-auto scroll-thin">
      <div className="p-6 flex flex-col items-center border-b border-[var(--color-border)]">
        <div aria-hidden="true" className="w-20 h-20 rounded-3xl bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] font-bold flex items-center justify-center text-3xl mb-4 uppercase">
          {conversation.contactName.charAt(0)}
        </div>
        <h2 className="font-bold text-[var(--color-text)] text-lg text-center break-words">{conversation.contactName}</h2>
      </div>

      <div className="p-4 space-y-6">
        <section aria-labelledby="contact-panel-info" className="space-y-3">
          <h3 id="contact-panel-info" className="text-xs font-bold text-[var(--color-text-muted)]">
            {t('contacts.detail.info_title')}
          </h3>
          <div className="flex items-center gap-3 text-sm">
            <Phone size={14} aria-hidden="true" className="text-[var(--color-text-subtle)]" />
            <div className="flex-1">
              <p className="text-[11px] text-[var(--color-text-muted)] font-medium">{t('conversations.contactPanel.phone')}</p>
              <MaskedValue value={conversation.contactPhone} type="phone" isMasked={!canSeeFullPii} />
            </div>
          </div>
          <div className="flex items-start gap-3 text-sm">
            <Tag size={14} aria-hidden="true" className="text-[var(--color-text-subtle)] mt-0.5" />
            <div className="flex-1">
              <p className="text-[11px] text-[var(--color-text-muted)] font-medium">{t('conversations.contactPanel.tags')}</p>
              {conversation.tags.length > 0 ? (
                <ul className="flex flex-wrap gap-1 mt-1">
                  {conversation.tags.map((tag) => (
                    <li key={tag}>
                      <Badge variant="neutral" className="text-[11px] px-1.5 py-0">
                        {tag}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[var(--color-text-muted)] mt-1">{t('conversations.contactPanel.noTags')}</p>
              )}
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-2">
          <Link to={contactPath(conversation.contactId)} className={CONTACT_LINK_CLASS}>
            {t('conversations.contactPanel.viewContact')}
          </Link>
          <Link to={panelPath.orders(conversation.contactName)} className={CONTACT_LINK_CLASS}>
            {t('conversations.contactPanel.viewOrders')}
          </Link>
        </div>
      </div>
    </aside>
  );
};
