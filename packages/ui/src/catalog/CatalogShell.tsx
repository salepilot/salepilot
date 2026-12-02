import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../atoms/Card';
import { Icon } from '../atoms/Icon';
import { Select } from '../atoms/Select';
import { Skeleton } from '../atoms/Skeleton';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { IconButton } from '../molecules/IconButton';
import { SegmentedControl } from '../molecules/SegmentedControl';
import { DESKTOP_NAV_MEDIA_QUERY } from '../responsive.constants';
import { CATALOG_PARAMS, CATALOG_PREVIEW_ON, CATALOG_PREVIEW_WIDTHS, CATALOG_STATE, CATALOG_WIDTH_FULL } from './catalog.constants';
import { Input } from '../atoms/Input';
import type { CatalogEntry, CatalogGroup, CatalogLabels, CatalogThemeMode } from './types';
import { useCatalogParams } from './useCatalogParams';

export interface CatalogShellProps {
  entries: readonly CatalogEntry[];
  /** Grupos de la navegación, en orden. Con grupos se activa la búsqueda y la lista agrupada. */
  groups?: readonly CatalogGroup[];
  labels: CatalogLabels;
  themeMode: CatalogThemeMode;
  onThemeModeChange: (mode: CatalogThemeMode) => void;
  /**
   * `page` (por defecto): página completa con su cabecera y el ancho emulado con un iframe a `?preview=1` (los breakpoints
   * responden al ancho real). `embedded`: dentro de una pantalla que ya tiene título y tema; el ancho se emula con un
   * contenedor porque un iframe no heredaría la sesión (el token vive solo en memoria).
   */
  variant?: 'page' | 'embedded';
}

/**
 * Galería de componentes de una app (solo desarrollo). Navegación por entrada, tema, ancho real de 360 a 1536 px (iframe:
 * los breakpoints responden al ancho de la ventana, no del contenedor) y estado deshabilitado forzado. Con `?preview=1`
 * muestra solo la entrada, sin marco: es el contenido del iframe. Cada app aporta sus propias entradas y proveedores.
 */
