import { mockProducts, mockLeads, mockBotConfig, mockSubscription } from './fixtures';
import type { Product, Lead, BotConfig, Subscription } from '@/shared/api';

class InMemoryDatabase {
  products: Product[] = [...mockProducts];
  leads: Lead[] = [...mockLeads];
  botConfig: BotConfig = { ...mockBotConfig };
  subscription: Subscription = { ...mockSubscription };

  reset(): void {
    this.products = [...mockProducts];
    this.leads = [...mockLeads];
    this.botConfig = { ...mockBotConfig };
    this.subscription = { ...mockSubscription };
  }
}

export const db = new InMemoryDatabase();
