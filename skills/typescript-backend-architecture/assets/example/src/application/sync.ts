import { type Profile, parseProfile } from '../domain/profile.js';

export type StoreCode = 'DEPENDENCY_UNAVAILABLE' | 'INTERNAL' | 'CANCELLED';
export class StoreError extends Error {
  constructor(readonly code: StoreCode, options?: ErrorOptions) {
    super(code, options);
    this.name = 'StoreError';
  }
}
export interface SyncOutcome {
  readonly version: number;
  readonly changed: boolean;
}
export interface ProfileRepository {
  /** Atomic insert at version 1; increment only when revision changes. */
  upsert(profile: Profile, signal: AbortSignal): Promise<SyncOutcome>;
}
export function ensureActive(signal: AbortSignal): void {
  if (signal.aborted) throw new StoreError('CANCELLED', { cause: signal.reason });
}
export class SyncAgent {
  constructor(private readonly repository: ProfileRepository) {}
  async execute(input: unknown, signal: AbortSignal): Promise<SyncOutcome> {
    ensureActive(signal);
    const profile = parseProfile(input);
    // Do not throw cancellation after a successful commit merely because the
    // request was aborted; a committed outcome has different semantics.
    return await this.repository.upsert(profile, signal);
  }
}
