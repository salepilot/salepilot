import type { FieldError } from '../../../shared/errors.js';
import { formatCop } from '../../../shared/money.js';
import type { RateLimitRule } from '../../../shared/rateLimit/rateLimiter.js';
import { includedTaxCop } from '../../../shared/tax.js';
import type {
  CartLine,
  CartProduct,
  CartView,
  CheckoutChanges,
  PaymentKind,
  ShopContext,
  ShopDeliveryOption,
} from './types.js';

/**
 * PROPUESTA (ajustable): límites del carrito y del borrador de checkout. Cambiar un valor es cambiar esta constante; ninguna
 * otra parte del código los repite. Registrado en `docs/backend/decisiones.md` (Sesión B12b).
 */
export const CART_LIMITS = {
  /** Un carrito vence tras estos días sin uso (deslizante: cada uso renueva el plazo). */
  cartTtlDays: 30,
  maxLines: 50,
  maxUnitsPerLine: 99,
  /** Un borrador de checkout vence tras estos minutos desde su último cambio. */
  checkoutTtlMinutes: 120,
  /** Reintentos cuando dos peticiones modifican el mismo carrito a la vez. */
  writeRetries: 4,
} as const;

/**
 * PROPUESTA (ajustable): crear carritos y borradores se limita por IP, con un solo contador compartido. Un comprador real
 * crea un carrito y un borrador; 60 por hora deja margen incluso detrás de una IP compartida.
 */
export const CART_CREATE_RATE_LIMIT: RateLimitRule = { scope: 'store-create', limit: 60, windowSeconds: 3600 };

/** PROPUESTA (ajustable): completar compras se limita por IP; deja margen a quienes compartan conexión. */
export const CHECKOUT_COMPLETE_RATE_LIMIT: RateLimitRule = { scope: 'store-complete', limit: 20, windowSeconds: 600 };

/** PROPUESTA (ajustable): largos máximos de los datos del comprador. */
export const CHECKOUT_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 120,
  emailMax: 254,
  addressLineMax: 200,
  cityMax: 100,
  departmentMax: 100,
  notesMax: 300,
} as const;

/** Nombre del método de pago que ve el comprador. Fijo en español: el negocio solo aporta las instrucciones. */
export const PAYMENT_METHOD_NAMES: Readonly<Record<PaymentKind, string>> = {
  hosted_redirect: 'Pago en línea',
  bank_transfer: 'Transferencia bancaria',
  cash_on_delivery: 'Pago contra entrega',
};

/** Ids estables de los métodos de pago. */
export const PAYMENT_METHOD_IDS: Readonly<Record<PaymentKind, string>> = {
  hosted_redirect: 'pay_pasarela',
  bank_transfer: 'pay_bank_transfer',
  cash_on_delivery: 'pay_cash_on_delivery',
};

// ---------------------------------------------------------------------------
// Carrito
// ---------------------------------------------------------------------------

/** El nombre de la línea incluye la variante cuando el producto tiene más de una. */
export const lineName = (product: CartProduct, variant: CartProduct['variants'][number]): string => {
  if (product.variants.length <= 1) return product.title;
  const label = variant.title.trim() || variant.options.join(' / ');
  return label ? `${product.title} (${label})` : product.title;
};

/** Tarifa de IVA del producto: 0 si está excluido. */
export const rateOf = (product: CartProduct): number => (product.tax.applies ? product.tax.ratePercentage : 0);

/** Existencias que se pueden comprar de una variante, o `null` si el producto no controla inventario. */
export const stockOf = (product: CartProduct, variant: CartProduct['variants'][number]): number | null =>
  product.trackInventory ? Math.max(0, variant.quantity) : null;

/** Lo que impide comprar una línea tal como está: lo usa `completeCheckout` para responder el 409 que corresponde. */
export type CartIssue =
  | { kind: 'unavailable'; productId: string }
  | { kind: 'price_changed'; productId: string; oldPriceCop: number; newPriceCop: number }
  | { kind: 'stock'; productId: string; available: number };

