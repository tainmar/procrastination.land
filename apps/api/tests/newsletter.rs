use app::actions::newsletter::{deliver, publish_issue, resume_unfinished, send_weekly, warn_when_low};
use app::mail::{Newsletter, RunningLow};
use app::models::{Category, Link, LinkStatus, NewsletterDelivery, NewsletterIssue, Subscriber, User};
use laravel::mail;
use laravel::model::create;
use laravel::testing::prelude::*;

async fn queue(count: usize) -> laravel::Result<Vec<Link>> {
    let category = Category::factory().create().await?;
    let mut links = Vec::new();
    for position in 0..count {
        links.push(
            create!(Link::factory().queued() {
                title: format!("Link {position}"),
                category_id: category.id,
                queued_at: laravel::now().minus(((count - position) as i64).hours()),
            })
            .await?,
        );
    }
    Ok(links)
}

#[laravel::test]
async fn the_two_oldest_links_go_out(app: Application) -> laravel::Result<()> {
    let links = queue(3).await?;
    let reader = Subscriber::factory().create().await?;
    Subscriber::factory().unconfirmed().create().await?;
    create!(Subscriber::factory() { unsubscribed_at: laravel::now() }).await?;
    let mail = mail::fake();

    let issue = publish_issue().await?;

    mail.assert_queued_times::<Newsletter>(1);
    mail.assert_queued_where::<Newsletter>(|queued| {
        let html = queued.html().unwrap_or_default();
        queued.has_to(&reader.email)
            && html.contains("Link 0")
            && html.contains("Link 1")
            && !html.contains("Link 2")
            && html.contains(&reader.token)
    });
    app.get("/api/links").await.assert_json_path("total", 2);
    assert_eq!(Link::find_or_fail(links[2].id).await?.status, LinkStatus::Queued);

    let issue = NewsletterIssue::find_or_fail(issue.id).await?;
    assert_eq!(issue.recipients, 1);
    assert!(issue.sent_at.is_some());
    Ok(())
}

#[laravel::test]
async fn it_never_goes_out_twice_a_day(_app: Application) -> laravel::Result<()> {
    queue(4).await?;
    Subscriber::factory().create().await?;
    let mail = mail::fake();

    publish_issue().await?;
    assert_eq!(publish_issue().await.unwrap_err().status().as_u16(), 409);
    send_weekly().await?;

    mail.assert_queued_times::<Newsletter>(1);
    // The refused second one must not have used up links.
    let left = Link::query()
        .filter(Link::status.eq(LinkStatus::Queued))
        .count()
        .await?;
    assert_eq!(left, 2);
    Ok(())
}

#[laravel::test]
async fn an_interrupted_send_carries_on_without_repeating(app: Application) -> laravel::Result<()> {
    let done = Subscriber::factory().create().await?;
    let missed = Subscriber::factory().create().await?;
    let issue = create!(NewsletterIssue {
        issue_date: laravel::now().date(),
        subject: "Half sent"
    })
    .await?;
    create!(Link::factory() { newsletter_issue_id: issue.id }).await?;
    create!(NewsletterDelivery {
        newsletter_issue_id: issue.id,
        subscriber_id: done.id
    })
    .await?;
    let mail = mail::fake();

    app.travel(20.minutes());
    resume_unfinished().await?;

    mail.assert_queued_times::<Newsletter>(1);
    mail.assert_queued_to::<Newsletter>(&missed.email);
    deliver(issue.id).await?;
    mail.assert_queued_times::<Newsletter>(1);
    assert_eq!(NewsletterIssue::find_or_fail(issue.id).await?.recipients, 2);
    Ok(())
}

#[laravel::test]
async fn incomplete_links_are_passed_over(_app: Application) -> laravel::Result<()> {
    queue(1).await?;
    create!(Link::factory().queued() { title: "No category" }).await?;
    let mail = mail::fake();

    send_weekly().await?;
    mail.assert_nothing_sent();

    let admin = User::factory().create().await?;
    assert!(warn_when_low().await?);
    mail.assert_queued_to::<RunningLow>(&admin);
    Ok(())
}

#[laravel::test]
async fn sending_by_hand_takes_the_number_from_the_preview(app: Application) -> laravel::Result<()> {
    queue(2).await?;
    Subscriber::factory().create().await?;
    let admin = User::factory().create().await?;
    let _mail = mail::fake();

    app.get("/api/admin/newsletter/preview")
        .acting_as(&admin)
        .await
        .assert_ok()
        .assert_json_path("ready", true)
        .assert_json_path("confirm", "send to 1");
    app.post("/api/admin/newsletter/issues")
        .acting_as(&admin)
        .json(json!({ "confirm": "yes" }))
        .await
        .assert_unprocessable();
    app.post("/api/admin/newsletter/issues")
        .acting_as(&admin)
        .json(json!({ "confirm": "send to 1" }))
        .await
        .assert_ok()
        .assert_json_count_at("links", 2);
    app.get("/api/admin/newsletter/issues")
        .acting_as(&admin)
        .await
        .assert_json_path("0.recipients", 1);
    Ok(())
}

#[laravel::test]
async fn a_test_send_publishes_nothing(app: Application) -> laravel::Result<()> {
    queue(2).await?;
    let admin = User::factory().create().await?;
    let mail = mail::fake();

    app.post("/api/admin/newsletter/test")
        .acting_as(&admin)
        .json(json!({ "email": "me@example.com" }))
        .await
        .assert_no_content();
    mail.assert_queued_where::<Newsletter>(|queued| {
        queued.has_to("me@example.com") && queued.subject().starts_with("[Test]")
    });
    app.get("/api/links").await.assert_json_path("total", 0);
    Ok(())
}
