import { getDevState } from './devState';

export async function initMocks() {
  if (import.meta.env.VITE_API_MOCKING !== 'false' || process.env.NODE_ENV === 'test') {
    if (typeof window !== 'undefined') {
      const { worker } = await import('./browser');
      await worker.start({ onUnhandledRequest: 'bypass' });
    }
  }
}

export { db } from './db';
export { getDevState, updateDevState } from './devState';
