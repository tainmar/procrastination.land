use laravel::model::model;
use laravel::time::Timestamp;
use laravel::time::civil::Date;

#[model]
pub struct NewsletterIssue {
    pub id: i64,
    pub issue_date: Date,
    pub subject: String,
    #[default]
    pub recipients: i32,
    pub sent_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[model]
pub struct NewsletterDelivery {
    pub id: i64,
    pub newsletter_issue_id: i64,
    pub subscriber_id: i64,
    pub created_at: Timestamp,
}
