import { http, HttpResponse } from 'msw';
import type { StoreSettingsDto, StoreReadinessDto, ReadinessRequirement } from './types';

export const initialMockStoreSettings: StoreSettingsDto = {
  version: 1,
  status: 'draft',
  suspensionReason: null,
  profile: {
    businessName: 'SalePilot Sports & Store',
    description: 'Ropa y calzado deportivo de alto rendimiento para Colombia.',
    contactPhone: '+57 (601) 745-0000',
    contactEmail: 'atencion@salepilot-sports.co',
    logoUrl: 'https://placehold.co/120x120?text=SP',
  },
  legalData: {
    companyName: 'SalePilot Colombia S.A.S.',
    nit: '901.458.789-3',
    address: 'Carrera 7 # 71-21, Torre B, Piso 8, Bogotá D.C.',
    phone: '+57 (601) 745-0000',
    supportEmail: 'pqrs@salepilot-sports.co',
    pqrChannelUrl: 'https://salepilot-sports.co/pqr',
    termsUrl: 'https://salepilot-sports.co/terminos',
    privacyUrl: 'https://salepilot-sports.co/privacidad',
    dataAuthorizationText: 'Autorizo de manera libre, previa y expresa el tratamiento de mis datos personales de acuerdo con la Ley 1581 de 2012 y la política de privacidad de la empresa.',
  },
  policies: {
    shipping: 'Despachos a todo el país en 2 a 5 días hábiles a través de transportadoras aliadas certificadas.',
    returns: 'Devoluciones y cambios dentro de los 30 días calendario posteriores a la recepción del pedido en su empaque original.',
    warranty: 'Garantía legal de 90 días por defectos de fabricación y calidad en costuras y materiales.',
    rightOfWithdrawal: 'Derecho de retracto aplicable dentro de los 5 días hábiles siguientes a la entrega según Ley 1480 de 2011 modificada por Ley 2439 de 2024.',
    paymentReversal: 'Reversión de pagos procedente para compras con tarjeta de crédito, débito o PSE según Decreto 587 de 2016 dentro de los 5 días hábiles de la queja.',
  },
  theme: {
    primaryColor: '#0f172a',
    accentColor: '#2563eb',
    typography: 'system',
    logoUrl: 'https://placehold.co/120x120?text=SP',
  },
  domain: {
    subdomain: 'deportes',
    customDomain: 'tienda.deportes.co',
    customDomainStatus: 'verified',
    dnsRecords: [
      { type: 'CNAME', name: 'tienda', value: 'shops.salepilot.ai', status: 'verified' },
      { type: 'A', name: '@', value: '76.76.21.21', status: 'verified' },
    ],
  },
  delivery: {
    methods: [
      {
        id: 'del_nat',
        name: 'Envío Nacional',
        costCop: 1500000, // $15.000 COP
        deliveryTimeDays: '2 a 4 días hábiles',
        enabled: true,
        coverageDepartments: ['11', '05', '76', '08', '25'],
        coverageMunicipalities: ['11001', '05001', '76001', '08001'],
      },
      {
        id: 'del_express',
        name: 'Envío Express Mismo Día',
        costCop: 2200000, // $22.000 COP
        deliveryTimeDays: 'Mismo día hábil',
        enabled: true,
        coverageDepartments: ['11'],
        coverageMunicipalities: ['11001'],
      },
    ],
  },
  payments: {
    methods: [
      {
        id: 'pay_card_pse',
        type: 'hosted_redirect',
        name: 'Tarjetas de Crédito / Débito y PSE (Wompi)',
        enabled: true,
        instructions: 'Pago seguro en línea procesado al instante.',
      },
      {
        id: 'pay_cod',
        type: 'cash_on_delivery',
        name: 'Pago Contra Entrega en Efectivo',
        enabled: true,
        instructions: 'Pagas en efectivo al recibir tu paquete en tu domicilio.',
      },
    ],
    hasConnectedGateways: true,
  },
  assistant: {
    enabled: true,
    greeting: '¡Hola! Te ayudo a encontrar tu talla y productos ideales.',
    personality: 'friendly',
  },
  updatedAt: new Date().toISOString(),
};

let currentStoreSettings: StoreSettingsDto = JSON.parse(JSON.stringify(initialMockStoreSettings));

export function getMockStoreSettings(): StoreSettingsDto {
  return currentStoreSettings;
}

export function resetMockStoreSettings(custom?: Partial<StoreSettingsDto>) {
  currentStoreSettings = JSON.parse(JSON.stringify({ ...initialMockStoreSettings, ...custom }));
}

