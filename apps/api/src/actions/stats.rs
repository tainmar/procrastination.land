use serde::Serialize;
use utoipa::ToSchema;

use crate::actor::{Actor, Scope};
use crate::models::{Link, LinkStatus, Subscriber};

#[derive(Debug, Serialize, ToSchema)]
pub struct Stats {
    pub suggested: u64,
    pub queued: u64,
    pub published: u64,
    pub rejected: u64,
    pub clicks: i64,
    pub subscribers: u64,
    /// Fridays the current queue can cover.
    pub weeks_covered: u64,
}

pub async fn overview(actor: &Actor) -> laravel::Result<Stats> {
    actor.require(Scope::LinksRead)?;
    let count = async |status| Link::query().filter(Link::status.eq(status)).count().await;
    let queued = count(LinkStatus::Queued).await?;

    Ok(Stats {
        suggested: count(LinkStatus::Suggested).await?,
        queued,
        published: count(LinkStatus::Published).await?,
        rejected: count(LinkStatus::Rejected).await?,
        clicks: Link::query().sum(Link::clicks).await?.unwrap_or(0),
        subscribers: Subscriber::query()
            .filter(Subscriber::confirmed_at.is_not_null())
            .filter(Subscriber::unsubscribed_at.is_null())
            .count()
            .await?,
        weeks_covered: queued / super::newsletter::LINKS_PER_ISSUE as u64,
    })
}
