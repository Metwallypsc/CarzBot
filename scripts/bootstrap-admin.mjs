#!/usr/bin/env node
/**
 * Idempotent Admin Bootstrap Script for CarzBot (Staging-First -> Production).
 *
 * Reads credentials strictly from environment variables (NEVER hardcoded or printed):
 *   - ADMIN_EMAIL          (required)
 *   - ADMIN_PASSWORD_HASH  (optional: pre-hashed bcryptjs hash, preferred in CI/prod)
 *   - ADMIN_PASSWORD       (optional: plaintext >= 12 chars if ADMIN_PASSWORD_HASH is unset)
 *   - ADMIN_NAME           (optional, default "CarzBot Admin")
 *   - --promote-existing   (flag: promote an existing Google/email account to role='admin' without touching password)
 *   - --target=staging|prod (default: staging -> DATABASE_URL; prod -> MAIN_DATABASE_URL)
 *
 * Usage:
 *   # Staging first (default):
 *   $env:ADMIN_EMAIL="owner@yourdomain.com"; $env:ADMIN_PASSWORD="YourStrongPassword123!"; node --env-file=.env.local scripts/bootstrap-admin.mjs --target=staging
 *   # Promote existing Google account in Production:
 *   $env:ADMIN_EMAIL="owner@yourdomain.com"; node --env-file=.env.local scripts/bootstrap-admin.mjs --target=prod --promote-existing
 */
import bcrypt from 'bcryptjs';
import postgres from 'postgres';

const args = new Set(process.argv.slice(2));
const targetArg = [...args].find(a => a.startsWith('--target='))?.split('=')[1] ?? 'staging';
const promoteOnly = args.has('--promote-existing');

if (!['staging', 'prod'].includes(targetArg)) {
  console.error('Invalid --target. Use --target=staging or --target=prod');
  process.exit(1);
}

const dbUrl = targetArg === 'prod' ? process.env.MAIN_DATABASE_URL : process.env.DATABASE_URL;
if (!dbUrl) {
  console.error(`Missing DB URL for target=${targetArg} (${targetArg === 'prod' ? 'MAIN_DATABASE_URL' : 'DATABASE_URL'}).`);
  process.exit(1);
}

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const name = (process.env.ADMIN_NAME || 'CarzBot Admin').trim();
const preHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
const rawPassword = process.env.ADMIN_PASSWORD || '';

if (!email || !email.includes('@')) {
  console.error('ADMIN_EMAIL environment variable is required.');
  process.exit(1);
}

let passwordHash = preHash || null;
if (!promoteOnly && !passwordHash) {
  if (rawPassword.length < 12 || Buffer.byteLength(rawPassword, 'utf8') > 72) {
    console.error('Provide ADMIN_PASSWORD_HASH or ADMIN_PASSWORD (12–72 UTF-8 bytes), or pass --promote-existing.');
    process.exit(1);
  }
  passwordHash = await bcrypt.hash(rawPassword, 12);
}

const sql = postgres(dbUrl, { max: 1 });
try {
  const existing = await sql`SELECT id, role FROM public.users WHERE lower(email) = ${email} LIMIT 1`;
  if (existing.length > 0) {
    const uid = existing[0].id;
    if (promoteOnly) {
      await sql`UPDATE public.users SET role = 'admin', name = COALESCE(NULLIF(name, ''), ${name}) WHERE id = ${uid}`;
      console.log(`[${targetArg.toUpperCase()}] Promoted existing user id=${uid} to role='admin' (password unchanged).`);
    } else {
      await sql`UPDATE public.users SET role = 'admin', password_hash = ${passwordHash}, name = ${name} WHERE id = ${uid}`;
      console.log(`[${targetArg.toUpperCase()}] Updated existing user id=${uid} to role='admin' with new password hash.`);
    }
  } else {
    if (promoteOnly) {
      console.error(`[${targetArg.toUpperCase()}] No existing user matches ADMIN_EMAIL for --promote-existing.`);
      process.exit(1);
    }
    const inserted = await sql`
      INSERT INTO public.users (email, password_hash, name, role)
      VALUES (${email}, ${passwordHash}, ${name}, 'admin')
      RETURNING id
    `;
    console.log(`[${targetArg.toUpperCase()}] Created new admin user id=${inserted[0].id} with role='admin'.`);
  }

  const summary = await sql`SELECT role, count(*)::int AS cnt FROM public.users GROUP BY role ORDER BY role`;
  console.log(`[${targetArg.toUpperCase()}] Verified public.users role counts:`, JSON.stringify(summary));
} finally {
  await sql.end();
}
