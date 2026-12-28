use app::mail::{ConfirmSubscription, NewSuggestion};
use app::models::{Category, Link, LinkStatus, Subscriber, User};
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

#[laravel::test]
async fn visitors_only_see_published_links(app: Application) -> laravel::Result<()> {
    let live = Link::factory().create().await?;
    Link::factory().queued().create().await?;
    for status in [LinkStatus::Suggested, LinkStatus::Rejected] {
        create!(Link::factory() { status: status }).await?;
    }

    app.get("/api/links")
        .await
        .assert_ok()
        .assert_json_count_at("data", 1)
        .assert_json_path("data.0.id", live.id)
        .assert_json_missing_path("data.0.note")
        .assert_json_missing_path("data.0.status");
    Ok(())
}

#[laravel::test]
async fn links_can_be_filtered_and_sorted(app: Application) -> laravel::Result<()> {
    let games = Category::factory().create().await?;
    let short = create!(Link::factory() { title: "Short", minutes: 2, clicks: 1, category_id: games.id }).await?;
    let long = create!(Link::factory() { title: "Long", minutes: 60, clicks: 9, mobile: false }).await?;

    for (query, expected) in [
        ("max_minutes=15".to_owned(), short.id),
        ("device=mobile".to_owned(), short.id),
        (format!("category={}", games.slug), short.id),
        ("search=lon".to_owned(), long.id),
    ] {
        app.get(format!("/api/links?{query}"))
            .await
            .assert_ok()
            .assert_json_path("total", 1)
            .assert_json_path("data.0.id", expected);
    }
    app.get("/api/links?sort=popular")
        .await
        .assert_json_path("data.0.id", long.id);
    app.get("/api/links?sort=quickest")
        .await
        .assert_json_path("data.0.id", short.id);
    app.get("/api/links?category=nope")
        .await
        .assert_ok()
        .assert_json_path("total", 0);
    // A bookmark with a filter that makes no sense still shows the list.
    app.get("/api/links?page=0&sort=nope&max_minutes=soon")
        .await
        .assert_ok()
        .assert_json_path("total", 2);
    Ok(())
}

#[laravel::test]
async fn a_random_link_is_one_the_visitor_has_not_seen(app: Application) -> laravel::Result<()> {
    Link::factory().queued().create().await?;
    let seen = create!(Link::factory() { minutes: 5 }).await?;
    let new = create!(Link::factory() { minutes: 60, mobile: false }).await?;

    for _ in 0..5 {
        app.get(format!("/api/links/random?seen={}", seen.id))
            .await
            .assert_ok()
            .assert_json_path("id", new.id);
    }
    app.get("/api/links/random?max_minutes=15&device=mobile")
        .await
        .assert_json_path("id", seen.id);

    let nothing = app.get(format!("/api/links/random?seen={},{}", seen.id, new.id)).await;
    nothing.assert_ok();
    assert_eq!(nothing.text(), "null");
    Ok(())
}

#[laravel::test]
async fn a_visitor_counts_once_an_hour(app: Application) -> laravel::Result<()> {
    let link = Link::factory().create().await?;
    let hidden = Link::factory().queued().create().await?;
    let url = format!("/api/links/{}/clicks", link.id);

    for _ in 0..3 {
        app.post(&url).await.assert_no_content();
    }
    assert_eq!(Link::find_or_fail(link.id).await?.clicks, 1);

    app.travel(61.minutes());
    app.post(&url).await.assert_no_content();
    assert_eq!(Link::find_or_fail(link.id).await?.clicks, 2);

    app.post(format!("/api/links/{}/clicks", hidden.id))
        .await
        .assert_not_found();
    Ok(())
}

