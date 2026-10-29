import React from 'react';

interface StorefrontLayoutProps {
  children: React.ReactNode;
}

export const StorefrontLayout: React.FC<StorefrontLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b p-4">Tienda</header>
      <main className="flex-grow p-4">{children}</main>
      <footer className="border-t p-4">Footer</footer>
    </div>
  );
};
