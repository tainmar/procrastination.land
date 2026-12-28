use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

/// Where a link stands: suggested by a visitor, queued for the newsletter, live on the site, or turned down.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum, ToSchema, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum LinkStatus {
    Suggested,
    Queued,
    Published,
    Rejected,
}

#[model]
pub struct Link {
    pub id: i64,
    pub url: String,
    pub url_key: String,
    pub title: Option<String>,
    pub description: Option<String>,
    pub emoji: Option<String>,
    pub category_id: Option<i64>,
    pub minutes: Option<i32>,
    #[default]
    pub mobile: bool,
    #[default]
    pub desktop: bool,
    pub status: LinkStatus,
    pub note: Option<String>,
    #[default]
    pub clicks: i64,
    pub newsletter_issue_id: Option<i64>,
    pub queued_at: Option<Timestamp>,
    pub published_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

impl Link {
    /// What a link still needs before visitors can see it.
    pub fn missing_details(&self) -> Vec<&'static str> {
        [
            ("title", self.title.is_none()),
            ("description", self.description.is_none()),
            ("category_id", self.category_id.is_none()),
            ("minutes", self.minutes.is_none()),
        ]
        .into_iter()
        .filter_map(|(field, missing)| missing.then_some(field))
        .collect()
    }
}

#[factory(Link)]
pub struct LinkFactory;

impl LinkFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Link> {
        let host = format!("site-{}.example.com", fake.unique().number(1..=1_000_000));

        create!(Link {
            url: format!("https://{host}/"),
            url_key: host,
            title: "A fine waste of time",
            description: "It does one thing, and that thing is pointless.",
            emoji: "🎯",
            minutes: 5,
            status: LinkStatus::Published,
            published_at: laravel::now(),
        })
    }

    pub fn queued(self) -> Self {
        self.state(|link, _| {
            link.status(LinkStatus::Queued)
                .queued_at(laravel::now())
                .published_at(None::<Timestamp>)
        })
    }
}
