import { useConversationsList } from '@/features/conversations/api/useConversations';
import { Card, Button, Badge, Spinner } from '@/shared/ui';
import { MessageSquare, AlertCircle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '@/shared/i18n';

export const AttentionList = () => {
  const { t } = useTranslation();
  const { data, isLoading, error } = useConversationsList({ status: 'waiting_agent' });
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <Card className="p-6">
        <h3 className="font-bold text-[var(--color-text)] mb-4">{t('dashboard.attention.title')}</h3>
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <h3 className="font-bold text-[var(--color-text)] mb-4">{t('dashboard.attention.title')}</h3>
        <div className="text-center py-6 space-y-3">
          <AlertCircle className="mx-auto text-[var(--color-danger)]" size={32} />
          <p className="text-sm text-[var(--color-text-muted)]">{t('dashboard.attention.errorLoading')}</p>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>{t('common.retry')}</Button>
        </div>
      </Card>
    );
  }

  const items = data?.pages ? data.pages.flatMap((p) => p.items) : [];

  return (
    <Card className="p-0 flex flex-col h-full overflow-hidden border-[var(--color-danger)]/20 shadow-sm">
      <div className="p-4 sm:p-6 border-b border-[var(--color-border-subtle)] bg-[var(--color-danger-bg)]/5">
        <div className="flex justify-between items-center">
          <h3 className="font-bold text-[var(--color-text)] text-base">
            {t('dashboard.attention.title')}
          </h3>
          <Badge variant="danger" className="animate-pulse">{items.length}</Badge>
        </div>
      </div>

      <div className="flex-1 overflow-auto max-h-[400px]">
        {items.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <div className="mx-auto w-12 h-12 bg-[var(--color-success-bg)] text-[var(--color-success)] rounded-full flex items-center justify-center">
              <MessageSquare size={20} />
            </div>
            <p className="text-sm text-[var(--color-text-muted)] px-4">
              {t('dashboard.attention.empty')}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-border-subtle)]">
            {items.map((conv) => (
              <div key={conv.id} className="p-4 hover:bg-[var(--color-surface-subtle)] transition-colors group">
                <div className="flex justify-between items-start gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-[var(--color-text)] truncate">{conv.contactName}</p>
                    <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5 truncate">{conv.lastMessage?.text || t('conversations.no_messages')}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="neutral" className="text-[9px] px-1.5 py-0 uppercase">
                        {conv.channel}
                      </Badge>
                      <span className="text-[9px] text-[var(--color-text-subtle)]">
                        {conv.lastMessage?.createdAt ? new Date(conv.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                  </div>
                  <Button 
                    onClick={() => navigate(`/conversations?id=${conv.id}`)}
                    variant="ghost" 
                    size="sm" 
                    className="h-8 w-8 p-0 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    title={t('dashboard.attention.viewConversation')}
                  >
                    <ArrowRight size={16} />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="p-3 bg-[var(--color-surface-subtle)] border-t border-[var(--color-border-subtle)]">
          <Button 
            onClick={() => navigate('/conversations?status=waiting_agent')}
            variant="ghost" 
            fullWidth 
            size="sm" 
            className="text-xs"
          >
            {t('dashboard.attention.viewAll')}
          </Button>
        </div>
      )}
    </Card>
  );
};
