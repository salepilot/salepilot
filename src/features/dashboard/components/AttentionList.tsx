import { Link } from 'react-router-dom';
import { MessageSquare, AlertCircle, ArrowRight } from 'lucide-react';
import { Card, Button, Badge, Skeleton } from '@/shared/ui';
import { useTranslation, formatDateTime } from '@/shared/i18n';
import { useConversationsList } from '@/features/conversations/api/useConversations';
import { CHANNEL_LABEL, CONVERSATIONS_PATH, conversationPath } from '@/features/conversations/api/conversations.constants';

const WAITING_QUERY = `${CONVERSATIONS_PATH}?status=waiting_agent`;

export const AttentionList = () => {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useConversationsList({ status: 'waiting_agent' });

  if (isLoading) {
    return (
      <Card className="p-6" aria-busy="true">
        <h2 className="font-bold text-[var(--color-text)] mb-4">{t('dashboard.attention.title')}</h2>
        <span className="sr-only">{t('common.loading')}</span>
        <div className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <h2 className="font-bold text-[var(--color-text)] mb-4">{t('dashboard.attention.title')}</h2>
        <div role="alert" className="text-center py-6 space-y-3">
          <AlertCircle className="mx-auto text-[var(--color-danger)]" size={32} aria-hidden="true" />
          <p className="text-sm text-[var(--color-text-muted)]">{t('dashboard.attention.errorLoading')}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      </Card>
    );
  }

  const items = data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Card className="p-0 flex flex-col h-full overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-[var(--color-border-subtle)]">
        <div className="flex justify-between items-center">
          <h2 className="font-bold text-[var(--color-text)] text-base">{t('dashboard.attention.title')}</h2>
          <Badge variant="danger">{items.length}</Badge>
        </div>
      </div>

      <div className="flex-1 overflow-auto max-h-96">
        {items.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <MessageSquare size={24} aria-hidden="true" className="mx-auto text-[var(--color-success-text)]" />
            <p className="text-sm text-[var(--color-text-muted)] px-4">{t('dashboard.attention.empty')}</p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--color-border-subtle)]">
            {items.map((conv) => (
              <li key={conv.id}>
                <Link
                  to={conversationPath(conv.id)}
                  aria-label={`${t('dashboard.attention.viewConversation')}: ${conv.contactName}`}
                  className="p-4 flex justify-between items-start gap-3 min-h-11 hover:bg-[var(--color-surface-subtle)]"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-xs text-[var(--color-text)] truncate">{conv.contactName}</p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5 truncate">{conv.lastMessagePreview || t('conversations.no_messages')}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="neutral" className="text-[11px] px-1.5 py-0">
                        {t(CHANNEL_LABEL[conv.channel])}
                      </Badge>
                      <span className="text-[11px] text-[var(--color-text-muted)]">{formatDateTime(conv.lastMessageAt, { dateStyle: undefined, timeStyle: 'short' })}</span>
                    </div>
                  </div>
                  <ArrowRight size={16} aria-hidden="true" className="shrink-0 mt-1" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {items.length > 0 && (
        <div className="p-3 bg-[var(--color-surface-subtle)] border-t border-[var(--color-border-subtle)]">
          <Link to={WAITING_QUERY} className="flex items-center justify-center min-h-11 text-xs font-medium text-[var(--color-primary)] underline">
            {t('dashboard.attention.viewAll')}
          </Link>
        </div>
      )}
    </Card>
  );
};
