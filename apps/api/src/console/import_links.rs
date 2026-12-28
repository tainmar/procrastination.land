use laravel::console::{Console, command};
use laravel::db;
use laravel::model::create;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Deserialize;

use crate::actions::urls;
use crate::models::{Category, Link, LinkStatus};

const PUBLISHED: &str = include_str!("../../database/data/published-links.json");

#[derive(Deserialize)]
struct Data {
    categories: Vec<CategoryRow>,
    links: Vec<LinkRow>,
}

#[derive(Deserialize)]
struct CategoryRow {
    name: String,
    emoji: String,
    color: String,
}

#[derive(Deserialize)]
struct LinkRow {
    url: String,
    title: String,
    description: String,
    emoji: String,
    category: String,
    minutes: i32,
    mobile: bool,
    desktop: bool,
    published_at: Timestamp,
}

/// Import the links that were already published before the rewrite.
///
/// Runs on every deploy but only ever fills an empty site, so links deleted later stay deleted.
#[command("links:import")]
async fn import_links(console: &mut Console) -> laravel::Result<()> {
    if Link::query().exists().await? {
        console.info("There are already links. Nothing imported.");
        return Ok(());
    }
    let data: Data = serde_json::from_str(PUBLISHED)?;
    let count = data.links.len();

    db::transaction(async |_| {
        for row in data.categories {
            Category::first_or_create(
                Category::slug.eq(row.name.slug().to_string()),
                create!(Category {
                    name: row.name,
                    emoji: row.emoji,
                    color: row.color,
                    ..
                }),
            )
            .await?;
        }

        for row in data.links {
            let address =
                urls::parse(&row.url).ok_or_else(|| laravel::Error::msg(format!("bad address: {}", row.url)))?;
            let category = Category::query()
                .filter(Category::name.eq(&row.category))
                .first_or_fail()
                .await?;

            create!(Link {
                url: address.url,
                url_key: address.key,
                title: row.title,
                description: row.description,
                emoji: row.emoji,
                category_id: category.id,
                minutes: row.minutes,
                mobile: row.mobile,
                desktop: row.desktop,
                status: LinkStatus::Published,
                published_at: row.published_at,
            })
            .await?;
        }
        Ok(())
    })
    .await?;

    console.success(format!("Imported {count} links."));
    Ok(())
}
