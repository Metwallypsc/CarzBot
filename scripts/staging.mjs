import { randomBytes } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function stagingUrl(config) {
  const url = config.DATABASE_URL;
  if (
    config.NEON_BRANCH !== 'carzbot-staging' ||
    !URL.canParse(url) ||
    !/^postgres(ql)?:$/.test(new URL(url).protocol) ||
    !/^ep-lingering-shadow-avl4gdw7(-pooler)?\.[\w.-]+\.neon\.tech$/.test(new URL(url).hostname)
  )
    throw Error('Expected the dedicated CarzBot staging database.');
  return url;
}

export function isolated(config) {
  const url = stagingUrl(config);
  const safe =
    /^(systemroot|windir|path|temp|tmp|userprofile|localappdata|appdata|home|comspec|pathext|programfiles|processor_architecture|number_of_processors)$/i;
  // Next reads dotenv files again in child processes. Shadow even keys that are not used today.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => safe.test(key)));
  for (const file of ['.env', '.env.local', '.env.production', '.env.production.local']) {
    if (existsSync(file)) for (const key of Object.keys(parseEnv(readFileSync(file, 'utf8')))) env[key] = '';
  }
  for (const key of ['GOOGLE_OAUTH_READY', 'AUTH_GOOGLE_ID', 'AUTH_GOOGLE_SECRET'])
    env[key] = config[key] || '';
  return Object.assign(env, {
    DATABASE_URL: url,
    V2_DATABASE_URL: url,
    NEON_BRANCH: 'carzbot-staging',
    CARZBOT_STAGING: '1',
    NEXT_TELEMETRY_DISABLED: '1',
    NODE_ENV: 'production',
    AUTH_URL: 'http://localhost:3000',
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    AUTH_SECRET: randomBytes(48).toString('base64url'),
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = isolated(parseEnv(readFileSync('.env.local', 'utf8')));
  const args = process.argv.includes('--build') ? ['build'] : ['start', '-H', '127.0.0.1', '-p', '3000'];
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', ...args], {
    env,
    stdio: 'inherit',
  });
  server.on('exit', (code) => {
    process.exitCode = code ?? 1;
  });
}