export interface CartEvaluation {
  /** Avisos estructurados, en el mismo orden que `warnings`. */
  issues: CartIssue[];
  lines: CartView['lines'];
  subtotalCop: number;
  taxAmountCop: number;
  totalCop: number;
  warnings: CartView['warnings'];
  /** Líneas que suman en los totales (disponibles). */
  countableLines: number;
}

/**
 * Valora un carrito con el catálogo de hoy: precio actual, impuesto por línea con la tarifa de cada producto y avisos.
 * - `price_changed`: el precio de la línea cambió desde que se agregó (se muestra y se cobra el actual).
 * - `unavailable`: el producto ya no se puede vender (borrador, archivado, sin impuesto o eliminado). La línea se muestra,
 *   pero no suma: `totalCop` es siempre la suma de `totalPriceCop`.
 * - `insufficient_stock`: hay menos unidades que las del carrito. No bloquea la lectura; bloquea completar (B12c).
 * `taxAmountCop` suma el IVA incluido de cada línea y `subtotalCop` = total − IVA incluido.
 */
export const evaluateCart = (lines: readonly CartLine[], products: ReadonlyMap<string, CartProduct>): CartEvaluation => {
  const warnings: CartView['warnings'] = [];
  const issues: CartIssue[] = [];
  let totalCop = 0;
  let taxAmountCop = 0;
  let countableLines = 0;

  const views = lines.map((line): CartView['lines'][number] => {
    const product = products.get(line.productId);
    const variant = product?.variants.find((candidate) => candidate.id === line.variantId);
    if (!product || !variant) {
      issues.push({ kind: 'unavailable', productId: line.productId });
      warnings.push({
        code: 'unavailable',
        message: `«${line.productName}» ya no está disponible. Quítalo del carrito para continuar.`,
      });
      return {
        itemId: line.itemId,
        productId: line.productId,
        variantId: line.variantId,
        productName: line.productName,
        productSlug: line.productSlug,
        ...(line.imageUrl ? { imageUrl: line.imageUrl } : {}),
        quantity: line.quantity,
        unitPriceCop: line.unitPriceCop,
        totalPriceCop: 0,
      };
    }

    const name = lineName(product, variant);
    const unitPriceCop = variant.priceCop;
    if (unitPriceCop !== line.unitPriceCop) {
      issues.push({ kind: 'price_changed', productId: product.id, oldPriceCop: line.unitPriceCop, newPriceCop: unitPriceCop });
      warnings.push({ code: 'price_changed', message: `El precio de «${name}» cambió. Ahora cuesta ${formatCop(unitPriceCop)}.` });
    }
    const available = stockOf(product, variant);
    if (available !== null && line.quantity > available) {
      issues.push({ kind: 'stock', productId: product.id, available });
      warnings.push({
        code: 'insufficient_stock',
        message: available === 0 ? `«${name}» está agotado.` : `Solo quedan ${available} unidades de «${name}».`,
      });
    }

    const lineTotal = unitPriceCop * line.quantity;
    totalCop += lineTotal;
    taxAmountCop += includedTaxCop(lineTotal, rateOf(product));
    countableLines += 1;
    const imageUrl = product.images[0]?.url;
    return {
      itemId: line.itemId,
      productId: line.productId,
      variantId: line.variantId,
      productName: name,
      productSlug: product.slug,
      ...(imageUrl ? { imageUrl } : {}),
      quantity: line.quantity,
      unitPriceCop,
      totalPriceCop: lineTotal,
    };
  });

  return { issues, lines: views, subtotalCop: totalCop - taxAmountCop, taxAmountCop, totalCop, warnings, countableLines };
};

// ---------------------------------------------------------------------------
// Reglas de compra y entrega
// ---------------------------------------------------------------------------

