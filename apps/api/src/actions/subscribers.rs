use laravel::mail;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::time::Timestamp;
use serde::Serialize;
use utoipa::{IntoParams, ToSchema};

use super::{PER_PAGE, Page, confirm};
use crate::actor::{Actor, Scope};
use crate::mail::ConfirmSubscription;
use crate::models::Subscriber;

#[laravel::input]
#[validate(anyone)]
#[derive(Debug, ToSchema)]
pub struct Subscription {
    #[transform(lowercase)]
    #[validate(required, email, max_length(255))]
    pub email: String,
}

/// Asks for confirmation by email. The caller learns nothing about whether the address was known.
pub async fn subscribe(subscription: Subscription) -> laravel::Result<()> {
    let subscriber = Subscriber::first_or_create(
        Subscriber::email.eq(&subscription.email),
        create!(Subscriber {
            token: laravel::str::random(48),
            ..
        }),
    )
    .await?;

    if subscriber.confirmed_at.is_some() && subscriber.unsubscribed_at.is_none() {
        return Ok(());
    }

    // Otherwise anyone could use this form to bury someone else's inbox.
    let key = format!("confirm-mail:{}", subscriber.id);
    if rate_limit::attempt(&key, Limit::per_hour(2)).await?.is_ok() {
        mail::to(&subscriber.email)
            .queue(ConfirmSubscription::new(&subscriber.token))
            .await?;
    }

    Ok(())
}

pub async fn confirm_subscription(token: &str) -> laravel::Result<()> {
    let mut subscriber = by_token(token).await?;
    if subscriber.confirmed_at.is_none() || subscriber.unsubscribed_at.is_some() {
        update!(subscriber {
            confirmed_at: laravel::now(),
            unsubscribed_at: None,
        })
        .await?;
    }
    Ok(())
}

pub async fn unsubscribe(token: &str) -> laravel::Result<()> {
    let mut subscriber = by_token(token).await?;
    if subscriber.unsubscribed_at.is_none() {
        update!(subscriber {
            unsubscribed_at: laravel::now(),
        })
        .await?;
    }
    Ok(())
}

async fn by_token(token: &str) -> laravel::Result<Subscriber> {
    Subscriber::query()
        .filter(Subscriber::token.eq(token))
        .first_or_fail()
        .await
}

/// Addresses that never confirmed didn't agree to anything, so they aren't kept.
pub async fn prune_unconfirmed() -> laravel::Result<u64> {
    Subscriber::query()
        .filter(Subscriber::confirmed_at.is_null())
        .filter(Subscriber::created_at.lt(laravel::now().minus(7.days())))
        .delete()
        .await
}

pub async fn prune_unconfirmed_task() -> laravel::Result<()> {
    prune_unconfirmed().await.map(drop)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum SubscriberState {
    Active,
    Unconfirmed,
    Unsubscribed,
}

#[derive(Debug, Serialize, ToSchema)]
pub struct SubscriberResource {
    pub id: i64,
    pub email: String,
    pub state: SubscriberState,
    #[schema(value_type = String, format = DateTime)]
    pub created_at: Timestamp,
}

#[laravel::query]
#[derive(Debug, IntoParams, schemars::JsonSchema)]
#[into_params(parameter_in = Query)]
pub struct SubscriberFilters {
    #[validate(max_length(100))]
    pub search: Option<String>,
    #[default = 1]
    #[schemars(default)]
    #[validate(min_value(1), max_value(10_000))]
    pub page: u64,
}

pub async fn list(actor: &Actor, filters: SubscriberFilters) -> laravel::Result<Page<SubscriberResource>> {
    actor.require(Scope::SubscribersRead)?;
    let page = filters.page.max(1);
    let query = Subscriber::query().filter(Subscriber::email.contains_if_some(filters.search));
    let total = query.clone().count().await?;
    let subscribers = query
        .order_by(Subscriber::id.desc())
        .limit(PER_PAGE)
        .offset((page - 1) * PER_PAGE)
        .get()
        .await?;

    let data = subscribers
        .into_iter()
        .map(|subscriber| SubscriberResource {
            id: subscriber.id,
            state: match (subscriber.unsubscribed_at, subscriber.confirmed_at) {
                (Some(_), _) => SubscriberState::Unsubscribed,
                (None, Some(_)) => SubscriberState::Active,
                (None, None) => SubscriberState::Unconfirmed,
            },
            email: subscriber.email,
            created_at: subscriber.created_at,
        })
        .collect();

    Ok(Page::new(data, total, page, PER_PAGE))
}

/// Erases the address. For someone who only wants the emails to stop, unsubscribing is enough.
pub async fn delete(actor: &Actor, id: i64, confirmation: &str) -> laravel::Result<()> {
    actor.require(Scope::SubscribersDelete)?;
    let subscriber = Subscriber::find_or_fail(id).await?;
    confirm(confirmation, &subscriber.email, "the subscriber's email")?;

    subscriber.delete().await?;
    Ok(())
}
