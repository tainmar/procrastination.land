use laravel::console::{Console, command};

/// Print the OpenAPI document that the web client is generated from.
#[command("openapi")]
async fn openapi(console: &mut Console) -> laravel::Result<()> {
    console.line(crate::openapi::document().to_pretty_json()?);
    Ok(())
}
