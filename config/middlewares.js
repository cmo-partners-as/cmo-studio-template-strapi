// Pictures and videos from CMO Studio Storage (files.madebycmo.com) are allowed in the admin panel.
module.exports = ({ env }) => {
  const storage = env('STORAGE_PUBLIC_URL') ? new URL(env('STORAGE_PUBLIC_URL')).origin : null;
  const media = ["'self'", 'data:', 'blob:', 'market-assets.strapi.io', ...(storage ? [storage] : [])];
  return [
    'strapi::logger',
    'strapi::errors',
    {
      name: 'strapi::security',
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            'connect-src': ["'self'", 'https:'],
            'img-src': media,
            'media-src': media,
            upgradeInsecureRequests: null,
          },
        },
      },
    },
    'strapi::cors',
    'strapi::poweredBy',
    'strapi::query',
    'strapi::body',
    'strapi::session',
    'strapi::favicon',
    'strapi::public',
  ];
};
