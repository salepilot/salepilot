import React from 'react';
import { useTranslation } from '@/shared/i18n';
import type { GridDensity } from '@/shared/hooks';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { Button, Card, EmptyState, Skeleton, ErrorState, Icon } from '@/shared/ui';
import { ConversationListItem } from './ConversationListItem';
import { ConversationTable } from './ConversationTable';
import type { ConversationViewModel } from '../api/mappers';
import type { OpportunityDto } from '../api/opportunity.constants';

const SKELETON_ROWS = 6;

interface ConversationListProps {
  conversations: ConversationViewModel[];
  /** Oportunidad por conversación (solo con la función `crm.pipeline`); enriquece cada fila sin duplicar en `Conversation`. */
  opportunities?: ReadonlyMap<string, OpportunityDto> | undefined;
  /** La tabla solo se pide cuando la pantalla la admite; si no, se usan tarjetas. */
  viewMode: 'table' | 'cards';
  density: GridDensity;
  isLoading: boolean;
  /** Hay datos visibles y se pide otra consulta: se atenúa en lugar de mostrar esqueleto. */
  isRefreshing?: boolean | undefined;
  error: Error | null;
  onRetry: () => void;
  /** Dirección de la ficha de cada conversación, con los filtros de la lista. */
  getHref: (id: string) => string;
  hasFilters: boolean;
  onClearFilters: () => void;
  onNewLeadClick?: (() => void) | undefined;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
}

/**
 * Cuerpo del maestro: estados (carga, error, vacío) y una sola vista montada, tabla desde `xl` y
 * tarjetas por debajo. La cabecera y los filtros los pone la página.
 */
export const ConversationList: React.FC<ConversationListProps> = ({
  conversations,
  opportunities,
  viewMode,
  density,
  isLoading,
  isRefreshing = false,
  error,
  onRetry,
  getHref,
  hasFilters,
  onClearFilters,
  onNewLeadClick,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}) => {
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <Card role="status" aria-busy="true" className="space-y-3 p-3 sm:p-4">
        <span className="sr-only">{t('common.loading')}</span>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-20 w-full rounded-xl xl:h-12" />
        ))}
      </Card>
    );
  }

  if (error) {
    return <ErrorState error={error} title={t('conversations.list.loadError')} message={t('conversations.list.loadErrorDesc')} onRetry={onRetry} />;
  }

  if (conversations.length === 0) {
    return (
      <EmptyState
        icon={<Icon name={hasFilters ? 'SearchX' : 'MessageSquare'} size={24} />}
        headingLevel="h2"
        title={hasFilters ? t('conversations.empty.noResultsTitle') : t('conversations.empty.title')}
        description={hasFilters ? t('conversations.empty.description') : t('conversations.empty.noChatsDesc')}
        actionLabel={hasFilters ? t('conversations.filters.clear') : onNewLeadClick ? t('conversations.new_lead') : undefined}
        actionIcon={<Icon name={hasFilters ? 'FunnelX' : 'Plus'} size={14} />}
        onAction={hasFilters ? onClearFilters : onNewLeadClick}
      />
    );
  }

  return (
    <section aria-label={t('conversations.list.label')} aria-busy={isRefreshing} className={`space-y-4 transition-opacity ${isRefreshing ? 'opacity-60' : ''}`}>
      {viewMode === 'table' ? (
        <ConversationTable conversations={conversations} opportunities={opportunities} getHref={getHref} />
      ) : (
        <ul className={density.gridClass(RESPONSIVE_GRID.entity)}>
          {conversations.map((conversation) => (
            <li key={conversation.id}>
              <ConversationListItem
                conversation={conversation}
                opportunity={opportunities?.get(conversation.id)}
                to={getHref(conversation.id)}
              />
            </li>
          ))}
        </ul>
      )}

      {hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={onLoadMore} isLoading={isFetchingNextPage}>
            <Icon name="ChevronDown" size={14} />
            <span>{t('common.load_more')}</span>
          </Button>
        </div>
      )}
    </section>
  );
};
