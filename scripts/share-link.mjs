// Prints a share link that logs the recipient in without typing the password.
// The link carries the SHA-256 hash of the password from src/password.config.ts, not the password itself.
//
//   npm run share-link -- https://my-album-wall.example
//   npm run share-link -- "https://my-album-wall.example/?genre=Jazz"   (filters are kept)
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const config = readFileSync('src/password.config.ts', 'utf8');
const match = config.match(/password:\s*(['"`])(.*?)\1/);
if (!match) {
  console.error('No password found in src/password.config.ts');
  process.exit(1);
}

const url = new URL(process.argv[2] ?? 'http://localhost:4200/');
url.searchParams.set('key', createHash('sha256').update(match[2]).digest('hex'));
console.log(url.toString());
