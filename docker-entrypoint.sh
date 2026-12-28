#!/bin/sh
set -eu

# Membaca secrets dari Docker Compose (/run/secrets/*) agar tidak disimpan di env plaintext atau Git
if [ -f /run/secrets/database_url ]; then
  export DATABASE_URL="$(tr -d '\r\n' < /run/secrets/database_url)"
fi

if [ -f /run/secrets/auth_secret ]; then
  export BETTER_AUTH_SECRET="$(tr -d '\r\n' < /run/secrets/auth_secret)"
fi

if [ -f /run/secrets/advisory_token ]; then
  export SECURITY_ADVISORY_TOKEN="$(tr -d '\r\n' < /run/secrets/advisory_token)"
fi

exec "$@"
