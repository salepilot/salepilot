import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, Icon, PageHeader, PAGE_WIDTH_CLASSES } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { ListToolbar } from '@/shared/ui';
import { sortedCatalog } from '../components/catalog';
import { LAYER_ALL } from '../lib/uiLab.constants';
import { readParams, writeParams, type UiLabParams } from '../lib/uiLabParams';
import { BenchToolbar } from '../components/BenchToolbar';
import { EntryCard } from '../components/EntryCard';

/**
 * Laboratorio UI (patrón 1F «catálogo de solo lectura»): los componentes reales de @salepilot/ui con sus variantes y
 * estados, más un banco de pruebas de ancho (360 a 1536 px) y deshabilitado. Es solo contenido de producción: no
 * incluye las herramientas de desarrollo del panel. El ancho, la capa y el estado deshabilitado viven en la URL.
 */
const UiLabPage = () => {
  usePageTitle('routeTitles.uiLab');
  const { can } = useSession();
  const canRead = can('uilab:read');
  const [search, setSearch] = useSearchParams();
  const params = useMemo(() => readParams(search), [search]);
  const onChange = useCallback((next: UiLabParams): void => setSearch(writeParams(next), { replace: true }), [setSearch]);
  const entries = useMemo(() => sortedCatalog().filter((entry) => params.layer === LAYER_ALL || entry.layer === params.layer), [params.layer]);

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} flex flex-col gap-6`}>
      <PageHeader title={t('routeTitles.uiLab')} description={t('uiLab.subtitle')} />

      {!canRead ? (
        <EmptyState title={t('uiLab.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <BenchToolbar params={params} onChange={onChange} />
          <ListToolbar isLoading={false} summary={t('uiLab.summary', { count: entries.length })} />
          {entries.length === 0 ? (
            <EmptyState
              title={t('uiLab.empty.title')}
              description={t('uiLab.empty.body')}
              icon={<Icon name="Shapes" size="lg" />}
              actionLabel={t('uiLab.empty.action')}
              actionIcon={<Icon name="X" size="sm" />}
              onAction={() => onChange({ ...params, layer: LAYER_ALL })}
            />
          ) : (
            <ul className="flex flex-col gap-4">
              {entries.map((entry) => (
                <li key={entry.id} className="min-w-0">
                  <EntryCard entry={entry} width={params.width} disabled={params.disabled} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
};

export default UiLabPage;
