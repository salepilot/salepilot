/**
 * Datos de contacto del Responsable del tratamiento que se publican en los términos y la política de
 * privacidad de la app (art. 2.2.2.25.3.1 del Decreto 1074 de 2015). Son los valores por defecto de
 * `VITE_LEGAL_ADDRESS` y `VITE_LEGAL_PHONE`: se cambian por entorno, sin tocar el texto legal.
 * TypeScript plano, sin `import.meta`, para poder usarlo también en pruebas.
 */
export const LEGAL_CONTACT_DEFAULTS = {
  address: 'Calle 89C No 20-36',
  phone: '+573134399464',
} as const;
