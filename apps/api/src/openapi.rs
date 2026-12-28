use utoipa::OpenApi;

use crate::actions::links;
use crate::http::handlers::{admin, auth, public};

#[derive(OpenApi)]
#[openapi(
    info(title = "ProcrastiNation", version = "1.0.0", license(name = "UNLICENSED")),
    paths(
        public::index,
        public::random,
        public::categories,
        public::click,
        public::suggest,
        public::subscribe,
        public::confirm,
        public::unsubscribe,
        auth::login,
        auth::logout,
        auth::forgot_password,
        auth::set_password,
        admin::me,
        admin::stats,
        admin::metadata,
        admin::subscribers,
        admin::delete_subscriber,
        admin::audit,
        admin::links::index,
        admin::links::show,
        admin::links::store,
        admin::links::update,
        admin::links::change_status,
        admin::links::destroy,
        admin::categories::store,
        admin::categories::update,
        admin::categories::destroy,
        admin::newsletter::preview,
        admin::newsletter::history,
        admin::newsletter::test,
        admin::newsletter::send,
        admin::tokens::index,
        admin::tokens::store,
        admin::tokens::destroy,
    ),
    // Only used in query strings, where utoipa refers to them without adding them.
    components(schemas(links::Device, links::Sort))
)]
struct Document;

/// The contract with every client. `apps/api/openapi.json` is this, committed.
pub fn document() -> utoipa::openapi::OpenApi {
    Document::openapi()
}
