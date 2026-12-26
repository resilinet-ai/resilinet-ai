# Caddy with the web UI built in (B-36, FR-11.2). Build from the repository root:
#   docker build -f deploy/caddy/Dockerfile .
# Stage 1 builds web/ from its lockfile (npm ci, no install scripts) and runs its checks;
# stage 2 is Caddy serving the static files and proxying /v1 to rai-api.
# Both base images are pinned by digest (B-40: NFR-SEC-3).
FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci --ignore-scripts --no-fund --no-audit
COPY web/ ./
RUN npm run check

FROM caddy:2.11.9@sha256:ba5419d52b77fc3e52d78418342ed27f009d9d36dbae790d12a5dfbbde1b4ab7
# CVE-2026-4738 (critical, fixed in zlib 1.4-r0) is not in the pinned base yet. apk checks
# Alpine's package signatures; drop this once Dependabot brings a base that has the fix.
RUN apk upgrade --no-cache zlib
COPY deploy/caddy/Caddyfile /etc/caddy/Caddyfile
COPY --from=web /web/dist /srv
