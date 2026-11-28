// Fails the build if dev-only code reached the production output.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MARKER = '__LOOKAWAY_DEV_ONLY__';
const dist = fileURLToPath(new URL('../dist', import.meta.url));

const found = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name))
  .filter((file) => readFileSync(file).includes(MARKER));

if (found.length > 0) {
  console.error(`Dev-only code found in the build:\n${found.join('\n')}`);
  process.exit(1);
}
console.log('Dev-code exclusion check passed.');
