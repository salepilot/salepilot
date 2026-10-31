import { usePersistentSelection } from './usePersistentSelection';
import { LIST_VIEW_MODES, type ListId, type ListViewMode } from '../ui/responsive.constants';

/** Vista (tabla o tarjetas) que se recuerda por listado; solo guarda `table` o `cards`. */
const listViewStorageKey = (listId: ListId) => `salepilot.ui.listView.${listId}`;

/**
 * Vista de un listado: la de la dirección (enlace compartido) manda; si no hay, la última que eligió la persona
 * en este listado y, si nunca eligió, `defaultMode`. Quien la cambia debe llamar a `remember`.
 */
export const useListViewMode = (
  listId: ListId,
  urlValue: string | null | undefined,
  defaultMode: ListViewMode = 'table',
): readonly [ListViewMode, (mode: ListViewMode) => void] => {
  const [stored, remember] = usePersistentSelection(listViewStorageKey(listId), LIST_VIEW_MODES, defaultMode);
  const fromUrl = LIST_VIEW_MODES.find((mode) => mode === urlValue);
  return [fromUrl ?? stored, remember] as const;
};
