import { SyncAgent, StoreError, type ProfileRepository } from '../src/application/sync.js';
import { MemoryRepository } from '../src/infrastructure/memory.js';
import { mapError } from '../src/transport/errors.js';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const signal = new AbortController().signal;
const profile = (revision: string) => ({ id: 'agent-1', revision });
const tests: [string, () => Promise<void>][] = [
  ['version and idempotency', async () => {
    const service = new SyncAgent(new MemoryRepository());
    const first = await service.execute(profile('r1'), signal);
    assert(first.version === 1 && first.changed, 'first version');
    const same = await service.execute(profile('r1'), signal);
    assert(same.version === 1 && !same.changed, 'idempotent');
    const next = await service.execute(profile('r2'), signal);
    assert(next.version === 2 && next.changed, 'increment');
  }],
  ['runtime validation and safe mapping', async () => {
    const service = new SyncAgent(new MemoryRepository());
    try { await service.execute({ id: 42 }, signal); } catch (error) {
      assert(mapError(error)?.status === 400, 'validation status');
      assert(mapError(new Error('private SQL'))?.body.message === 'Unexpected failure.', 'redaction');
      return;
    }
    throw new Error('expected invalid profile rejection');
  }],
  ['pre-abort prevents write', async () => {
    const controller = new AbortController(); controller.abort('test');
    let calls = 0;
    const repository: ProfileRepository = { async upsert() { calls++; return { version: 1, changed: true }; } };
    try { await new SyncAgent(repository).execute(profile('r1'), controller.signal); } catch (error) {
      assert(error instanceof StoreError && error.code === 'CANCELLED', 'cancelled');
      assert(calls === 0 && mapError(error) === undefined, 'no write/no response'); return;
    }
    throw new Error('expected cancellation');
  }],
  ['abort after a completed write preserves its result', async () => {
    const controller = new AbortController();
    const store = new MemoryRepository();
    const repository: ProfileRepository = {
      async upsert(input, signal) {
        const result = await store.upsert(input, signal);
        controller.abort();
        return result;
      },
    };
    const outcome = await new SyncAgent(repository).execute(profile('r1'), controller.signal);
    assert(outcome.changed && outcome.version === 1, 'completed outcome');
    const replay = await new SyncAgent(store).execute(profile('r1'), signal);
    assert(!replay.changed && replay.version === 1, 'stored result');
  }],
  ['concurrent calls retain distinct versions', async () => {
    const service = new SyncAgent(new MemoryRepository());
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => service.execute(profile(`r${i}`), signal)));
    const versions = results.map(x => x.version).sort((a, b) => a - b);
    assert(versions.every((version, index) => version === index + 1), 'no lost increments');
  }],
  ['adapter error preserves cause and maps safely', async () => {
    const cause = new Error('sensitive connection string');
    const repo: ProfileRepository = { async upsert() { throw new StoreError('DEPENDENCY_UNAVAILABLE', { cause }); } };
    try { await new SyncAgent(repo).execute(profile('r1'), signal); } catch (error) {
      assert(error instanceof StoreError && error.cause === cause, 'cause retained');
      assert(mapError(error)?.status === 503 && !JSON.stringify(mapError(error)).includes(cause.message), 'safe body');
      return;
    }
    throw new Error('expected adapter failure');
  }],
];
for (const [name, test] of tests) { await test(); console.log(`PASS ${name}`); }
