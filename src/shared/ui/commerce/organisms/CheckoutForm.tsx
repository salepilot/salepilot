import React from 'react';
import { Input } from '../../atoms/Input';
import { FormField } from '../../molecules/FormField';

export const CheckoutForm: React.FC = () => {
  return (
    <form className="flex flex-col gap-4">
      <FormField label="Nombre completo">
        <Input placeholder="Tu nombre completo" />
      </FormField>
      <FormField label="Teléfono (+57)">
        <Input type="tel" placeholder="300 123 4567" />
      </FormField>
      <FormField label="Dirección">
        <Input placeholder="Calle o Carrera con número" />
      </FormField>
      <FormField label="Departamento">
        <Input placeholder="Departamento" />
      </FormField>
      <FormField label="Municipio">
        <Input placeholder="Ciudad o Municipio" />
      </FormField>
    </form>
  );
};
