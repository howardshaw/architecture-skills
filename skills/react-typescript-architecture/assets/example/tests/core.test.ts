import { filterProfiles, parseProfiles, profileKey, safeErrorMessage, InvalidResponse } from '../src/model/profile.js';
function assert(value: unknown, message: string): asserts value { if (!value) throw new Error(message); }
const data = parseProfiles([{ id: 'Alpha', revision: 'r1', version: 1 }, { id: 'Beta', revision: 'r2', version: 2 }]);
assert(data.length === 2, 'parse'); console.log('PASS valid response');
assert(filterProfiles(data, ' ALP ').length === 1 && data.length === 2, 'derived filter not mutation'); console.log('PASS derived filtering');
assert(profileKey('t1')[1] !== profileKey('t2')[1], 'tenant key isolation'); console.log('PASS query key scope');
let rejected = false;
try { parseProfiles([{ id: 'bad', revision: 'r', version: 0 }]); } catch (error) { rejected = error instanceof InvalidResponse; }
assert(rejected, 'invalid version'); console.log('PASS invalid response');
assert(!safeErrorMessage(new Error('secret')).includes('secret'), 'safe error'); console.log('PASS safe error message');
