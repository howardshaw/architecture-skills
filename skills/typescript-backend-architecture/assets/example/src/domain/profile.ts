export interface Profile {
  readonly id: string;
  readonly revision: string;
}

export class InvalidProfile extends Error {
  readonly code = 'INVALID_ARGUMENT';
  constructor(message: string) {
    super(message);
    this.name = 'InvalidProfile';
  }
}

export function parseProfile(input: unknown): Profile {
  if (typeof input !== 'object' || input === null ||
      !('id' in input) || !('revision' in input) ||
      typeof input.id !== 'string' || typeof input.revision !== 'string' ||
      !input.id.trim() || !input.revision.trim()) {
    throw new InvalidProfile('ID and revision must be non-empty strings');
  }
  return { id: input.id, revision: input.revision };
}
