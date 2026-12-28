use laravel::auth::{Auth, PersonalAccessToken};
use laravel::http::NoContent;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;
use utoipa::ToSchema;

use crate::actor::{Actor, Scope};
use crate::http::handlers::ErrorBody;
use crate::models::User;

#[derive(Serialize, ToSchema)]
pub struct TokenResource {
    pub id: i64,
    pub name: String,
    pub scopes: Vec<Scope>,
    #[schema(value_type = Option<String>, format = DateTime)]
    pub last_used_at: Option<Timestamp>,
    #[schema(value_type = Option<String>, format = DateTime)]
    pub expires_at: Option<Timestamp>,
    #[schema(value_type = String, format = DateTime)]
    pub created_at: Timestamp,
}

impl From<&PersonalAccessToken> for TokenResource {
    fn from(token: &PersonalAccessToken) -> Self {
        Self {
            id: token.id,
            name: token.name.clone(),
            scopes: Scope::ALL
                .into_iter()
                .filter(|scope| token.can(scope.as_str()))
                .collect(),
            last_used_at: token.last_used_at,
            expires_at: token.expires_at,
            created_at: token.created_at,
        }
    }
}

#[derive(Serialize, ToSchema)]
pub struct IssuedToken {
    /// Shown once: only its hash is stored.
    pub plain_text: String,
    pub token: TokenResource,
}

#[laravel::input]
#[validate(authenticated)]
#[derive(ToSchema)]
pub struct NewToken {
    #[validate(required, max_length(100))]
    name: String,
    #[validate(min_items(1), max_items(10))]
    scopes: Vec<Scope>,
    /// Empty for a token that never expires.
    #[validate(min_value(1), max_value(3650))]
    expires_in_days: Option<i64>,
}

/// List the tokens for agents and scripts
#[utoipa::path(get, path = "/api/admin/tokens", tag = "admin", operation_id = "listTokens",
    responses((status = 200, body = Vec<TokenResource>), (status = 403, body = ErrorBody)))]
pub async fn index(auth: Auth<User>) -> laravel::Result<Json<Vec<TokenResource>>> {
    let actor = Actor::of(&auth).await?;
    actor.require_session()?;

    let tokens = PersonalAccessToken::of(&actor.user).await?;
    Ok(Json(tokens.iter().map(Into::into).collect()))
}

/// Issue a token
#[utoipa::path(post, path = "/api/admin/tokens", tag = "admin", operation_id = "createToken", request_body = NewToken,
    responses((status = 201, body = IssuedToken), (status = 403, body = ErrorBody), (status = 422, body = ErrorBody)))]
pub async fn store(
    auth: Auth<User>,
    Valid(input): Valid<NewToken>,
) -> laravel::Result<(StatusCode, Json<IssuedToken>)> {
    let actor = Actor::of(&auth).await?;
    actor.require_session()?;

    let mut create =
        PersonalAccessToken::create(&actor.user, &input.name).scopes(input.scopes.iter().map(|scope| scope.as_str()));
    if let Some(days) = input.expires_in_days {
        create = create.expires_in(days.days());
    }
    let issued = create.await?;

    Ok((
        StatusCode::CREATED,
        Json(IssuedToken {
            plain_text: issued.plain_text().to_owned(),
            token: issued.token().into(),
        }),
    ))
}

/// Revoke a token
#[utoipa::path(delete, path = "/api/admin/tokens/{id}", tag = "admin", operation_id = "revokeToken",
    params(("id" = i64, Path)), responses((status = 204), (status = 404, body = ErrorBody)))]
pub async fn destroy(auth: Auth<User>, Params(id): Params<i64>) -> laravel::Result<NoContent> {
    let actor = Actor::of(&auth).await?;
    actor.require_session()?;

    PersonalAccessToken::find(&actor.user, id)
        .await?
        .or_abort(404)?
        .revoke()
        .await?;
    Ok(NoContent)
}
