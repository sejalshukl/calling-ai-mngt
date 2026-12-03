#!/usr/bin/env bash
set -e

PORT_TO_USE="${PORT:-8080}"
sed -ri -e "s/Listen 80/Listen ${PORT_TO_USE}/g" /etc/apache2/ports.conf
sed -ri -e "s/:80>/:${PORT_TO_USE}>/g" /etc/apache2/sites-available/*.conf

php artisan config:clear
php artisan migrate --force
php artisan db:seed --force || true

exec apache2-foreground
