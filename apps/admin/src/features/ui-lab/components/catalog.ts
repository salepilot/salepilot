import { ATOM_ENTRIES } from './atomEntries';
import { MOLECULE_ENTRIES } from './moleculeEntries';
import type { CatalogEntry } from '../lib/catalog.types';
import { LAYERS } from '../lib/uiLab.constants';

/** Catálogo completo ordenado por capa de Atomic Design (átomos, moléculas, organismos) y, dentro de ella, por nombre. */
export const sortedCatalog = (): CatalogEntry[] =>
  [...ATOM_ENTRIES, ...MOLECULE_ENTRIES].sort((a, b) => LAYERS.indexOf(a.layer) - LAYERS.indexOf(b.layer) || a.name.localeCompare(b.name));
