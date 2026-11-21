import type { LucideIcon } from 'lucide-react';

/**
 * Registro de iconos por nombre. `Icon name="..."` resuelve contra este registro y no contra todo `lucide-react`:
 * cada app registra solo los iconos que usa y el empaquetador descarta el resto. El panel registra el conjunto
 * completo (`@salepilot/ui/icons/all`); apps/admin registra el suyo (`@salepilot/ui/icons/admin`).
 */
const registry = new Map<string, LucideIcon>();

export const registerIcons = (icons: Readonly<Record<string, LucideIcon>>): void => {
  for (const [name, component] of Object.entries(icons)) {
    registry.set(name, component);
  }
};

export const lookupIcon = (name: string): LucideIcon | null => registry.get(name) ?? null;

/** Nombres registrados (lo usan las pruebas para comprobar que un conjunto cubre lo que la app usa). */
export const registeredIconNames = (): string[] => [...registry.keys()];
