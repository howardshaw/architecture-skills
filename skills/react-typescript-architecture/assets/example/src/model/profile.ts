export interface Profile {
  readonly id: string;
  readonly revision: string;
  readonly version: number;
}
export class InvalidResponse extends Error {
  constructor() { super('Invalid profile response'); this.name = 'InvalidResponse'; }
}
export function parseProfiles(input: unknown): readonly Profile[] {
  if (!Array.isArray(input)) throw new InvalidResponse();
  const values: unknown[] = input;
  return values.map((value): Profile => {
    if (typeof value !== 'object' || value === null ||
        !('id' in value) || typeof value.id !== 'string' || !value.id.trim() ||
        !('revision' in value) || typeof value.revision !== 'string' || !value.revision.trim() ||
        !('version' in value) || typeof value.version !== 'number' ||
        !Number.isSafeInteger(value.version) || value.version < 1) throw new InvalidResponse();
    return { id: value.id, revision: value.revision, version: value.version };
  });
}
export function profileKey(tenantId: string): readonly ['profiles', string] {
  return ['profiles', tenantId];
}
export function filterProfiles(profiles: readonly Profile[], query: string): readonly Profile[] {
  const term = query.trim().toLowerCase();
  return profiles.filter(profile => profile.id.toLowerCase().includes(term));
}
export function safeErrorMessage(error: unknown): string {
  return error instanceof InvalidResponse ? 'The server returned invalid data.' : 'Unable to load profiles. Try again.';
}
