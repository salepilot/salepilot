import { describe, expect, it } from 'vitest';
import { isMoneyAmount, moneyToInput, parseMoneyInput } from '../money';
import { moneyAmountSchema, moneyInputSchema, optionalMoneyInputSchema } from '../moneySchema';
import { catalogProductInputSchema } from '../catalog.schemas';

describe('dinero con hasta dos decimales', () => {
  it('parseMoneyInput acepta coma o punto y rechaza más de 2 decimales, signos y miles', () => {
    expect(parseMoneyInput('28900')).toBe(28900);
    expect(parseMoneyInput('28900,5')).toBe(28900.5);
    expect(parseMoneyInput(' 28900.50 ')).toBe(28900.5);
    expect(parseMoneyInput('28900,555')).toBeNull();
    expect(parseMoneyInput('-5')).toBeNull();
    expect(parseMoneyInput('28.900,50')).toBeNull();
    expect(parseMoneyInput('')).toBeNull();
  });

  it('moneyToInput es el inverso editable', () => {
    expect(moneyToInput(28900)).toBe('28900');
    expect(moneyToInput(28900.5)).toBe('28900,5');
  });

  it('moneyAmountSchema valida número finito, no negativo y con 2 decimales', () => {
    expect(moneyAmountSchema.safeParse(28900.5).success).toBe(true);
    expect(moneyAmountSchema.safeParse(0).success).toBe(true);
    expect(moneyAmountSchema.safeParse(0.001).success).toBe(false);
    expect(moneyAmountSchema.safeParse(-1).success).toBe(false);
    expect(moneyAmountSchema.safeParse(Number.POSITIVE_INFINITY).success).toBe(false);
    const issue = moneyAmountSchema.safeParse(1.234);
    expect(!issue.success && issue.error.issues[0]?.message).toContain('hasta 2 decimales');
    expect(isMoneyAmount(0.1 + 0.2)).toBe(true);
  });

  it('los esquemas de texto convierten y el opcional admite vacío', () => {
    expect(moneyInputSchema.parse('12,5')).toBe(12.5);
    expect(moneyInputSchema.safeParse('abc').success).toBe(false);
    expect(optionalMoneyInputSchema.parse('')).toBeNull();
    expect(optionalMoneyInputSchema.parse('3.25')).toBe(3.25);
    expect(optionalMoneyInputSchema.safeParse('3.255').success).toBe(false);
  });

  it('el esquema del producto acepta precios con decimales y rechaza 3 decimales o stock fraccionario', () => {
    const variant = { title: 'Única', sku: '', priceCop: 28900.5, compareAtPriceCop: 30000, quantity: 3, options: [] };
    const base = {
      title: 'Camiseta',
      slug: 'camiseta',
      descriptionHtml: '',
      status: 'draft' as const,
      categoryId: null,
      collectionIds: [],
      tags: [],
      images: [],
      seoTitle: '',
      seoDescription: '',
      optionNames: [],
      trackInventory: true,
      variants: [variant],
    };
    expect(catalogProductInputSchema.safeParse(base).success).toBe(true);
    expect(catalogProductInputSchema.safeParse({ ...base, variants: [{ ...variant, priceCop: 28900.123 }] }).success).toBe(false);
    expect(catalogProductInputSchema.safeParse({ ...base, variants: [{ ...variant, quantity: 1.5 }] }).success).toBe(false);
  });
});
