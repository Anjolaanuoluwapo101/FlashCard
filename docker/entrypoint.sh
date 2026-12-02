#!/bin/sh
set -eu

# nginx cannot read env vars, so render the listen port into its config.
envsubst '${PORT}' < /etc/nginx/nginx.conf.template > /etc/nginx/nginx.conf

php artisan config:cache
php artisan route:cache
php artisan view:cache
chown -R www-data:www-data storage bootstrap/cache

# Migrations use the direct (non-pooled) Neon URL when provided; pgbouncer is a poor fit for DDL.
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
    DB_URL="${DB_MIGRATE_URL:-${DB_URL:-}}" php artisan migrate --force
fi

exec supervisord -c /etc/supervisord.conf
