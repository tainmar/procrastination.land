use std::time::Instant;

use laravel::auth::Auth;
use laravel::http::{Method, Next, middleware};
use laravel::prelude::*;
use serde_json::json;

use crate::actions::audit::{self, Record};
use crate::actor::Actor;
use crate::models::{Channel, Outcome, User};

/// Records every change made through the admin API. MCP calls are recorded by the MCP server.
#[middleware]
pub async fn audit_changes(auth: Auth<User>, request: Request, next: Next) -> laravel::Result<Response> {
    if matches!(*request.method(), Method::GET | Method::HEAD) {
        return Ok(next.run(request).await);
    }

    let actor = Actor::of(&auth).await?;
    let action = format!("{} {}", request.method(), request.path());
    let started = Instant::now();
    let response = next.run(request).await;
    let status = response.status();

    audit::record(Record {
        channel: Channel::Http,
        action: &action,
        actor: &actor,
        arguments: json!({}),
        outcome: match status.as_u16() {
            ..400 => Outcome::Ok,
            400..500 => Outcome::Refused,
            _ => Outcome::Failed,
        },
        message: (status.as_u16() >= 400).then(|| status.to_string()),
        duration: started.elapsed(),
    })
    .await?;

    Ok(response)
}
