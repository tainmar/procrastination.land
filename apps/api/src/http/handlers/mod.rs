pub mod admin;
pub mod auth;
pub mod public;

use serde::Serialize;
use utoipa::ToSchema;

/// Every refusal: a message for people and, for bad input, the messages for each field.
#[derive(Serialize, ToSchema)]
pub struct ErrorBody {
    pub message: String,
    pub errors: Option<std::collections::BTreeMap<String, Vec<String>>>,
}