#[laravel::test]
async fn a_suggestion_waits_for_review(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    let mail = mail::fake();

    app.post("/api/suggestions")
        .json(json!({ "url": "https://Example.com/fun?utm_source=x", "note": "  <b>So good</b> " }))
        .await
        .assert_no_content();

    app.get("/api/links").await.assert_json_path("total", 0);
    let link = Link::query().first_or_fail().await?;
    assert_eq!(link.status, LinkStatus::Suggested);
    mail.assert_queued_where::<NewSuggestion>(|queued| {
        queued.has_to(&admin.email)
            && queued
                .html()
                .is_some_and(|html| html.contains("&lt;b&gt;So good") && !html.contains("<b>So good"))
    });

    // Sent twice, it's stored once, and the visitor isn't told that it is pending.
    app.post("/api/suggestions")
        .json(json!({ "url": "http://www.example.com/fun/" }))
        .await
        .assert_no_content();
    assert_eq!(Link::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn suggestions_must_be_public_web_addresses(app: Application) {
    for url in [
        "",
        "nope",
        "ftp://example.com",
        "javascript:alert(1)",
        "http://localhost/x",
        "http://127.0.0.1/",
        "http://10.0.0.8/admin",
    ] {
        app.post("/api/suggestions")
            .json(json!({ "url": url }))
            .await
            .assert_invalid(&["url"]);
    }
}

#[laravel::test]
async fn suggestions_are_throttled(app: Application) {
    let _mail = mail::fake();
    for page in 0..10 {
        app.post("/api/suggestions")
            .json(json!({ "url": format!("https://example.com/{page}") }))
            .await
            .assert_no_content();
    }
    app.post("/api/suggestions")
        .json(json!({ "url": "https://example.com/one-too-many" }))
        .await
        .assert_too_many_requests();
}

#[laravel::test]
async fn subscribing_takes_a_confirmation(app: Application) -> laravel::Result<()> {
    let mail = mail::fake();
    app.post("/api/newsletter/subscriptions")
        .json(json!({ "email": "Sloth@Example.com" }))
        .await
        .assert_no_content();

    let subscriber = Subscriber::query().first_or_fail().await?;
    assert_eq!(subscriber.email, "sloth@example.com");
    assert!(subscriber.confirmed_at.is_none());
    mail.assert_queued_where::<ConfirmSubscription>(|queued| {
        queued.has_to("sloth@example.com") && queued.html().is_some_and(|html| html.contains(&subscriber.token))
    });

    app.post(format!("/api/newsletter/confirm/{}", subscriber.token))
        .await
        .assert_no_content();
    assert!(Subscriber::find_or_fail(subscriber.id).await?.confirmed_at.is_some());

    // Already in: same answer, no second email.
    app.post("/api/newsletter/subscriptions")
        .json(json!({ "email": "sloth@example.com" }))
        .await
        .assert_no_content();
    mail.assert_queued_times::<ConfirmSubscription>(1);
    Ok(())
}

#[laravel::test]
async fn the_form_cannot_flood_an_inbox(app: Application) {
    let mail = mail::fake();
    for _ in 0..5 {
        app.post("/api/newsletter/subscriptions")
            .json(json!({ "email": "victim@example.com" }))
            .await
            .assert_no_content();
    }
    mail.assert_queued_times::<ConfirmSubscription>(2);
}

#[laravel::test]
async fn unsubscribing_works_from_a_mail_client(app: Application) -> laravel::Result<()> {
    let subscriber = Subscriber::factory().create().await?;
    let url = format!("/api/newsletter/unsubscribe/{}", subscriber.token);

    // What Gmail's button sends: a cross-site form post without any cookie.
    app.post(&url)
        .form([("List-Unsubscribe", "One-Click")])
        .await
        .assert_no_content();
    assert!(Subscriber::find_or_fail(subscriber.id).await?.unsubscribed_at.is_some());
    app.post("/api/newsletter/unsubscribe/nonsense")
        .await
        .assert_not_found();
    Ok(())
}

#[laravel::test]
async fn unconfirmed_addresses_are_forgotten(app: Application) -> laravel::Result<()> {
    let ghost = Subscriber::factory().unconfirmed().create().await?;
    let reader = Subscriber::factory().create().await?;

    app.travel(8.days());
    assert_eq!(app::actions::subscribers::prune_unconfirmed().await?, 1);
    app.assert_database_missing("subscribers", json!({ "id": ghost.id }))
        .await;
    app.assert_database_has("subscribers", json!({ "id": reader.id })).await;
    Ok(())
}
