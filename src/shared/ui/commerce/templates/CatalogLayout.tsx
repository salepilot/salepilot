import React from 'react';

interface CatalogLayoutProps {
  children: React.ReactNode;
}

export const CatalogLayout: React.FC<CatalogLayoutProps> = ({ children }) => {
  return (
    <div className="p-4 grid grid-cols-1 md:grid-cols-4 gap-4">
      <aside className="md:col-span-1">Filtros</aside>
      <main className="md:col-span-3">{children}</main>
    </div>
  );
};
