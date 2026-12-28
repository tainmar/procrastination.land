use laravel::auth::Authenticate;
use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::{admin, public};
use crate::http::middleware::audit_changes;
use crate::mcp;

pub fn routes(route: &mut Router) {
    route
        .middleware(Throttle::per_minute(120).bucket("public"))
        .group(|route| {
            route.get("/links", public::index);
            route.get("/links/random", public::random);
            route.get("/categories", public::categories);
            route.post("/links/{id}/clicks", public::click);
            route.post("/newsletter/confirm/{token}", public::confirm);
            route.post("/newsletter/unsubscribe/{token}", public::unsubscribe);
        });
    route
        .post("/suggestions", public::suggest)
        .middleware(Throttle::per_hour(10).bucket("suggestions"));
    route
        .post("/newsletter/subscriptions", public::subscribe)
        .middleware(Throttle::per_hour(10).bucket("subscriptions"));

    route
        .prefix("/admin")
        .middleware(Authenticate)
        .middleware(Throttle::per_minute(300).bucket("admin"))
        .middleware(audit_changes)
        .group(|route| {
            route.get("/me", admin::me);
            route.get("/stats", admin::stats);
            route.post("/metadata", admin::metadata);
            route.get("/audit", admin::audit);

            route.get("/links", admin::links::index);
            route.post("/links", admin::links::store);
            route.get("/links/{id}", admin::links::show);
            route.patch("/links/{id}", admin::links::update);
            route.delete("/links/{id}", admin::links::destroy);
            route.put("/links/{id}/status", admin::links::change_status);

            route.post("/categories", admin::categories::store);
            route.patch("/categories/{id}", admin::categories::update);
            route.delete("/categories/{id}", admin::categories::destroy);

            route.get("/subscribers", admin::subscribers);
            route.delete("/subscribers/{id}", admin::delete_subscriber);

            route.get("/newsletter/preview", admin::newsletter::preview);
            route.post("/newsletter/test", admin::newsletter::test);
            route.get("/newsletter/issues", admin::newsletter::history);
            route.post("/newsletter/issues", admin::newsletter::send);

            route.get("/tokens", admin::tokens::index);
            route.post("/tokens", admin::tokens::store);
            route.delete("/tokens/{id}", admin::tokens::destroy);
        });

    route.any("/mcp", mcp::handle).middleware(Authenticate);
}