/** La compra mínima de la tienda si el subtotal con impuestos (sin envío) no la alcanza; `null` si se cumple o no hay mínimo. */
export const minimumOrderViolation = (rules: ShopContext['purchaseRules'], itemsTotalCop: number): number | null =>
  rules.minimumOrderCop !== null && itemsTotalCop < rules.minimumOrderCop ? rules.minimumOrderCop : null;

/** Envío gratis desde un subtotal con impuestos: el costo es 0 en todas las opciones. */
export const shippingCostOf = (
  option: ShopDeliveryOption,
  rules: ShopContext['purchaseRules'],
  itemsTotalCop: number,
): number => (rules.freeShippingFromCop !== null && itemsTotalCop >= rules.freeShippingFromCop ? 0 : option.costCop);

export const enabledDeliveryOptions = (shop: ShopContext): ShopDeliveryOption[] =>
  shop.deliveryOptions.filter((option) => option.isEnabled);

/** PROPUESTA (ajustable): aviso del pago en línea. No promete medios de pago: dependen de lo que el negocio active en su cuenta. */
export const HOSTED_PAYMENT_INSTRUCTIONS = 'Pagarás de forma segura en la página de la pasarela de pagos del negocio.';

/** Métodos de pago activos de la tienda, en el orden en que se ofrecen: primero el pago en línea. */
export const enabledPaymentKinds = (shop: ShopContext): PaymentKind[] => [
  ...(shop.hostedPayment ? (['hosted_redirect'] as const) : []),
  ...(shop.manualPayments.bankTransfer.isEnabled ? (['bank_transfer'] as const) : []),
  ...(shop.manualPayments.cashOnDelivery.isEnabled ? (['cash_on_delivery'] as const) : []),
];

/**
 * Instrucciones de pago que ve el comprador. En la transferencia: banco, cuenta, titular y el texto del negocio (que lo
 * aporta la gente: aquí no se inventa ninguno).
 */
export const paymentInstructions = (shop: ShopContext, kind: PaymentKind): string | null => {
  if (kind === 'hosted_redirect') return HOSTED_PAYMENT_INSTRUCTIONS;
  if (kind === 'bank_transfer') {
    const transfer = shop.manualPayments.bankTransfer;
    const lines = [
      `Banco: ${transfer.bankName.trim()}`,
      `Cuenta: ${transfer.accountNumber.trim()}`,
      `Titular: ${transfer.holderName.trim()}`,
    ];
    const extra = transfer.instructions.trim();
    return extra ? `${lines.join('\n')}\n\n${extra}` : lines.join('\n');
  }
  return shop.manualPayments.cashOnDelivery.instructions.trim() || null;
};

// ---------------------------------------------------------------------------
// Validación del borrador
// ---------------------------------------------------------------------------

const CONTROL_CHARACTERS = /\p{Cc}/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** E.164: `+`, código de país sin cero inicial y hasta 15 dígitos en total. */
const PHONE_E164 = /^\+[1-9]\d{7,14}$/;

export interface CheckoutInput {
  contact?: { fullName?: string | undefined; email?: string | undefined; phone?: string | undefined } | undefined;
  shippingAddress?:
    | { addressLine?: string | undefined; city?: string | undefined; department?: string | undefined; notes?: string | undefined }
    | undefined;
  deliveryOptionId?: string | undefined;
  paymentMethodKind?: string | undefined;
  acceptTerms?: boolean | undefined;
  acceptDataProcessing?: boolean | undefined;
  policiesVersion?: number | undefined;
}

const textProblem = (
  value: string,
  rule: { label: string; min?: number; max: number; allowEmpty?: boolean; multiline?: boolean },
): string | null => {
  const text = value.trim();
  if (text.length === 0) return rule.allowEmpty ? null : `Escribe ${rule.label}.`;
  if (text.length < (rule.min ?? 1)) return `Escribe ${rule.label}.`;
  if (text.length > rule.max) return `Usa como máximo ${rule.max} caracteres.`;
  if (!rule.multiline && CONTROL_CHARACTERS.test(text)) return 'Quita los caracteres especiales.';
  return null;
};

