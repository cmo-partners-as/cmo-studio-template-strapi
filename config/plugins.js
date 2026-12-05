const allowedMediaTypes = [
  'image/*',
  'video/*',
  'audio/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.*',
  'text/plain',
  'text/csv',
];

const deniedTypes = [
  'image/svg+xml',
  'application/vnd.microsoft.portable-executable',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-executable',
  'application/x-dosexec',
  'application/x-sh',
  'text/x-shellscript',
  'application/x-mach-binary',
];

// Uploads: CMO Studio Storage when the project has a bucket (STORAGE_URL and STORAGE_TOKEN are set),
// else Strapi's local provider, writing into the container (create the bucket before the first upload: see README.md).
module.exports = ({ env }) => {
  const studio = env('STORAGE_URL') && env('STORAGE_TOKEN') && env('STORAGE_PUBLIC_URL');
  return {
    'users-permissions': {
      config: {
        jwtManagement: 'refresh',
        sessions: {
          httpOnly: true,
        },
      },
    },
    upload: {
      config: {
        ...(studio
          ? {
              provider: 'strapi-provider-upload-cmo-studio',
              providerOptions: {
                url: env('STORAGE_URL'),
                token: env('STORAGE_TOKEN'),
                publicUrl: env('STORAGE_PUBLIC_URL'),
                bucket: env('STORAGE_BUCKET', 'uploads'),
              },
            }
          : {}),
        security: {
          allowedTypes: allowedMediaTypes,
          deniedTypes,
        },
      },
    },
  };
};
