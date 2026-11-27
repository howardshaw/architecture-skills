import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { type ProfilesApi } from './api';
import { filterProfiles, profileKey, safeErrorMessage } from './model/profile';

export function ProfileList({ tenantId, api }: { tenantId: string; api: ProfilesApi }) {
  const [search, setSearch] = useState('');
  const query = useQuery({ queryKey: profileKey(tenantId), queryFn: ({ signal }) => api.list(tenantId, signal) });
  const profiles = filterProfiles(query.data ?? [], search);
  return (
    <section aria-label="Agent profiles">
      <h1>Agent profiles</h1>
      <label htmlFor="profile-search">Filter profiles</label>
      <input id="profile-search" value={search} onChange={event => setSearch(event.target.value)} />
      {query.isPending ? <p role="status">Loading profiles…</p> : null}
      {query.isError ? (
        <div role="alert">
          <p>{safeErrorMessage(query.error)}</p>
          <button type="button" disabled={query.isFetching} onClick={() => { void query.refetch(); }}>Retry</button>
        </div>
      ) : null}
      {query.isFetching && !query.isPending ? <p role="status">Refreshing profiles…</p> : null}
      {query.data ? (
        profiles.length === 0 ? <p>No matching profiles.</p> : (
          <ul aria-label="Profiles">
            {profiles.map(profile => <li key={profile.id}>{profile.id} — version {profile.version}</li>)}
          </ul>
        )
      ) : null}
    </section>
  );
}
