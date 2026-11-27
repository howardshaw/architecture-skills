import { InvalidProfile } from '../domain/profile.js';
import { StoreError } from '../application/sync.js';

export type ErrorResponse = { status: number; body: { code: string; message: string } };
// undefined means cancelled; HTTP adapter must check connection state.
export function mapError(error: unknown): ErrorResponse | undefined {
  if (error instanceof InvalidProfile) {
    return { status: 400, body: { code: error.code, message: 'Invalid profile.' } };
  }
  if (error instanceof StoreError) {
    if (error.code === 'CANCELLED') return undefined;
    if (error.code === 'DEPENDENCY_UNAVAILABLE') {
      return { status: 503, body: { code: error.code, message: 'Storage unavailable.' } };
    }
  }
  return { status: 500, body: { code: 'INTERNAL', message: 'Unexpected failure.' } };
}