export function calculateReadiness(settings: StoreSettingsDto): StoreReadinessDto {
  const reqs: ReadinessRequirement[] = [
    {
      id: 'legal_data',
      title: 'Datos Legales y Fiscales',
      description: 'Razón social, NIT, dirección, teléfono, PQR y términos y condiciones.',
      sectionKey: 'legal',
      status:
        settings.legalData.companyName &&
        settings.legalData.nit &&
        settings.legalData.address &&
        settings.legalData.supportEmail &&
        settings.legalData.pqrChannelUrl &&
        settings.legalData.termsUrl &&
        settings.legalData.privacyUrl
          ? 'completed'
          : 'pending',
    },
    {
      id: 'policies',
      title: 'Políticas Comerciales',
      description: 'Envíos, devoluciones, garantía y derecho de retracto conforme a la ley colombiana.',
      sectionKey: 'policies',
      status:
        settings.policies.shipping &&
        settings.policies.returns &&
        settings.policies.warranty &&
        settings.policies.rightOfWithdrawal
          ? 'completed'
          : 'pending',
    },
    {
      id: 'delivery',
      title: 'Métodos de Entrega',
      description: 'Al menos un método de envío configurado y con cobertura asignada.',
      sectionKey: 'delivery',
      status: settings.delivery.methods.some((m) => m.enabled && m.coverageDepartments.length > 0)
        ? 'completed'
        : 'pending',
    },
    {
      id: 'payments',
      title: 'Métodos de Pago',
      description: 'Al menos un método de pago habilitado (pasarela, PSE o contra entrega).',
      sectionKey: 'payments',
      status: settings.payments.methods.some((m) => m.enabled) ? 'completed' : 'pending',
    },
    {
      id: 'catalog',
      title: 'Catálogo de Productos',
      description: 'Al menos un producto activo y visible en la tienda virtual.',
      sectionKey: 'catalog',
      status: 'completed',
    },
  ];

  const score = reqs.filter((r) => r.status === 'completed').length;
  const total = reqs.length;

  return {
    isReady: score === total,
    score,
    total,
    requirements: reqs,
  };
}

export const storeSettingsHandlers = [
  // GET /api/v1/store-settings
  http.get('/api/v1/store-settings', () => {
    return HttpResponse.json(currentStoreSettings);
  }),

  // GET /api/v1/store-settings/readiness
  http.get('/api/v1/store-settings/readiness', () => {
    const readiness = calculateReadiness(currentStoreSettings);
    return HttpResponse.json(readiness);
  }),

  // PATCH /api/v1/store-settings/:section
  http.patch('/api/v1/store-settings/:section', async ({ params, request }) => {
    const section = params.section as string;
    const body = (await request.json()) as { version: number; data: unknown };

    if (body.version !== currentStoreSettings.version) {
      return HttpResponse.json(
        {
          code: 'version_conflict',
          message: 'La configuración fue modificada por otro usuario o sesión. Por favor recarga la versión más reciente.',
          currentVersion: currentStoreSettings.version,
          serverData: currentStoreSettings,
        },
        { status: 409 }
      );
    }

    if (section in currentStoreSettings) {
      (currentStoreSettings as unknown as Record<string, unknown>)[section] = body.data;
      currentStoreSettings.version += 1;
      currentStoreSettings.updatedAt = new Date().toISOString();

      return HttpResponse.json({
        success: true,
        version: currentStoreSettings.version,
        data: (currentStoreSettings as unknown as Record<string, unknown>)[section],
      });
    }

    return HttpResponse.json({ code: 'invalid_section', message: 'Sección no reconocida' }, { status: 400 });
  }),

  // POST /api/v1/store-settings/publish
  http.post('/api/v1/store-settings/publish', () => {
    const readiness = calculateReadiness(currentStoreSettings);
    if (!readiness.isReady) {
      const missing = readiness.requirements.filter((r) => r.status === 'pending');
      return HttpResponse.json(
        {
          code: 'store_not_ready',
          message: 'No es posible publicar la tienda. Aún faltan requisitos obligatorios por completar.',
          missingRequirements: missing,
        },
        { status: 422 }
      );
    }

    currentStoreSettings.status = 'published';
    currentStoreSettings.updatedAt = new Date().toISOString();

    return HttpResponse.json({
      success: true,
      status: 'published',
      message: '¡Tu tienda ha sido publicada exitosamente y ya está disponible al público!',
    });
  }),

  // POST /api/v1/store-settings/unpublish
  http.post('/api/v1/store-settings/unpublish', () => {
    currentStoreSettings.status = 'draft';
    currentStoreSettings.updatedAt = new Date().toISOString();

    return HttpResponse.json({
      success: true,
      status: 'draft',
      message: 'La tienda ha sido despublicada y ahora muestra el estado "En preparación".',
    });
  }),

  // POST /api/v1/store-settings/domain/verify
  http.post('/api/v1/store-settings/domain/verify', () => {
    currentStoreSettings.domain.customDomainStatus = 'verified';
    currentStoreSettings.domain.dnsRecords.forEach((r) => {
      r.status = 'verified';
    });
    return HttpResponse.json({
      success: true,
      customDomainStatus: 'verified',
      dnsRecords: currentStoreSettings.domain.dnsRecords,
    });
  }),
];
