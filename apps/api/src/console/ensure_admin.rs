use laravel::auth::Passwords;
use laravel::config::Section;
use laravel::console::{Console, command};
use laravel::model::create;

use crate::config::admin::Admin;
use crate::http::handlers::auth::send_password_link;
use crate::models::User;

/// Create the first admin and email them a link to choose a password.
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
        email: &email,
        // Nobody knows this one: the emailed link is the only way in.
        password: laravel::str::random(64),
    })
    .await?;
    let passwords = laravel::resolve::<Passwords<User>>().await?;
    send_password_link(&passwords, &email).await?;

    console.success("Created the admin and queued an email with a link to choose a password.");
    Ok(())
}
