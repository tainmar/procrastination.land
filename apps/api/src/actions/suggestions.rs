use laravel::db;
use laravel::mail;
use laravel::model::create;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;
use utoipa::ToSchema;

use super::links::{clean, parse_url};
use crate::mail::NewSuggestion;
use crate::models::{Link, LinkStatus, User};

#[laravel::input]
#[validate(anyone)]
#[derive(Debug, ToSchema)]
pub struct Suggestion {
    #[validate(required, max_length(2048))]
    pub url: String,
    /// Why it deserves to ruin someone's afternoon.
    #[validate(max_length(500))]
    pub note: Option<String>,
}

/// Holds a visitor's link for review. Nothing a visitor sends reaches the site without an admin.
pub async fn suggest(suggestion: Suggestion) -> laravel::Result<()> {
    let address = parse_url(&suggestion.url)?;

    let created = create!(Link {
        url: address.url,
        url_key: address.key.clone(),
        note: clean(suggestion.note),
        status: LinkStatus::Suggested,
    })
    .await;

    let link = match created {
        Ok(link) => link,
        Err(error) if db::is_unique_violation(&error) => {
            let live = Link::query()
                .filter(Link::url_key.eq(&address.key))
                .filter(Link::status.eq(LinkStatus::Published))
                .exists()
                .await?;
            if live {
                invalid!(url => "Great taste. Too slow, though: it's already on the site.");
            }
            // Pending or turned down. Saying so would tell strangers what's in the queue.
            return Ok(());
        }
        Err(error) => return Err(error),
    };

    // A flood of suggestions fills the queue, not the admins' inboxes.
    if rate_limit::attempt("suggestion-mail", Limit::per_hour(10))
        .await?
        .is_ok()
    {
        for admin in User::all().await? {
            mail::to(&admin)
                .queue(NewSuggestion::new(&link.url, link.note.as_deref()))
                .await?;
        }
    }

    Ok(())
}
