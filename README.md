[![Deploy on CMO Studio](https://studio.cmopartners.co/deploy-button.svg)](https://studio.cmopartners.co/deploy?repo=https%3A%2F%2Fgithub.com%2Fcmo-partners-as%2Fcmo-studio-template-strapi)

# Strapi on CMO Studio

Self-host [Strapi](https://strapi.io), the open-source headless CMS, in one click. You get your own Strapi with an admin panel for your editors, a REST API for your website or app, its own Postgres database and a secure HTTPS address.

![Strapi running on CMO Studio](docs/screenshot.png)

**For AI agents:** the CMO Studio guide is at https://studio.cmopartners.co/llms.txt. Content types are code in `src/api`; see "Change the content types" below.

## What you get

- Strapi 5.65.0 (JavaScript project) with Users & Permissions, built into a container image on Node.js 22 and run as a container project
- Content in your own Postgres database on CMO Studio, with daily backups
- A starter collection type, **Article** (title, slug, summary, content, cover picture), to rename, change or delete
- Uploads in a public CMO Studio Storage bucket
- Secrets (`APP_KEYS`, `ADMIN_JWT_SECRET` and the others) made for you at the deploy and kept in the project's settings
- The first admin made at the first start from `ADMIN_EMAIL` and `ADMIN_PASSWORD`, so a new Strapi is never open to whoever finds it first

## After the deploy

1. Wait for the deploy to finish: CMO Studio installs Strapi, builds the admin panel into the image and starts it, usually within 5 to 10 minutes.
2. Open `https://<project>.madebycmo.com/admin` and sign in. The email is `ADMIN_EMAIL` (empty: `admin@<project>.madebycmo.com`) and the password is in the project's Variables: `ADMIN_PASSWORD`. Change both later in Strapi, under your profile.
3. Create a public Storage bucket named `uploads` for the project (in CMO Studio or by asking your AI agent) before the first upload. Strapi restarts with the bucket's settings and sends pictures and files there.

## Change the content types

In production Strapi's Content-Type Builder is read-only: this is how Strapi works, so content types are code. Ask your AI agent to add or change them in `src/api/<name>/content-types/<name>/schema.json` (with its controller, routes and service, like `src/api/article`), or run `npm run develop` on your laptop, build them in the admin panel there and commit the files. Deploy, and the new image builds them in. Strapi changes the database tables by itself.

## Settings

| Name | Needed | What it does |
|---|---|---|
| `DATABASE_URL` | set by CMO Studio | Postgres connection. Set when the database is linked to the project. |
| `APP_KEYS`, `ADMIN_JWT_SECRET`, `API_TOKEN_SALT`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY` | set by CMO Studio | Strapi's secrets, made for you at the deploy. Keep them: changing them later signs everyone out and breaks existing API tokens. |
| `ADMIN_PASSWORD` | set by CMO Studio | The first admin's password, used when Strapi creates the first admin at its first start. Made for you at the deploy. |
| `ADMIN_EMAIL` | no | The first admin's email, used at the first start. Empty: `admin@<project>.madebycmo.com`. |
| `STORAGE_URL`, `STORAGE_TOKEN`, `STORAGE_PUBLIC_URL` | set by CMO Studio | Put in the project when it gets its first Storage bucket. With them, uploads go to Storage. |
| `STORAGE_BUCKET` | no | The public bucket for uploads. Default `uploads`. |
| `PUBLIC_URL` | no | Your own address, e.g. `https://cms.yourcompany.com`. Empty: `https://<project>.madebycmo.com` (`STUDIO_URL`, set by CMO Studio). |

## How it works

`cmo-studio.json` says `"runtime": "docker"`, so CMO Studio builds the `Dockerfile` in this repository and runs it as a container project (port 1337, size medium: 0.5 vCPU and 1 GiB):

1. A build stage on Node.js 22 (pinned by digest) installs the project from `package-lock.json` and runs `strapi build`.
2. The final image holds the built project and starts it with `strapi start` on the port CMO Studio routes to.
3. Before Strapi listens, the app's bootstrap (`src/index.js`) runs `studio/first-admin.js`: while there is no admin user yet, it creates the first super admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD` with Strapi's own `createFirstAdmin`, the call behind the registration page. Once an admin exists it does nothing. In production without `ADMIN_PASSWORD` and without an admin, Strapi does not start.

Uploads go to CMO Studio Storage through the small provider in `providers/strapi-provider-upload-cmo-studio` (a public bucket; the app's server uploads with `STORAGE_TOKEN`, browsers load files from `files.madebycmo.com`).

## Run it on your laptop

You need Node.js 22 and a Postgres database:

```
npm install
DATABASE_URL=postgres://user:pw@localhost:5432/strapi npm run develop
```

`npm run develop` needs the secrets in a `.env` file (see `.env.example`); with `ADMIN_EMAIL` and `ADMIN_PASSWORD` there, the first admin is made at the start, otherwise you register it at `/admin` as usual. With Docker you can also run it the way CMO Studio does: `docker build -t strapi-studio .`, then `docker run` with `DATABASE_URL` and the secrets.

## Limits

- The Content-Type Builder is read-only in production (see above).
- Uploads need the Storage bucket: create it before the first upload.
- No email provider is set up, so Strapi cannot send password-reset emails yet.

## Licence

Strapi Community Edition is under the [MIT licence](https://github.com/strapi/strapi/blob/develop/LICENSE). This template is not made or endorsed by Strapi. The files in this repository are under the MIT licence (`LICENSE`).
