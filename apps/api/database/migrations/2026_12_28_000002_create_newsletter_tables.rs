use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("subscribers", |table| {
            table.id();
            table.string("email").unique();
            table.string("token").length(64).unique();
            table.timestamp("confirmed_at").nullable();
            table.timestamp("unsubscribed_at").nullable();
            table.timestamps();
        })
        .await?;

    // A row means the email was handed to the queue, so a send that stops halfway resumes without repeats.
    tx.schema()
        .create("newsletter_deliveries", |table| {
            table.id();
            table
                .foreign_id("newsletter_issue_id")
                .constrained()
                .cascade_on_delete();
            table
                .foreign_id("subscriber_id")
                .index()
                .constrained()
                .cascade_on_delete();
            table.timestamp("created_at");
            table.unique(["newsletter_issue_id", "subscriber_id"]);
        })
        .await
}
