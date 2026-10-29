export type StoreStatus = 'draft' | 'published' | 'suspended';

export interface StoreProfileSettings {
  businessName: string;
  description: string;
  contactPhone: string;
  contactEmail: string;
  logoUrl?: string;
}

export interface StoreLegalSettings {
  companyName: string;
  nit: string;
  address: string;
  phone: string;
  supportEmail: string;
  pqrChannelUrl: string;
  termsUrl: string;
  privacyUrl: string;
  dataAuthorizationText: string;
}

export interface StorePoliciesSettings {
  shipping: string;
  returns: string;
  warranty: string;
  rightOfWithdrawal: string;
  paymentReversal: string;
}

export interface StoreThemeSettings {
  primaryColor: string;
  accentColor: string;
  typography: 'system' | 'inter' | 'roboto' | 'poppins';
  logoUrl?: string;
}

export interface DnsRecord {
  type: 'A' | 'CNAME' | 'TXT';
  name: string;
  value: string;
  status: 'pending' | 'verified';
}

export interface StoreDomainSettings {
  subdomain: string;
  customDomain?: string;
  customDomainStatus: 'pending_dns' | 'verified' | 'failed';
  dnsRecords: DnsRecord[];
}

export interface DeliveryMethod {
  id: string;
  name: string;
  costCop: number; // in cents (e.g. 1500000 = $15.000 COP)
  deliveryTimeDays: string; // e.g. "2 a 4 días hábiles"
  enabled: boolean;
  coverageDepartments: string[]; // DIVIPOLA department codes
  coverageMunicipalities: string[]; // DIVIPOLA municipality codes
}

export interface StoreDeliverySettings {
  methods: DeliveryMethod[];
}

export interface PaymentMethodConfig {
  id: string;
  type: 'hosted_redirect' | 'cash_on_delivery' | 'bank_transfer' | 'cash_voucher';
  name: string;
  enabled: boolean;
  instructions?: string;
}

export interface StorePaymentsSettings {
  methods: PaymentMethodConfig[];
  hasConnectedGateways: boolean;
}

export interface StoreAssistantSettings {
  enabled: boolean;
  greeting: string;
  personality: 'formal' | 'friendly' | 'minimal';
}

export interface StoreSettingsDto {
  version: number;
  status: StoreStatus;
  suspensionReason?: string | null;
  profile: StoreProfileSettings;
  legalData: StoreLegalSettings;
  policies: StorePoliciesSettings;
  theme: StoreThemeSettings;
  domain: StoreDomainSettings;
  delivery: StoreDeliverySettings;
  payments: StorePaymentsSettings;
  assistant: StoreAssistantSettings;
  updatedAt: string;
}

export interface ReadinessRequirement {
  id: 'legal_data' | 'policies' | 'delivery' | 'payments' | 'catalog';
  title: string;
  description: string;
  sectionKey: 'legal' | 'policies' | 'delivery' | 'payments' | 'catalog';
  status: 'completed' | 'pending';
}

export interface StoreReadinessDto {
  isReady: boolean;
  score: number;
  total: number;
  requirements: ReadinessRequirement[];
}
