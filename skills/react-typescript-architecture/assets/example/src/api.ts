import { parseProfiles, type Profile } from './model/profile';

export interface ProfilesApi {
  list(tenantId: string, signal: AbortSignal): Promise<readonly Profile[]>;
}
export const httpProfilesApi: ProfilesApi = {
  async list(tenantId, signal) {
    const response = await fetch(`/api/tenants/${encodeURIComponent(tenantId)}/profiles`, {
      signal, credentials: 'same-origin',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body: unknown = await response.json();
    return parseProfiles(body);
  },
};
