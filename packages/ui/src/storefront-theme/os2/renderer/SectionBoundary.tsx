import React from 'react';

interface SectionBoundaryState {
  hasError: boolean;
}

/**
 * Aísla una sección: si su render falla, la tienda conserva el resto de la página. Es intencionalmente silencioso
 * en producción; en desarrollo el error queda en la consola del navegador que ya monta React.
 */
export class SectionBoundary extends React.Component<{ children: React.ReactNode }, SectionBoundaryState> {
  override state: SectionBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SectionBoundaryState {
    return { hasError: true };
  }

  override render(): React.ReactNode {
    return this.state.hasError ? null : this.props.children;
  }
}
