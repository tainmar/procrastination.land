//! The MCP server: the same actions as the admin pages, for agents.

mod tools;

use std::sync::{Arc, LazyLock};

use laravel::auth::Auth;
use laravel::context::Context;
use laravel::http::Response;
use laravel::prelude::*;
use rmcp::transport::streamable_http_server::session::never::NeverSessionManager;
use rmcp::transport::{StreamableHttpServerConfig, StreamableHttpService};

use crate::actor::Actor;
use crate::models::User;

/// Who is calling, and the context that database queries and mail need. The SDK runs tools in tasks
/// of its own, which don't inherit it.
#[derive(Clone)]
pub(crate) struct Caller {
    pub actor: Actor,
    pub context: Context,
}

type Service = StreamableHttpService<tools::Server, NeverSessionManager>;

static SERVICE: LazyLock<Service> = LazyLock::new(|| {
    StreamableHttpService::new(
        || Ok(tools::Server::new()),
        Arc::new(NeverSessionManager::default()),
        StreamableHttpServerConfig::default()
            .with_legacy_session_mode(false)
            .with_json_response(true)
            // Laravel already refuses hosts other than ours.
            .disable_allowed_hosts()
            // Agents aren't browsers. A page that calls this has no business doing so.
            .enforce_origin_validation(),
    )
});

pub async fn handle(auth: Auth<User>, request: Request) -> laravel::Result<Response> {
    let actor = Actor::of(&auth).await?;
    // The admin pages use the API. Accepting their cookie here would only widen what a stolen page can do.
    if actor.token.is_none() {
        return Err(laravel::abort_with(401, "MCP needs an access token."));
    }

    let mut request = request.into_http();
    request.extensions_mut().insert(Caller {
        actor,
        context: Context::current().or_abort(500)?,
    });

    Ok(SERVICE.handle(request).await.into_response())
}
