use app::models::{Category, Link, Subscriber, User};
use laravel::auth::PersonalAccessToken;
use laravel::testing::prelude::*;
use serde_json::Value;

const ALL: [&str; 7] = [
    "links:read",
    "links:write",
    "links:delete",
    "newsletter:read",
    "newsletter:send",
    "subscribers:read",
    "subscribers:delete",
];

async fn token(scopes: &[&str]) -> laravel::Result<String> {
    let admin = User::factory().create().await?;
    let issued = PersonalAccessToken::create(&admin, "Claude")
        .scopes(scopes.iter().copied())
        .await?;
    Ok(issued.plain_text().to_owned())
}

async fn send(app: &Application, token: &str, method: &str, params: Value) -> Value {
    let response = app
        .post("/api/mcp")
        .token(token)
        .json(json!({ "jsonrpc": "2.0", "id": 1, "method": method, "params": params }))
        .header("accept", "application/json, text/event-stream")
        .header("mcp-protocol-version", "2025-06-18")
        .await;
    response.assert_ok();
    response.json()["result"].clone()
}

async fn call(app: &Application, token: &str, tool: &str, arguments: Value) -> Value {
    send(
        app,
        token,
        "tools/call",
        json!({ "name": tool, "arguments": arguments }),
    )
    .await
}

fn text(result: &Value) -> &str {
    result["content"][0]["text"].as_str().unwrap_or_default()
}

#[laravel::test]
async fn an_agent_introduces_itself(app: Application) -> laravel::Result<()> {
    let token = token(&ALL).await?;
    let result = send(
        &app,
        &token,
        "initialize",
        json!({ "protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": { "name": "test", "version": "1" } }),
    )
    .await;
    assert_eq!(result["serverInfo"]["name"], "procrastination");
    assert!(result["capabilities"]["tools"].is_object());
    Ok(())
}

#[laravel::test]
async fn a_token_only_sees_what_it_may_use(app: Application) -> laravel::Result<()> {
    let names = |result: &Value| {
        let mut names: Vec<String> = result["tools"]
            .as_array()
            .expect("tools")
            .iter()
            .map(|tool| tool["name"].as_str().expect("a name").to_owned())
            .collect();
        names.sort();
        names
    };

    let reader = token(&["links:read"]).await?;
    let result = send(&app, &reader, "tools/list", json!({})).await;
    assert_eq!(
        names(&result),
        ["get_link", "get_stats", "list_categories", "list_links"]
    );

    let everything = token(&ALL).await?;
    let result = send(&app, &everything, "tools/list", json!({})).await;
    assert_eq!(names(&result).len(), 17);
    for tool in result["tools"].as_array().expect("tools") {
        let destructive = tool["name"]
            .as_str()
            .is_some_and(|name| name.starts_with("delete_") || name == "send_newsletter");
        assert_eq!(
            tool["annotations"]["destructiveHint"] == json!(true),
            destructive,
            "{tool}"
        );
        assert_eq!(
            tool["inputSchema"]["properties"].get("confirm").is_some(),
            destructive,
            "{tool}"
        );
    }
    Ok(())
}

#[laravel::test]
async fn hidden_tools_are_refused_too(app: Application) -> laravel::Result<()> {
    let token = token(&["links:read"]).await?;
    let link = Link::factory().create().await?;

    let result = call(
        &app,
        &token,
        "delete_link",
        json!({ "id": link.id, "confirm": link.url }),
    )
    .await;
    assert_eq!(result["isError"], true);
    assert!(text(&result).contains("links:delete"), "{result}");
    assert_eq!(Link::query().count().await?, 1);
    Ok(())
}

