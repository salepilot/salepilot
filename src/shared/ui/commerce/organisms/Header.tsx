import React from 'react';
import { SearchBox } from '../molecules/SearchBox';

export const Header: React.FC = () => {
  return (
    <header className="border-b p-4 flex justify-between items-center">
      <h1 className="font-bold text-xl">Tienda</h1>
      <SearchBox onSearch={(q) => console.log(q)} />
      <div className="text-sm">Carrito (0)</div>
    </header>
  );
};
