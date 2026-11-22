import { SegmentedControl } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { BENCH_WIDTHS, LAYER_ALL, LAYERS, WIDTH_FREE, type Layer } from '../lib/uiLab.constants';
import type { UiLabParams } from '../lib/uiLabParams';

const WIDTH_OPTIONS = [
  { value: WIDTH_FREE, label: t('uiLab.bench.widthAuto') },
  ...BENCH_WIDTHS.map((width) => ({ value: String(width), label: t('uiLab.bench.widthOption', { width }) })),
];

const LAYER_LABELS: Record<Layer | typeof LAYER_ALL, string> = {
  all: t('uiLab.layers.all'),
  atom: t('uiLab.layers.atom'),
  molecule: t('uiLab.layers.molecule'),
  organism: t('uiLab.layers.organism'),
};
const LAYER_OPTIONS = ([LAYER_ALL, ...LAYERS] as const).map((value) => ({ value, label: LAYER_LABELS[value] }));


export interface BenchToolbarProps {
  params: UiLabParams;
  onChange: (next: UiLabParams) => void;
}

/** Banco de pruebas: filtro de capa, ancho de prueba (360 a 1536 px) y estado deshabilitado. Todo vive en la URL. */
export const BenchToolbar = ({ params, onChange }: BenchToolbarProps) => (
  <section aria-labelledby="ui-lab-bench-title" className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4">
    <div>
      <h2 id="ui-lab-bench-title" className="text-base font-semibold">
        {t('uiLab.bench.title')}
      </h2>
      <p className="text-sm text-[var(--color-text-muted)]">{t('uiLab.bench.description')}</p>
    </div>
    <div className="flex min-w-0 flex-col gap-3 xl:flex-row xl:flex-wrap xl:items-end">
      <div className="min-w-0 overflow-x-auto">
        <SegmentedControl
          label={t('uiLab.bench.widthLabel')}
          semantics="pressed"
          options={WIDTH_OPTIONS}
          value={params.width === WIDTH_FREE ? WIDTH_FREE : String(params.width)}
          onChange={(value) => onChange({ ...params, width: BENCH_WIDTHS.find((width) => String(width) === value) ?? WIDTH_FREE })}
        />
      </div>
      <div className="min-w-0 overflow-x-auto">
        <SegmentedControl
          label={t('uiLab.filterLabel')}
          semantics="pressed"
          options={LAYER_OPTIONS}
          value={params.layer}
          onChange={(value) => onChange({ ...params, layer: LAYERS.find((layer) => layer === value) ?? LAYER_ALL })}
        />
      </div>
      <div className="flex min-h-11 items-center gap-3 rounded-xl border border-[var(--color-border)] px-3 text-sm">
        <input
          id="ui-lab-disabled"
          type="checkbox"
          aria-describedby="ui-lab-disabled-hint"
          className="size-5 shrink-0 accent-[var(--color-primary)]"
          checked={params.disabled}
          onChange={(event) => onChange({ ...params, disabled: event.target.checked })}
        />
        <div className="min-w-0">
          <label htmlFor="ui-lab-disabled" className="block cursor-pointer font-medium">
            {t('uiLab.bench.disabled')}
          </label>
          <p id="ui-lab-disabled-hint" className="text-xs text-[var(--color-text-muted)]">
            {t('uiLab.bench.disabledHint')}
          </p>
        </div>
      </div>
    </div>
  </section>
);
