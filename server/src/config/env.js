import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, linkSync, unlinkSync } from 'node:fs';
dotenv.config({
  override: false,
  quiet: true,
  path: fileURLToPath(new URL('../../../.env', import.meta.url)),
});
if (!process.env.JWT_SECRET) {
  const path = fileURLToPath(new URL('../../../.staff-key', import.meta.url));
  const temp = path + '.' + randomBytes(8).toString('hex');
  writeFileSync(temp, randomBytes(48).toString('hex'), {
    mode: 0o600,
    flag: 'wx',
  });
  try {
    linkSync(temp, path);
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
  } finally {
    unlinkSync(temp);
  }
  process.env.JWT_SECRET = readFileSync(path, 'utf8').trim();
}
