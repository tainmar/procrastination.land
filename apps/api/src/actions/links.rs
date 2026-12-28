use std::collections::HashMap;

use laravel::db;
use laravel::model::create;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::time::Timestamp;
use laravel::validation::{Sometimes, invalid};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use utoipa::{IntoParams, ToSchema};

use super::categories::CategoryResource;
use super::{PER_PAGE, Page, confirm, urls};
use crate::actor::{Actor, Scope};
use crate::models::{Category, Link, LinkStatus};

/// A link as visitors see it.
#[derive(Debug, Serialize, ToSchema)]
pub struct PublicLink {
    pub id: i64,
    pub url: String,
    pub title: String,
    pub description: String,
    pub emoji: String,
    pub category: Option<CategoryResource>,
    /// Roughly how many minutes it will cost you.
    pub minutes: i32,
    pub mobile: bool,
    pub desktop: bool,
    pub clicks: i64,
    #[schema(value_type = Option<String>, format = DateTime)]
    pub published_at: Option<Timestamp>,
}

/// A link as the admin sees it.
#[derive(Debug, Serialize, ToSchema)]
pub struct AdminLink {
    pub id: i64,
    pub url: String,
    pub title: Option<String>,
    pub description: Option<String>,
    pub emoji: Option<String>,
    pub category: Option<CategoryResource>,
    pub minutes: Option<i32>,
    pub mobile: bool,
    pub desktop: bool,
    pub status: LinkStatus,
    /// What the visitor who suggested it had to say.
    pub note: Option<String>,
    /// What is still missing before it can be published.
    pub missing: Vec<String>,
    pub clicks: i64,
    #[schema(value_type = Option<String>, format = DateTime)]
    pub queued_at: Option<Timestamp>,
    #[schema(value_type = Option<String>, format = DateTime)]
    pub published_at: Option<Timestamp>,
    #[schema(value_type = String, format = DateTime)]
    pub created_at: Timestamp,
}

type Categories = HashMap<i64, CategoryResource>;

async fn categories() -> laravel::Result<Categories> {
    Ok(Category::all()
        .await?
        .into_iter()
        .map(|category| (category.id, category.into()))
        .collect())
}

impl PublicLink {
    fn new(link: Link, categories: &Categories) -> Self {
        Self {
            id: link.id,
            title: link.title.unwrap_or_else(|| link.url_key.clone()),
            url: link.url,
            description: link.description.unwrap_or_default(),
            emoji: link.emoji.unwrap_or_else(|| "🕳️".to_owned()),
            category: link.category_id.and_then(|id| categories.get(&id).cloned()),
            minutes: link.minutes.unwrap_or(5),
            mobile: link.mobile,
            desktop: link.desktop,
            clicks: link.clicks,
            published_at: link.published_at,
        }
    }
}

impl AdminLink {
    fn new(link: Link, categories: &Categories) -> Self {
        Self {
            id: link.id,
            missing: link.missing_details().into_iter().map(str::to_owned).collect(),
            url: link.url,
            title: link.title,
            description: link.description,
            emoji: link.emoji,
            category: link.category_id.and_then(|id| categories.get(&id).cloned()),
            minutes: link.minutes,
            mobile: link.mobile,
            desktop: link.desktop,
            status: link.status,
            note: link.note,
            clicks: link.clicks,
            queued_at: link.queued_at,
            published_at: link.published_at,
            created_at: link.created_at,
        }
    }

