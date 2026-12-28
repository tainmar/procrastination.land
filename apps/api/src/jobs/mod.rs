use laravel::queue::{Queueable, job};

use crate::actions::newsletter;

/// Hands one newsletter's emails to the queue.
#[derive(Queueable)]
pub struct SendIssue {
    pub issue_id: i64,
}

#[job(tries = 3)]
impl SendIssue {
    async fn handle(self) -> laravel::Result<()> {
        newsletter::deliver(self.issue_id).await
    }
}
