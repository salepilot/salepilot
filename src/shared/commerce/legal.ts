/**
 * Datos del vendedor y textos legales de la TIENDA (negocio ↔ su cliente final, B2C).
 * NO son los términos de la app SaaS (SalePilot ↔ negocio): esos viven en `legalDocs` (i18n) y en
 * `app/pages/LegalDocumentPage.tsx`. Ver docs/legal/README.md.
 *
 * ATENCIÓN: los valores de EXAMPLE_SELLER son datos de ejemplo. Cada negocio debe reemplazarlos
 * desde "Mi tienda" (panel) y un asesor legal debe validar los textos antes de publicar.
 * Borrador de referencia: docs/legal/borrador-politicas.md
 */

export type TaxRegime = 'no_responsible_iva' | 'responsible_iva' | 'simple_regime';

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
  /** Régimen tributario según el RUT del vendedor (Estatuto Tributario Col.) */
  taxRegime?: TaxRegime;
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
  /** Países a los que vende (ISO 3166-1 alfa-2). Vacío o ausente = solo Colombia. */
  sellingCountries?: string[];
  /** MX: Aviso de Privacidad Integral. */
  privacyNoticeUrl?: string;
  /** PE: Libro de Reclamaciones Virtual. */
  complaintsBookUrl?: string;
  /** AR: Botón de Arrepentimiento. */
  withdrawalButtonUrl?: string;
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
  taxRegime: 'no_responsible_iva',
  pqrResponseBusinessDays: 15,
  withdrawalBusinessDays: 5,
  // Ley 2439 de 2024: máximo 15 días calendario desde el retracto.
  refundBusinessDays: 15,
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

/** Mensaje corto para el pie de la ficha y del carrito adaptado al régimen tributario del vendedor según su RUT. */
export function buildTaxNotice(seller?: SellerLegalData): string {
  if (seller?.taxRegime === 'no_responsible_iva') {
    return 'El precio mostrado es el valor total a pagar en pesos colombianos (COP). Vendedor no responsable de IVA (Régimen Simplificado - Art. 437 E.T.).';
  }
  if (seller?.taxRegime === 'responsible_iva') {
    return 'El precio mostrado es el valor total en pesos colombianos (COP) con IVA (19%) e impuestos aplicables incluidos.';
  }
  if (seller?.taxRegime === 'simple_regime') {
    return 'El precio mostrado es el valor total a pagar en pesos colombianos (COP) bajo el Régimen Simple de Tributación (RST).';
  }
  return 'El precio mostrado es el valor total en pesos colombianos (COP) con impuestos incluidos.';
}

export function buildWithdrawalNotice(seller: SellerLegalData): string {
  return `Puedes ejercer el derecho de retracto dentro de los ${seller.withdrawalBusinessDays} días hábiles siguientes a la entrega del producto, salvo las excepciones legales. Consulta las condiciones completas en la política de retracto.`;
}

