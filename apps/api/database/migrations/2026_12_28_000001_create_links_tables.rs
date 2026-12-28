use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("categories", |table| {
            table.id();
            table.string("name").length(60).unique();
            table.string("slug").length(60).unique();
            table.string("emoji").length(16);
            table.string("color").length(7);
            table.timestamps();
        })
        .await?;

    // One row per newsletter. The unique date is what stops the same Friday from going out twice.
    tx.schema()
        .create("newsletter_issues", |table| {
            table.id();
            table.date("issue_date").unique();
            table.string("subject");
            table.integer("recipients").default(0);
            table.timestamp("sent_at").nullable();
            table.timestamps();
        })
        .await?;

    tx.schema()
        .create("links", |table| {
            table.id();
            table.text("url");
            // The address without its scheme, `www.` or trailing slash, so one site can't be added twice.
            table.text("url_key").unique();
            table.string("title").length(120).nullable();
            table.text("description").nullable();
            table.string("emoji").length(16).nullable();
            table
                .foreign_id("category_id")
                .nullable()
                .index()
                .constrained()
                .null_on_delete();
            table.integer("minutes").nullable();
            table.boolean("mobile").default(true);
            table.boolean("desktop").default(true);
            table.enumeration("status", ["suggested", "queued", "published", "rejected"]);
            table.text("note").nullable();
            table.big_integer("clicks").default(0);
            table
                .foreign_id("newsletter_issue_id")
                .nullable()
                .index()
                .constrained()
                .null_on_delete();
            table.timestamp("queued_at").nullable();
            table.timestamp("published_at").nullable();
            table.timestamps();
            table.index(["status", "published_at"]);
            table.index(["status", "queued_at"]);
        })
        .await
}
