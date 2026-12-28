use laravel::db::{self, Builder};
use laravel::mail;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::time::civil::Date;
use serde::Serialize;
use utoipa::ToSchema;

use super::links::{self, PublicLink};
use super::{confirm, subscribers::Subscription};
use crate::actor::{Actor, Scope};
use crate::jobs::SendIssue;
use crate::mail::{Newsletter, RunningLow};
use crate::models::{Link, LinkStatus, NewsletterDelivery, NewsletterIssue, Subscriber, User};

pub const LINKS_PER_ISSUE: usize = 2;
pub const TIME_ZONE: &str = "Europe/Paris";

#[derive(Debug, Serialize, ToSchema)]
pub struct IssueResource {
    pub id: i64,
    #[schema(value_type = String, format = Date)]
    pub issue_date: Date,
    pub subject: String,
    pub recipients: i32,
    /// Empty while the emails are still going out.
    #[schema(value_type = Option<String>, format = DateTime)]
    pub sent_at: Option<Timestamp>,
    pub links: Vec<String>,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct Preview {
    pub subject: String,
    /// The email as it would go out now.
    pub html: String,
    pub links: Vec<PublicLink>,
    pub recipients: u64,
    /// Whether there is enough in the queue to send it.
    pub ready: bool,
    /// Queued links that can't go out because they lack a title, description, category or duration.
    pub incomplete: u64,
    /// What to pass as `confirm` to send it.
    pub confirm: String,
}

fn queued() -> Builder<Link> {
    Link::query().filter(Link::status.eq(LinkStatus::Queued))
}

/// Queued links with everything a visitor needs. Others are passed over rather than sent half-empty.
pub(super) fn ready() -> Builder<Link> {
    queued()
        .filter(Link::title.is_not_null())
        .filter(Link::description.is_not_null())
        .filter(Link::category_id.is_not_null())
        .filter(Link::minutes.is_not_null())
}

async fn next_links() -> laravel::Result<Vec<Link>> {
    ready()
        .order_by(Link::queued_at.asc())
        .order_by(Link::id.asc())
        .limit(LINKS_PER_ISSUE as u64)
        .get()
        .await
}

fn subscribed() -> Builder<Subscriber> {
    Subscriber::query()
        .filter(Subscriber::confirmed_at.is_not_null())
        .filter(Subscriber::unsubscribed_at.is_null())
}

fn subject(links: &[Link]) -> String {
    match links.first().and_then(|link| link.title.as_deref()) {
        Some(title) => format!("🎯 {title}, and other ways to get nothing done"),
        None => "🎯 Your weekly dose of prime procrastination".to_owned(),
    }
}

fn confirmation(recipients: u64) -> String {
    format!("send to {recipients}")
}

pub async fn preview(actor: &Actor) -> laravel::Result<Preview> {
    actor.require(Scope::NewsletterRead)?;
    let links = next_links().await?;
    let recipients = subscribed().count().await?;
    let incomplete = queued().count().await? - ready().count().await?;

    let subject = subject(&links);
    let email = mail::render(Newsletter::new(&subject, &links, "preview"))?;

    Ok(Preview {
        html: email.html().unwrap_or_default().to_owned(),
        subject,
        ready: links.len() == LINKS_PER_ISSUE,
        links: links::public(links).await?,
        recipients,
        incomplete,
        confirm: confirmation(recipients),
    })
}

pub async fn history(actor: &Actor) -> laravel::Result<Vec<IssueResource>> {
    actor.require(Scope::NewsletterRead)?;
    let issues = NewsletterIssue::query()
        .order_by(NewsletterIssue::issue_date.desc())
        .limit(50)
        .get()
        .await?;

    let mut history = Vec::with_capacity(issues.len());
    for issue in issues {
        history.push(IssueResource {
            links: titles(&links_of(issue.id).await?),
            id: issue.id,
            issue_date: issue.issue_date,
            subject: issue.subject,
            recipients: issue.recipients,
            sent_at: issue.sent_at,
        });
    }
    Ok(history)
}

fn titles(links: &[Link]) -> Vec<String> {
    links
        .iter()
        .map(|link| link.title.clone().unwrap_or_else(|| link.url_key.clone()))
        .collect()
}

async fn links_of(issue: i64) -> laravel::Result<Vec<Link>> {
    Link::query()
        .filter(Link::newsletter_issue_id.eq(issue))
        .order_by(Link::id.asc())
        .get()
        .await
}

/// Sends the current preview to one address, usually the admin's own. Publishes nothing.
pub async fn send_test(actor: &Actor, to: Subscription) -> laravel::Result<()> {
    actor.require(Scope::NewsletterSend)?;
    let links = next_links().await?;
    if links.is_empty() {
        return Err(laravel::abort_with(409, "The queue has nothing that's ready to send."));
    }

    let subject = format!("[Test] {}", subject(&links));
    mail::to(&to.email)
        .queue(Newsletter::new(&subject, &links, "preview"))
        .await?;
    Ok(())
}

/// Sends the newsletter now instead of waiting for Friday.
pub async fn send_now(actor: &Actor, confirmed: &str) -> laravel::Result<IssueResource> {
    actor.require(Scope::NewsletterSend)?;
    confirm(
        confirmed,
        &confirmation(subscribed().count().await?),
        "the `confirm` value of the current preview",
    )?;

    let issue = publish_issue().await?;
    Ok(IssueResource {
        links: titles(&links_of(issue.id).await?),
        id: issue.id,
        issue_date: issue.issue_date,
        subject: issue.subject,
        recipients: issue.recipients,
        sent_at: issue.sent_at,
    })
}

/// Publishes the next links and starts the emails. The unique date makes a second call on the same
/// day fail instead of sending twice, whoever makes it.
pub async fn publish_issue() -> laravel::Result<NewsletterIssue> {
    let issue_date = laravel::now().in_tz(TIME_ZONE)?.date();

    let issue = db::transaction(async |_| {
        let links = next_links().await?;
        if links.len() < LINKS_PER_ISSUE {
            return Err(laravel::abort_with(
                409,
                format!("The newsletter needs {LINKS_PER_ISSUE} complete links in the queue."),
            ));
        }

        let issue = create!(NewsletterIssue {
            issue_date: issue_date,
            subject: subject(&links),
        })
        .await?;

        for mut link in links {
            update!(link {
                status: LinkStatus::Published,
                published_at: laravel::now(),
                queued_at: None,
                newsletter_issue_id: issue.id,
            })
            .await?;
        }

        SendIssue { issue_id: issue.id }.dispatch().await?;
        Ok(issue)
    })
    .await;

    match issue {
        Err(error) if db::is_unique_violation(&error) => {
            Err(laravel::abort_with(409, "A newsletter already went out today."))
        }
        issue => issue,
    }
}

/// Queues one email per subscriber who hasn't got this issue yet, so running it again after a crash
/// carries on where it stopped. The email joins the queue as its delivery row commits.
pub async fn deliver(issue_id: i64) -> laravel::Result<()> {
    let mut issue = NewsletterIssue::find_or_fail(issue_id).await?;
    let links = links_of(issue.id).await?;

    for subscriber in subscribed().order_by(Subscriber::id.asc()).get().await? {
        let queued = db::transaction(async |_| {
            create!(NewsletterDelivery {
                newsletter_issue_id: issue.id,
                subscriber_id: subscriber.id,
            })
            .await?;
            mail::to(&subscriber.email)
                .queue(Newsletter::new(&issue.subject, &links, &subscriber.token))
                .await
        })
        .await;

        match queued {
            Err(error) if !db::is_unique_violation(&error) => return Err(error),
            _ => {}
        }
    }

    let recipients = NewsletterDelivery::query()
        .filter(NewsletterDelivery::newsletter_issue_id.eq(issue.id))
        .count()
        .await?;
    update!(issue {
        recipients: i32::try_from(recipients).unwrap_or(i32::MAX),
        sent_at: laravel::now(),
    })
    .await
}

/// Picks up a send that stopped halfway, unless it is so old that the news would be stale.
pub async fn resume_unfinished() -> laravel::Result<()> {
    let unfinished = NewsletterIssue::query()
        .filter(NewsletterIssue::sent_at.is_null())
        .filter(NewsletterIssue::created_at.lt(laravel::now().minus(15.minutes())))
        .filter(NewsletterIssue::created_at.gt(laravel::now().minus(1.day())))
        .get()
        .await?;

    for issue in unfinished {
        SendIssue { issue_id: issue.id }.dispatch().await?;
    }
    Ok(())
}

/// Thursday's check. Returns whether the admins had to be warned.
pub async fn warn_when_low() -> laravel::Result<bool> {
    let ready = next_links().await?.len();
    if ready >= LINKS_PER_ISSUE {
        return Ok(false);
    }

    for admin in User::all().await? {
        mail::to(&admin).queue(RunningLow::new(ready)).await?;
    }
    Ok(true)
}

pub async fn warn_when_low_task() -> laravel::Result<()> {
    warn_when_low().await.map(drop)
}

/// Friday's send. An empty queue or a newsletter already sent by hand today is no failure.
pub async fn send_weekly() -> laravel::Result<()> {
    match publish_issue().await {
        Err(error) if error.status() == StatusCode::CONFLICT => {
            tracing::warn!(reason = %error, "No newsletter this week");
            Ok(())
        }
        issue => issue.map(drop),
    }
}