/**
 * Valida un PATCH del borrador contra la tienda: formato de cada dato, que la entrega y el pago estén activos y que la
 * versión de políticas sea un entero. Devuelve los cambios ya limpios (sin espacios sobrantes) y un error por campo.
 */
export const validateCheckoutInput = (
  input: CheckoutInput,
  shop: ShopContext,
): { changes: CheckoutChanges; problems: FieldError[] } => {
  const problems: FieldError[] = [];
  const changes: CheckoutChanges = {};
  const fail = (field: string, error: string | null): void => {
    if (error !== null) problems.push({ field, error });
  };

  if (input.contact) {
    const contact: NonNullable<CheckoutChanges['contact']> = {};
    const { fullName, email, phone } = input.contact;
    if (fullName !== undefined) {
      const error = textProblem(fullName, {
        label: 'tu nombre completo',
        min: CHECKOUT_LIMITS.fullNameMin,
        max: CHECKOUT_LIMITS.fullNameMax,
      });
      fail('contact.fullName', error);
      if (error === null) contact.fullName = fullName.trim();
    }
    if (email !== undefined) {
      const value = email.trim();
      if (value.length > CHECKOUT_LIMITS.emailMax || !EMAIL.test(value)) {
        fail('contact.email', 'Escribe un correo válido, por ejemplo nombre@ejemplo.co.');
      } else {
        contact.email = value;
      }
    }
    if (phone !== undefined) {
      const value = phone.trim();
      if (!PHONE_E164.test(value)) {
        fail('contact.phone', 'Escribe el teléfono con el código del país, por ejemplo +573001234567.');
      } else {
        contact.phone = value;
      }
    }
    if (Object.keys(contact).length > 0) changes.contact = contact;
  }

  if (input.shippingAddress) {
    const address: NonNullable<CheckoutChanges['shippingAddress']> = {};
    const { addressLine, city, department, notes } = input.shippingAddress;
    const fields = [
      ['addressLine', addressLine, { label: 'la dirección', max: CHECKOUT_LIMITS.addressLineMax }],
      ['city', city, { label: 'la ciudad', max: CHECKOUT_LIMITS.cityMax }],
      ['department', department, { label: 'el departamento', max: CHECKOUT_LIMITS.departmentMax }],
      ['notes', notes, { label: 'las indicaciones', max: CHECKOUT_LIMITS.notesMax, allowEmpty: true, multiline: true }],
    ] as const;
    for (const [key, value, rule] of fields) {
      if (value === undefined) continue;
      const error = textProblem(value, rule);
      fail(`shippingAddress.${key}`, error);
      if (error === null) address[key] = value.trim();
    }
    if (Object.keys(address).length > 0) changes.shippingAddress = address;
  }

  if (input.deliveryOptionId !== undefined) {
    if (enabledDeliveryOptions(shop).some((option) => option.id === input.deliveryOptionId)) {
      changes.deliveryOptionId = input.deliveryOptionId;
    } else {
      fail('deliveryOptionId', 'Elige una opción de entrega disponible.');
    }
  }

  if (input.paymentMethodKind !== undefined) {
    const kind = enabledPaymentKinds(shop).find((candidate) => candidate === input.paymentMethodKind);
    if (kind) {
      changes.paymentMethodKind = kind;
    } else {
      fail('paymentMethodKind', 'Elige un método de pago disponible.');
    }
  }

  if (input.acceptTerms !== undefined) changes.acceptTerms = input.acceptTerms;
  if (input.acceptDataProcessing !== undefined) changes.acceptDataProcessing = input.acceptDataProcessing;
  if (input.policiesVersion !== undefined) {
    if (Number.isInteger(input.policiesVersion) && input.policiesVersion >= 1) {
      changes.policiesVersion = input.policiesVersion;
    } else {
      fail('policiesVersion', 'La versión de las políticas no es válida.');
    }
  }

  return { changes, problems };
};
