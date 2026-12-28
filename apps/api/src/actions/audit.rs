use laravel::db::Json;
use laravel::model::create;
use laravel::time::Timestamp;
use serde::Serialize;
use serde_json::Value;
use std::time::Duration;
use utoipa::ToSchema;

use super::{PER_PAGE, Page};
use crate::actor::Actor;
use crate::models::{AuditEntry, Channel, Outcome};

pub struct Record<'a> {
    pub channel: Channel,
    pub action: &'a str,
    pub actor: &'a Actor,
    pub arguments: Value,
    pub outcome: Outcome,
    pub message: Option<String>,
    pub duration: Duration,
}

pub async fn record(record: Record<'_>) -> laravel::Result<()> {
    create!(AuditEntry {
        channel: record.channel,
        action: record.action,
        user_id: record.actor.user.id,
        token_id: record.actor.token.as_ref().map(|token| token.id),
        token_name: record.actor.token.as_ref().map(|token| token.name.clone()),
        arguments: Json(record.arguments),
        outcome: record.outcome,
        message: record.message,
        duration_ms: i32::try_from(record.duration.as_millis()).unwrap_or(i32::MAX),
    })
    .await?;
    Ok(())
}

#[derive(Debug, Serialize, ToSchema)]
pub struct AuditResource {
    pub id: i64,
    pub channel: Channel,
    pub action: String,
    pub token_name: Option<String>,
    #[schema(value_type = Object)]
    pub arguments: Value,
    pub outcome: Outcome,
    pub message: Option<String>,
    pub duration_ms: i32,
    #[schema(value_type = String, format = DateTime)]
    pub created_at: Timestamp,
}

pub async fn list(actor: &Actor, page: u64) -> laravel::Result<Page<AuditResource>> {
    actor.require_session()?;
    let page = page.max(1);
    let total = AuditEntry::query().count().await?;
    let entries = AuditEntry::query()
        .order_by(AuditEntry::id.desc())
        .limit(PER_PAGE)
        .offset((page - 1) * PER_PAGE)
        .get()
        .await?;

    let data = entries
        .into_iter()
        .map(|entry| AuditResource {
            id: entry.id,
            channel: entry.channel,
            action: entry.action,
            token_name: entry.token_name,
            arguments: entry.arguments.0,
            outcome: entry.outcome,
            message: entry.message,
            duration_ms: entry.duration_ms,
            created_at: entry.created_at,
        })
        .collect();

    Ok(Page::new(data, total, page, PER_PAGE))
}
