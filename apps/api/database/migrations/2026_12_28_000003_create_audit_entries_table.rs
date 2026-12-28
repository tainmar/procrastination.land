use laravel::db::Transaction;

pub async fn migrate(tx: &mut Transaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("audit_entries", |table| {
            table.id();
            table.string("channel").length(10);
            table.string("action");
            table.foreign_id("user_id").nullable().constrained().null_on_delete();
            // Not a foreign key: the log has to outlive a revoked token.
            table.big_integer("token_id").nullable();
            table.string("token_name").nullable();
            table.jsonb("arguments");
            table.string("outcome").length(10);
            table.text("message").nullable();
            table.integer("duration_ms");
            table.timestamp("created_at").index();
        })
        .await
}
