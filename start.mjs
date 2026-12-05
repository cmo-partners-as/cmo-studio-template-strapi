// Starts Strapi on CMO Studio. See README.md.
// The first start of each version installs the dependencies and builds the admin panel in a local
// folder, and keeps the result for the next starts (boot/boot.mjs). Your content types live in src/:
// change them in the repository and deploy, the next start builds again.
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { boot, keptSecret, publicUrl, run } from './boot/boot.mjs';

const repo = path.dirname(fileURLToPath(import.meta.url));
const APP = ['package.json', 'package-lock.json', 'config', 'database', 'public', 'providers', 'src', 'favicon.png', 'jsconfig.json'];
const SECRETS = ['API_TOKEN_SALT', 'ADMIN_JWT_SECRET', 'TRANSFER_TOKEN_SALT', 'JWT_SECRET', 'ENCRYPTION_KEY'];

await boot({
  name: 'strapi',
  title: 'Strapi',
  repoDir: repo,
  inputs: APP,
  async prepare(work) {
    const app = path.join(work, 'app');
    for (const f of APP) cpSync(path.join(repo, f), path.join(app, f), { recursive: true });
    const env = { ...process.env, NODE_ENV: 'production', npm_config_cache: path.join(work, '.npm-cache'), STRAPI_TELEMETRY_DISABLED: 'true' };
    await run('npm', ['ci', '--omit=dev', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: app, env });
    await run(path.join(app, 'node_modules', '.bin', 'strapi'), ['build'], {
      cwd: app, env: { ...env, NODE_OPTIONS: `${process.env.NODE_OPTIONS || ''} --max-old-space-size=2048`.trim() },
    });
    await run('rm', ['-rf', path.join(work, '.npm-cache')]);
  },
  start(work, data, port) {
    const app = path.join(work, 'app');
    if (!process.env.DATABASE_URL) {
      console.log('[studio-boot] DATABASE_URL is not set. Link a Postgres database to this project in CMO Studio.');
    }
    // Local uploads go to the project's own files, so they stay across restarts and deploys.
    const pub = path.join(data, 'public');
    if (!existsSync(path.join(pub, 'uploads'))) {
      mkdirSync(path.join(pub, 'uploads'), { recursive: true });
      cpSync(path.join(repo, 'public', 'robots.txt'), path.join(pub, 'robots.txt'));
    }
    const env = {
      NODE_ENV: 'production',
      HOST: '0.0.0.0',
      PORT: String(port),
      PUBLIC_URL: publicUrl(port),
      STRAPI_PUBLIC_DIR: process.env.STRAPI_PUBLIC_DIR || pub,
      // Secrets: the project's variables if set, else made once and kept in the project's files.
      APP_KEYS: keptSecret(data, 'APP_KEYS', () => Array.from({ length: 4 }, () => randomBytes(16).toString('base64')).join(',')),
    };
    for (const k of SECRETS) env[k] = keptSecret(data, k, () => randomBytes(16).toString('base64'));
    return { cmd: path.join(app, 'node_modules', '.bin', 'strapi'), args: ['start'], cwd: app, env };
  },
});