export const CatalogShell: React.FC<CatalogShellProps> = ({ entries, groups, labels, themeMode, onThemeModeChange, variant = 'page' }) => {
  const isEmbedded = variant === 'embedded';
  const [params, updateParams] = useCatalogParams(!isEmbedded);
  const isDesktop = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);
  const [previewWidth, setPreviewWidth] = useState<string>(CATALOG_WIDTH_FULL);
  const [forceDisabled, setForceDisabled] = useState(false);
  const [loadedSrc, setLoadedSrc] = useState('');
  const [query, setQuery] = useState('');

  const requested = params.get(CATALOG_PARAMS.entry);
  const active = entries.find((entry) => entry.id === requested) ?? entries[0];
  const needle = query.trim().toLowerCase();
  const visible = needle === '' ? entries : entries.filter((entry) => `${entry.label} ${entry.description} ${entry.keywords ?? ''}`.toLowerCase().includes(needle));
  if (!active) return null;
  const Active = active.Component;

  if (params.get(CATALOG_PARAMS.preview) === CATALOG_PREVIEW_ON) {
    return (
      <main className="min-h-screen bg-[var(--color-background)] p-4 text-[var(--color-text)]">
        <h1 className="sr-only">{labels.previewTitle ?? labels.title}</h1>
        <fieldset disabled={params.get(CATALOG_PARAMS.disabled) === 'true'} className="contents">
          <Active />
        </fieldset>
      </main>
    );
  }

  const isFramed = previewWidth !== CATALOG_WIDTH_FULL && !isEmbedded;
  const previewSrc = `${window.location.pathname}?${new URLSearchParams({
    [CATALOG_PARAMS.preview]: CATALOG_PREVIEW_ON,
    [CATALOG_PARAMS.entry]: active.id,
    [CATALOG_PARAMS.disabled]: String(forceDisabled),
  }).toString()}`;
  const isFrameLoading = loadedSrc !== previewSrc;

  const select = (id: string) => updateParams({ [CATALOG_PARAMS.entry]: id });
  const widthOptions = [
    { value: CATALOG_WIDTH_FULL as string, label: labels.widthFull },
    ...CATALOG_PREVIEW_WIDTHS.map((width) => ({ value: String(width), label: labels.widthPx(width) })),
  ];
  const stateOptions = [
    { value: CATALOG_STATE.normal, label: labels.stateNormal },
    { value: CATALOG_STATE.disabled, label: labels.stateDisabled },
  ];
  const themeOptions: { value: CatalogThemeMode; label: string }[] = [
    { value: 'light', label: labels.themeLight },
    { value: 'dark', label: labels.themeDark },
    { value: 'auto', label: labels.themeSystem },
  ];

  return (
    <div className={isEmbedded ? 'text-[var(--color-text)]' : 'min-h-screen bg-[var(--color-background)] text-[var(--color-text)]'}>
      {!isEmbedded && (
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold">{labels.title}</h1>
            <p className="text-sm text-[var(--color-text-muted)]">{labels.description}</p>
          </div>
          <SegmentedControl options={themeOptions} value={themeMode} onChange={onThemeModeChange} label={labels.themeLabel} />
        </div>
      </header>
      )}

      <div className={isEmbedded ? 'space-y-6' : 'mx-auto max-w-7xl space-y-6 px-4 py-6'}>
        <Card>
          <CardHeader>
            <CardTitle>{labels.labTitle}</CardTitle>
            <CardDescription>{labels.labDescription}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-4">
            <SegmentedControl options={widthOptions} value={previewWidth} onChange={setPreviewWidth} label={labels.widthLabel} semantics="pressed" />
            <SegmentedControl
              options={stateOptions}
              value={forceDisabled ? CATALOG_STATE.disabled : CATALOG_STATE.normal}
              onChange={(value) => setForceDisabled(value === CATALOG_STATE.disabled)}
              label={labels.stateLabel}
              semantics="pressed"
            />
            <IconButton
              aria-label={labels.reset}
              variant="outline"
              icon={<Icon name="RotateCcw" size={16} />}
              onClick={() => {
                setPreviewWidth(CATALOG_WIDTH_FULL);
                setForceDisabled(false);
              }}
            />
          </CardContent>
        </Card>

        <div className="lg:flex lg:items-start lg:gap-8">
          {isDesktop ? (
            <nav aria-label={labels.navLabel} className="w-56 shrink-0 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
              {groups ? (
                <div className="mb-3">
                  <label htmlFor="catalog-search" className="sr-only">
                    {labels.searchLabel}
                  </label>
                  <Input
                    id="catalog-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={labels.searchPlaceholder}
                    startIcon={<Icon name="Search" size="sm" />}
                  />
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]" aria-live="polite">
                    {visible.length === 0 ? labels.noResults : labels.countLabel?.(visible.length)}
                  </p>
                </div>
              ) : null}
              {(groups ?? [{ id: '', label: '' }]).map((group) => {
                const items = visible.filter((entry) => (groups ? entry.group === group.id : true));
                if (items.length === 0) return null;
                return (
                  <div key={group.id} className="mb-3 space-y-1">
                    {group.label ? (
                      <p className="px-3 pt-1 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{group.label}</p>
                    ) : null}
                    {items.map((entry) => {
                      const isActive = entry.id === active.id;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => select(entry.id)}
                          className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                            isActive
                              ? 'bg-[var(--color-primary-subtle)] text-[var(--color-primary)]'
                              : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text)]'
                          }`}
                        >
                          <Icon name={entry.icon} size={18} />
                          <span className="min-w-0 break-words">{entry.label}</span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          ) : (
            <div className="mb-6">
              <label htmlFor="catalog-entry-select" className="mb-1 block text-sm font-medium">
                {labels.navLabel}
              </label>
              <Select
                id="catalog-entry-select"
                value={active.id}
                onChange={(event) => select(event.target.value)}
                options={visible.map((entry) => ({ value: entry.id, label: groups ? `${groups.find((group) => group.id === entry.group)?.label ?? ''} · ${entry.label}` : entry.label }))}
              />
            </div>
          )}

          <section aria-labelledby="catalog-entry-title" className="min-w-0 flex-1 space-y-6">
            <div>
              <h2 id="catalog-entry-title" className="text-xl font-bold">{active.label}</h2>
              <p className="text-sm text-[var(--color-text-muted)]">{active.description}</p>
            </div>
            {isFramed ? (
              <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2">
                <div className="relative mx-auto" style={{ width: Number(previewWidth) }}>
                  <iframe
                    title={labels.frameTitle?.(Number(previewWidth)) ?? labels.title}
                    src={previewSrc}
                    width={Number(previewWidth)}
                    onLoad={() => setLoadedSrc(previewSrc)}
                    aria-busy={isFrameLoading}
                    className="block h-[70vh] max-w-none rounded-lg border-0 bg-[var(--color-background)]"
                  />
                  {isFrameLoading && (
                    <div role="status" aria-busy="true" className="absolute inset-0 space-y-3 rounded-lg bg-[var(--color-background)] p-4">
                      <span className="sr-only">{labels.loading}</span>
                      <Skeleton className="h-8 w-1/2" />
                      <Skeleton className="h-32 w-full" />
                      <Skeleton className="h-32 w-full" />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <fieldset disabled={forceDisabled} className="contents">
                {isEmbedded && previewWidth !== CATALOG_WIDTH_FULL ? (
                  <div className="max-w-full overflow-x-auto rounded-xl border border-dashed border-[var(--color-border)] p-3">
                    <div className="mx-auto" style={{ width: Number(previewWidth), maxWidth: '100%' }}>
                      <Active />
                    </div>
                  </div>
                ) : (
                  <Active />
                )}
              </fieldset>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
