const dateFormat = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'America/Bogota' });

export interface RenewalNoticeInput {
  businessName: string;
  planName: string;
  periodEnd: Date;
  /** `true` si el periodo ya venció (está en gracia). */
  lapsed: boolean;
  graceEndsAt: Date;
  panelUrl: string;
}

/**
 * Correo de renovación del plan, compuesto por el servidor sin datos escritos por terceros. El enlace lleva al panel (el pago se
 * hace allí, en la pasarela alojada); el correo nunca trae un enlace de pago ni datos de cobro.
 */
export const composeRenewalNotice = (input: RenewalNoticeInput): { subject: string; text: string } => {
  const end = dateFormat.format(input.periodEnd);
  if (input.lapsed) {
    const until = dateFormat.format(input.graceEndsAt);
    return {
      subject: `Renueva tu plan ${input.planName} de SalePilot`,
      text: `El periodo de ${input.businessName} en el plan ${input.planName} venció el ${end}.\n\nSigues con acceso completo hasta el ${until}. Después tu cuenta pasará a solo lectura hasta que renueves.\n\nRenueva aquí: ${input.panelUrl}`,
    };
  }
  return {
    subject: `Tu plan ${input.planName} de SalePilot vence el ${end}`,
    text: `El periodo de ${input.businessName} en el plan ${input.planName} termina el ${end}.\n\nPara no interrumpir el servicio, renueva desde el panel: ${input.panelUrl}\n\nSi ya programaste la cancelación, ignora este correo.`,
  };
};
