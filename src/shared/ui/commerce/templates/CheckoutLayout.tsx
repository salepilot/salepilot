import React from 'react';

interface CheckoutLayoutProps {
  children: React.ReactNode;
}

export const CheckoutLayout: React.FC<CheckoutLayoutProps> = ({ children }) => {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b p-4 text-center font-bold">Checkout</header>
      <main className="flex-grow p-4">{children}</main>
    </div>
  );
};
