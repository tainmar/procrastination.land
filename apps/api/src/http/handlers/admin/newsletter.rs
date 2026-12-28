use laravel::auth::Auth;
use laravel::http::NoContent;
use laravel::prelude::*;

use super::Confirmation;
use crate::actions::newsletter::{self, IssueResource, Preview};
use crate::actions::subscribers::Subscription;
use crate::actor::Actor;
use crate::http::handlers::ErrorBody;
use crate::models::User;

/// Show the newsletter as it would go out now
#[utoipa::path(get, path = "/api/admin/newsletter/preview", tag = "admin", operation_id = "previewNewsletter",
    responses((status = 200, body = Preview)))]
pub async fn preview(auth: Auth<User>) -> laravel::Result<Json<Preview>> {
    newsletter::preview(&Actor::of(&auth).await?).await.map(Json)
}

/// List the newsletters that went out
#[utoipa::path(get, path = "/api/admin/newsletter/issues", tag = "admin", operation_id = "listIssues",
    responses((status = 200, body = Vec<IssueResource>)))]
pub async fn history(auth: Auth<User>) -> laravel::Result<Json<Vec<IssueResource>>> {
    newsletter::history(&Actor::of(&auth).await?).await.map(Json)
}

/// Send the preview to one address
#[utoipa::path(post, path = "/api/admin/newsletter/test", tag = "admin", operation_id = "testNewsletter",
    request_body = Subscription, responses((status = 204), (status = 409, body = ErrorBody)))]
pub async fn test(auth: Auth<User>, Valid(to): Valid<Subscription>) -> laravel::Result<NoContent> {
    newsletter::send_test(&Actor::of(&auth).await?, to).await?;
    Ok(NoContent)
}

/// Send the newsletter to every subscriber now. `confirm` comes from the preview.
#[utoipa::path(post, path = "/api/admin/newsletter/issues", tag = "admin", operation_id = "sendNewsletter",
    request_body = Confirmation,
    responses((status = 200, body = IssueResource), (status = 409, body = ErrorBody), (status = 422, body = ErrorBody)))]
pub async fn send(auth: Auth<User>, Valid(confirmation): Valid<Confirmation>) -> laravel::Result<Json<IssueResource>> {
    newsletter::send_now(&Actor::of(&auth).await?, &confirmation.confirm)
        .await
        .map(Json)
}
