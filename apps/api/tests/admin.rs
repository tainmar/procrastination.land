use app::mail::SetPassword;
use app::models::{Category, Link, LinkStatus, User};
use laravel::auth::PersonalAccessToken;
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn strangers_get_nothing(app: Application) {
    for path in [
        "me",
        "stats",
        "links",
        "subscribers",
        "tokens",
        "audit",
        "newsletter/preview",
    ] {
        app.get(format!("/api/admin/{path}"))
            .header("accept", "application/json")
            .await
            .assert_unauthorized();
    }
    app.post("/api/mcp").json(json!({})).await.assert_unauthorized();
    // The old app let anyone register, as an admin even.
    app.post("/api/register").json(json!({})).await.assert_not_found();
}

#[laravel::test]
async fn an_admin_logs_in_and_out(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;

    app.post("/auth/login")
        .json(json!({ "email": admin.email, "password": "wrong" }))
        .await
        .assert_invalid(&["email"])
        .assert_guest();
    app.post("/auth/login")
        .json(json!({ "email": admin.email.to_uppercase(), "password": "password" }))
        .await
        .assert_ok()
        .assert_json_path("email", admin.email.as_str())
        .assert_json_missing_path("password")
        .assert_authenticated_as(&admin);
    app.post("/auth/logout")
        .acting_as(&admin)
        .await
        .assert_no_content()
        .assert_guest();
    Ok(())
}

#[laravel::test]
async fn a_forgotten_password_can_be_replaced(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let mail = mail::fake();

    for email in [admin.email.as_str(), "nobody@example.com"] {
        app.post("/auth/forgot-password")
            .json(json!({ "email": email }))
            .await
            .assert_no_content();
    }
    mail.assert_queued_times::<SetPassword>(1);

    let url = mail.queued::<SetPassword>()[0].mailable().url.clone();
    let token = url
        .split("/admin/set-password#token=")
        .nth(1)
        .and_then(|rest| rest.split('&').next())
        .expect("a token in the link")
        .to_owned();
    let form = |password: &str| json!({ "email": admin.email, "token": token, "password": password });

    app.post("/auth/set-password")
        .json(form("short"))
        .await
        .assert_invalid(&["password"]);
    app.post("/auth/set-password")
        .json(form("a much longer password"))
        .await
        .assert_ok()
        .assert_authenticated_as(&admin);
    app.post("/auth/set-password")
        .json(form("used the link twice"))
        .await
        .assert_unprocessable();
    Ok(())
}

#[laravel::test]
async fn no_admin_is_made_up(app: Application) -> laravel::Result<()> {
    app.command("admin:ensure").await.assert_successful();
    assert_eq!(User::query().count().await?, 0);
    Ok(())
}

fn with_admin_email() -> Application {
    app::testing::configure()
        .with_envs([("ADMIN_EMAIL", " First@Example.com ")])
        .create()
}

#[laravel::test(app = with_admin_email)]
async fn the_first_admin_gets_in_by_email(app: Application) -> laravel::Result<()> {
    for _ in 0..2 {
        app.command("admin:ensure").await.assert_successful();
    }
    assert_eq!(User::query().count().await?, 1);

    let mail = mail::fake();
    app.post("/auth/forgot-password")
        .json(json!({ "email": "first@example.com" }))
        .await
        .assert_no_content();
    mail.assert_queued_to::<SetPassword>("first@example.com");
    Ok(())
}

#[laravel::test]
async fn a_link_goes_from_queue_to_site(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let category = Category::factory().create().await?;

    let created = app
        .post("/api/admin/links")
        .acting_as(&admin)
        .json(json!({ "url": "https://example.com/", "title": "Example" }))
        .await;
    created
        .assert_created()
        .assert_json_path("status", "queued")
        .assert_json_path("missing", json!(["description", "category_id", "minutes"]));
    let id = created.json()["id"].as_i64().expect("an id");

    let status = format!("/api/admin/links/{id}/status");
    app.put(&status)
        .acting_as(&admin)
        .json(json!({ "status": "published" }))
        .await
        .assert_unprocessable();

    app.patch(format!("/api/admin/links/{id}"))
        .acting_as(&admin)
        .json(json!({ "description": "An example.", "category_id": category.id, "minutes": 1 }))
        .await
        .assert_ok()
        .assert_json_path("title", "Example")
        .assert_json_count_at("missing", 0);
    app.put(&status)
        .acting_as(&admin)
        .json(json!({ "status": "published" }))
        .await
        .assert_ok();
    app.get("/api/links").await.assert_json_path("total", 1);

    // A published link can't be blanked.
    app.patch(format!("/api/admin/links/{id}"))
        .acting_as(&admin)
        .json(json!({ "title": null }))
        .await
        .assert_unprocessable();
    assert_eq!(Link::find_or_fail(id).await?.title.as_deref(), Some("Example"));
    Ok(())
}

