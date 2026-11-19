/** Reloj del navegador, aislado para poder usarlo en manejadores de eventos y temporizadores sin ensuciar el render. Solo para UX (cuentas atrás); el servidor decide la caducidad real. */
export const nowMs = (): number => Date.now();