export function buildLegalDocuments(seller: SellerLegalData): LegalDocument[] {
  const location = [seller.address, seller.city, seller.department, 'Colombia']
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(', ');
  const who = `${seller.legalName} (NIT ${seller.nit}), con domicilio legal en ${location}`;
  const contact = `Correo electrónico de atención: ${seller.supportEmail}. Teléfono: ${seller.phone}. Horario de atención: ${seller.supportHours}.`;

  const taxParagraph =
    seller.taxRegime === 'no_responsible_iva'
      ? 'El Vendedor es una Persona Natural / Comercio No Responsable de IVA (Régimen Simplificado - Art. 437 Parágrafo 3 del Estatuto Tributario). Por esta razón, las ventas no generan cobro o discriminación de IVA y los precios exhibidos reflejan el valor total a pagar.'
      : seller.taxRegime === 'responsible_iva'
      ? 'El Vendedor es Responsable de IVA (Régimen Común / Persona Jurídica u obligada conforme al RUT), por lo cual los precios expresados en pesos colombianos (COP) incluyen el Impuesto sobre las Ventas (IVA 19%) e impuestos aplicables, emitiendo la factura electrónica correspondiente.'
      : 'El Vendedor está acogido al Régimen Simple de Tributación (RST), por lo cual los precios expresados en pesos colombianos (COP) corresponden al valor total acordado incluyendo las obligaciones tributarias derivadas de su RUT.';

  const invoicingParagraph =
    seller.taxRegime === 'responsible_iva'
      ? 'Facturación Electrónica: De conformidad con los artículos 615 y 616-1 del Estatuto Tributario y la Resolución DIAN 000165 de 2023, el Vendedor como Responsable de IVA expedirá y enviará al correo electrónico del comprador la respectiva Factura Electrónica de Venta con Validación Previa de la DIAN (archivo contenedor electrónico en XML y representación gráfica en PDF con CUFE y código QR).'
      : seller.taxRegime === 'simple_regime'
      ? 'Facturación Electrónica: En virtud del artículo 915 del Estatuto Tributario, el Vendedor inscrito en el Régimen Simple de Tributación (RST) expedirá la respectiva Factura Electrónica de Venta con Validación Previa de la DIAN por cada transacción realizada a través de la tienda, remitiéndola al correo electrónico del comprador.'
      : 'Soporte de Compra y No Obligación de Facturar: El Vendedor es una Persona Natural No Responsable de IVA (Art. 437 Par. 3 del Estatuto Tributario). Conforme al artículo 616-2 del Estatuto Tributario y el artículo 1.6.1.4.3 del Decreto 1625 de 2016, no está obligado a expedir factura de venta ni factura electrónica. El soporte de la compraventa corresponde a la confirmación electrónica de compra y comprobante de pago emitido por la tienda virtual, respaldado por el RUT del Vendedor.';

  return [
    {
      key: 'terms',
      title: 'Términos y condiciones de compra en la tienda',
      paragraphs: [
        `Esta tienda virtual es operada por ${who}, en adelante "el Vendedor". Al realizar un pedido o compra en este portal, el consumidor acepta formalmente los presentes Términos y Condiciones.`,
        taxParagraph,
        invoicingParagraph,
        'La oferta de productos está sujeta a disponibilidad de inventario. En caso de agotarse la existencia de un artículo con posterioridad a la confirmación de la orden, el Vendedor notificarán de inmediato al comprador para gestionar el cambio por un producto equivalente o la devolución total de los dineros pagados.',
        'El contrato de compraventa a distancia se perfecciona en el momento en que el Vendedor emite la confirmación de la orden y la notificación del pago exitoso al correo electrónico suministrado por el consumidor.',
        `Para cualquier inquietud, solicitud o trámite posventa, el consumidor podrá contactar al Vendedor a través del canal de PQR: ${seller.pqrEmail}. ${contact}`,
        'Estos términos se rigen por la legislación de la República de Colombia, especialmente por la Ley 1480 de 2011 (Estatuto del Consumidor), la Ley 527 de 1999 (Comercio Electrónico) y demás normas concordantes.',
      ],
    },
    {
      key: 'privacy',
      title: 'Aviso de privacidad y política de tratamiento de datos (Habeas Data)',
      paragraphs: [
        `El Responsable del Tratamiento de los datos personales suministrados en esta tienda es ${who}. Canal especializado de datos: ${seller.pqrEmail}.`,
        'Sus datos personales (nombre, documento de identidad, correo electrónico, teléfono y dirección de entrega) son recolectados y tratados para: procesar la orden de compra, coordinar el despacho con la empresa transportadora, emitir la factura correspondiente, atender solicitudes posventa y cumplir obligaciones contables y tributarias.',
        'En virtud de la Ley 1581 de 2012 y el Decreto 1377 de 2013, como titular de los datos usted tiene derecho a: conocer, actualizar, rectificar y solicitar la supresión de sus datos; revocar la autorización otorgada; solicitar prueba de la autorización; e interponer quejas ante la Superintendencia de Industria y Comercio (SIC).',
        'El Vendedor no comercializa ni cede sus datos personales a terceros. Únicamente se comparten con los encargados indispensables para la ejecución del pedido (como la pasarela de pagos y la compañía de transportes).',
        `Para ejercer sus derechos de Habeas Data, dirija su solicitud por escrito al correo ${seller.pqrEmail}. Su requerimiento será tramitado dentro de los plazos legales (10 días hábiles para consultas y 15 días hábiles para reclamos).`,
        'La casilla de autorización de datos en el proceso de pago no viene marcada de forma predeterminada, garantizando una manifestación de voluntad libre, previa, expresa e informada.',
      ],
    },
    {
      key: 'shipping',
      title: 'Política de envíos y entregas',
      paragraphs: [
        'El valor del flete y los tiempos estimados de entrega se calculan e informan antes de la confirmación del pago, de acuerdo con la ciudad o municipio de destino y la modalidad de entrega seleccionada.',
        'El plazo de entrega comienza a contarse a partir del primer día hábil siguiente a la confirmación del pago por parte de la entidad financiera o pasarela de pagos.',
        'Los despachos se efectúan mediante empresas de mensajería especializada legalmente constituidas en Colombia. En caso de no hallarse una persona responsable para recibir en la dirección indicada, la transportadora realizará hasta dos (2) intentos adicionales de entrega.',
        `Se recomienda verificar el estado de la caja o paquete al momento de la recepción. Si el paquete presenta signos de ruptura o alteración, debe anotarse la observación en la guía de la transportadora y comunicarse inmediatamente al correo ${seller.supportEmail}.`,
      ],
    },
    {
      key: 'returns',
      title: 'Política de cambios y devoluciones',
      paragraphs: [
        'El consumidor podrá solicitar el cambio o devolución de un producto cuando presente defectos de fabricación, cuando no corresponda a lo solicitado o cuando la información entregada en la tienda virtual no corresponda a las características reales del producto.',
        `Para tramitar un cambio, el comprador debe escribir dentro de los plazos legales al correo ${seller.supportEmail} indicando el número de orden y anexando fotografías o evidencia del estado del producto.`,
        'Para cambios por preferencia personal, talla o color, el artículo debe encontrarse sin uso, con sus etiquetas originales intactas y en su empaque original. Salvo acuerdo en contrario con el Vendedor, los costos de transporte asociados al cambio por preferencia serán asumidos por el comprador.',
      ],
    },
    {
      key: 'withdrawal',
      title: 'Derecho de retracto (Ley 1480 de 2011, art. 47 y Ley 2439 de 2024)',
      paragraphs: [
        `De conformidad con el artículo 47 de la Ley 1480 de 2011 y la Ley 2439 de 2024, en las compras a distancia realizadas a través de este canal de e-commerce, el consumidor podrá ejercer el derecho de retracto dentro de los ${seller.withdrawalBusinessDays} días hábiles siguientes a la entrega del producto (o a la celebración del contrato, si se trata de un servicio), salvo las excepciones previstas en la ley que se indican más abajo.`,
        `Para ejercer el retracto, el consumidor deberá notificarlo formalmente al correo ${seller.supportEmail} expresando su voluntad de retractarse e indicando el número de orden. El consumidor deberá devolver el producto al Vendedor por los mismos medios y en las mismas condiciones en que lo recibió, asumiendo los costos de transporte que dicho retorno conlleve.`,
        `Una vez devuelto el producto en debidas condiciones, el Vendedor procederá al reembolso total del dinero pagado por el consumidor dentro de un plazo máximo de ${seller.refundBusinessDays} días calendario, contados desde el ejercicio del retracto y el cumplimiento de las obligaciones del consumidor, mediante el mismo medio de pago utilizado o transferencia bancaria acordada.`,
        'De acuerdo con la ley, el derecho de retracto no aplica a: bienes confeccionados conforme a las especificaciones del consumidor o claramente personalizados; bienes que por su naturaleza puedan deteriorarse o caducar con rapidez; bienes de uso personal o de higiene que hayan sido desprecintados tras la entrega; contenidos digitales descargados o ejecutados con el consentimiento previo y expreso del consumidor; y servicios cuya prestación haya comenzado con su consentimiento. Estas excepciones solo se aplican al producto o servicio al que correspondan, y la tienda las informa en su ficha antes del pago; fuera de esos casos, el retracto siempre procede y no puede negarse por una cláusula contractual.',
      ],
    },
    {
      key: 'paymentReversal',
      title: 'Reversión del pago (Ley 1480 de 2011, art. 51 y Decreto 587 de 2016)',
      paragraphs: [
        'Cuando las compras se realicen mediante tarjetas de crédito, débito o cualquier otro instrumento de pago electrónico, el consumidor podrá solicitar la reversión del pago en los siguientes eventos: 1) Cuando sea objeto de fraude; 2) Cuando corresponda a una operación no solicitada; 3) Cuando el producto adquirido no sea recibido; 4) Cuando el producto entregado no corresponda a lo solicitado o sea defectuoso.',
        'Para que proceda la reversión, el consumidor deberá presentar la queja ante el Vendedor y notificar a la entidad emisora del instrumento de pago electrónico dentro de los cinco (5) días hábiles siguientes a la fecha en que tuvo noticia del evento fraudulento o no solicitado, o en que debió recibir el producto.',
        `La solicitud ante el Vendedor debe dirigirse al correo ${seller.pqrEmail} indicando las causales de la reversión, el valor objeto de reclamo y la identificación de la cuenta o tarjeta utilizada.`,
      ],
    },
    {
      key: 'warranty',
      title: 'Garantía legal (Ley 1480 de 2011, arts. 7 al 16)',
      paragraphs: [
        'Todos los productos vendidos en esta tienda cuentan con la Garantía Legal obligatoria prevista en los artículos 7 y siguientes del Estatuto del Consumidor, la cual responde por la idoneidad, calidad, funcionamiento y seguridad de los bienes.',
        seller.extraWarrantyDays > 0
          ? `Adicionalmente a la garantía legal obligatoria, el Vendedor otorga una garantía comercial suplementaria de ${seller.extraWarrantyDays} días.`
          : 'El Vendedor ofrece la garantía legal correspondiente al término legal o al indicado por el fabricante del producto.',
        `Para hacer efectiva la garantía, el cliente debe escribir a ${seller.supportEmail} describiendo el inconveniente y adjuntando el comprobante de compra o número de pedido. La garantía no cubre los daños ocasionados por mal uso, negligencia o intervención no autorizada del producto.`,
      ],
    },
    {
      key: 'pqr',
      title: 'Peticiones, quejas y reclamos (PQR) y autoridad de vigilancia',
      paragraphs: [
        `El comprador puede radicar sus peticiones, quejas o reclamos (PQR) comunicándose al correo ${seller.pqrEmail} o a la línea telefónica ${seller.phone} en el horario: ${seller.supportHours}.`,
        `El Vendedor emitirá respuesta formal a la PQR dentro de un término máximo de ${seller.pqrResponseBusinessDays} días hábiles contados a partir del día siguiente a la recepción de la solicitud.`,
        'En caso de no obtener respuesta dentro del término legal o de no estar conforme con la solución ofrecida, el consumidor tiene derecho a acudir ante la Superintendencia de Industria y Comercio (SIC), autoridad de protección al consumidor en Colombia, a través de su sitio web oficial www.sic.gov.co.',
      ],
    },
  ];
}

