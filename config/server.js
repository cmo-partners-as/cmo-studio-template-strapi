module.exports = ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // The public address (https://<project>.madebycmo.com or your domain); start.mjs fills it in on CMO Studio.
  url: env('PUBLIC_URL', ''),
  // CMO Studio's HTTPS front sits before the app.
  proxy: env.bool('IS_PROXIED', true),
  app: {
    keys: env.array('APP_KEYS'),
  },
  // Local uploads (when no Storage bucket is set up) live in the project's own files, kept across deploys.
  dirs: {
    public: env('STRAPI_PUBLIC_DIR', './public'),
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
});