#[laravel::test]
async fn an_agent_manages_a_link(app: Application) -> laravel::Result<()> {
    let token = token(&ALL).await?;
    let category = Category::factory().create().await?;

    let added = call(
        &app,
        &token,
        "add_link",
        json!({ "url": "https://example.com/", "title": "Example" }),
    )
    .await;
    let id = added["structuredContent"]["id"].as_i64().expect("an id");
    assert_eq!(added["structuredContent"]["status"], "queued");

    let updated = call(
        &app,
        &token,
        "update_link",
        json!({ "id": id, "description": "An example.", "minutes": 3, "category_id": category.id }),
    )
    .await;
    assert_eq!(updated["structuredContent"]["title"], "Example", "{updated}");

    let published = call(
        &app,
        &token,
        "change_link_status",
        json!({ "id": id, "status": "published" }),
    )
    .await;
    assert_eq!(published["structuredContent"]["status"], "published", "{published}");
    app.get("/api/links").await.assert_json_path("total", 1);

    let refused = call(&app, &token, "delete_link", json!({ "id": id, "confirm": "yes" })).await;
    assert_eq!(refused["isError"], true);
    let deleted = call(
        &app,
        &token,
        "delete_link",
        json!({ "id": id, "confirm": "https://example.com/" }),
    )
    .await;
    assert_eq!(deleted["structuredContent"]["done"], true, "{deleted}");
    Ok(())
}

#[laravel::test]
async fn input_is_checked_like_the_forms(app: Application) -> laravel::Result<()> {
    let token = token(&ALL).await?;
    for (tool, arguments, field) in [
        ("add_link", json!({ "url": "http://169.254.169.254/" }), "url"),
        (
            "add_link",
            json!({ "url": "https://example.com", "minutes": 0 }),
            "minutes",
        ),
        (
            "add_link",
            json!({ "url": "https://example.com", "category_id": 99 }),
            "category_id",
        ),
        (
            "add_category",
            json!({ "name": "Red", "emoji": "🟥", "color": "red" }),
            "color",
        ),
        ("list_links", json!({ "page": u64::MAX }), "page"),
    ] {
        let result = call(&app, &token, tool, arguments).await;
        assert_eq!(result["isError"], true, "{tool} {result}");
        assert!(text(&result).starts_with(field), "{tool} {result}");
    }
    let missing = call(&app, &token, "get_link", json!({ "id": 12345 })).await;
    assert_eq!(text(&missing), "There is nothing with this id.");
    Ok(())
}

#[laravel::test]
async fn every_call_is_logged_without_addresses(app: Application) -> laravel::Result<()> {
    let token = token(&ALL).await?;
    let subscriber = Subscriber::factory().create().await?;

    call(
        &app,
        &token,
        "delete_subscriber",
        json!({ "id": subscriber.id, "confirm": "wrong" }),
    )
    .await;
    call(
        &app,
        &token,
        "delete_subscriber",
        json!({ "id": subscriber.id, "confirm": subscriber.email }),
    )
    .await;

    let entries = app::models::AuditEntry::query().get().await?;
    assert_eq!(entries.len(), 2);
    for entry in entries {
        assert_eq!(entry.token_name.as_deref(), Some("Claude"));
        assert_eq!(entry.arguments.0["confirm"], "[redacted]");
        assert!(!format!("{:?}{:?}", entry.message, entry.arguments.0).contains(&subscriber.email));
    }
    Ok(())
}

#[laravel::test]
async fn a_runaway_agent_is_slowed_down(app: Application) -> laravel::Result<()> {
    let token = token(&["links:read"]).await?;
    for _ in 0..60 {
        let result = call(&app, &token, "list_categories", json!({})).await;
        assert_ne!(result["isError"], true);
    }
    let result = call(&app, &token, "list_categories", json!({})).await;
    assert!(text(&result).contains("60 calls a minute"), "{result}");
    Ok(())
}

#[laravel::test]
async fn a_login_cookie_is_not_enough(app: Application) -> laravel::Result<()> {
    let admin = User::factory().create().await?;
    app.post("/api/mcp")
        .acting_as(&admin)
        .json(json!({ "jsonrpc": "2.0", "id": 1, "method": "tools/list" }))
        .await
        .assert_unauthorized();
    Ok(())
}