/** Países con matriz normativa validada. Un país fuera de esta lista no se acepta como mercado. */
export const SUPPORTED_SALES_COUNTRIES = ['CO', 'MX', 'CL', 'PE', 'AR', 'EC'] as const;
export type SalesCountry = (typeof SUPPORTED_SALES_COUNTRIES)[number];

export const isSalesCountry = (value: string): value is SalesCountry =>
  SUPPORTED_SALES_COUNTRIES.some((country) => country === value);

/**
 * Elementos visibles que la ley de cada país exige en la tienda, además de los datos base.
 * Colombia usa el enlace fijo a la SIC (`CONSUMER_AUTHORITY_URL`), por eso no pide campo.
 * PROPUESTA (ajustable): borrador de criterio, sujeto a revisión legal humana.
 */
export const COUNTRY_REQUIRED_LINKS: Record<SalesCountry, ReadonlyArray<keyof SellerLegalData>> = {
  CO: [],
  MX: ['privacyNoticeUrl'],
  CL: [],
  PE: ['complaintsBookUrl'],
  AR: ['withdrawalButtonUrl'],
  EC: [],
};

/** Campos base que todo vendedor debe tener completos. Vacía = datos base listos. */
function getMissingBaseFields(seller: SellerLegalData): string[] {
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

/** Lo que falta para poder aceptar clientes de un país: datos base + elementos propios del país. */
export function getMissingFieldsForCountry(seller: SellerLegalData, country: SalesCountry): string[] {
  const missing = getMissingBaseFields(seller);
  for (const key of COUNTRY_REQUIRED_LINKS[country]) {
    const value = seller[key];
    if (typeof value !== 'string' || value.trim() === '') missing.push(key);
  }
  return missing;
}

/** Países en los que el negocio declara vender; si no declara ninguno, solo su sede (Colombia). */
export function getDeclaredSalesCountries(seller: SellerLegalData): string[] {
  return seller.sellingCountries && seller.sellingCountries.length > 0 ? seller.sellingCountries : ['CO'];
}

export interface CountryAcceptance {
  /** Países listos: pueden recibir clientes. */
  accepted: SalesCountry[];
  /** País declarado → qué falta; incluye los países sin matriz normativa (`unsupported_country`). */
  blocked: Record<string, string[]>;
}

/** Solo se aceptan clientes de países con matriz validada y sin campos legales pendientes. */
export function getCountryAcceptance(seller: SellerLegalData): CountryAcceptance {
  const accepted: SalesCountry[] = [];
  const blocked: Record<string, string[]> = {};
  for (const country of getDeclaredSalesCountries(seller)) {
    if (!isSalesCountry(country)) {
      blocked[country] = ['unsupported_country'];
      continue;
    }
    const missing = getMissingFieldsForCountry(seller, country);
    if (missing.length === 0) accepted.push(country);
    else blocked[country] = missing;
  }
  return { accepted, blocked };
}

/** Lista de campos pendientes en todos los países declarados. Vacía = listo para publicar. */
export function getMissingLegalFields(seller: SellerLegalData): string[] {
  const { blocked } = getCountryAcceptance(seller);
  return Array.from(new Set(Object.values(blocked).flat()));
}
