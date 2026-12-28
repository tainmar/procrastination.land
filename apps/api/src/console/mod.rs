mod ensure_admin;
mod import_links;
mod openapi;

use laravel::schedule::{self, Schedule};

use crate::actions::{newsletter, subscribers};

/// The scheduler thinks in UTC. Paris is one or two hours ahead, so both are tried and only the one
/// that is really noon-ish there runs.
async fn is_late_morning_in_paris() -> laravel::Result<bool> {
    Ok(laravel::now().in_tz(newsletter::TIME_ZONE)?.hour() == 11)
}

#[schedule::tasks]
fn schedule(schedule: &mut Schedule) {
    schedule
        .call(newsletter::warn_when_low_task)
        .name("newsletter-check")
        .cron("59 9,10 * * THU")
        .when(is_late_morning_in_paris)
        .on_one_runner();

    schedule
        .call(newsletter::send_weekly)
        .name("newsletter-send")
        .cron("59 9,10 * * FRI")
        .when(is_late_morning_in_paris)
        .on_one_runner();

    schedule
        .call(newsletter::resume_unfinished)
        .name("newsletter-resume")
        .every_fifteen_minutes()
        .on_one_runner();

    schedule.command("auth:prune-tokens").daily().on_one_runner();

    schedule
        .call(subscribers::prune_unconfirmed_task)
        .name("subscribers-prune")
        .daily_at("03:17")
        .on_one_runner();
}
