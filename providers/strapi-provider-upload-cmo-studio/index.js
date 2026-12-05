'use strict';
// Strapi upload provider for CMO Studio Storage.
// Uploads go to a public bucket of this project: PUT {STORAGE_URL}/<bucket>/files/<path> with the project's
// STORAGE_TOKEN (server side only), and files are shown from {STORAGE_PUBLIC_URL}/<bucket>/<path>.
// CMO Studio puts STORAGE_URL, STORAGE_TOKEN and STORAGE_PUBLIC_URL into the project when its first bucket is made.

const { Readable } = require('node:stream');

const clean = (s) => String(s || '').replace(/\/+$/, '');
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');

module.exports = {
  init({ url, token, publicUrl, bucket = 'uploads', folder = '' } = {}) {
    if (!url || !token || !publicUrl) throw new Error('CMO Studio Storage: STORAGE_URL, STORAGE_TOKEN and STORAGE_PUBLIC_URL are needed.');
    const api = `${clean(url)}/${encodeURIComponent(bucket)}/files`;
    const pub = `${clean(publicUrl)}/${encodeURIComponent(bucket)}`;
    const key = (file) => [folder, file.path, `${file.hash}${file.ext}`].filter(Boolean).join('/');

    async function put(file, body) {
      const path = key(file);
      const res = await fetch(`${api}/${enc(path)}`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${token}`, 'content-type': file.mime || 'application/octet-stream' },
        body,
        duplex: 'half',
      });
      if (!res.ok) throw new Error(`CMO Studio Storage refused the upload (${res.status}): ${(await res.text()).slice(0, 300)}`);
      file.url = `${pub}/${enc(path)}`;
    }

    return {
      async upload(file) {
        await put(file, file.buffer ?? (file.stream ? Readable.toWeb(file.stream) : undefined));
      },
      async uploadStream(file) {
        await put(file, Readable.toWeb(file.stream));
      },
      async delete(file) {
        const res = await fetch(`${api}/${enc(key(file))}`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } });
        if (!res.ok && res.status !== 404) throw new Error(`CMO Studio Storage refused the delete (${res.status})`);
      },
      isPrivate() {
        return false;
      },
    };
  },
};
