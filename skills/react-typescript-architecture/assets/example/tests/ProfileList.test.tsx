import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProfileList } from '../src/ProfileList';
import type { ProfilesApi } from '../src/api';
import type { Profile } from '../src/model/profile';

const clients: QueryClient[] = [];
function mount(api: ProfilesApi, tenantId = 't1') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  const element = (tenant: string) => <QueryClientProvider client={client}><ProfileList api={api} tenantId={tenant} /></QueryClientProvider>;
  return { view: render(element(tenantId)), element };
}
function controlledList() {
  const pending = new Map<string, (rows: readonly Profile[]) => void>();
  const api: ProfilesApi = {
    list(tenant) {
      return new Promise(resolve => pending.set(tenant, resolve));
    },
  };

  async function respond(tenant: string) {
    const resolve = pending.get(tenant);
    if (!resolve) throw new Error(`No pending request for ${tenant}`);
    pending.delete(tenant);
    await act(async () => {
      resolve([{ id: tenant, revision: 'r1', version: 1 }]);
    });
  }

  return { api, respond };
}

afterEach(() => { cleanup(); clients.forEach(client => client.clear()); clients.length = 0; });

describe('ProfileList', () => {
  it('renders and filters by user input', async () => {
    const user = userEvent.setup();
    mount({ list: async () => [{ id: 'Alpha', revision: 'r1', version: 1 }, { id: 'Beta', revision: 'r2', version: 2 }] });
    expect(await screen.findByText(/Alpha — version 1/)).toBeTruthy();
    await user.type(screen.getByRole('textbox', { name: 'Filter profiles' }), 'Beta');
    expect(screen.queryByText(/Alpha — version 1/)).toBeNull();
    expect(screen.getByText(/Beta — version 2/)).toBeTruthy();
  });
  it('shows safe failure and supports retry', async () => {
    const user = userEvent.setup();
    const list = vi.fn<ProfilesApi['list']>().mockRejectedValueOnce(new Error('secret')).mockResolvedValueOnce([{ id: 'Recovered', revision: 'r1', version: 1 }]);
    mount({ list });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText('secret')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Recovered — version 1/)).toBeTruthy();
  });
  it('removes old rows while the next tenant is loading', async () => {
    const { api, respond } = controlledList();
    const { view, element } = mount(api);
    await respond('t1');
    expect(await screen.findByText(/t1 — version 1/)).toBeTruthy();

    view.rerender(element('t2'));
    expect(screen.queryByText(/t1 — version 1/)).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Loading');
    await respond('t2');
    expect(await screen.findByText(/t2 — version 1/)).toBeTruthy();
  });

  it('keeps the current tenant visible when the previous request finishes last', async () => {
    const { api, respond } = controlledList();
    const { view, element } = mount(api);
    view.rerender(element('t2'));
    await respond('t2');
    expect(await screen.findByText(/t2 — version 1/)).toBeTruthy();

    await respond('t1');
    expect(screen.queryByText(/t1 — version 1/)).toBeNull();
    expect(screen.getByText(/t2 — version 1/)).toBeTruthy();
  });
});
