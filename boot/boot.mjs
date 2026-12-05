// Boot helper for CMO Studio templates that package a ready-made Node.js app.
// No dependencies: only Node's own modules, so it runs straight from the deployed package.
//
// Why it exists: on CMO Studio a Node project runs from its deployed package, read-only, and a deploy
// straight from GitHub ships the repository as it is (no npm install, no build). So the first start
// installs and builds the app in a local folder, keeps one packed copy of the result in the project's
// own files (/home/data/<name>/cache) and unpacks it on later starts. While that runs, the app's
// address answers with a short "starting" page, so the platform sees the app as up.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import os from 'node:os';
import path from 'node:path';

const log = (...a) => console.log(`[studio-boot ${new Date().toISOString()}]`, ...a);

/** The project's own files: /home/data/<name> on CMO Studio (kept across restarts and deploys), ./.data elsewhere. */
export function dataDir(name, repoDir) {
  const dir = process.env.STUDIO_DATA_DIR
    || (existsSync('/home/site') && existsSync('/home') ? path.join('/home/data', name) : path.join(repoDir, '.data'));
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** The address people open: PUBLIC_URL, else <slug>.madebycmo.com from the App Service name (<slug>-studio[-xxxx]), else localhost. */
export function publicUrl(port) {
  const set = (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (set) return set.startsWith('http') ? set : `https://${set}`;
  const site = (process.env.WEBSITE_SITE_NAME || '').toLowerCase();
  const m = site.match(/^([a-z0-9-]+?)-studio(?:-[a-z0-9]{4})?$/);
  if (m) return `https://${m[1]}.madebycmo.com`;
  if (process.env.WEBSITE_HOSTNAME) return `https://${process.env.WEBSITE_HOSTNAME}`;
  return `http://localhost:${port}`;
}

/** A secret that is set in the project's variables, else one made once and kept in the project's files. */
export function keptSecret(data, envName, make = () => randomBytes(32).toString('base64url')) {
  const fromEnv = (process.env[envName] || '').trim();
  if (fromEnv) return fromEnv;
  const file = path.join(data, `.${envName.toLowerCase()}`);
  if (existsSync(file)) return readFileSync(file, 'utf8').trim();
  const made = make();
  writeFileSync(file, made, { mode: 0o600 });
  log(`${envName} is not set: using one kept in the project's files (made on the first start).`);
  return made;
}

/** postgres://user:pass@host:port/db?sslmode=require -> parts. */
export function parseDatabaseUrl(url) {
  if (!url) return null;
  const u = new URL(url);
  const mode = (u.searchParams.get('sslmode') || '').toLowerCase();
  return {
    host: u.hostname, port: u.port || '5432', database: decodeURIComponent(u.pathname.replace(/^\//, '')),
    user: decodeURIComponent(u.username), password: decodeURIComponent(u.password),
    ssl: ['require', 'verify-ca', 'verify-full'].includes(mode),
  };
}

export function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    log('$', cmd, args.join(' '));
    const env = { npm_config_update_notifier: 'false', ...(opts.env || process.env) };
    const p = spawn(cmd, args, { stdio: 'inherit', ...opts, env });
    p.on('error', reject);
    p.on('exit', (code, sig) => (code === 0 ? resolve() : reject(new Error(`${cmd} ${args[0] ?? ''} ended with ${sig ?? code}`))));
  });
}

async function sha256File(file) {
  const h = createHash('sha256');
  await pipeline(createReadStream(file), h);
  return h.digest('hex');
}

/** Downloads a file over HTTPS and checks its SHA-256 before use. */
export async function download(url, target, sha256) {
  log('Downloading', url);
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  await pipeline(res.body, createWriteStream(target));
  const got = await sha256File(target);
  if (sha256 && got !== sha256) { rmSync(target, { force: true }); throw new Error(`Checksum mismatch for ${url}: expected ${sha256}, got ${got}`); }
}

/** Official Node.js binary of a given version for this machine, checked against the pinned SHA-256. Returns its bin folder. */
export async function nodeRuntime(dir, version, shas) {
  const plat = `${process.platform === 'darwin' ? 'darwin' : 'linux'}-${process.arch === 'arm64' ? 'arm64' : 'x64'}`;
  const base = `node-v${version}-${plat}`;
  const bin = path.join(dir, base, 'bin');
  if (existsSync(path.join(bin, 'node'))) return bin;
  if (!shas[plat]) throw new Error(`No pinned checksum for Node.js ${version} on ${plat}`);
  mkdirSync(dir, { recursive: true });
  const tgz = path.join(dir, `${base}.tar.gz`);
  await download(`https://nodejs.org/dist/v${version}/${base}.tar.gz`, tgz, shas[plat]);
  await run('tar', ['-xzf', tgz, '-C', dir]);
  rmSync(tgz, { force: true });
  return bin;
}

function startingPage(title) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="15"><title>${title} is starting</title>
<style>body{font-family:Inter,system-ui,sans-serif;background:#111;color:#eee;display:grid;place-items:center;min-height:100vh;margin:0}
main{max-width:30rem;padding:2rem;text-align:center}p{color:#aaa;line-height:1.5}</style></head>
<body><main><h1>${title} is starting</h1><p>The first start installs and builds the app on CMO Studio and takes a few minutes.
Later starts take under a minute. This page reloads by itself.</p></main></body></html>`;
}

/**
 * name: folder name for the project's files; title: shown on the starting page.
 * inputs: files and folders (relative to the repository) whose content decides when to rebuild.
 * prepare(work, data): installs and builds into the empty folder `work`.
 * start(work, data, port): returns { cmd, args, cwd, env } to run the app on `port`.
 */
export async function boot({ name, title, repoDir, inputs, salt = '', prepare, start }) {
  const port = Number(process.env.PORT || 8080);
  const data = dataDir(name, repoDir);

  // 1. Answer at once, so the platform sees the app up while it installs.
  const holder = createServer((req, res) => {
    if (req.url.startsWith('/robots933456.txt')) { res.writeHead(200).end(); return; }
    res.writeHead(503, { 'content-type': 'text/html; charset=utf-8', 'retry-after': '15', 'cache-control': 'no-store' });
    res.end(startingPage(title));
  });
  await new Promise((ok) => holder.listen(port, '0.0.0.0', ok));
  log(`Starting page on port ${port}; project files in ${data}`);

  // 2. What to run: one build per version of the inputs, kept packed in the project's files.
  const h = createHash('sha256').update(`${salt}|${process.platform}-${process.arch}`);
  const walk = (rel) => {
    const full = path.join(repoDir, rel);
    if (!statSync(full).isDirectory()) { h.update(rel).update(readFileSync(full)); return; }
    for (const e of readdirSync(full).sort()) if (!['node_modules', '.data', '.git'].includes(e)) walk(path.join(rel, e));
  };
  for (const f of inputs) walk(f);
  const key = h.digest('hex').slice(0, 16);
  const work = process.env.STUDIO_WORK_DIR || path.join(os.tmpdir(), `${name}-${key}`);
  const cacheDir = path.join(data, 'cache');
  const packed = path.join(cacheDir, `${key}.tgz`);
  mkdirSync(cacheDir, { recursive: true });

  const fresh = () => { rmSync(work, { recursive: true, force: true }); mkdirSync(work, { recursive: true }); };
  try {
    if (existsSync(path.join(work, '.ready'))) {
      log('Build found in', work);
    } else {
      let ready = false;
      if (existsSync(packed)) {
        log('Unpacking the kept build', packed);
        fresh();
        try { await run('tar', ['-xzf', packed, '-C', work]); ready = true; }
        catch (e) { log('The kept build could not be unpacked, building again:', e.message); rmSync(packed, { force: true }); }
      }
      if (!ready) {
        log('First start of this version: installing and building. This takes a few minutes.');
        fresh();
        const t0 = Date.now();
        await prepare(work, data);
        log(`Built in ${Math.round((Date.now() - t0) / 1000)} s. Keeping a packed copy for the next starts.`);
        const tmp = `${packed}.${process.pid}.tmp`;
        try {
          await run('tar', ['-czf', tmp, '-C', work, '.']);
          renameSync(tmp, packed);
          // Keep only this version: the project's files are shared space.
          for (const f of readdirSync(cacheDir)) if (f !== path.basename(packed)) rmSync(path.join(cacheDir, f), { force: true, recursive: true });
          log(`Packed copy: ${(statSync(packed).size / 1048576).toFixed(0)} MB`);
        } catch (e) {
          // No room to keep a copy: the app still starts, and the next start builds again.
          log('Could not keep a packed copy:', e.message);
          rmSync(tmp, { force: true });
        }
      }
      writeFileSync(path.join(work, '.ready'), key);
    }
  } catch (e) {
    log('Install or build failed:', e.message);
    rmSync(work, { recursive: true, force: true });
    holder.close();
    process.exit(1);   // the platform starts the app again
  }

  // 3. Hand the port over to the app.
  const closed = new Promise((ok) => holder.close(ok));
  holder.closeAllConnections();
  await closed;
  const s = await start(work, data, port);
  log('Starting', title);
  const child = spawn(s.cmd, s.args, { cwd: s.cwd, env: { ...process.env, ...s.env }, stdio: 'inherit' });
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => child.kill(sig));
  child.on('exit', (code, sig) => { log(`${title} stopped (${sig ?? code})`); process.exit(code ?? 1); });
}
