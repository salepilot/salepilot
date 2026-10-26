import React from 'react';
import { useStoreConfig } from '../../../commerce/hooks';

export const LegalNotice: React.FC = () => {
  const { data: config } = useStoreConfig();

  if (!config) return null;

  return (
    <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded text-xs text-amber-900 flex flex-col gap-1">
      <p><strong>Aviso importante:</strong> {config.policies?.shipping || 'Envíos nacionales con cobertura total.'}</p>
      <p>{config.policies?.rightOfWithdrawal || 'Derecho de retracto disponible según Ley 1480 de 2011.'}</p>
    </div>
  );
};
