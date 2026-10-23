export interface Tenant {
  id: string;
  name: string;
  nit: string;
  subdomain: string;
  customDomain?: string;
  city: string;
  currency: string;
  timezone: string;
  phone: string;
  email: string;
  address: string;
}

export const mockTenants: Tenant[] = [
  {
    id: 'tenant-1',
    name: 'Modas Medellín S.A.S.',
    nit: '901.234.567-8',
    subdomain: 'modasmedellin',
    city: 'Medellín',
    currency: 'COP',
    timezone: 'America/Bogota',
    phone: '+57 300 234 5678',
    email: 'contacto@modasmedellin.co',
    address: 'Carrera 43A # 1Sur-188, El Poblado, Medellín, Antioquia',
  },
  {
    id: 'tenant-2',
    name: 'Café del Valle S.A.S.',
    nit: '900.876.543-2',
    subdomain: 'cafedelvalle',
    city: 'Cali',
    currency: 'COP',
    timezone: 'America/Bogota',
    phone: '+57 315 987 6543',
    email: 'hola@cafedelvalle.co',
    address: 'Avenida 6N # 24N-02, Granada, Cali, Valle del Cauca',
  },
];
