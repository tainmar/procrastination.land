use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

#[model]
pub struct Subscriber {
    pub id: i64,
    pub email: String,
    #[serde(skip)]
    pub token: String,
    pub confirmed_at: Option<Timestamp>,
    pub unsubscribed_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[factory(Subscriber)]
pub struct SubscriberFactory;

impl SubscriberFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Subscriber> {
        create!(Subscriber {
            email: fake.unique().email(),
            token: laravel::str::random(48),
            confirmed_at: laravel::now(),
        })
    }

    pub fn unconfirmed(self) -> Self {
        self.state(|subscriber, _| subscriber.confirmed_at(None::<Timestamp>))
    }
}
