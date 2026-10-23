import { Money, Product, ProductSummary } from './types';
import { StoreProductDetail, StoreProductSummary } from '../api/schema';

const formatCurrency = (amount: number): string => 
  new Intl.NumberFormat('es-CO', { 
    style: 'currency', 
    currency: 'COP', 
    maximumFractionDigits: 0 
  }).format(amount);

export const mapToMoney = (amount: number): Money => ({
  amount,
  currency: 'COP',
  formatted: formatCurrency(amount),
});

export const mapProductSummary = (dto: StoreProductSummary): ProductSummary => dto;

export const mapProductDetail = (dto: StoreProductDetail): Product => dto;
