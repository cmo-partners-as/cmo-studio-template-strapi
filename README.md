[![Deploy on CMO Studio](https://studio.cmopartners.co/deploy-button.svg)](https://studio.cmopartners.co/deploy?repo=https%3A%2F%2Fgithub.com%2Fcmo-partners-as%2Fcmo-studio-template-strapi)

# Strapi on CMO Studio

Self-host [Strapi](https://strapi.io), the open-source headless CMS, in one click. You get your own Strapi with an admin panel for your editors, a REST API for your website or app, its own Postgres database and a secure HTTPS address.

![Strapi running on CMO Studio](docs/screenshot.png)

**For AI agents:** the CMO Studio guide is at https://studio.cmopartners.co/llms.txt. Content types are code in `src/api`; see "Change the content types" below.

## What you get

- Strapi 5.65.0 (JavaScript project) with Users & Permissions
- Content in your own Postgres database on CMO Studio, with daily backups
- A starter collection type, **Article** (title, slug, summary, content, cover picture), to rename, change or delete
- Uploads in CMO Studio Storage once the project has a public bucket, else in the project's own files
- Secrets (`APP_KEYS`, `ADMIN_JWT_SECRET` and the others) made on the first start and kept in the project's files, unless you set your own

## After the deploy

1. Wait for the first start. It installs Strapi and builds the admin panel: about 5 to 10 minutes; the address shows a "starting" page until then.
2. Open `https://<project>.madebycmo.com/admin` and create the admin account at once. The first person who opens a new Strapi becomes its admin.
3. Optional: create a public Storage bucket named `uploads` for the project (in CMO Studio or by asking your AI agent). From the next restart, pictures and files go there.

## Change the content types

In production Strapi's Content-Type Builder is read-only: this is how Strapi works, so content types are code. Ask your AI agent to add or change them in `src/api/<name>/content-types/<name>/schema.json` (with its controller, routes and service, like `src/api/article`), or run `npm run develop` on your laptop, build them in the admin panel there and commit the files. Deploy, and the next start builds them in. Strapi changes the database tables by itself.

## Settings

| Name | Needed | What it does |
|---|---|---|
| `DATABASE_URL` | set by CMO Studio | Postgres connection. Set when the database is linked to the project. |
| `APP_KEYS`, `ADMIN_JWT_SECRET`, `API_TOKEN_SALT`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY` | no | Strapi's secrets. Empty: made on the first start and kept in the project's files. Set your own only on a new project: changing them later signs everyone out and breaks existing API tokens. |
| `STORAGE_URL`, `STORAGE_TOKEN`, `STORAGE_PUBLIC_URL` | set by CMO Studio | Put in the project when it gets its first Storage bucket. With them, uploads go to Storage. |
| `STORAGE_BUCKET` | no | The public bucket for uploads. Default `uploads`. |
| `PUBLIC_URL` | no | Your own address, e.g. `https://cms.yourcompany.com`. Empty: `https://<project>.madebycmo.com`. |

## How it works

CMO Studio runs Node.js projects from the deployed package, read-only, and a deploy from GitHub ships the repository as it is. Strapi needs `npm install` and a build of its admin panel, so `start.mjs` does that on the first start of each version of your code:

1. It answers on the app's port at once with a "starting" page, so the platform sees the app up.
2. It copies the project to a local folder, installs it from `package-lock.json` and runs `strapi build`.
3. It keeps one packed copy of the result in the project's files (`/home/data/strapi/cache`). Later starts of the same code unpack it; a deploy that changes the code builds again.
4. It starts Strapi on the app's port with the public address and the secrets.

Uploads go to CMO Studio Storage through the small provider in `providers/strapi-provider-upload-cmo-studio` (a public bucket; the app's server uploads with `STORAGE_TOKEN`, browsers load files from `files.madebycmo.com`). Without a bucket, Strapi's local provider writes to `/home/data/strapi/public/uploads`, which stays across restarts and deploys.

## Run it on your laptop

You need Node.js 22 and a Postgres database:

```
npm install
DATABASE_URL=postgres://user:pw@localhost:5432/strapi npm run develop
```

`npm run develop` needs the secrets in a `.env` file (see Strapi's `.env.example`). `node start.mjs` runs it the way CMO Studio does, secrets included.

## Limits

- The Content-Type Builder is read-only in production (see above).
- The first start of each new version builds Strapi: about 5 to 10 minutes and about 1.5 GB of memory.
- Files uploaded before the Storage bucket existed stay in the project's own files.
- No email provider is set up, so Strapi cannot send password-reset emails yet.

## Licence

Strapi Community Edition is under the [MIT licence](https://github.com/strapi/strapi/blob/develop/LICENSE). This template is not made or endorsed by Strapi. The files in this repository are under the MIT licence (`LICENSE`).
