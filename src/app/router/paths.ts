/**
 * Rutas del panel y de la tienda. Este archivo solo contiene identificadores de ruta
 * (no texto visible), por eso la regla de literales de i18n no aplica aquí.
 *
 * Panel: rutas hijas relativas a "/" salvo las de autenticación, que son absolutas.
 */
export const AUTH_PATHS = {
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

export const PANEL_PATHS = {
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
  notFound: '*',
} as const;

/** Rutas antiguas que siguen funcionando como redirección. */
export const LEGACY_REDIRECTS = [
  { from: 'leads', to: '/contacts' },
  { from: 'bots', to: '/bot' },
  { from: 'settings', to: '/channels' },
  { from: 'subscription', to: '/billing' },
  { from: 'checkout/result', to: '/billing/checkout-result' },
] as const;

export const STORE_PATHS = {
  home: '/',
  category: 'c/:slug',
  search: 'search',
  product: 'p/:slug',
  cart: 'cart',
  checkout: 'checkout/:id',
  checkoutResult: 'checkout/result',
  order: 'order/:id',
  policy: 'politicas/:key',
  notFound: '*',
} as const;
