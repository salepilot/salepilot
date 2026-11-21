import React from 'react';
import { AlertBanner, type AlertBannerVariant } from './AlertBanner';

export interface FormAlertProps {
  /** Mensaje corto del aviso (error del servidor, confirmación o nota de estado del formulario). */
  message: string;
  /** `danger` por defecto: un error de envío. `success` e `info` se anuncian con cortesía. */
  variant?: AlertBannerVariant;
  /** Id para `aria-describedby` de los campos o del código de verificación. */
  id?: string;
  /** Acción de recuperación bajo el mensaje (por ejemplo, «Pedir un enlace nuevo»). */
  children?: React.ReactNode;
  className?: string;
}

/**
 * Aviso de un formulario: variante compacta de `AlertBanner` (icono, `role` según severidad y un solo
 * tamaño de texto). Sustituye a los avisos de error armados a mano en las pantallas de acceso y de cuenta.
 */
export const FormAlert: React.FC<FormAlertProps> = ({ message, variant = 'danger', id, children, className = '' }) => (
  <AlertBanner compact variant={variant} title={message} {...(id ? { id } : {})} className={className}>
    {children}
  </AlertBanner>
);
