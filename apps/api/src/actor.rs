use laravel::auth::Auth;
use laravel::prelude::*;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

use crate::models::User;

/// What a token may do. Reading and writing are separate, and so is anything that can't be undone.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum, ToSchema, JsonSchema)]
pub enum Scope {
    #[serde(rename = "links:read")]
    LinksRead,
    #[serde(rename = "links:write")]
    LinksWrite,
    #[serde(rename = "links:delete")]
    LinksDelete,
    #[serde(rename = "newsletter:read")]
    NewsletterRead,
    #[serde(rename = "newsletter:send")]
    NewsletterSend,
    #[serde(rename = "subscribers:read")]
    SubscribersRead,
    #[serde(rename = "subscribers:delete")]
    SubscribersDelete,
}

impl Scope {
    pub const ALL: [Self; 7] = [
        Self::LinksRead,
        Self::LinksWrite,
        Self::LinksDelete,
        Self::NewsletterRead,
        Self::NewsletterSend,
        Self::SubscribersRead,
        Self::SubscribersDelete,
    ];

    pub const fn as_str(self) -> &'static str {
        match self {
            Self::LinksRead => "links:read",
            Self::LinksWrite => "links:write",
            Self::LinksDelete => "links:delete",
            Self::NewsletterRead => "newsletter:read",
            Self::NewsletterSend => "newsletter:send",
            Self::SubscribersRead => "subscribers:read",
            Self::SubscribersDelete => "subscribers:delete",
        }
    }
}

#[derive(Clone, Debug)]
pub struct Token {
    pub id: i64,
    pub name: String,
}

/// Who is asking, whether they came through the admin pages or over MCP. Every admin action takes one
/// and checks it, so neither door can skip the check. All users are admins: there is no sign-up.
#[derive(Clone, Debug)]
pub struct Actor {
    pub user: User,
    pub token: Option<Token>,
    scopes: Vec<Scope>,
}

impl Actor {
    pub async fn of(auth: &Auth<User>) -> laravel::Result<Self> {
        let user = auth.user().await?.or_abort(401)?;

        Ok(match auth.token().await? {
            Some(token) => Self {
                user,
                scopes: Scope::ALL
                    .into_iter()
                    .filter(|scope| token.can(scope.as_str()))
                    .collect(),
                token: Some(Token {
                    id: token.id,
                    name: token.name,
                }),
            },
            None => Self {
                user,
                token: None,
                scopes: Scope::ALL.to_vec(),
            },
        })
    }

    pub fn can(&self, scope: Scope) -> bool {
        self.scopes.contains(&scope)
    }

    pub fn require(&self, scope: Scope) -> laravel::Result<()> {
        if self.can(scope) {
            return Ok(());
        }

        Err(laravel::abort_with(
            403,
            format!("This token lacks the `{}` scope.", scope.as_str()),
        ))
    }

    /// For what only a person at the admin pages may do, such as issuing tokens.
    pub fn require_session(&self) -> laravel::Result<()> {
        match self.token {
            None => Ok(()),
            Some(_) => Err(laravel::abort_with(403, "Tokens can't do this. Use the admin pages.")),
        }
    }
}
