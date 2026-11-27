import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProfileList } from './ProfileList';
import type { ProfilesApi } from './api';

// Demo-only provider, no network and no credentials.
const demo: ProfilesApi = { async list(_tenant, signal) {
  signal.throwIfAborted();
  return [{ id: 'agent-alpha', revision: 'r1', version: 1 }, { id: 'agent-beta', revision: 'r2', version: 2 }];
} };
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const element = document.getElementById('root');
if (!element) throw new Error('missing root element');
createRoot(element).render(<StrictMode><QueryClientProvider client={client}><ProfileList tenantId="demo" api={demo} /></QueryClientProvider></StrictMode>);
