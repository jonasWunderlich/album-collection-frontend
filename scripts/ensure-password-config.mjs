// src/password.config.ts is gitignored because it holds the real password.
// On a fresh clone (or in CI) this creates a placeholder with a random password,
// so the app compiles. Nobody can log in with it; replace it with the real file.
import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

const file = 'src/password.config.ts';

if (!existsSync(file)) {
  const password = randomBytes(24).toString('base64url');
  writeFileSync(
    file,
    `// Placeholder created by scripts/ensure-password-config.mjs – replace with the real password.\n` +
      `export const PASSWORD_CONFIG = {\n  password: '${password}',\n};\n`,
  );
  console.warn(`⚠️  ${file} was missing – created a placeholder with a random password.`);
}
