use laravel::testing::prelude::*;

#[laravel::test]
async fn the_committed_spec_is_current(_app: Application) -> laravel::Result<()> {
    let current = format!("{}\n", app::openapi::document().to_pretty_json()?);
    assert!(
        current == include_str!("../openapi.json"),
        "Run `cargo run -- openapi > openapi.json`, then `npm run api` in apps/web."
    );
    Ok(())
}