#[laravel::test]
async fn a_link_that_cannot_be_published_is_not_left_behind(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    app.post("/api/admin/links")
        .acting_as(&admin)
        .json(json!({ "url": "https://example.com/", "status": "published" }))
        .await
        .assert_unprocessable();
    assert_eq!(Link::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn the_same_page_is_only_added_once(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    for (url, status) in [
        ("https://example.com/a", 201),
        ("http://www.example.com/a/", 422),
        ("https://example.com/b", 201),
    ] {
        app.post("/api/admin/links")
            .acting_as(&admin)
            .json(json!({ "url": url }))
            .await
            .assert_status(status);
    }
    Ok(())
}

#[laravel::test]
async fn deleting_takes_the_exact_address(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let link = Link::factory().create().await?;
    let url = format!("/api/admin/links/{}", link.id);

    app.delete(&url)
        .acting_as(&admin)
        .json(json!({ "confirm": "yes" }))
        .await
        .assert_unprocessable();
    app.delete(&url)
        .acting_as(&admin)
        .json(json!({ "confirm": link.url }))
        .await
        .assert_no_content();
    assert_eq!(Link::query().count().await?, 0);
    Ok(())
}

#[laravel::test]
async fn deleting_a_category_keeps_its_links(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let category = Category::factory().create().await?;
    let link = create!(Link::factory() { category_id: category.id }).await?;

    app.delete(format!("/api/admin/categories/{}", category.id))
        .acting_as(&admin)
        .json(json!({ "confirm": category.name }))
        .await
        .assert_no_content();
    let link = Link::find_or_fail(link.id).await?;
    assert_eq!((link.category_id, link.status), (None, LinkStatus::Published));
    Ok(())
}

#[laravel::test]
async fn tokens_are_issued_by_people_and_only_do_what_they_say(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let issued = app
        .post("/api/admin/tokens")
        .acting_as(&admin)
        .json(json!({ "name": "Claude", "scopes": ["links:read"], "expires_in_days": 30 }))
        .await;
    issued.assert_created();
    let token = issued.json()["plain_text"].as_str().expect("a token").to_owned();
    assert!(token.starts_with("pcr_"));

    app.get("/api/admin/links").token(&token).await.assert_ok();
    app.get("/api/admin/subscribers").token(&token).await.assert_forbidden();
    app.post("/api/admin/links")
        .token(&token)
        .json(json!({ "url": "https://example.com" }))
        .await
        .assert_forbidden();
    // A token must not be able to make itself a stronger one.
    app.post("/api/admin/tokens")
        .token(&token)
        .json(json!({ "name": "More", "scopes": ["links:delete"] }))
        .await
        .assert_forbidden();

    app.travel(31.days());
    app.get("/api/admin/links").token(&token).await.assert_unauthorized();
    Ok(())
}

#[laravel::test]
async fn a_revoked_token_stops_working(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let issued = PersonalAccessToken::create(&admin, "Old")
        .scopes(["links:read"])
        .await?;
    let token = issued.plain_text().to_owned();

    app.get("/api/admin/links").token(&token).await.assert_ok();
    app.delete(format!("/api/admin/tokens/{}", issued.token().id))
        .acting_as(&admin)
        .await
        .assert_no_content();
    app.get("/api/admin/links").token(&token).await.assert_unauthorized();
    Ok(())
}

#[laravel::test]
async fn changes_are_logged_and_reads_are_not(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    app.get("/api/admin/links").acting_as(&admin).await.assert_ok();
    app.post("/api/admin/links")
        .acting_as(&admin)
        .json(json!({ "url": "nope" }))
        .await
        .assert_unprocessable();

    app.get("/api/admin/audit")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_json_path("total", 1)
        .assert_json_path("data.0.action", "POST /api/admin/links")
        .assert_json_path("data.0.outcome", "refused");
    Ok(())
}

#[laravel::test]
async fn the_import_fills_an_empty_site_once(app: Application) -> laravel::Result<()> {
    app.command("links:import").await.assert_successful();
    app.get("/api/links?sort=oldest")
        .await
        .assert_json_path("total", 29)
        .assert_json_path("data.1.title", "The Hamster Dance");

    Link::query().first_or_fail().await?.delete().await?;
    app.command("links:import").await.assert_successful();
    assert_eq!(Link::query().count().await?, 28);
    Ok(())
}
