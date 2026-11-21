import { useMemo } from 'react';
import { useSession } from '@/features/auth';
import { CP_SECTIONS, isSectionAvailable, NAV_BLOCK_ORDER, type CpSection, type NavBlockId } from '../router/routes.constants';

export interface NavGroup {
  block: NavBlockId;
  sections: readonly CpSection[];
}

/** Secciones disponibles (las de fase futura solo en desarrollo) que el rol permite, agrupadas por bloque en el orden del menú. Los bloques vacíos no se muestran. */
export const useVisibleSections = (): { sections: readonly CpSection[]; groups: readonly NavGroup[] } => {
  const { can } = useSession();
  return useMemo(() => {
    const sections = CP_SECTIONS.filter((section) => isSectionAvailable(section) && can(section.permission));
    const groups = NAV_BLOCK_ORDER.map((block) => ({ block, sections: sections.filter((section) => section.block === block) })).filter(
      (group) => group.sections.length > 0,
    );
    return { sections, groups };
  }, [can]);
};
