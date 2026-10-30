import { describe, expect, it } from 'vitest';
import {
  MAX_HISTORY_ENTRIES,
  createHistoryState,
  previousEntry,
  reduceHistory,
  toHistoryEntry,
  type NavigationHistoryEntry,
  type NavigationHistoryState,
} from '../historyStack';

const entry = (
  pathname: string,
  options: { key?: string; search?: string; hash?: string } = {},
): NavigationHistoryEntry =>
  toHistoryEntry({
    key: options.key ?? pathname,
    pathname,
    search: options.search ?? '',
    hash: options.hash ?? '',
  });

const push = (state: NavigationHistoryState, next: NavigationHistoryEntry) =>
  reduceHistory(state, next, 'PUSH');

describe('historyStack', () => {
  it('apila cada PUSH y conserva la query de la pantalla de origen', () => {
    const list = entry('/orders', { search: '?status=open' });
    const detail = entry('/orders/1');

    const state = push(createHistoryState(list), detail);

    expect(state.entries).toEqual([list, detail]);
    expect(state.index).toBe(1);
    expect(previousEntry(state)).toEqual(list);
  });

  it('sustituye la entrada actual en un REPLACE', () => {
    const list = entry('/orders');
    const detail = entry('/orders/1');
    const redirected = entry('/dashboard', { key: 'redirect' });

    const state = reduceHistory(push(createHistoryState(list), detail), redirected, 'REPLACE');

    expect(state.entries).toEqual([list, redirected]);
    expect(state.index).toBe(1);
  });

  it('vuelve atrás en un POP y conserva las entradas futuras', () => {
    const list = entry('/orders');
    const detail = entry('/orders/1');
    const chat = entry('/conversations/9');

    let state = push(createHistoryState(list), detail);
    state = push(state, chat);

    const back = reduceHistory(state, detail, 'POP');

    expect(back.entries).toEqual([list, detail, chat]);
    expect(back.index).toBe(1);
    expect(previousEntry(back)).toEqual(list);
  });

  it('permite avanzar de nuevo tras un POP', () => {
    const list = entry('/orders');
    const detail = entry('/orders/1');

    const forwardState = reduceHistory(
      reduceHistory(push(createHistoryState(list), detail), list, 'POP'),
      detail,
      'POP',
    );

    expect(forwardState.index).toBe(1);
    expect(previousEntry(forwardState)).toEqual(list);
  });

  it('descarta las entradas futuras cuando se navega a un destino nuevo', () => {
    const list = entry('/orders');
    const detail = entry('/orders/1');
    const contacts = entry('/contacts');

    const back = reduceHistory(push(createHistoryState(list), detail), list, 'POP');
    const next = push(back, contacts);

    expect(next.entries).toEqual([list, contacts]);
    expect(next.index).toBe(1);
  });

  it('reinicia la pila cuando un POP llega a un destino desconocido (recarga o retorno externo)', () => {
    const state = reduceHistory(push(createHistoryState(entry('/orders')), entry('/orders/1')), entry('/'), 'POP');

    expect(state.entries).toEqual([entry('/')]);
    expect(state.index).toBe(0);
    expect(previousEntry(state)).toBeNull();
  });

  it('no duplica una entrada con la misma clave', () => {
    const list = entry('/orders');
    const detail = entry('/orders/1');

    const once = push(createHistoryState(list), detail);
    const twice = push(once, detail);

    expect(twice).toBe(once);
  });

  it('acota la pila al máximo permitido', () => {
    let state = createHistoryState(entry('/page/0'));
    for (let index = 1; index < MAX_HISTORY_ENTRIES + 5; index += 1) {
      state = push(state, entry(`/page/${index}`));
    }

    expect(state.entries).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(state.entries[0]?.pathname).toBe('/page/5');
    expect(state.entries[state.index]?.pathname).toBe(`/page/${MAX_HISTORY_ENTRIES + 4}`);
  });

  it('considera el hash y la query parte del destino', () => {
    const base = entry('/help', { search: '?tab=faq' });
    const samePathOtherQuery = entry('/help', { key: 'other', search: '?tab=guides' });

    const state = push(createHistoryState(base), samePathOtherQuery);

    expect(state.entries).toEqual([base, samePathOtherQuery]);
  });
});
