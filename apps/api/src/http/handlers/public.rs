use laravel::http::NoContent;
use laravel::prelude::*;

use super::ErrorBody;
use crate::actions::Page;
use crate::actions::categories::{self, CategoryWithCount};
use crate::actions::links::{self, Browse, Pick, PublicLink};
use crate::actions::subscribers::{self, Subscription};
use crate::actions::suggestions::{self, Suggestion};

/// List the published links
#[utoipa::path(get, path = "/api/links", tag = "public", operation_id = "browseLinks", params(Browse),
    responses((status = 200, body = Page<PublicLink>)))]
pub async fn index(Query(filters): Query<Browse>) -> laravel::Result<Json<Page<PublicLink>>> {
    links::browse(filters).await.map(Json)
}

/// Pick a random link
///
/// Answers `null` once the visitor has seen everything.
#[utoipa::path(get, path = "/api/links/random", tag = "public", operation_id = "randomLink", params(Pick),
    responses((status = 200, body = Option<PublicLink>)))]
pub async fn random(Query(pick): Query<Pick>) -> laravel::Result<Json<Option<PublicLink>>> {
    links::random(pick).await.map(Json)
}

/// List the categories
#[utoipa::path(get, path = "/api/categories", tag = "public", operation_id = "listCategories",
    responses((status = 200, body = Vec<CategoryWithCount>)))]
pub async fn categories() -> laravel::Result<Json<Vec<CategoryWithCount>>> {
    categories::list().await.map(Json)
}

/// Count a visit to a link
#[utoipa::path(post, path = "/api/links/{id}/clicks", tag = "public", operation_id = "recordClick",
    params(("id" = i64, Path)), responses((status = 204), (status = 404, body = ErrorBody)))]
pub async fn click(Params(id): Params<i64>, request: Request) -> laravel::Result<NoContent> {
    links::record_click(id, &request.ip().to_string()).await?;
    Ok(NoContent)
}

/// Suggest a link
#[utoipa::path(post, path = "/api/suggestions", tag = "public", operation_id = "suggestLink", request_body = Suggestion,
    responses((status = 204), (status = 422, body = ErrorBody), (status = 429, body = ErrorBody)))]
pub async fn suggest(Valid(suggestion): Valid<Suggestion>) -> laravel::Result<NoContent> {
    suggestions::suggest(suggestion).await?;
    Ok(NoContent)
}

/// Ask for the newsletter
#[utoipa::path(post, path = "/api/newsletter/subscriptions", tag = "public", operation_id = "subscribe",
    request_body = Subscription,
    responses((status = 204), (status = 422, body = ErrorBody), (status = 429, body = ErrorBody)))]
pub async fn subscribe(Valid(subscription): Valid<Subscription>) -> laravel::Result<NoContent> {
    subscribers::subscribe(subscription).await?;
    Ok(NoContent)
}

/// Confirm a subscription with the token from the email
#[utoipa::path(post, path = "/api/newsletter/confirm/{token}", tag = "public", operation_id = "confirmSubscription",
    params(("token" = String, Path)), responses((status = 204), (status = 404, body = ErrorBody)))]
pub async fn confirm(Params(token): Params<String>) -> laravel::Result<NoContent> {
    subscribers::confirm_subscription(&token).await?;
    Ok(NoContent)
}

/// Stop the newsletter with the token from any issue
#[utoipa::path(post, path = "/api/newsletter/unsubscribe/{token}", tag = "public", operation_id = "unsubscribe",
    params(("token" = String, Path)), responses((status = 204), (status = 404, body = ErrorBody)))]
pub async fn unsubscribe(Params(token): Params<String>) -> laravel::Result<NoContent> {
    subscribers::unsubscribe(&token).await?;
    Ok(NoContent)
}
