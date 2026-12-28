FROM rust:1.100-bookworm AS build
WORKDIR /app

# Dependencies on their own first, so that a change to our code doesn't rebuild them.
COPY Cargo.toml Cargo.lock build.rs ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && touch src/lib.rs \
    && cargo build --release --locked \
    && rm -r src

COPY . .
RUN touch src/main.rs src/lib.rs && cargo build --release --locked

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=build /app/target/release/procrastination-api ./
COPY resources/views ./resources/views
RUN mkdir -p public storage/framework storage/logs storage/app && useradd --system app && chown -R app storage
USER app
# What is the same everywhere. Secrets and addresses come from the environment.
ENV APP_NAME=ProcrastiNation APP_ENV=production APP_DEBUG=false \
    SERVER_HOST=0.0.0.0 SERVER_PORT=8000 LOG_CHANNEL=stdout LOG_FORMAT=json \
    CACHE_STORE=database SESSION_DRIVER=database QUEUE_CONNECTION=database \
    MAIL_MAILER=resend MAIL_FROM_NAME=ProcrastiNation MAIL_FROM_ADDRESS=newsletter@procrastination.land
EXPOSE 8000
# The same image runs three services: this one, `queue:work` and `schedule:work`.
CMD ["./procrastination-api", "serve"]
