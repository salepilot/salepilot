import React from 'react';
import { Input } from '../../atoms/Input';

export const CheckoutForm: React.FC = () => {
  return (
    <form className="flex flex-col gap-4">
      <Input label="Nombre completo" />
      <Input label="Teléfono (+57)" type="tel" />
      <Input label="Dirección" />
      <Input label="Departamento" />
      <Input label="Municipio" />
    </form>
  );
};
