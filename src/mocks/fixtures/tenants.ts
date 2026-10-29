import { MOCK_TENANT_ID, MOCK_TENANT_NAME, MOCK_TENANT_SLUG } from './jugueteria/constants';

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
    id: MOCK_TENANT_ID,
    slug: MOCK_TENANT_SLUG,
    name: MOCK_TENANT_NAME,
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
