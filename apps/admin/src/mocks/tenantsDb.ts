import type { components } from '@salepilot/contract';

export type MockTenant = components['schemas']['CpTenant'];

/**
 * Base simulada de negocios (solo desarrollo y pruebas). Determinista y en memoria: nada se guarda en el navegador y
 * recargar la página la restablece. Suspender y reactivar la cambian, así listado y ficha cuentan lo mismo.
 */
const COUNT = 40;
const BASE_TIME = Date.parse('2026-11-01T15:00:00Z');
const DAY_MS = 86_400_000;

const NAMES: readonly string[] = [
  'Alfa Moda', 'Bravo Calzado', 'Café Andino', 'Dulces del Valle', 'Eco Muebles', 'Floristería Primavera', 'Gran Ferretería Central',
  'Hogar y Diseño', 'Importadora Pacífico', 'Joyas Aurora', 'Kiosko Digital', 'Librería El Faro', 'Mascotas Felices', 'Nutri Vida',
  'Óptica Visión', 'Panadería La Espiga', 'Quesos Boyacá', 'Ropa Deportiva Ágil', 'Sabores del Caribe', 'Tecnología Norte',
  'Uniformes Escolares Bogotá', 'Variedades El Sol', 'Zapatos Cómodos', 'Artesanías Wayuu', 'Belleza Natural',
  'Cosméticos Lumière', 'Distribuidora Internacional de Calzado y Marroquinería Los Andes del Norte SAS', 'Electro Hogar', 'Frutas Frescas',
  'Granja Orgánica', 'Herramientas Pro', 'Instrumentos Musicales Armonía', 'Juguetes Mundo Mágico', 'Lencería Delicada', 'Motos y Repuestos',
  'Naturaleza Viva', 'Orfebrería Colonial', 'Papelería Creativa', 'Regalos Express', 'Tienda Verde',
];

const MASK_DOMAINS: readonly string[] = ['ejemplo.co', 'correo.com.co', 'tienda.co', 'mail.co'];
const REASONS: readonly string[] = ['Pagos en disputa con la pasarela', 'Reclamos reiterados de consumidores sin respuesta', 'Verificación de identidad pendiente'];

/** Hash estable de un texto (FNV-1a). */
const hash = (text: string): number => {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
};

const slugOf = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);

const seed = (): MockTenant[] =>
  Array.from({ length: COUNT }, (_, index): MockTenant => {
    const name = NAMES[index] ?? `Negocio ${index + 1}`;
    const noise = hash(name);
    const suspended = index % 9 === 4;
    const status: MockTenant['status'] = suspended ? 'suspended' : index % 4 === 1 ? 'trial' : 'active';
    const initial = name.normalize('NFD').replace(/[̀-ͯ]/g, '').charAt(0).toLowerCase();
    return {
      id: `ten_${1000 + index}`,
      name,
      slug: slugOf(name),
      status,
      plan: status === 'trial' ? 'free' : (['free', 'pro', 'business'] as const)[noise % 3] ?? 'free',
      usersCount: 1 + (noise % 24),
      openOrdersCount: noise % 9,
      ownerContactMasked: `${initial}***@${MASK_DOMAINS[noise % MASK_DOMAINS.length] ?? 'ejemplo.co'}`,
      suspendedAt: suspended ? new Date(BASE_TIME - (index % 5) * DAY_MS).toISOString() : null,
      suspendedReason: suspended ? (REASONS[index % REASONS.length] ?? null) : null,
      suspendedByRole: suspended ? 'SUPER_ADMIN' : null,
      createdAt: new Date(BASE_TIME - (index + 1) * 9 * DAY_MS).toISOString(),
    };
  });

let tenants: MockTenant[] = seed();

export const resetTenantsDb = (): void => {
  tenants = seed();
};

export const allTenants = (): readonly MockTenant[] => tenants;

export const findTenant = (id: string): MockTenant | undefined => tenants.find((tenant) => tenant.id === id);

/** Estado de un negocio activo o en prueba tras reactivarlo: vuelve al que tenía por su suscripción simulada. */
const resumedStatus = (tenant: MockTenant): MockTenant['status'] => (hash(tenant.id) % 4 === 1 ? 'trial' : 'active');

const replace = (next: MockTenant): MockTenant => {
  tenants = tenants.map((tenant) => (tenant.id === next.id ? next : tenant));
  return next;
};

export const suspendTenantMock = (id: string, reason: string): MockTenant | null => {
  const current = findTenant(id);
  if (!current || current.status === 'suspended') return null;
  return replace({ ...current, status: 'suspended', suspendedAt: new Date().toISOString(), suspendedReason: reason, suspendedByRole: 'SUPER_ADMIN' });
};

export const activateTenantMock = (id: string): MockTenant | null => {
  const current = findTenant(id);
  if (!current || current.status !== 'suspended') return null;
  return replace({ ...current, status: resumedStatus(current), suspendedAt: null, suspendedReason: null, suspendedByRole: null });
};

/** Cambio que haría otra persona mientras se revisa la ficha (escenario `conflict`): invierte el estado sin avisar. */
export const flipTenantMock = (id: string): void => {
  const current = findTenant(id);
  if (!current) return;
  if (current.status === 'suspended') activateTenantMock(id);
  else suspendTenantMock(id, REASONS[0] ?? 'Cambio simulado');
};

/** Negocios que ve una cuenta con alcance limitado (escenario `scoped`): los 3 primeros. */
export const SCOPED_TENANT_COUNT = 3;
