# ProcrastiNation

Where productivity comes to die: [procrastination.land](https://procrastination.land), a hand-picked list of websites for people with better things to do, and a newsletter with two more every Friday.

- `apps/api`: Laravel for Rust, on Postgres. JSON for the site, MCP for agents, and the newsletter.
- `apps/web`: React, TypeScript and shadcn/ui. The public site and the admin.

## Run it

You need Rust, Node 24 and Postgres.

```bash
cd apps/api
cp .env.example .env
createdb procrastination
cargo run -- key:generate
cargo run -- migrate
cargo run -- links:import
ADMIN_EMAIL=you@example.com cargo run -- admin:ensure
cargo run -- serve
```

```bash
cd apps/web
npm install
npm run dev
```

The site is on http://localhost:5173. For your first password, use "Forgot your password?" on `/admin`. Emails are printed in the API's log, not sent.

`cargo test` runs in `apps/api`, `npm run e2e` in `apps/web`. The latter needs a `procrastination_e2e` database, which it wipes on every run.

## Links

A link is **suggested** by a visitor, or **queued** by an admin or an agent. The first two complete ones in the queue go out every Friday at 11:59 in Paris, and are **published** on the site at that moment. **Rejected** ones are kept, so that nobody suggests them twice. With fewer than two complete links nothing goes out, and the admins get an email the day before.

## Let an agent do it

Create a token in the admin, under Tokens. It shows a command such as:

```bash
claude mcp add --transport http procrastination https://procrastination.land/api/mcp --header "Authorization: Bearer pcr_..."
```

A token only does what you tick. Deleting and sending also need the agent to repeat what it is about to delete or send, and every call ends up in the admin's log.

## Production

One Railway project in the EU, with these services. Railway no longer takes these settings from a file, so this is the record of them.

| Service | Root directory | Start command | Notes |
| --- | --- | --- | --- |
| `web` | `/apps/web` | from the image | The only public one. Passes `/api` and `/auth` on to `api`. |
| `api` | `/apps/api` | from the image | Health check `/up`. Pre-deploy: `sh -c "./procrastination-api migrate --force && ./procrastination-api links:import && ./procrastination-api admin:ensure"` |
| `worker` | `/apps/api` | `./procrastination-api queue:work` | Sends the emails. |
| `scheduler` | `/apps/api` | `./procrastination-api schedule:work` | One replica only. |
| `Postgres` | | | Daily, weekly and monthly backups. |

`api`, `worker` and `scheduler` need the same variables: `APP_KEY`, `APP_URL`, `DATABASE_URL`, `CACHE_STORE=database`, `SESSION_DRIVER=database`, `QUEUE_CONNECTION=database`, `MAIL_MAILER=resend`, `RESEND_API_KEY`, and optionally `SENTRY_DSN`. `api` also takes `ADMIN_EMAIL`, which creates the first admin. `web` takes `API_URL`, and optionally `VITE_SENTRY_DSN` at build time.

`APP_URL` is where emails send people. Until the real domain works it is the Railway address. After that, set it to `https://${{web.RAILWAY_PUBLIC_DOMAIN}}`, which is also right in the environment each pull request gets.

`api`, `worker` and `scheduler` each build the same image. A push only rebuilds the services whose folder changed.
