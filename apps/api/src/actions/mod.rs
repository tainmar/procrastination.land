//! Everything the application can do. HTTP handlers and MCP tools only translate to and from these.

pub mod audit;
pub mod categories;
pub mod links;
pub mod metadata;
pub mod newsletter;
pub mod stats;
pub mod subscribers;
pub mod suggestions;
pub mod urls;

use serde::Serialize;
use utoipa::ToSchema;

pub const PER_PAGE: u64 = 50;

/// One page of a list.
#[derive(Debug, Serialize, ToSchema)]
pub struct Page<T> {
    pub data: Vec<T>,
    pub total: u64,
    pub page: u64,
    pub per_page: u64,
}

impl<T> Page<T> {
    pub fn new(data: Vec<T>, total: u64, page: u64, per_page: u64) -> Self {
        Self {
            data,
            total,
            page,
            per_page,
        }
    }
}

/// A person confirms in a dialog; an agent confirms by repeating what it is about to destroy.
/// The refusal names what to repeat but not its value: that would hand a careless agent the answer,
/// and let a token that may only delete read subscribers' addresses.
pub fn confirm(given: &str, expected: &str, what: &str) -> laravel::Result<()> {
    if given.trim() == expected {
        return Ok(());
    }

    Err(laravel::abort_with(
        422,
        format!("Not confirmed: `confirm` must be exactly {what}."),
    ))
}
