use laravel::auth::Auth;
use laravel::http::NoContent;
use laravel::prelude::*;

use super::Confirmation;
use crate::actions::categories::{self, CategoryChanges, CategoryResource, NewCategory};
use crate::actor::Actor;
use crate::http::handlers::ErrorBody;
use crate::models::User;

/// Add a category
#[utoipa::path(post, path = "/api/admin/categories", tag = "admin", operation_id = "createCategory",
    request_body = NewCategory,
    responses((status = 201, body = CategoryResource), (status = 422, body = ErrorBody)))]
pub async fn store(
    auth: Auth<User>,
    Valid(category): Valid<NewCategory>,
) -> laravel::Result<(StatusCode, Json<CategoryResource>)> {
    let category = categories::create(&Actor::of(&auth).await?, category).await?;
    Ok((StatusCode::CREATED, Json(category)))
}

/// Change the fields that are sent
#[utoipa::path(patch, path = "/api/admin/categories/{id}", tag = "admin", operation_id = "updateCategory",
    params(("id" = i64, Path)), request_body = CategoryChanges,
    responses((status = 200, body = CategoryResource), (status = 422, body = ErrorBody)))]
pub async fn update(
    auth: Auth<User>,
    Params(id): Params<i64>,
    Valid(changes): Valid<CategoryChanges>,
) -> laravel::Result<Json<CategoryResource>> {
    categories::update(&Actor::of(&auth).await?, id, changes)
        .await
        .map(Json)
}

/// Delete a category and keep its links. `confirm` is its name.
#[utoipa::path(delete, path = "/api/admin/categories/{id}", tag = "admin", operation_id = "deleteCategory",
    params(("id" = i64, Path)), request_body = Confirmation,
    responses((status = 204), (status = 422, body = ErrorBody)))]
pub async fn destroy(
    auth: Auth<User>,
    Params(id): Params<i64>,
    Valid(confirmation): Valid<Confirmation>,
) -> laravel::Result<NoContent> {
    categories::delete(&Actor::of(&auth).await?, id, &confirmation.confirm).await?;
    Ok(NoContent)
}
