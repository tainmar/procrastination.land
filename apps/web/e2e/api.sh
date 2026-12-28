#!/bin/sh
# The real API on an empty database, with emails written to a log that the tests read.
set -eu
cd "$(dirname "$0")/../../api"
export DATABASE_URL="${E2E_DATABASE_URL:-postgres://postgres:postgres@127.0.0.1:5432/procrastination_e2e}"
export APP_KEY="base64:$(head -c 32 /dev/urandom | base64)" APP_ENV=local APP_URL=http://localhost:4173
export ADMIN_EMAIL=admin@example.com MAIL_MAILER=log QUEUE_CONNECTION=sync LOG_CHANNEL=stdout LOG_FORMAT=json
export SERVER_PORT=8010 BCRYPT_ROUNDS=4 SENTRY_DSN=
cargo build --quiet
./target/debug/procrastination-api migrate:fresh --force
./target/debug/procrastination-api links:import
./target/debug/procrastination-api admin:ensure
exec ./target/debug/procrastination-api serve > "$E2E_LOG"
