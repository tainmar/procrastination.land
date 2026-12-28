use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

#[model]
pub struct Category {
    pub id: i64,
    pub name: String,
    pub slug: String,
    pub emoji: String,
    pub color: String,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[factory(Category)]
pub struct CategoryFactory;

impl CategoryFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Category> {
        let slug = fake.unique().number(1..=1_000_000).to_string();

        create!(Category {
            name: format!("Category {slug}"),
            slug: slug,
            emoji: "🎯",
            color: "#94E8B4",
        })
    }
}
