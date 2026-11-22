import { BENCH_WIDTHS, LAYER_ALL, LAYERS, PARAM_DISABLED, PARAM_LAYER, PARAM_TRUE, PARAM_WIDTH, WIDTH_FREE, type BenchWidth, type Layer } from './uiLab.constants';

export interface UiLabParams {
  width: BenchWidth | typeof WIDTH_FREE;
  layer: Layer | typeof LAYER_ALL;
  disabled: boolean;
}

const isWidth = (value: number): value is BenchWidth => BENCH_WIDTHS.some((width) => width === value);
const isLayer = (value: string | null): value is Layer => LAYERS.some((layer) => layer === value);

/** Lee la URL y descarta valores desconocidos (todo input externo se valida). */
export const readParams = (search: URLSearchParams): UiLabParams => {
  const width = Number(search.get(PARAM_WIDTH));
  const layer = search.get(PARAM_LAYER);
  return {
    width: isWidth(width) ? width : WIDTH_FREE,
    layer: isLayer(layer) ? layer : LAYER_ALL,
    disabled: search.get(PARAM_DISABLED) === PARAM_TRUE,
  };
};

export const writeParams = (params: UiLabParams): URLSearchParams => {
  const next = new URLSearchParams();
  if (params.width !== WIDTH_FREE) next.set(PARAM_WIDTH, String(params.width));
  if (params.layer !== LAYER_ALL) next.set(PARAM_LAYER, params.layer);
  if (params.disabled) next.set(PARAM_DISABLED, PARAM_TRUE);
  return next;
};
