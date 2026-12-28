use laravel::db::Json;
use laravel::model::model;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum Channel {
    Mcp,
    Http,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum Outcome {
    Ok,
    Refused,
    Failed,
}

#[model]
pub struct AuditEntry {
    pub id: i64,
    pub channel: Channel,
    pub action: String,
    pub user_id: Option<i64>,
    pub token_id: Option<i64>,
    pub token_name: Option<String>,
    pub arguments: Json<serde_json::Value>,
    pub outcome: Outcome,
    pub message: Option<String>,
    pub duration_ms: i32,
    pub created_at: Timestamp,
}
