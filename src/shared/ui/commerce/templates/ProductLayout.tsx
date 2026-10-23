import React from 'react';

interface ProductLayoutProps {
  children: React.ReactNode;
}

export const ProductLayout: React.FC<ProductLayoutProps> = ({ children }) => {
  return (
    <div className="p-4">
      {children}
    </div>
  );
};
