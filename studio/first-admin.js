'use strict';

// CMO Studio: a new Strapi lets the first visitor of /admin register as its super admin, so a fresh deploy could be claimed by
// a stranger. This runs in the app's bootstrap (src/index.js), which Strapi finishes before it listens: while there is no
// admin user yet, it creates the first super admin from ADMIN_EMAIL and ADMIN_PASSWORD with Strapi's own createFirstAdmin
// (the same call as the registration page: it locks, refuses when an admin exists and hashes the password with bcrypt).
// Once any admin exists it does nothing, so changing the admin's email or password in Strapi is kept.
// In production without ADMIN_PASSWORD and without an admin, Strapi does not start: the registration page would be open.

function defaultEmail(env) {
  for (const raw of [env.STUDIO_URL, env.PUBLIC_URL]) {
    try {
      if (raw) return `admin@${new URL(/^https?:\/\//.test(raw) ? raw : `https://${raw}`).hostname}`;
    } catch {
      // not an address: try the next one
    }
  }
  return 'admin@example.com';
}

module.exports = async function ensureFirstAdmin(strapi, env = process.env) {
  const users = strapi.service('admin::user');
  if (await users.exists()) return 'exists';

  const password = env.ADMIN_PASSWORD || '';
  if (!password.trim()) {
    const message = 'No admin user yet and ADMIN_PASSWORD is not set, so the first visitor of /admin would become the admin.';
    if (env.NODE_ENV === 'production') {
      throw new Error(`[studio] ${message} Strapi does not start like this: set ADMIN_PASSWORD in the project's Variables (CMO Studio makes it at the deploy) and restart.`);
    }
    strapi.log.warn(`[studio] ${message} Set ADMIN_PASSWORD in .env to have the admin made at the start.`);
    return 'skipped';
  }

  const email = (env.ADMIN_EMAIL || '').trim().toLowerCase() || defaultEmail(env);
  try {
    await users.createFirstAdmin({ email, firstname: 'Admin', password });
  } catch (e) {
    if (await users.exists()) return 'exists';   // another instance made it at the same moment
    throw e;
  }
  strapi.log.info(`[studio] Created the first admin, ${email}, with the password ADMIN_PASSWORD from the project's Variables.`);
  return 'created';
};

module.exports.defaultEmail = defaultEmail;
