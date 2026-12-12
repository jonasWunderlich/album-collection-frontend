// Dev-server proxy for `npm run start:server`: local frontend, backend on the server.
// Forwards every API path and /cover to the server, so relative cover URLs work too.
//
// Server address: environment variable HSS_BACKEND_URL, otherwise the production server.
// The API paths are read from the generated client (src/app/api/api/*.service.ts),
// so a new endpoint needs no change here.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DEFAULT_BACKEND_URL = 'https://hongsangsoo.hopto.org';
const target = (process.env.HSS_BACKEND_URL || DEFAULT_BACKEND_URL).replace(/\/+$/, '');

const serviceDir = join(import.meta.dirname, 'src/app/api/api');
const apiPrefixes = new Set();
for (const file of readdirSync(serviceDir).filter(name => name.endsWith('.service.ts'))) {
  const source = readFileSync(join(serviceDir, file), 'utf8');
  for (const [, prefix] of source.matchAll(/localVarPath = `\/([^/`$]+)/g)) {
    apiPrefixes.add(prefix);
  }
}

const paths = [...[...apiPrefixes].sort(), 'cover', 'q'];

console.log(`[proxy] ${paths.map(path => '/' + path).join(' ')} → ${target}`);

// One pattern for whole path segments, so /style does not also catch /styles.css.
const pattern = `^/(${paths.join('|')})(/|\\?|$)`;

export default {
  [pattern]: { target, secure: true, changeOrigin: true },
};
