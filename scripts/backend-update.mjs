// Copies the OpenAPI spec exported by the Quarkus build into this repo and
// regenerates the TypeScript types from it.
//
//   npm run backend:update                     # reads ../Quarkus/target/generated-docs/openapi.json
//   npm run backend:update -- path/to/openapi.json
//
// The copied spec (openapi/openapi.json) and the generated types
// (src/app/backend/generated/openapi.d.ts) are committed, so a fresh clone builds without the backend.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';

const source = process.argv[2] ?? '../Quarkus/target/generated-docs/openapi.json';
const target = 'openapi/openapi.json';

if (!existsSync(source)) {
  console.error(`OpenAPI spec not found at ${source}.`);
  console.error('Build the backend first (mvn package) or pass the path as an argument.');
  process.exit(1);
}

copyFileSync(source, target);
console.log(`Copied ${source} → ${target}`);
execFileSync('npm', ['run', 'backend:types'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
