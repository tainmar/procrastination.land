use laravel::auth::{Auth, Passwords};
use laravel::hash::Password;
use laravel::http::NoContent;
use laravel::mail;
use laravel::prelude::*;
use serde::Serialize;
use url::form_urlencoded;
use utoipa::ToSchema;

use super::ErrorBody;
use crate::mail::{SetPassword, page};
use crate::models::User;

#[derive(Serialize, ToSchema)]
pub struct Me {
    pub name: String,
    pub email: String,
}

impl From<User> for Me {
    fn from(user: User) -> Self {
        Self {
            name: user.name,
            email: user.email,
        }
    }
}

/// Start a session, so that the forms below can be sent
#[utoipa::path(get, path = "/auth/csrf", tag = "auth", operation_id = "startSession", responses((status = 204)))]
pub async fn csrf() -> NoContent {
    NoContent
}

#[laravel::input]
#[validate(anyone)]
#[derive(ToSchema)]
pub struct Login {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required)]
    #[schema(value_type = String)]
    password: Password,
}

/// Log in
#[utoipa::path(post, path = "/auth/login", tag = "auth", operation_id = "login", request_body = Login,
    responses((status = 200, body = Me), (status = 422, body = ErrorBody), (status = 429, body = ErrorBody)))]
pub async fn login(auth: Auth<User>, form: Valid<Login>) -> laravel::Result<Json<Me>> {
    let user = auth.attempt(&form.email, &form.password).remember(true).await?;
    Ok(Json(user.into()))
}

/// Log out
#[utoipa::path(post, path = "/auth/logout", tag = "auth", operation_id = "logout", responses((status = 204)))]
pub async fn logout(auth: Auth<User>) -> laravel::Result<NoContent> {
    auth.logout().await?;
    Ok(NoContent)
}

#[laravel::input]
#[validate(anyone)]
#[derive(ToSchema)]
pub struct ForgotPassword {
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
}

/// Email a link to choose a new password
///
/// Answers the same whether or not the address belongs to an admin.
#[utoipa::path(post, path = "/auth/forgot-password", tag = "auth", operation_id = "forgotPassword",
    request_body = ForgotPassword, responses((status = 204), (status = 422, body = ErrorBody)))]
pub async fn forgot_password(
    passwords: Passwords<User>,
    Valid(form): Valid<ForgotPassword>,
) -> laravel::Result<NoContent> {
    send_password_link(&passwords, &form.email).await?;
    Ok(NoContent)
}

pub async fn send_password_link(passwords: &Passwords<User>, email: &str) -> laravel::Result<()> {
    passwords
        .send_reset_link_with(email, async |user, token| {
            let query = form_urlencoded::Serializer::new(String::new())
                .append_pair("email", &user.email)
                .finish();
            let url = page(&format!("/admin/set-password/{token}?{query}"));
            mail::to(&user).queue(SetPassword { url }).await
        })
        .await
        .map(drop)
}

#[laravel::input]
#[validate(anyone)]
#[derive(ToSchema)]
pub struct NewPassword {
    #[validate(required)]
    token: String,
    #[transform(lowercase)]
    #[validate(required, email)]
    email: String,
    #[validate(required, min_length(12))]
    #[schema(value_type = String)]
    password: Password,
}

/// Choose a new password with the token from the email, and log in
#[utoipa::path(post, path = "/auth/set-password", tag = "auth", operation_id = "setPassword",
    request_body = NewPassword, responses((status = 200, body = Me), (status = 422, body = ErrorBody)))]
pub async fn set_password(
    passwords: Passwords<User>,
    auth: Auth<User>,
    Valid(form): Valid<NewPassword>,
) -> laravel::Result<Json<Me>> {
    let user = passwords.reset(&form.email, &form.token, &form.password).await?;
    auth.login(&user).await?;
    Ok(Json(user.into()))
}
