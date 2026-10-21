export type Lead = {
  id: string;
  name: string;
  lastMessage: string;
  status: 'active' | 'closed';
};

export type Product = {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
};

export type BotConfig = {
  welcomeMessage: string;
};

export type SubscriptionPlan = 'starter' | 'pro' | 'business';

export type Subscription = {
  plan: SubscriptionPlan;
  status: 'active' | 'past_due' | 'canceled';
  nextBillingDate: string;
};
