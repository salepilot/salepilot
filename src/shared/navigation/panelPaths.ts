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
  /** Documentos legales públicos: viven en la superficie de marketing, no en el panel. */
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
  conversationNew: 'conversations/new',
  conversation: 'conversations/:id',
  orders: 'orders',
  order: 'orders/:id',
  /** Dinero que llegó y no encaja con un pedido (solo owner y admin). Más específica que `orders/:id`. */
  paymentIncidents: 'orders/payment-incidents',
  bookings: 'bookings',
  bookingNew: 'bookings/new',
  booking: 'bookings/:id',
  catalog: 'catalog',
  catalogNew: 'catalog/new',
  catalogProduct: 'catalog/:id',
  catalogProductEdit: 'catalog/:id/edit',
  contacts: 'contacts',
  contactNew: 'contacts/new',
  contact: 'contacts/:id',
  promotions: 'promotions',
  promotionNew: 'promotions/new',
  promotion: 'promotions/:id',
  bot: 'bots',
  /** Configuración del bot: editor a pantalla completa con borrador y prueba en vivo (patrón P11), sin el marco del panel. */
  botConfig: 'bots/config',
  channels: 'channels',
  channelsConnect: 'channels/connect',
  storeSettings: 'store-settings',
  /** Editor visual de la apariencia: pantalla propia, sin el marco de navegación del panel. */
  storeAppearance: 'store-settings/apariencia',
  /** Documento real de la tienda que se carga dentro del iframe de la vista previa. */
  storeAppearancePreview: 'store-settings/apariencia/preview',
  team: 'team',
  teamInvite: 'team/invite',
  billing: 'billing',
  billingCheckoutResult: 'billing/checkout-result',
  help: 'help',
  health: 'health',
  designSystem: 'ui',
  /** Solo desarrollo: los componentes sin el marco del panel, para verlos con el ancho real de pantalla (iframe). */
  designSystemPreview: 'ui/preview',
  /** Solo desarrollo: proveedor simulado al que el mock envía a autorizar un canal. */
  devProvider: 'dev/proveedor',
  notFound: '*',
} as const;

/** Parámetro de búsqueda de las listas del panel (conversaciones, pedidos, contactos). */
export const PANEL_QUERY_PARAM = 'q';

/** Filtro por estado de las listas del panel (incidentes de pago). */
export const PANEL_STATUS_PARAM = 'status';

/** Filtro exacto por contacto de la lista de pedidos (evita mezclar homónimos al buscar por nombre). */
export const PANEL_CONTACT_PARAM = 'contactId';

export const panelPath = {
  root: (): string => PANEL_ROUTE.root,
  dashboard: (): string => fillPath(PANEL_ROUTE.dashboard),
  onboarding: (): string => fillPath(PANEL_ROUTE.onboarding),
  welcome: (): string => fillPath(PANEL_ROUTE.welcome),
  accessMethods: (): string => fillPath(PANEL_ROUTE.accessMethods),
  conversations: (query?: string): string => withQuery(fillPath(PANEL_ROUTE.conversations), PANEL_QUERY_PARAM, query),
  /** Bandeja filtrada por id opaco del contacto (nunca por teléfono ni nombre: no deben quedar en la dirección). */
  conversationsOfContact: (contactId: string): string => withQuery(fillPath(PANEL_ROUTE.conversations), PANEL_CONTACT_PARAM, contactId),
  conversationNew: (): string => fillPath(PANEL_ROUTE.conversationNew),
  conversation: (id: string): string => fillPath(PANEL_ROUTE.conversation, { id }),
  orders: (query?: string): string => withQuery(fillPath(PANEL_ROUTE.orders), PANEL_QUERY_PARAM, query),
  ordersOfContact: (contactId: string): string => withQuery(fillPath(PANEL_ROUTE.orders), PANEL_CONTACT_PARAM, contactId),
  order: (id: string): string => fillPath(PANEL_ROUTE.order, { id }),
  paymentIncidents: (status?: string): string => withQuery(fillPath(PANEL_ROUTE.paymentIncidents), PANEL_STATUS_PARAM, status),
  bookings: (query?: string): string => withQuery(fillPath(PANEL_ROUTE.bookings), PANEL_QUERY_PARAM, query),
  /** Reservas de una sola persona (filtro exacto por contacto). */
  bookingsOfContact: (contactId: string): string => withQuery(fillPath(PANEL_ROUTE.bookings), PANEL_CONTACT_PARAM, contactId),
  bookingNew: (): string => fillPath(PANEL_ROUTE.bookingNew),
  booking: (id: string): string => fillPath(PANEL_ROUTE.booking, { id }),
  catalog: (): string => fillPath(PANEL_ROUTE.catalog),
  catalogNew: (): string => fillPath(PANEL_ROUTE.catalogNew),
  catalogProduct: (id: string): string => fillPath(PANEL_ROUTE.catalogProduct, { id }),
  catalogProductEdit: (id: string): string => fillPath(PANEL_ROUTE.catalogProductEdit, { id }),
  contacts: (query?: string): string => withQuery(fillPath(PANEL_ROUTE.contacts), PANEL_QUERY_PARAM, query),
  contactNew: (): string => fillPath(PANEL_ROUTE.contactNew),
  contact: (id: string): string => fillPath(PANEL_ROUTE.contact, { id }),
  promotions: (): string => fillPath(PANEL_ROUTE.promotions),
  promotionNew: (): string => fillPath(PANEL_ROUTE.promotionNew),
  promotion: (id: string): string => fillPath(PANEL_ROUTE.promotion, { id }),
  bot: (): string => fillPath(PANEL_ROUTE.bot),
  botConfig: (): string => fillPath(PANEL_ROUTE.botConfig),
  channels: (): string => fillPath(PANEL_ROUTE.channels),
  channelsConnect: (): string => fillPath(PANEL_ROUTE.channelsConnect),
  storeSettings: (): string => fillPath(PANEL_ROUTE.storeSettings),
  storeAppearance: (): string => fillPath(PANEL_ROUTE.storeAppearance),
  storeAppearancePreview: (): string => fillPath(PANEL_ROUTE.storeAppearancePreview),
  team: (): string => fillPath(PANEL_ROUTE.team),
  teamInvite: (): string => fillPath(PANEL_ROUTE.teamInvite),
  billing: (): string => fillPath(PANEL_ROUTE.billing),
  billingCheckoutResult: (): string => fillPath(PANEL_ROUTE.billingCheckoutResult),
  help: (): string => fillPath(PANEL_ROUTE.help),
  health: (): string => fillPath(PANEL_ROUTE.health),
  designSystem: (): string => fillPath(PANEL_ROUTE.designSystem),
  designSystemPreview: (): string => fillPath(PANEL_ROUTE.designSystemPreview),
  devProvider: (): string => fillPath(PANEL_ROUTE.devProvider),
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
