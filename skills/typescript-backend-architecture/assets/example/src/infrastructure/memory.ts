import type { Profile } from '../domain/profile.js';
import { ensureActive, StoreError, type ProfileRepository, type SyncOutcome } from '../application/sync.js';

export class MemoryRepository implements ProfileRepository {
  private readonly rows = new Map<string, { revision: string; version: number }>();
  async upsert(profile: Profile, signal: AbortSignal): Promise<SyncOutcome> {
    ensureActive(signal);
    // Single event loop: no await inside this read-modify-write section.
    // This is NOT a distributed lock or a substitute for atomic SQL.
    const existing = this.rows.get(profile.id);
    if (existing?.revision === profile.revision) {
      return { version: existing.version, changed: false };
    }
    const version = (existing?.version ?? 0) + 1;
    if (!Number.isSafeInteger(version)) throw new StoreError('INTERNAL');
    this.rows.set(profile.id, { revision: profile.revision, version });
    return { version, changed: true };
  }
}
