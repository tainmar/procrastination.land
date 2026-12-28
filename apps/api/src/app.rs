use laravel::foundation::ApplicationBuilder;
use laravel::{Application, model};

use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
            auth.tokens().prefix("pcr_");
        })
        .with_routing(|routing, _| {
            routing.web(routes::web::routes).api(routes::api::routes).health("/up");
        })
        .with_middleware(|middleware, config| {
            middleware.stateful_api();
            // Only the web service's proxy can reach the API, and it sets the visitor's address itself.
            middleware.trust_proxies(["*"]);
            middleware.trust_forwarded_headers(["X-Forwarded-For", "X-Forwarded-Proto"]);

            let mut hosts = vec![
                "procrastination.land".to_owned(),
                "www.procrastination.land".to_owned(),
                "healthcheck.railway.app".to_owned(),
                // Addresses Railway gives us. Its edge only sends us hosts that are ours.
                "*.up.railway.app".to_owned(),
            ];
            hosts.extend(
                url::Url::parse(&config.app.url)
                    .ok()
                    .and_then(|url| url.host_str().map(str::to_owned)),
            );
            middleware.trust_hosts(hosts);
        })
        .with_errors(|errors, _| {
            errors.report_all(|error| {
                sentry::with_scope(
                    |scope| {
                        scope.set_extra("causes", error.chain().map(|cause| cause.to_string()).collect());
                        scope.set_extra("location", error.location().map(|location| location.to_string()).into());
                    },
                    || sentry::capture_message(&error.to_string(), sentry::Level::Error),
                );
            });
        })
        .with_services(|app| {
            // Does nothing without a SENTRY_DSN.
            app.singleton(|_| async {
                Ok(sentry::init(
                    sentry::ClientOptions::new().maybe_release(sentry::release_name!()),
                ))
            });
        })
        .booted(|app| async move { app.resolve::<sentry::ClientInitGuard>().await.map(drop) })
}

pub fn create() -> Application {
    configure().create()
}
