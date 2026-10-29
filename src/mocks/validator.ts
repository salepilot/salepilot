// @ts-nocheck
import type {
  User,
  Conversation,
  Message,
  Contact,
  Order,
  BotConfigSchema,
  Channel,
  Integration,
  TeamMember,
  Plan,
  SubscriptionSchema,
  Entitlements,
  StoreProductDetail,
} from '@/shared/api';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export class MockOpenApiValidator {
  validateUser(data: unknown): ValidationResult {
    const errors: string[] = [];
    const u = data as User;
    if (!u || typeof u !== 'object') return { valid: false, errors: ['User must be an object'] };
    if (!u.id) errors.push('User id is required');
    if (!u.email) errors.push('User email is required');
    if (!u.role) errors.push('User role is required');
    return { valid: errors.length === 0, errors };
  }

  validateConversation(data: unknown): ValidationResult {
    const errors: string[] = [];
    const c = data as Conversation;
    if (!c || typeof c !== 'object') return { valid: false, errors: ['Conversation must be an object'] };
    if (!c.id) errors.push('Conversation id is required');
    if (!c.contactId) errors.push('Conversation contactId is required');
    if (!c.channel) errors.push('Conversation channel is required');
    if (!c.status) errors.push('Conversation status is required');
    return { valid: errors.length === 0, errors };
  }

  validateMessage(data: unknown): ValidationResult {
    const errors: string[] = [];
    const m = data as Message;
    if (!m || typeof m !== 'object') return { valid: false, errors: ['Message must be an object'] };
    if (!m.id) errors.push('Message id is required');
    if (!m.conversationId) errors.push('Message conversationId is required');
    if (!m.author) errors.push('Message author is required');
    return { valid: errors.length === 0, errors };
  }

  validateContact(data: unknown): ValidationResult {
    const errors: string[] = [];
    const c = data as Contact;
    if (!c || typeof c !== 'object') return { valid: false, errors: ['Contact must be an object'] };
    if (!c.id) errors.push('Contact id is required');
    if (!c.fullName) errors.push('Contact fullName is required');
    if (!c.phone) errors.push('Contact phone is required');
    return { valid: errors.length === 0, errors };
  }

  validateOrder(data: unknown): ValidationResult {
    const errors: string[] = [];
    const o = data as Order;
    if (!o || typeof o !== 'object') return { valid: false, errors: ['Order must be an object'] };
    if (!o.id) errors.push('Order id is required');
    if (!o.orderNumber) errors.push('Order orderNumber is required');
    if (typeof o.totalCop !== 'number') errors.push('Order totalCop is required');
    if (!o.orderStatus) errors.push('Order orderStatus is required');
    if (!o.paymentStatus) errors.push('Order paymentStatus is required');
    return { valid: errors.length === 0, errors };
  }

  validateProduct(data: unknown): ValidationResult {
    const errors: string[] = [];
    const p = data as StoreProductDetail;
    if (!p || typeof p !== 'object') return { valid: false, errors: ['Product must be an object'] };
    if (!p.id) errors.push('Product id is required');
    if (!p.name) errors.push('Product name is required');
    if (!p.slug) errors.push('Product slug is required');
    if (typeof p.priceCop !== 'number') errors.push('Product priceCop is required');
    return { valid: errors.length === 0, errors };
  }

  validateSubscription(data: unknown): ValidationResult {
    const errors: string[] = [];
    const s = data as SubscriptionSchema;
    if (!s || typeof s !== 'object') return { valid: false, errors: ['Subscription must be an object'] };
    if (!s.plan) errors.push('Subscription plan is required');
    if (!s.status) errors.push('Subscription status is required');
    if (!s.serverTime) errors.push('Subscription serverTime is required');
    return { valid: errors.length === 0, errors };
  }

  validateEntitlements(data: unknown): ValidationResult {
    const errors: string[] = [];
    const e = data as Entitlements;
    if (!e || typeof e !== 'object') return { valid: false, errors: ['Entitlements must be an object'] };
    if (!e.limits) errors.push('Entitlements limits is required');
    if (!e.features) errors.push('Entitlements features is required');
    return { valid: errors.length === 0, errors };
  }

  validateBotConfig(data: unknown): ValidationResult {
    const errors: string[] = [];
    const b = data as BotConfigSchema;
    if (!b || typeof b !== 'object') return { valid: false, errors: ['BotConfig must be an object'] };
    if (!b.welcomeMessage) errors.push('BotConfig welcomeMessage is required');
    return { valid: errors.length === 0, errors };
  }

  validateTeamMember(data: unknown): ValidationResult {
    const errors: string[] = [];
    const t = data as TeamMember;
    if (!t || typeof t !== 'object') return { valid: false, errors: ['TeamMember must be an object'] };
    if (!t.id) errors.push('TeamMember id is required');
    if (!t.fullName) errors.push('TeamMember fullName is required');
    if (!t.email) errors.push('TeamMember email is required');
    if (!t.role) errors.push('TeamMember role is required');
    return { valid: errors.length === 0, errors };
  }

  validateChannel(data: unknown): ValidationResult {
    const errors: string[] = [];
    const c = data as Channel;
    if (!c || typeof c !== 'object') return { valid: false, errors: ['Channel must be an object'] };
    if (!c.id) errors.push('Channel id is required');
    if (!c.type) errors.push('Channel type is required');
    if (!c.status) errors.push('Channel status is required');
    return { valid: errors.length === 0, errors };
  }

  validateIntegration(data: unknown): ValidationResult {
    const errors: string[] = [];
    const i = data as Integration;
    if (!i || typeof i !== 'object') return { valid: false, errors: ['Integration must be an object'] };
    if (!i.id) errors.push('Integration id is required');
    if (!i.provider) errors.push('Integration provider is required');
    if (!i.status) errors.push('Integration status is required');
    return { valid: errors.length === 0, errors };
  }

  validatePlan(data: unknown): ValidationResult {
    const errors: string[] = [];
    const p = data as Plan;
    if (!p || typeof p !== 'object') return { valid: false, errors: ['Plan must be an object'] };
    if (!p.id) errors.push('Plan id is required');
    if (!p.name) errors.push('Plan name is required');
    if (typeof p.priceCopMonth !== 'number') errors.push('Plan priceCopMonth is required');
    return { valid: errors.length === 0, errors };
  }
}

export const mockValidator = new MockOpenApiValidator();
