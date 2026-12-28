pub mod categories;
pub mod links;
pub mod newsletter;
pub mod tokens;

use laravel::auth::Auth;
use laravel::http::NoContent;
use laravel::prelude::*;
use utoipa::{IntoParams, ToSchema};

use super::ErrorBody;
use super::auth::Me;
use crate::actions::audit::{self, AuditResource};
use crate::actions::stats::{self, Stats};
use crate::actions::subscribers::{self, SubscriberFilters, SubscriberResource};
use crate::actions::{Page, metadata};
use crate::actor::Actor;
use crate::models::User;

/// Repeats what is about to be destroyed or sent, so a slip can't do it.
#[laravel::input]
#[validate(authenticated)]
#[derive(ToSchema)]
pub struct Confirmation {
    #[validate(required)]
    pub confirm: String,
}

/// Who is logged in
#[utoipa::path(get, path = "/api/admin/me", tag = "admin", operation_id = "me",
    responses((status = 200, body = Me), (status = 401, body = ErrorBody)))]
pub async fn me(auth: Auth<User>) -> laravel::Result<Json<Me>> {
    Ok(Json(Actor::of(&auth).await?.user.into()))
}

/// Count everything
#[utoipa::path(get, path = "/api/admin/stats", tag = "admin", operation_id = "stats",
    responses((status = 200, body = Stats)))]
pub async fn stats(auth: Auth<User>) -> laravel::Result<Json<Stats>> {
    stats::overview(&Actor::of(&auth).await?).await.map(Json)
}

#[laravel::input]
#[validate(authenticated)]
#[derive(ToSchema)]
pub struct PageToRead {
    #[validate(required, max_length(2048))]
    pub url: String,
}

/// Read a page's own title and description
#[utoipa::path(post, path = "/api/admin/metadata", tag = "admin", operation_id = "readMetadata",
    request_body = PageToRead, responses((status = 200, body = metadata::Metadata), (status = 422, body = ErrorBody)))]
pub async fn metadata(auth: Auth<User>, Valid(page): Valid<PageToRead>) -> laravel::Result<Json<metadata::Metadata>> {
    metadata::fetch(&Actor::of(&auth).await?, &page.url).await.map(Json)
}

/// List the newsletter's subscribers
#[utoipa::path(get, path = "/api/admin/subscribers", tag = "admin", operation_id = "listSubscribers",
    params(SubscriberFilters), responses((status = 200, body = Page<SubscriberResource>)))]
pub async fn subscribers(
    auth: Auth<User>,
    Query(filters): Query<SubscriberFilters>,
) -> laravel::Result<Json<Page<SubscriberResource>>> {
    subscribers::list(&Actor::of(&auth).await?, filters).await.map(Json)
}

/// Erase a subscriber. `confirm` is their address.
#[utoipa::path(delete, path = "/api/admin/subscribers/{id}", tag = "admin", operation_id = "deleteSubscriber",
    params(("id" = i64, Path)), request_body = Confirmation,
    responses((status = 204), (status = 422, body = ErrorBody)))]
pub async fn delete_subscriber(
    auth: Auth<User>,
    Params(id): Params<i64>,
    Valid(confirmation): Valid<Confirmation>,
) -> laravel::Result<NoContent> {
    subscribers::delete(&Actor::of(&auth).await?, id, &confirmation.confirm).await?;
    Ok(NoContent)
}

#[laravel::query]
#[derive(IntoParams)]
#[into_params(parameter_in = Query)]
pub struct Paging {
    #[default = 1]
    #[validate(min_value(1), max_value(10_000))]
    page: u64,
}

/// List what admins and their agents did
#[utoipa::path(get, path = "/api/admin/audit", tag = "admin", operation_id = "listAudit", params(Paging),
    responses((status = 200, body = Page<AuditResource>)))]
pub async fn audit(auth: Auth<User>, Query(paging): Query<Paging>) -> laravel::Result<Json<Page<AuditResource>>> {
    audit::list(&Actor::of(&auth).await?, paging.page).await.map(Json)
}
