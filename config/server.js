module.exports = ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  // The public address: your own domain (PUBLIC_URL), else https://<project>.madebycmo.com (STUDIO_URL, set by CMO Studio).
  url: env('PUBLIC_URL', env('STUDIO_URL', '')),
  // CMO Studio's HTTPS front sits before the app.
  proxy: env.bool('IS_PROXIED', true),
  app: {
    keys: env.array('APP_KEYS'),
  },
  // Local uploads, used only until the project has a Storage bucket (config/plugins.js).
  dirs: {
    public: env('STRAPI_PUBLIC_DIR', './public'),
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
});
