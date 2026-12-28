use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::handlers::auth;

/// The routes that start or end a session. The pages themselves are a separate app.
pub fn routes(route: &mut Router) {
    route.prefix("/auth").group(|route| {
        route.get("/csrf", auth::csrf);
        route.post("/login", auth::login);
        route.post("/logout", auth::logout);
        route
            .post("/forgot-password", auth::forgot_password)
            .middleware(Throttle::per_minute(5).bucket("forgot-password"));
        route
            .post("/set-password", auth::set_password)
            .middleware(Throttle::per_minute(10).bucket("set-password"));
    });
}
