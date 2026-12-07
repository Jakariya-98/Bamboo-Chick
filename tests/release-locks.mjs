import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
let failed = false;
for (const scope of ['', 'client/', 'server/']) {
  try {
    const base = new URL('../' + scope, import.meta.url);
    const manifest = JSON.parse(readFileSync(new URL('package.json', base)));
    const url = new URL('package-lock.json', base);
    assert.ok(existsSync(url), 'Registry-generated package-lock.json is missing');
    const lock = JSON.parse(readFileSync(url));
    assert.ok(lock.lockfileVersion >= 2 && Object.keys(lock.packages || {}).length > 1, 'Incomplete dependency lock');
    for (const key of ['dependencies','devDependencies','engines']) assert.deepEqual(lock.packages[''][key] || {}, manifest[key] || {});
    console.log('PASS', scope || 'root');
  } catch (error) { failed = true; console.error('BLOCKED', scope || 'root', error.message); }
}
if (failed) process.exitCode = 1;
