# API

Laravel for Rust. It serves JSON to `apps/web`, MCP to agents, and runs the newsletter. No pages: the only HTML here is email.

- `src/actions/`: everything the application can do, authorization included. HTTP handlers and MCP tools only translate to and from these. A new capability starts here and gets both.
- `src/http/handlers/`: the JSON endpoints. Each carries a `#[utoipa::path]`; add it to `src/openapi.rs` too.
- `src/mcp/tools.rs`: the MCP tools. Each needs a scope in `scope()`. One that deletes or sends takes a `confirm` argument and says `destructive_hint = true`.
- `src/actor.rs`: who is calling, and the token scopes.
- `src/console/`: the schedule and the commands that run on every deploy.
- `resources/views/mail/`: the emails.
- `database/data/published-links.json`: the links from before the rewrite, imported into an empty database.

## Commands

- `cargo run -- serve`, `cargo run -- queue:work`, `cargo run -- schedule:work`
- `cargo test`, `cargo clippy --all-targets`, `cargo fmt`
- `cargo run -- openapi > openapi.json` after changing an endpoint, then `npm run api` in `apps/web`. A test fails when the committed file is out of date.

## Conventions

- Never guess Laravel for Rust APIs from Laravel PHP or from other Rust frameworks. The `writing-laravel-rust-apps` skill finds the docs bundled with the installed version.
- Migrations only go forward. Never edit one that has been deployed.
- Test through HTTP or MCP, with `mail::fake` and friends. Bind the fake (`let mail = mail::fake()`): dropping it restores the real thing.
- Comments say why, never what.
