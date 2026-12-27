/**
 * Generates VAPID keys, stores the private key only in Supabase Edge Function secrets,
 * and writes the public key into .env. Never prints the private key.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const webpush = createRequire(import.meta.url)('web-push');

const root = resolve(import.meta.dirname, '..');
const keys = webpush.generateVAPIDKeys();
const secretFile = join(tmpdir(), `codebuddy-vapid-${randomBytes(6).toString('hex')}.env`);

try {
  writeFileSync(secretFile, [
    `VAPID_PUBLIC_KEY=${keys.publicKey}`,
    `VAPID_PRIVATE_KEY=${keys.privateKey}`,
    'VAPID_SUBJECT=mailto:admin@codebuddy.app',
  ].join('\n'), { encoding: 'utf8', mode: 0o600 });

  execFileSync('npx', [
    'supabase', 'secrets', 'set', '--env-file', secretFile, '--yes',
  ], { cwd: root, stdio: 'ignore', shell: process.platform === 'win32' });
} finally {
  try { unlinkSync(secretFile); } catch { /* ignore */ }
}

const envPath = resolve(root, '.env');
let env = readFileSync(envPath, 'utf8');
const line = `VITE_VAPID_PUBLIC_KEY=${keys.publicKey}`;
if (/^VITE_VAPID_PUBLIC_KEY=/m.test(env)) {
  env = env.replace(/^VITE_VAPID_PUBLIC_KEY=.*$/m, line);
} else {
  env = env.replace(/^# VITE_VAPID_PUBLIC_KEY=.*$/m, line);
  if (!env.includes('VITE_VAPID_PUBLIC_KEY=')) env = `${env.trimEnd()}\n${line}\n`;
}
writeFileSync(envPath, env, 'utf8');

console.log('VAPID keys generated.');
console.log('Private key stored server-side in Supabase secrets (not printed).');
console.log('Public key saved to .env:', keys.publicKey);
