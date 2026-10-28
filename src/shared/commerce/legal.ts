/**
 * Datos del vendedor y textos legales de la tienda.
 *
 * ATENCIÓN: los valores de EXAMPLE_SELLER son datos de ejemplo. Cada negocio debe reemplazarlos
 * desde "Mi tienda" (panel) y un asesor legal debe validar los textos antes de publicar.
 * Borrador de referencia: docs/legal/borrador-politicas.md
 */

export interface SellerLegalData {
  /** Mientras sea true, la tienda no puede publicarse (datos de ejemplo sin reemplazar). */
  isExample: boolean;
  legalName: string;
  tradeName: string;
  nit: string;
  address: string;
  city: string;
  department: string;
  phone: string;
  supportEmail: string;
  pqrEmail: string;
  supportHours: string;
  /** Días hábiles para responder una PQR (el negocio confirma el plazo con su asesor). */
  pqrResponseBusinessDays: number;
  /** Días hábiles de retracto contados desde la entrega (Ley 1480 de 2011, art. 47). */
  withdrawalBusinessDays: number;
  /** Plazo en que el negocio reembolsa tras aceptar un retracto o reversión. */
  refundBusinessDays: number;
  /** Días de garantía comercial adicional que ofrece el negocio (0 = solo la garantía legal). */
  extraWarrantyDays: number;
  /** Fecha de la última revisión legal (YYYY-MM-DD) o null si no se ha revisado. */
  legalReviewedDate: string | null;
}

export const EXAMPLE_SELLER: SellerLegalData = {
  isExample: true,
  legalName: 'Comercializadora Ejemplo S.A.S.',
  tradeName: 'Tienda Ejemplo',
  nit: '900.000.000-0',
  address: 'Calle 00 # 00-00, Local 0',
  city: 'Bogotá D.C.',
  department: 'Bogotá D.C.',
  phone: '+57 300 000 0000',
  supportEmail: 'soporte@ejemplo.com.co',
  pqrEmail: 'pqr@ejemplo.com.co',
  supportHours: 'Lunes a viernes de 8:00 a. m. a 6:00 p. m. (hora de Colombia)',
  pqrResponseBusinessDays: 15,
  withdrawalBusinessDays: 5,
  refundBusinessDays: 30,
  extraWarrantyDays: 0,
  legalReviewedDate: null,
};

export type LegalDocumentKey =
  | 'terms'
  | 'privacy'
  | 'shipping'
  | 'returns'
  | 'withdrawal'
  | 'paymentReversal'
  | 'warranty'
  | 'pqr';

export interface LegalDocument {
  key: LegalDocumentKey;
  title: string;
  paragraphs: string[];
}

/** Mensaje corto para el pie de la ficha y del carrito (sin prometer más de lo que dice la ley). */
export function buildTaxNotice(): string {
  return 'El precio mostrado es el valor total en pesos colombianos (COP) con impuestos incluidos.';
}

export function buildWithdrawalNotice(seller: SellerLegalData): string {
  return `Puedes ejercer el derecho de retracto dentro de los ${seller.withdrawalBusinessDays} días hábiles siguientes a la entrega del producto, salvo las excepciones legales. Consulta las condiciones completas en la política de retracto.`;
}

