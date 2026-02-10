# ──────────────────────────────────────────────
# Dockerfile — PostgreSQL with extensions
# ──────────────────────────────────────────────

FROM postgres:16-alpine

# Install PostGIS and other useful extensions
RUN apk add --no-cache \
    postgis \
    && rm -rf /var/cache/apk/*

# Copy init scripts
COPY docker/init-db/ /docker-entrypoint-initdb.d/

EXPOSE 5432
