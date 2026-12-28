use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct Admin {
    /// Who `admin:ensure` creates while there is no admin yet.
    #[env("ADMIN_EMAIL")]
    pub email: Option<String>,
}