export function buildLegalDocuments(seller: SellerLegalData): LegalDocument[] {
  const who = `${seller.legalName} (NIT ${seller.nit}), con domicilio en ${seller.address}, ${seller.city}, ${seller.department}`;
  const contact = `Correo: ${seller.supportEmail}. Teléfono: ${seller.phone}. Horario: ${seller.supportHours}.`;

  return [
    {
      key: 'terms',
      title: 'Términos y condiciones',
      paragraphs: [
        `Esta tienda es operada por ${who}, en adelante "el Vendedor". Al comprar aceptas estos términos.`,
        'Los precios están expresados en pesos colombianos (COP) e incluyen impuestos. Antes de pagar verás el valor de los productos, el costo de envío y el total a pagar.',
        'La disponibilidad de los productos puede cambiar. Si un producto deja de estar disponible después de tu pedido, el Vendedor te lo informará y te ofrecerá cambiarlo o reembolsar el valor pagado.',
        'El contrato de compraventa se perfecciona cuando el Vendedor confirma tu pedido. La confirmación se envía al correo que registraste.',
        `Para consultas, peticiones, quejas o reclamos escribe a ${seller.pqrEmail}. ${contact}`,
        'Estos términos se rigen por las leyes de la República de Colombia, en especial la Ley 1480 de 2011 (Estatuto del Consumidor).',
      ],
    },
    {
      key: 'privacy',
      title: 'Aviso de privacidad y autorización de datos personales',
      paragraphs: [
        `El responsable del tratamiento de tus datos personales es ${who}. Contacto: ${seller.pqrEmail}.`,
        'Usamos tus datos (nombre, documento si aplica, correo, teléfono y dirección de entrega) para procesar tu pedido, coordinar la entrega, atender tus solicitudes y cumplir obligaciones legales.',
        'Como titular tienes derecho a conocer, actualizar, rectificar y suprimir tus datos, a pedir prueba de la autorización, a ser informado del uso que se les da y a presentar quejas ante la Superintendencia de Industria y Comercio (Ley 1581 de 2012).',
        'No vendemos tus datos. Solo los compartimos con quienes son necesarios para cumplir tu pedido, como la pasarela de pagos y la transportadora.',
        `Para ejercer tus derechos escribe a ${seller.pqrEmail}. Responderemos dentro de los plazos de la ley.`,
        'Al marcar la casilla de autorización en el pago confirmas que leíste este aviso. La casilla no viene marcada de antemano.',
      ],
    },
    {
      key: 'shipping',
      title: 'Política de envíos',
      paragraphs: [
        'El costo y el plazo estimado de entrega se muestran antes de pagar, según la ciudad de destino y el método de envío que elijas.',
        'El plazo empieza a contarse desde la confirmación del pago, o desde la confirmación del pedido si pagas contra entrega.',
        'Si no hay nadie para recibir el pedido, la transportadora puede intentar la entrega nuevamente o dejarlo en una oficina. El Vendedor te avisará.',
        'Revisa el paquete al recibirlo. Si llega dañado o incompleto, escríbenos el mismo día a ' + seller.supportEmail + '.',
      ],
    },
    {
      key: 'returns',
      title: 'Política de cambios y devoluciones',
      paragraphs: [
        'Puedes solicitar un cambio o devolución si el producto llegó defectuoso, es distinto al que pediste o no cumple lo ofrecido.',
        `Escribe a ${seller.supportEmail} con tu número de pedido y fotos del producto. El Vendedor responde y coordina la recogida o el envío de vuelta.`,
        'Para cambios por gusto o talla, el producto debe estar sin uso y con empaque original. Los costos de envío de estos cambios los asume quien lo solicita, salvo que el Vendedor indique otra cosa.',
      ],
    },
    {
      key: 'withdrawal',
      title: 'Derecho de retracto',
      paragraphs: [
        `En compras a distancia (internet, teléfono o similares) puedes retractarte dentro de los ${seller.withdrawalBusinessDays} días hábiles siguientes a la entrega del producto, sin tener que dar explicaciones (Ley 1480 de 2011, art. 47).`,
        `Para ejercerlo escribe a ${seller.supportEmail} indicando tu número de pedido. Debes devolver el producto en las mismas condiciones en que lo recibiste. Los costos de transporte y los demás que conlleve la devolución son de tu cargo.`,
        `Si el retracto procede, el Vendedor te devuelve el dinero dentro de los ${seller.refundBusinessDays} días calendario siguientes al ejercicio del derecho, por el mismo medio de pago, sin descuentos adicionales.`,
        'No aplica a los casos que la ley exceptúa, como bienes hechos a la medida o personalizados, bienes perecederos, contenidos digitales ya descargados, bienes de uso personal por higiene que hayan sido abiertos y servicios ya prestados, entre otros.',
      ],
    },
    {
      key: 'paymentReversal',
      title: 'Reversión del pago',
      paragraphs: [
        'Si pagaste con tarjeta u otro instrumento de pago electrónico, puedes pedir la reversión del pago cuando hubo fraude, la operación no fue solicitada, el producto no llegó, llegó distinto a lo pedido o llegó defectuoso (Ley 1480 de 2011, art. 51).',
        'Debes presentar la queja ante el Vendedor y notificar a la entidad financiera emisora de tu medio de pago dentro de los cinco (5) días hábiles siguientes a que tuviste conocimiento de la situación.',
        `También puedes escribirnos a ${seller.pqrEmail} y te ayudamos a resolverlo.`,
      ],
    },
    {
      key: 'warranty',
      title: 'Garantía',
      paragraphs: [
        'Todos los productos tienen la garantía legal que establece la Ley 1480 de 2011: el Vendedor responde por la calidad, idoneidad y seguridad del producto durante el tiempo que indique la ley o el fabricante.',
        seller.extraWarrantyDays > 0
          ? `Además, el Vendedor ofrece ${seller.extraWarrantyDays} días de garantía comercial adicional.`
          : 'El Vendedor no ofrece una garantía comercial adicional a la legal.',
        `Para hacer válida la garantía escribe a ${seller.supportEmail} con tu número de pedido, la descripción del problema y fotos. La garantía no cubre daños por mal uso.`,
      ],
    },
    {
      key: 'pqr',
      title: 'Peticiones, quejas y reclamos (PQR)',
      paragraphs: [
        `Puedes presentar una petición, queja o reclamo por escrito a ${seller.pqrEmail}, o por teléfono al ${seller.phone}. ${seller.supportHours}.`,
        `Respondemos dentro de los ${seller.pqrResponseBusinessDays} días hábiles siguientes a la recepción. Si necesitamos más tiempo te avisamos antes de que venza el plazo, con el motivo.`,
        'Si no estás conforme con la respuesta, puedes acudir a la Superintendencia de Industria y Comercio (SIC), autoridad que vigila la protección del consumidor.',
      ],
    },
  ];
}

/** Lista de campos que siguen con valores de ejemplo. Vacía = listo para publicar. */
export function getMissingLegalFields(seller: SellerLegalData): string[] {
  const missing: string[] = [];
  if (seller.isExample) missing.push('isExample');
  if (seller.legalReviewedDate === null) missing.push('legalReviewedDate');
  const required: Array<[keyof SellerLegalData, string]> = [
    ['legalName', seller.legalName],
    ['nit', seller.nit],
    ['address', seller.address],
    ['phone', seller.phone],
    ['supportEmail', seller.supportEmail],
    ['pqrEmail', seller.pqrEmail],
  ];
  for (const [key, value] of required) {
    if (value.trim() === '') missing.push(key);
  }
  return missing;
}
