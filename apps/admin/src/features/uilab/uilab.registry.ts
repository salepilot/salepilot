import type { CatalogEntry, CatalogGroup } from '@salepilot/ui/catalog';
import { tKey } from '@/shared/i18n';
import { ATOM_ENTRIES } from './entries/atoms.entries';
import { CONTROL_PLANE_ENTRIES } from './entries/controlPlane.entries';
import { MOLECULE_ENTRIES } from './entries/molecules.entries';
import { ORGANISM_ENTRIES } from './entries/organisms.entries';
import { SHOP_ATOM_ENTRIES, SHOP_MOLECULE_ENTRIES } from './entries/shop.basics.entries';
import { SHOP_ORGANISM_ENTRIES, SHOP_TEMPLATE_ENTRIES } from './entries/shop.sections.entries';
import { TEMPLATE_ENTRIES } from './entries/templates.entries';
import { toCatalogEntries, type LabEntryDef } from './lib/labEntry';
import { LAB_LAYERS } from './uilab.constants';

/** Todas las entradas del Laboratorio, por capa y en el orden de la navegación. */
export const LAB_ENTRY_DEFS: readonly LabEntryDef[] = [...ATOM_ENTRIES, ...MOLECULE_ENTRIES, ...ORGANISM_ENTRIES, ...TEMPLATE_ENTRIES, ...SHOP_ATOM_ENTRIES, ...SHOP_MOLECULE_ENTRIES, ...SHOP_ORGANISM_ENTRIES, ...SHOP_TEMPLATE_ENTRIES, ...CONTROL_PLANE_ENTRIES];

export const LAB_ENTRIES: readonly CatalogEntry[] = toCatalogEntries(LAB_ENTRY_DEFS);

export const LAB_GROUPS: readonly CatalogGroup[] = LAB_LAYERS.map((layer) => ({ id: layer, label: tKey(`uiLab.layers.${layer}`) }));
