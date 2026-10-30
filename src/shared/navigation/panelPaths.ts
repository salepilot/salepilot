/**
 * Rutas del panel y de autenticación: única fuente. El router usa los patrones (`PANEL_ROUTE`, `AUTH_ROUTE`)
 * y el resto del código construye enlaces con `panelPath` y `authPath`.
 * Solo contiene identificadores de ruta, no texto visible.
 *
 * Panel: rutas hijas relativas a "/" salvo las de autenticación, que son absolutas.
 */
import { fillPath, withQuery } from './pathBuilder';

export const AUTH_ROUTE = {
  login: '/login',
  signup: '/signup',
  accessReturn: '/acceso/retorno',
  register: '/register',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  acceptInvitation: '/accept-invitation',
  terms: '/terminos',
  privacy: '/privacidad',
} as const;

export const PANEL_ROUTE = {
  root: '/',
  dashboard: 'dashboard',
  onboarding: 'onboarding',
  welcome: 'bienvenida',
  accessMethods: 'acceso/metodos',
  conversations: 'conversations',
  conversation: 'conversations/:id',
  orders: 'orders',
  order: 'orders/:id',
  catalog: 'catalog',
  contacts: 'contacts',
  contact: 'contacts/:id',
  bot: 'bot',
  botConfig: 'bots/config',
  channels: 'channels',
  storeSettings: 'store-settings',
  team: 'team',
  billing: 'billing',
  billingCheckoutResult: 'billing/checkout-result',
  help: 'help',
  health: 'health',
  designSystem: 'ui',
  /** Solo desarrollo: los componentes sin el marco del panel, para verlos con el ancho real de pantalla (iframe). */
  designSystemPreview: 'ui/preview',
  notFound: '*',
} as const;

/** Parámetro de búsqueda de las listas del panel (conversaciones, pedidos, contactos). */
export const PANEL_QUERY_PARAM = 'q';

export const panelPath = {
  root: (): string => PANEL_ROUTE.root,
  dashboard: (): string => fillPath(PANEL_ROUTE.dashboard),
  onboarding: (): string => fillPath(PANEL_ROUTE.onboarding),
  welcome: (): string => fillPath(PANEL_ROUTE.welcome),
  accessMethods: (): string => fillPath(PANEL_ROUTE.accessMethods),
  conversations: (query?: string): string => withQuery(fillPath(PANEL_ROUTE.conversations), PANEL_QUERY_PARAM, query),
  conversation: (id: string): string => fillPath(PANEL_ROUTE.conversation, { id }),
  orders: (query?: string): string => withQuery(fillPath(PANEL_ROUTE.orders), PANEL_QUERY_PARAM, query),
  order: (id: string): string => fillPath(PANEL_ROUTE.order, { id }),
  catalog: (): string => fillPath(PANEL_ROUTE.catalog),
  contacts: (query?: string): string => withQuery(fillPath(PANEL_ROUTE.contacts), PANEL_QUERY_PARAM, query),
  contact: (id: string): string => fillPath(PANEL_ROUTE.contact, { id }),
  bot: (): string => fillPath(PANEL_ROUTE.bot),
  botConfig: (): string => fillPath(PANEL_ROUTE.botConfig),
  channels: (): string => fillPath(PANEL_ROUTE.channels),
  storeSettings: (): string => fillPath(PANEL_ROUTE.storeSettings),
  team: (): string => fillPath(PANEL_ROUTE.team),
  billing: (): string => fillPath(PANEL_ROUTE.billing),
  billingCheckoutResult: (): string => fillPath(PANEL_ROUTE.billingCheckoutResult),
  help: (): string => fillPath(PANEL_ROUTE.help),
  health: (): string => fillPath(PANEL_ROUTE.health),
  designSystem: (): string => fillPath(PANEL_ROUTE.designSystem),
  designSystemPreview: (): string => fillPath(PANEL_ROUTE.designSystemPreview),
} as const;

export const authPath = {
  login: (): string => AUTH_ROUTE.login,
  signup: (): string => AUTH_ROUTE.signup,
  register: (): string => AUTH_ROUTE.register,
  forgotPassword: (): string => AUTH_ROUTE.forgotPassword,
  resetPassword: (): string => AUTH_ROUTE.resetPassword,
  acceptInvitation: (): string => AUTH_ROUTE.acceptInvitation,
  /** Retorno del acceso con Google; `query` es la cadena ya armada (`status=error&reason=…`). */
  accessReturn: (query?: string): string => (query ? `${AUTH_ROUTE.accessReturn}?${query}` : AUTH_ROUTE.accessReturn),
  terms: (): string => AUTH_ROUTE.terms,
  privacy: (): string => AUTH_ROUTE.privacy,
} as const;
