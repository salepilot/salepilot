import type React from 'react';
import { DS_SECTION_IDS, type DsSectionId } from '../designSystemShowcase.constants';
import { ActionsSection } from './sections/ActionsSection';
import { DataSection } from './sections/DataSection';
import { FeedbackSection } from './sections/FeedbackSection';
import { FoundationsSection } from './sections/FoundationsSection';
import { InventorySection } from './sections/InventorySection';
import { NavigationSection } from './sections/NavigationSection';
import { StoreSection } from './sections/StoreSection';

/** Componente de cada sección: lo comparten la página del catálogo y la vista previa del banco de pruebas. */
export const DS_SECTION_COMPONENTS: Record<DsSectionId, React.FC> = {
  [DS_SECTION_IDS.foundations]: FoundationsSection,
  [DS_SECTION_IDS.actions]: ActionsSection,
  [DS_SECTION_IDS.data]: DataSection,
  [DS_SECTION_IDS.navigation]: NavigationSection,
  [DS_SECTION_IDS.feedback]: FeedbackSection,
  [DS_SECTION_IDS.store]: StoreSection,
  [DS_SECTION_IDS.inventory]: InventorySection,
};
