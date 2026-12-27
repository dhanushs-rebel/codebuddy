/**
 * Creates a dedicated random cron token, stores it in Supabase Edge Function secrets
 * and in Supabase Vault (for pg_cron), without printing the token.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const token = randomBytes(32).toString('base64url');
const secretFile = join(tmpdir(), `codebuddy-cron-${randomBytes(6).toString('hex')}.env`);
const sqlFile = join(tmpdir(), `codebuddy-vault-${randomBytes(6).toString('hex')}.sql`);

try {
  writeFileSync(secretFile, `CODEBUDDY_CRON_TOKEN=${token}\n`, { encoding: 'utf8', mode: 0o600 });
  execFileSync('npx', ['supabase', 'secrets', 'set', '--env-file', secretFile, '--yes'], {
    cwd: root, stdio: 'ignore', shell: process.platform === 'win32',
  });

  const escaped = token.replace(/'/g, "''");
  writeFileSync(sqlFile, `do $$
declare v_id uuid;
begin
  select id into v_id from vault.decrypted_secrets where name = 'codebuddy_cron_token' limit 1;
  if v_id is null then
    perform vault.create_secret('${escaped}', 'codebuddy_cron_token', 'Cron auth token for CodeBuddy daily reminder checks');
  else
    perform vault.update_secret(v_id, '${escaped}', 'codebuddy_cron_token', 'Cron auth token for CodeBuddy daily reminder checks');
  end if;
end $$;\n`, { encoding: 'utf8', mode: 0o600 });

  execFileSync('npx', ['supabase', 'db', 'query', '--remote', '--yes', '--file', sqlFile], {
    cwd: root, stdio: 'ignore', shell: process.platform === 'win32',
  });
} finally {
  try { unlinkSync(secretFile); } catch { /* ignore */ }
  try { unlinkSync(sqlFile); } catch { /* ignore */ }
}

console.log('Dedicated cron token stored in Edge Function secrets and Supabase Vault (not printed).');
