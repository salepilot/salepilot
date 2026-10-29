import { beforeEach, describe, expect, it } from 'vitest';
import { apiClient } from '@/shared/api';
import { db } from '@/mocks/db';
import { searchProducts } from '@/mocks/search';

const search = async (q: string) => {
  const { data } = await apiClient.GET('/store/products', { params: { query: { q } } });
  return data?.items.map((item) => item.name) ?? [];
};

const suggestion = async (q: string): Promise<string | null> => {
  const { data } = await apiClient.GET('/store/products', { params: { query: { q } } });
  return data?.didYouMean ?? null;
};

describe('Búsqueda general de la tienda (mock)', () => {
  beforeEach(() => db.reset());

  it('ignora tildes y mayúsculas', async () => {
    expect((await search('muneca')).length).toBeGreaterThan(0);
    expect(await search('muneca')).toEqual(await search('MUÑECA'));
    expect((await search('balon')).some((name) => /balón/i.test(name))).toBe(true);
    expect((await search('xilofono')).some((name) => /xilófono/i.test(name))).toBe(true);
    expect((await search('bebe')).length).toBeGreaterThan(0);
  });

  it('acepta varias palabras en cualquier orden', async () => {
    expect((await search('robot luces'))[0]).toMatch(/robot interactivo con luces/i);
    expect((await search('madera bloques'))[0]).toMatch(/bloques de madera/i);
  });

  it('singular y plural dan lo mismo', async () => {
    expect((await search('peluches')).length).toBeGreaterThan(0);
    expect(await search('peluches')).toEqual(await search('peluche'));
  });

  it('busca en la categoría, las etiquetas y la descripción, no solo en el nombre', async () => {
    expect((await search('carro')).some((name) => /pista de carreras/i.test(name))).toBe(true);
    expect(await search('carros')).toEqual(await search('carro'));
    expect((await search('regalos')).length).toBeGreaterThan(0);
    const byAge = await searchProducts(db.products, '3 años').items;
    expect(byAge.length).toBeGreaterThan(0);
    expect(byAge.every((product) => product.tags.includes('edad:3-5'))).toBe(true);
  });

  it('ordena por relevancia: el nombre pesa más que la descripción', async () => {
    const results = await search('ajedrez');
    expect(results[0]).toMatch(/ajedrez/i);
  });

  it('un error de tipeo no inventa resultados: la respuesta sugiere la corrección', async () => {
    expect(await search('tractr')).toEqual([]);
    expect(await suggestion('tractr')).toBe('tractor');
  });

  it('la sugerencia corrige cada palabra mal escrita y devuelve la escritura con tildes', async () => {
    expect(await suggestion('robot lucez')).toBe('robot luces');
    expect(await suggestion('xilofno')).toBe('xilófono');
    expect(await suggestion('rompcabezas')).toBe('rompecabezas');
  });

  it('no hay sugerencia cuando ya hay resultados, cuando nada se parece o cuando no hay texto', async () => {
    expect(await suggestion('ajedrez')).toBeNull();
    expect(await suggestion('peluches')).toBeNull();
    expect(await suggestion('xyzzy')).toBeNull();
    expect(await suggestion('')).toBeNull();
  });

  it('los números no se corrigen y la sugerencia siempre tiene resultados', async () => {
    expect(await suggestion('12345')).toBeNull();
    for (const typo of ['tractr', 'robot lucez', 'xilofno']) {
      const corrected = await suggestion(typo);
      expect((await search(corrected ?? '')).length, typo).toBeGreaterThan(0);
    }
  });

  it('sin coincidencias devuelve vacío y los espacios sobrantes no cambian el resultado', async () => {
    expect(await search('xyzzy')).toEqual([]);
    expect(await search('  oso  ')).toEqual(await search('oso'));
  });

  it('solo busca entre productos activos', async () => {
    expect(await search('borrador')).toEqual([]);
  });

  it('las sugerencias traen la categoría aunque se escriba sin tilde', async () => {
    const { data } = await apiClient.GET('/store/search/suggestions', { params: { query: { q: '  muneca ' } } });
    expect(data?.categories.map((category) => category.name)).toContain('Muñecas y casas');
    expect((data?.products.length ?? 0) > 0).toBe(true);
  });
});
