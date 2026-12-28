# ProcrastiNation

`README.md` explains the product, how to run it and how it is deployed. `apps/api/AGENTS.md` has the API's layout and conventions.

## Choices

- **MCP first**: a capability is an action in `apps/api/src/actions`, called by both an MCP tool and an HTTP handler, with the authorization inside the action. It is done when an agent can use it.
- **MCP safeguards**: scoped tokens, `confirm` on what deletes or sends, an audit log, a rate limit per token. An error message must never reveal what the token's scopes don't cover.
- **API contract**: `apps/api/openapi.json` comes from the code, and `apps/web/src/lib/api-schema.d.ts` from it. Commit both. CI fails when either is out of date.
- **Auth**: built in, chosen over a hosted provider. Passwords and sessions for people, bearer tokens for agents. No OAuth, so it works in Claude Code but not as a claude.ai connector.
- **Postgres only**, also for the queue, the cache and sessions. No Redis.
- **Data stays in the EU**: Railway's Amsterdam region, Resend's `eu-west-1`.

## Ask first

Merging to `main` deploys to production. Ask before that, before anything that costs money, before a migration that drops or rewrites data, and before adding a package that is neither official nor widely used.

## Gotchas

- Laravel for Rust changes between releases. Read the docs of the installed version, not your memory of PHP Laravel.
- The API trusts only the last address in `X-Forwarded-For`, and rate limits by it. `apps/web/Caddyfile` puts Railway's `X-Real-IP` there. Another proxy in between would make all visitors share one limit.
- Never expose `api` publicly: it believes whatever proxy calls it.
- Password links carry their token after the `#`, so it stays out of the request logs. Keep it there.
- Newsletter links open a page with a button, because mail scanners follow every link in an email.
- The scheduler runs in UTC. Friday 11:59 in Paris is two UTC times, checked at run time.
- On Railway, turn on the service's **Traced** switch and don't set the `OTEL_*` endpoint yourself.
- `openapi-typescript` needs TypeScript 5, so TypeScript is pinned.

## The site's look and voice

Thick black borders, hard shadows, no rounded corners, mint `#94e8b4`. The shadcn components in `apps/web/src/components/ui` are already restyled, so use them as they are. Short, dry sentences that make fun of work and never of the visitor. An error says what to do next.
