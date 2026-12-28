use laravel::db;
use laravel::model::create;
use laravel::prelude::*;
use laravel::validation::{Field, RuleError, Sometimes, ValidationRule, invalid};
use schemars::JsonSchema;
use serde::Serialize;
use utoipa::ToSchema;

use super::confirm;
use crate::actor::{Actor, Scope};
use crate::models::{Category, Link, LinkStatus};

#[derive(Clone, Debug, Serialize, ToSchema)]
pub struct CategoryResource {
    pub id: i64,
    pub name: String,
    pub slug: String,
    pub emoji: String,
    pub color: String,
}

impl From<Category> for CategoryResource {
    fn from(category: Category) -> Self {
        Self {
            id: category.id,
            name: category.name,
            slug: category.slug,
            emoji: category.emoji,
            color: category.color,
        }
    }
}

#[derive(Debug, Serialize, ToSchema)]
pub struct CategoryWithCount {
    #[serde(flatten)]
    pub category: CategoryResource,
    /// How many published links it holds.
    pub links: u64,
}

struct HexColor;

impl ValidationRule for HexColor {
    async fn validate(&self, field: &Field<'_>) -> Result<(), RuleError> {
        let digits = field
            .value
            .and_then(|value| value.as_str())
            .and_then(|value| value.strip_prefix('#'));
        match digits {
            Some(digits) if digits.len() == 6 && digits.bytes().all(|byte| byte.is_ascii_hexdigit()) => Ok(()),
            _ => Err(field.reject("The :attribute field must be a color such as #94E8B4.")),
        }
    }
}

#[laravel::input]
#[validate(authenticated)]
#[derive(Debug, ToSchema, JsonSchema)]
pub struct NewCategory {
    /// Shown on the site, such as `Music`.
    #[validate(required, max_length(60))]
    pub name: String,
    /// One emoji.
    #[validate(required, max_length(16))]
    pub emoji: String,
    /// The badge's background, such as `#94E8B4`. The text on it is black, so keep it light.
    #[validate(required, HexColor)]
    pub color: String,
}

#[laravel::input]
#[validate(authenticated)]
#[derive(Debug, ToSchema, JsonSchema)]
pub struct CategoryChanges {
    #[validate(required, max_length(60))]
    #[schema(value_type = Option<String>)]
    #[schemars(with = "Option<String>")]
    pub name: Sometimes<String>,
    #[validate(required, max_length(16))]
    #[schema(value_type = Option<String>)]
    #[schemars(with = "Option<String>")]
    pub emoji: Sometimes<String>,
    #[validate(required, HexColor)]
    #[schema(value_type = Option<String>)]
    #[schemars(with = "Option<String>")]
    pub color: Sometimes<String>,
}

pub async fn list() -> laravel::Result<Vec<CategoryWithCount>> {
    let categories = Category::query().order_by(Category::name.asc()).get().await?;
    let mut list = Vec::with_capacity(categories.len());

    for category in categories {
        let links = Link::query()
            .filter(Link::category_id.eq(category.id))
            .filter(Link::status.eq(LinkStatus::Published))
            .count()
            .await?;
        list.push(CategoryWithCount {
            category: category.into(),
            links,
        });
    }

    Ok(list)
}

pub async fn create(actor: &Actor, input: NewCategory) -> laravel::Result<CategoryResource> {
    actor.require(Scope::LinksWrite)?;
    let slug = input.name.slug().to_string();

    let created = create!(Category {
        name: input.name.trim(),
        slug: slug,
        emoji: input.emoji.trim(),
        color: input.color.to_uppercase(),
    })
    .await;

    unique_name(created).map(Into::into)
}

pub async fn update(actor: &Actor, id: i64, changes: CategoryChanges) -> laravel::Result<CategoryResource> {
    actor.require(Scope::LinksWrite)?;
    let mut category = Category::find_or_fail(id).await?;

    let mut update = category.update();
    if let Some(name) = changes.name.present() {
        update = update.name(name.trim()).slug(name.slug().to_string());
    }
    if let Some(emoji) = changes.emoji.present() {
        update = update.emoji(emoji.trim());
    }
    if let Some(color) = changes.color.present() {
        update = update.color(color.to_uppercase());
    }
    unique_name(update.await)?;

    Ok(category.into())
}

/// Links in a deleted category stay, without a category.
pub async fn delete(actor: &Actor, id: i64, confirmation: &str) -> laravel::Result<()> {
    actor.require(Scope::LinksDelete)?;
    let category = Category::find_or_fail(id).await?;
    confirm(confirmation, &category.name, "the category's name")?;

    category.delete().await?;
    Ok(())
}

fn unique_name<T>(result: laravel::Result<T>) -> laravel::Result<T> {
    if let Err(error) = &result
        && db::is_unique_violation(error)
    {
        invalid!(name => "There is already a category with this name.");
    }

    result
}
