export const channelsFixture = [
  {
    id: 'ch_whatsapp',
    type: 'whatsapp' as const,
    name: 'WhatsApp Business Principal',
    status: 'connected' as const,
    phoneNumber: '+573001234567',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'ch_instagram',
    type: 'instagram' as const,
    name: 'Instagram Direct (@modasmedellin)',
    status: 'connected' as const,
    handle: '@modasmedellin',
    createdAt: new Date().toISOString(),
  },
];

export const integrationsFixture = [
  {
    id: 'int_wompi',
    provider: 'wompi' as const,
    name: 'Pasarela Wompi',
    status: 'active' as const,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'int_coordinadora',
    provider: 'coordinadora' as const,
    name: 'Logística Coordinadora',
    status: 'active' as const,
    createdAt: new Date().toISOString(),
  },
];
