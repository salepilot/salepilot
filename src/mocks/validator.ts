export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/** `present`: el campo debe venir con valor; `number`: debe ser numérico (0 es válido). */
type FieldRule = { name: string; kind: 'present' | 'number' };

const present = (...names: string[]): FieldRule[] => names.map((name) => ({ name, kind: 'present' }));
const numeric = (...names: string[]): FieldRule[] => names.map((name) => ({ name, kind: 'number' }));

/** Revisa los campos obligatorios de una respuesta mock sin asumir su forma. */
const validate = (data: unknown, label: string, rules: FieldRule[]): ValidationResult => {
  if (!data || typeof data !== 'object') return { valid: false, errors: [`${label} must be an object`] };
  const fields = new Map(Object.entries(data));
  const errors = rules
    .filter((rule) => (rule.kind === 'number' ? typeof fields.get(rule.name) !== 'number' : !fields.get(rule.name)))
    .map((rule) => `${label} ${rule.name} is required`);
  return { valid: errors.length === 0, errors };
};

export class MockOpenApiValidator {
  validateUser(data: unknown): ValidationResult {
    return validate(data, 'User', present('id', 'email', 'role'));
  }

  validateConversation(data: unknown): ValidationResult {
    return validate(data, 'Conversation', present('id', 'contactId', 'channel', 'status'));
  }

  validateMessage(data: unknown): ValidationResult {
    return validate(data, 'Message', present('id', 'conversationId', 'author'));
  }

  validateContact(data: unknown): ValidationResult {
    return validate(data, 'Contact', present('id', 'fullName', 'phone'));
  }

  validateOrder(data: unknown): ValidationResult {
    return validate(data, 'Order', [...present('id', 'orderNumber'), ...numeric('totalCop'), ...present('orderStatus', 'paymentStatus')]);
  }

  validateProduct(data: unknown): ValidationResult {
    return validate(data, 'Product', [...present('id', 'name', 'slug'), ...numeric('priceCop')]);
  }

  validateSubscription(data: unknown): ValidationResult {
    return validate(data, 'Subscription', present('plan', 'status', 'serverTime'));
  }

  validateEntitlements(data: unknown): ValidationResult {
    return validate(data, 'Entitlements', present('limits', 'features'));
  }

  validateBotConfig(data: unknown): ValidationResult {
    return validate(data, 'BotConfig', present('welcomeMessage'));
  }

  validateTeamMember(data: unknown): ValidationResult {
    return validate(data, 'TeamMember', present('id', 'fullName', 'email', 'role'));
  }

  validateChannel(data: unknown): ValidationResult {
    return validate(data, 'Channel', present('id', 'type', 'status'));
  }

  validateIntegration(data: unknown): ValidationResult {
    return validate(data, 'Integration', present('id', 'provider', 'status'));
  }

  validatePlan(data: unknown): ValidationResult {
    return validate(data, 'Plan', [...present('id', 'name'), ...numeric('priceCopMonth')]);
  }
}

export const mockValidator = new MockOpenApiValidator();
