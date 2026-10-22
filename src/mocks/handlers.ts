import { db } from './db';

export interface MockResponse<T> {
  status: number;
  data: T;
}

export const mockApiHandlers = {
  getProducts: (): MockResponse<typeof db.products> => ({
    status: 200,
    data: db.products,
  }),
  getLeads: (): MockResponse<typeof db.leads> => ({
    status: 200,
    data: db.leads,
  }),
  getBotConfig: (): MockResponse<typeof db.botConfig> => ({
    status: 200,
    data: db.botConfig,
  }),
  getSubscription: (): MockResponse<typeof db.subscription> => ({
    status: 200,
    data: db.subscription,
  }),
};
