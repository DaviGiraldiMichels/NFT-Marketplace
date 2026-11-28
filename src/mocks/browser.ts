import { setupWorker } from 'msw/browser';
import { handlers } from '@/mocks/handlers';

export const worker = setupWorker(...handlers);

export async function startMocks(): Promise<void> {
  const enableMocks = import.meta.env.VITE_ENABLE_MOCKS !== 'false';
  if (!enableMocks) return;

  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: {
      url: '/mockServiceWorker.js',
    },
  });
}
