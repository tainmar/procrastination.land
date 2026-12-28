use laravel::mail::{Mailable, Message};
use laravel::view::{data, view};
use serde::Serialize;

use crate::models::Link;

/// A page of the web app, which shares its address with the API.
pub fn page(path: &str) -> String {
    format!("{}{path}", laravel::config().app.url.trim_end_matches('/'))
}

#[derive(Mailable)]
#[mail(
    subject = "One click and we'll start wasting your time",
    view = "mail.confirm-subscription"
)]
pub struct ConfirmSubscription {
    url: String,
}

impl ConfirmSubscription {
    pub fn new(token: &str) -> Self {
        Self {
            url: page(&format!("/newsletter/confirm/{token}")),
        }
    }
}

#[derive(Mailable)]
#[mail(subject = "Set your ProcrastiNation password", view = "mail.set-password")]
pub struct SetPassword {
    pub url: String,
}

#[derive(Mailable)]
#[mail(subject = "Someone suggested a time-waster", view = "mail.new-suggestion")]
pub struct NewSuggestion {
    link: String,
    note: Option<String>,
    review: String,
}

impl NewSuggestion {
    pub fn new(link: &str, note: Option<&str>) -> Self {
        Self {
            link: link.to_owned(),
            note: note.map(str::to_owned),
            review: page("/admin/links?status=suggested"),
        }
    }
}

#[derive(Mailable)]
#[mail(subject = "Tomorrow's newsletter is short of links", view = "mail.running-low")]
pub struct RunningLow {
    ready: usize,
    queue: String,
}

impl RunningLow {
    pub fn new(ready: usize) -> Self {
        Self {
            ready,
            queue: page("/admin/links?status=queued"),
        }
    }
}

#[derive(Serialize)]
struct NewsletterLink {
    url: String,
    title: String,
    description: String,
    emoji: String,
    minutes: i32,
}

pub struct Newsletter {
    subject: String,
    links: Vec<NewsletterLink>,
    unsubscribe_page: String,
    unsubscribe_api: String,
}

impl Newsletter {
    pub fn new(subject: &str, links: &[Link], token: &str) -> Self {
        Self {
            subject: subject.to_owned(),
            links: links
                .iter()
                .map(|link| NewsletterLink {
                    url: link.url.clone(),
                    title: link.title.clone().unwrap_or_else(|| link.url_key.clone()),
                    description: link.description.clone().unwrap_or_default(),
                    emoji: link.emoji.clone().unwrap_or_else(|| "🕳️".to_owned()),
                    minutes: link.minutes.unwrap_or(5),
                })
                .collect(),
            unsubscribe_page: page(&format!("/newsletter/unsubscribe/{token}")),
            unsubscribe_api: page(&format!("/api/newsletter/unsubscribe/{token}")),
        }
    }
}

impl Mailable for Newsletter {
    fn build(&self) -> laravel::Result<Message> {
        Ok(Message::new()
            .subject(&self.subject)
            .view(view(
                "mail.newsletter",
                data! { links => &self.links, unsubscribe => &self.unsubscribe_page, site => page("/") },
            ))
            // Gmail and Yahoo require both headers from bulk senders: their button calls the API directly.
            .header("List-Unsubscribe", format!("<{}>", self.unsubscribe_api))
            .header("List-Unsubscribe-Post", "List-Unsubscribe=One-Click")
            .tag("category", "newsletter"))
    }
}
