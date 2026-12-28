use laravel::config::Section;
use laravel::console::{Console, command};
use laravel::model::create;

use crate::config::admin::Admin;
use crate::mail::page;
use crate::models::User;

/// Create the first admin, who then chooses a password through "Forgot your password?".
///
/// Runs on every deploy and does nothing once an admin exists.
#[command("admin:ensure")]
async fn ensure_admin(config: Section<Admin>, console: &mut Console) -> laravel::Result<()> {
    if User::query().exists().await? {
        console.info("There is already an admin.");
        return Ok(());
    }
    let email = config.email.as_deref().map(|email| email.trim().to_lowercase());
    let Some(email) = email.filter(|email| !email.is_empty()) else {
        console.warn("There is no admin yet. Set ADMIN_EMAIL and deploy again to create one.");
        return Ok(());
    };

    create!(User {
        name: "Admin",
        email: email,
        // Nobody knows this one. The link that "Forgot your password?" emails is the only way in.
        password: laravel::str::random(64),
    })
    .await?;

    console.success(format!(
        "Created the admin. Choose a password at {}.",
        page("/admin/forgot-password")
    ));
    Ok(())
}
