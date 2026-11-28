import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/index.css';
import { startMocks } from '@/mocks/browser';
import { registerMockControl } from '@/mocks/windowControl';

async function bootstrap() {
  registerMockControl();
  await startMocks();

  // Dynamic import ensures MSW WebSocket & fetch interceptors are active before socket.io-client loads
  const { router } = await import('@/router');

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}

void bootstrap();
