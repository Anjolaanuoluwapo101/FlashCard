# syntax=docker/dockerfile:1

# --- Shared base: PHP 8.3 with every extension composer.lock and the app need ---
FROM php:8.3-fpm-alpine3.22 AS base
ADD https://github.com/mlocati/docker-php-extension-installer/releases/download/2.7.12/install-php-extensions /usr/local/bin/
# build-base: the extension installer expects gcc, which this Alpine release no longer pulls in by itself
RUN chmod +x /usr/local/bin/install-php-extensions     && apk add --no-cache --virtual .ext-build-deps build-base autoconf     && install-php-extensions pdo_pgsql gd zip intl bcmath opcache pcntl ffi     && apk del .ext-build-deps     && apk add --no-cache nginx supervisor gettext unzip git     && php -v

# --- PHP dependencies (production only); same PHP as runtime so the lock file resolves ---
FROM base AS vendor
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction
COPY . .
RUN composer dump-autoload --no-dev --optimize --no-scripts

# --- Frontend build; vite aliases ziggy-js to vendor/, so it needs the PHP deps ---
FROM node:22-alpine AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY --from=vendor /app /app
RUN npm run build

# --- Runtime: nginx + php-fpm under supervisord ---
FROM base AS runtime
WORKDIR /var/www/html
COPY --from=vendor /app /var/www/html
COPY --from=assets /app/public/build /var/www/html/public/build

COPY docker/nginx.conf.template /etc/nginx/nginx.conf.template
COPY docker/supervisord.conf /etc/supervisord.conf
COPY docker/php.ini /usr/local/etc/php/conf.d/zz-app.ini
COPY docker/php-fpm.conf /usr/local/etc/php-fpm.d/zz-app.conf
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh

RUN chmod +x /usr/local/bin/entrypoint.sh \
    && mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache

# Render injects PORT at runtime; the entrypoint wires it into nginx.
ENV PORT=10000
EXPOSE 10000
ENTRYPOINT ["entrypoint.sh"]
