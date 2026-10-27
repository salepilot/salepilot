export interface TenantFixture {
  id: string;
  slug: string;
  name: string;
  customDomain?: string;
  storeStatus: 'draft' | 'published' | 'suspended';
  currency: string;
  country: string;
}

export const tenantsFixture: TenantFixture[] = [
  {
    id: 'tenant_1',
    slug: 'modas-medellin',
    name: 'Modas Medellín S.A.S.',
    storeStatus: 'published',
    currency: 'COP',
    country: 'CO',
  },
  {
    id: 'tenant_2',
    slug: 'café-bogota',
    name: 'Café de Bogotá & Co.',
    storeStatus: 'draft',
    currency: 'COP',
    country: 'CO',
  },
];