    async fn load(link: Link) -> laravel::Result<Self> {
        Ok(Self::new(link, &categories().await?))
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize, Enum, ToSchema, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Sort {
    #[default]
    Newest,
    Oldest,
    Popular,
    Quickest,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum, ToSchema, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub enum Device {
    Mobile,
    Desktop,
}

#[laravel::query]
#[derive(Debug, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct Browse {
    /// A category's slug.
    pub category: Option<String>,
    /// Only links that work on this device.
    pub device: Option<Device>,
    /// Only links that take at most this many minutes.
    pub max_minutes: Option<i32>,
    #[validate(max_length(100))]
    pub search: Option<String>,
    pub sort: Option<Sort>,
    #[default = 1]
    #[validate(min_value(1), max_value(10_000))]
    pub page: u64,
}

pub async fn browse(filters: Browse) -> laravel::Result<Page<PublicLink>> {
    let categories = categories().await?;
    let category = match &filters.category {
        Some(slug) => match categories.values().find(|category| category.slug == *slug) {
            Some(category) => Some(category.id),
            None => return Ok(Page::new(Vec::new(), 0, filters.page, PER_PAGE)),
        },
        None => None,
    };

    let query = Link::query()
        .filter(Link::status.eq(LinkStatus::Published))
        .filter(Link::category_id.eq_if_some(category))
        .filter(Link::mobile.eq_if_some((filters.device == Some(Device::Mobile)).then_some(true)))
        .filter(Link::desktop.eq_if_some((filters.device == Some(Device::Desktop)).then_some(true)))
        .filter(filters.max_minutes.map(|minutes| Link::minutes.le(minutes)))
        .filter(db::any_present([
            Link::title.contains_if_some(filters.search.clone()),
            Link::description.contains_if_some(filters.search.clone()),
            Link::url_key.contains_if_some(filters.search.clone()),
        ]));
    let total = query.clone().count().await?;

    let query = match filters.sort.unwrap_or_default() {
        Sort::Newest => query.order_by(Link::published_at.desc()),
        Sort::Oldest => query.order_by(Link::published_at.asc()),
        Sort::Popular => query.order_by(Link::clicks.desc()),
        Sort::Quickest => query.order_by(Link::minutes.asc()),
    };
    let links = query
        .order_by(Link::id.desc())
        .limit(PER_PAGE)
        .offset((filters.page - 1) * PER_PAGE)
        .get()
        .await?;

    Ok(Page::new(
        links
            .into_iter()
            .map(|link| PublicLink::new(link, &categories))
            .collect(),
        total,
        filters.page,
        PER_PAGE,
    ))
}

#[laravel::query]
#[derive(Debug, IntoParams)]
#[into_params(parameter_in = Query)]
pub struct Pick {
    /// Only links that work on this device.
    pub device: Option<Device>,
    /// Only links that take at most this many minutes.
    pub max_minutes: Option<i32>,
    /// The ids of links the visitor has already seen, separated by commas.
    #[validate(max_length(6000))]
    pub seen: Option<String>,
}

/// One link the visitor hasn't seen, or nothing when they have seen them all.
pub async fn random(pick: Pick) -> laravel::Result<Option<PublicLink>> {
    let seen: Vec<i64> = pick
        .seen
        .iter()
        .flat_map(|seen| seen.split(','))
        .filter_map(|id| id.trim().parse().ok())
        .collect();

    let link = Link::query()
        .filter(Link::status.eq(LinkStatus::Published))
        .filter(Link::mobile.eq_if_some((pick.device == Some(Device::Mobile)).then_some(true)))
        .filter(Link::desktop.eq_if_some((pick.device == Some(Device::Desktop)).then_some(true)))
        .filter(pick.max_minutes.map(|minutes| Link::minutes.le(minutes)))
        .filter((!seen.is_empty()).then(|| !Link::id.is_in(seen)))
        .order_by(db::random())
        .first()
        .await?;

    match link {
        Some(link) => Ok(Some(PublicLink::new(link, &categories().await?))),
        None => Ok(None),
    }
}

pub(super) async fn public(links: Vec<Link>) -> laravel::Result<Vec<PublicLink>> {
    let categories = categories().await?;
    Ok(links
        .into_iter()
        .map(|link| PublicLink::new(link, &categories))
        .collect())
}

/// Counts a visit, once an hour per visitor and link, so a refresh loop can't fake popularity.
pub async fn record_click(id: i64, visitor: &str) -> laravel::Result<()> {
    let link = Link::query()
        .filter(Link::status.eq(LinkStatus::Published))
        .find_or_fail(id)
        .await?;

    let counted = rate_limit::attempt(&format!("click:{id}:{visitor}"), Limit::per_hour(1)).await?;
    if counted.is_ok() {
        Link::query()
            .filter(Link::id.eq(link.id))
            .increment(Link::clicks, 1)
            .await?;
    }

    Ok(())
}

#[laravel::query]
#[derive(Debug, IntoParams, JsonSchema)]
#[into_params(parameter_in = Query)]
pub struct LinkFilters {
    pub status: Option<LinkStatus>,
    pub category_id: Option<i64>,
    /// Matches the title, the description, the address and the suggester's note.
    #[validate(max_length(100))]
    pub search: Option<String>,
    /// Only links that still lack what they need to be published.
    pub incomplete: Option<bool>,
    #[default = 1]
    #[schemars(default)]
    #[validate(min_value(1), max_value(10_000))]
    pub page: u64,
}

/// Queued links come in the order they will go out, everything else newest first.
pub async fn list(actor: &Actor, filters: LinkFilters) -> laravel::Result<Page<AdminLink>> {
    actor.require(Scope::LinksRead)?;
    let page = filters.page.max(1);

    let query = Link::query()
        .filter(Link::status.eq_if_some(filters.status))
        .filter(Link::category_id.eq_if_some(filters.category_id))
        .filter(filters.incomplete.map(|incomplete| {
            let missing = Link::title.is_null()
                | Link::description.is_null()
                | Link::category_id.is_null()
                | Link::minutes.is_null();
            if incomplete { missing } else { !missing }
        }))
        .filter(db::any_present([
            Link::title.contains_if_some(filters.search.clone()),
            Link::description.contains_if_some(filters.search.clone()),
            Link::url_key.contains_if_some(filters.search.clone()),
            Link::note.contains_if_some(filters.search.clone()),
        ]));
    let total = query.clone().count().await?;

    let query = match filters.status {
        Some(LinkStatus::Queued) => query.order_by(Link::queued_at.asc()).order_by(Link::id.asc()),
        Some(LinkStatus::Published) => query.order_by(Link::published_at.desc()).order_by(Link::id.desc()),
        _ => query.order_by(Link::created_at.desc()).order_by(Link::id.desc()),
    };
    let links = query.limit(PER_PAGE).offset((page - 1) * PER_PAGE).get().await?;
    let categories = categories().await?;

    Ok(Page::new(
        links
            .into_iter()
            .map(|link| AdminLink::new(link, &categories))
            .collect(),
        total,
        page,
        PER_PAGE,
    ))
}

pub async fn get(actor: &Actor, id: i64) -> laravel::Result<AdminLink> {
    actor.require(Scope::LinksRead)?;
    AdminLink::load(Link::find_or_fail(id).await?).await
}

#[laravel::input]
#[validate(authenticated)]
#[derive(Debug, ToSchema, JsonSchema)]
pub struct NewLink {
    #[validate(required, max_length(2048))]
    pub url: String,
    #[validate(max_length(120))]
    pub title: Option<String>,
    /// One or two dry sentences. Visitors decide on this.
    #[validate(max_length(400))]
    pub description: Option<String>,
    /// One emoji that stands in for a picture.
    #[validate(max_length(16))]
    pub emoji: Option<String>,
    #[validate(exists(Category::id))]
    pub category_id: Option<i64>,
    /// Roughly how many minutes it will cost you.
    #[validate(min_value(1), max_value(600))]
    pub minutes: Option<i32>,
    /// Works on a phone. True unless you say otherwise.
    pub mobile: Option<bool>,
    /// Works on a computer. True unless you say otherwise.
    pub desktop: Option<bool>,
    /// `queued` (the default) waits for the newsletter. `published` puts it on the site now.
    pub status: Option<LinkStatus>,
}

pub async fn create(actor: &Actor, input: NewLink) -> laravel::Result<AdminLink> {
    actor.require(Scope::LinksWrite)?;
    let address = parse_url(&input.url)?;
    works_somewhere(input.mobile.unwrap_or(true), input.desktop.unwrap_or(true))?;

    let link = create!(Link {
        url: address.url,
        url_key: address.key,
        title: clean(input.title),
        description: clean(input.description),
        emoji: clean(input.emoji),
        category_id: input.category_id,
        minutes: input.minutes,
        mobile: input.mobile.unwrap_or(true),
        desktop: input.desktop.unwrap_or(true),
        status: LinkStatus::Suggested,
    });
    let status = input.status.unwrap_or(LinkStatus::Queued);

    // Together, so a link that turns out to be too incomplete to publish isn't left behind.
    let link = db::transaction(async |_| {
        let mut link = unique_url(link.await)?;
        move_to(&mut link, status, false).await?;
        Ok(link)
    })
    .await?;

    AdminLink::load(link).await
}

#[laravel::input]
#[validate(authenticated)]
#[derive(Debug, ToSchema, JsonSchema)]
pub struct LinkChanges {
    #[validate(required, max_length(2048))]
    #[schema(value_type = Option<String>)]
    #[schemars(with = "Option<String>")]
    pub url: Sometimes<String>,
    #[validate(max_length(120))]
    #[schema(value_type = Option<String>)]
    #[schemars(with = "Option<String>")]
    pub title: Sometimes<Option<String>>,
    #[validate(max_length(400))]
    #[schema(value_type = Option<String>)]
    #[schemars(with = "Option<String>")]
    pub description: Sometimes<Option<String>>,
    #[validate(max_length(16))]
    #[schema(value_type = Option<String>)]
    #[schemars(with = "Option<String>")]
    pub emoji: Sometimes<Option<String>>,
    #[validate(exists(Category::id))]
    #[schema(value_type = Option<i64>)]
    #[schemars(with = "Option<i64>")]
    pub category_id: Sometimes<Option<i64>>,
    #[validate(min_value(1), max_value(600))]
    #[schema(value_type = Option<i32>)]
    #[schemars(with = "Option<i32>")]
    pub minutes: Sometimes<Option<i32>>,
    #[schema(value_type = Option<bool>)]
    #[schemars(with = "Option<bool>")]
    pub mobile: Sometimes<bool>,
    #[schema(value_type = Option<bool>)]
    #[schemars(with = "Option<bool>")]
    pub desktop: Sometimes<bool>,
}

/// Changes only the fields that were sent.
pub async fn update(actor: &Actor, id: i64, changes: LinkChanges) -> laravel::Result<AdminLink> {
    actor.require(Scope::LinksWrite)?;
    let mut link = Link::find_or_fail(id).await?;
    works_somewhere(
        *changes.mobile.present().unwrap_or(&link.mobile),
        *changes.desktop.present().unwrap_or(&link.desktop),
    )?;

    let link = db::transaction(async |_| {
        let mut update = link.update();
        if let Some(url) = changes.url.present() {
            let address = parse_url(url)?;
            update = update.url(address.url).url_key(address.key);
        }
        if let Some(title) = changes.title.present() {
            update = update.title(clean(title.clone()));
        }
        if let Some(description) = changes.description.present() {
            update = update.description(clean(description.clone()));
        }
        if let Some(emoji) = changes.emoji.present() {
            update = update.emoji(clean(emoji.clone()));
        }
        if let Some(category_id) = changes.category_id.present() {
            update = update.category_id(*category_id);
        }
        if let Some(minutes) = changes.minutes.present() {
            update = update.minutes(*minutes);
        }
        if let Some(mobile) = changes.mobile.present() {
            update = update.mobile(*mobile);
        }
        if let Some(desktop) = changes.desktop.present() {
            update = update.desktop(*desktop);
        }
        unique_url(update.await)?;

        // A published link must stay complete: rolling back beats showing visitors a blank card.
        if link.status == LinkStatus::Published {
            complete(&link)?;
        }
        Ok(link)
    })
    .await?;

    AdminLink::load(link).await
}

#[laravel::input]
#[validate(authenticated)]
#[derive(Debug, ToSchema, JsonSchema)]
pub struct StatusChange {
    pub status: LinkStatus,
    /// With `queued`, puts the link first in line for the next newsletter.
    #[serde(default)]
    pub first: bool,
}

pub async fn change_status(actor: &Actor, id: i64, change: StatusChange) -> laravel::Result<AdminLink> {
    actor.require(Scope::LinksWrite)?;
    let mut link = Link::find_or_fail(id).await?;
    move_to(&mut link, change.status, change.first).await?;

    AdminLink::load(link).await
}

pub async fn delete(actor: &Actor, id: i64, confirmation: &str) -> laravel::Result<()> {
    actor.require(Scope::LinksDelete)?;
    let link = Link::find_or_fail(id).await?;
    confirm(confirmation, &link.url, "the link's url")?;

    link.delete().await?;
    Ok(())
}

async fn move_to(link: &mut Link, status: LinkStatus, first: bool) -> laravel::Result<()> {
    let (queued_at, published_at) = match status {
        LinkStatus::Published => {
            complete(link)?;
            (None, Some(link.published_at.unwrap_or_else(now)))
        }
        LinkStatus::Queued if first => {
            let earliest: Option<Timestamp> = Link::query()
                .filter(Link::status.eq(LinkStatus::Queued))
                .min(Link::queued_at)
                .await?;
            (
                Some(earliest.map_or_else(now, |earliest| earliest.minus(1.second()))),
                None,
            )
        }
        LinkStatus::Queued => (Some(link.queued_at.unwrap_or_else(now)), None),
        LinkStatus::Suggested | LinkStatus::Rejected => (None, None),
    };

    link.update()
        .status(status)
        .queued_at(queued_at)
        .published_at(published_at)
        .await
}

fn now() -> Timestamp {
    laravel::now().timestamp()
}

pub(super) fn complete(link: &Link) -> laravel::Result<()> {
    let missing = link.missing_details();
    if missing.is_empty() {
        return Ok(());
    }

    Err(laravel::abort_with(
        422,
        format!(
            "Visitors need these before the link can go live: {}.",
            missing.join(", ")
        ),
    ))
}

fn works_somewhere(mobile: bool, desktop: bool) -> laravel::Result<()> {
    if !mobile && !desktop {
        invalid!(desktop => "It has to work on something.");
    }
    Ok(())
}

pub(super) fn parse_url(input: &str) -> laravel::Result<urls::Address> {
    let Some(address) = urls::parse(input) else {
        invalid!(url => "That isn't a public web address.");
    };
    Ok(address)
}

fn unique_url<T>(result: laravel::Result<T>) -> laravel::Result<T> {
    if let Err(error) = &result
        && db::is_unique_violation(error)
    {
        invalid!(url => "We already have this link.");
    }
    result
}

/// Requests arrive trimmed, with blanks as `None`. Text from MCP doesn't, so do it here for both.
pub(super) fn clean(text: Option<String>) -> Option<String> {
    text.map(|text| text.trim().to_owned()).filter(|text| !text.is_empty())
}
