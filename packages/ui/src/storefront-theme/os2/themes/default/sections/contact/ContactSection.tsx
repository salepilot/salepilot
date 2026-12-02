import React from 'react';
import { ContactBlock } from '../../../../../../commerce/organisms/ContactBlock';
import { STORE_CONTACT_ANCHOR } from '../../../../renderer/anchors';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Datos de contacto del negocio, tomados de «Mi tienda → Datos legales»; nunca se inventan. */
export const ContactSection: React.FC<SectionComponentProps> = ({ context }) => {
  const contact = context.contact;
  if (!contact) return null;

  return (
    <ContactBlock
      id={STORE_CONTACT_ANCHOR}
      phone={contact.phone}
      email={contact.email}
      address={contact.address}
    />
  );
};
