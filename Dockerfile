# Strapi on CMO Studio: this repository's Strapi project, installed from package-lock.json and built (admin panel included)
# on Node.js 22, then started with `strapi start` on PORT, which CMO Studio sets.
FROM node:22.23.5-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb AS build
WORKDIR /app
ENV NODE_ENV=production STRAPI_TELEMETRY_DISABLED=true
COPY package.json package-lock.json ./
COPY providers ./providers
RUN npm ci --omit=dev --no-audit --no-fund --loglevel=error
COPY . .
RUN NODE_OPTIONS=--max-old-space-size=2048 ./node_modules/.bin/strapi build && rm -rf /root/.npm

FROM node:22.23.5-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb
WORKDIR /app
ENV NODE_ENV=production STRAPI_TELEMETRY_DISABLED=true HOST=0.0.0.0 PORT=1337
COPY --from=build --chown=node:node /app /app
# Strapi's local upload provider needs this folder at start (Studio Storage is used once STORAGE_BUCKET is set).
RUN mkdir -p /app/public/uploads && chown -R node:node /app/public
USER node
EXPOSE 1337
CMD ["./node_modules/.bin/strapi", "start"]
