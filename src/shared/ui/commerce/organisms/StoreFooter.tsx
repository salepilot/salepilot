import React from 'react';
import { useStoreConfig } from '../../../commerce/hooks';

export const StoreFooter: React.FC = () => {
  const { data: config } = useStoreConfig();

  if (!config) return null;

  return (
    <footer className="border-t bg-gray-50 py-12 px-6 mt-12">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-12">
        <div className="flex flex-col gap-4">
          <h3 className="font-bold text-gray-900">{config.companyName}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">
            {config.legalNotice}
          </p>
        </div>
        
        <div className="flex flex-col gap-4">
          <h4 className="font-bold text-sm uppercase tracking-wider text-gray-400">Atención al cliente</h4>
          <ul className="flex flex-col gap-2 text-sm text-gray-600">
            <li>Teléfono: {config.contactPhone}</li>
            <li>Email: {config.contactEmail}</li>
            <li>Dirección: {config.legalAddress}</li>
          </ul>
        </div>

        <div className="flex flex-col gap-4">
          <h4 className="font-bold text-sm uppercase tracking-wider text-gray-400">Legal</h4>
          <ul className="flex flex-col gap-2 text-sm text-blue-600">
            <li><a href="/terminos" className="hover:underline">Términos y condiciones</a></li>
            <li><a href="/privacidad" className="hover:underline">Aviso de privacidad</a></li>
            <li><a href="/envios" className="hover:underline">Políticas de envío y devoluciones</a></li>
          </ul>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto border-t mt-12 pt-8 text-center text-xs text-gray-400">
        &copy; {new Date().getFullYear()} {config.companyName}. Todos los derechos reservados.
      </div>
    </footer>
  );
};
