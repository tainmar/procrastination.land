use laravel::auth::Auth;
use laravel::http::NoContent;
use laravel::prelude::*;

use super::Confirmation;
use crate::actions::Page;
use crate::actions::links::{self, AdminLink, LinkChanges, LinkFilters, NewLink, StatusChange};
use crate::actor::Actor;
use crate::http::handlers::ErrorBody;
use crate::models::User;

/// List links in any state
#[utoipa::path(get, path = "/api/admin/links", tag = "admin", operation_id = "listLinks", params(LinkFilters),
    responses((status = 200, body = Page<AdminLink>)))]
pub async fn index(auth: Auth<User>, Query(filters): Query<LinkFilters>) -> laravel::Result<Json<Page<AdminLink>>> {
    links::list(&Actor::of(&auth).await?, filters).await.map(Json)
}

/// Show a link
#[utoipa::path(get, path = "/api/admin/links/{id}", tag = "admin", operation_id = "getLink",
    params(("id" = i64, Path)), responses((status = 200, body = AdminLink), (status = 404, body = ErrorBody)))]
pub async fn show(auth: Auth<User>, Params(id): Params<i64>) -> laravel::Result<Json<AdminLink>> {
    links::get(&Actor::of(&auth).await?, id).await.map(Json)
}

/// Add a link
#[utoipa::path(post, path = "/api/admin/links", tag = "admin", operation_id = "createLink", request_body = NewLink,
    responses((status = 201, body = AdminLink), (status = 422, body = ErrorBody)))]
pub async fn store(auth: Auth<User>, Valid(link): Valid<NewLink>) -> laravel::Result<(StatusCode, Json<AdminLink>)> {
    let link = links::create(&Actor::of(&auth).await?, link).await?;
    Ok((StatusCode::CREATED, Json(link)))
}

/// Change the fields that are sent
#[utoipa::path(patch, path = "/api/admin/links/{id}", tag = "admin", operation_id = "updateLink",
    params(("id" = i64, Path)), request_body = LinkChanges,
    responses((status = 200, body = AdminLink), (status = 422, body = ErrorBody)))]
pub async fn update(
    auth: Auth<User>,
    Params(id): Params<i64>,
    Valid(changes): Valid<LinkChanges>,
) -> laravel::Result<Json<AdminLink>> {
    links::update(&Actor::of(&auth).await?, id, changes).await.map(Json)
}

/// Queue, publish, unpublish or turn down a link
#[utoipa::path(put, path = "/api/admin/links/{id}/status", tag = "admin", operation_id = "changeLinkStatus",
    params(("id" = i64, Path)), request_body = StatusChange,
    responses((status = 200, body = AdminLink), (status = 422, body = ErrorBody)))]
pub async fn change_status(
    auth: Auth<User>,
    Params(id): Params<i64>,
    Valid(change): Valid<StatusChange>,
) -> laravel::Result<Json<AdminLink>> {
    links::change_status(&Actor::of(&auth).await?, id, change)
        .await
        .map(Json)
}

/// Delete a link. `confirm` is its address.
#[utoipa::path(delete, path = "/api/admin/links/{id}", tag = "admin", operation_id = "deleteLink",
    params(("id" = i64, Path)), request_body = Confirmation,
    responses((status = 204), (status = 422, body = ErrorBody)))]
pub async fn destroy(
    auth: Auth<User>,
    Params(id): Params<i64>,
    Valid(confirmation): Valid<Confirmation>,
) -> laravel::Result<NoContent> {
    links::delete(&Actor::of(&auth).await?, id, &confirmation.confirm).await?;
    Ok(NoContent)
}
