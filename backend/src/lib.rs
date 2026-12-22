use shared::{
    State,
    extensions::{
        Extension, ExtensionPermissionsBuilder, ExtensionRouteBuilder, ExtensionUpdateInfo,
        email_templates::ExtensionEmailTemplateBuilder,
    },
};
use std::sync::Arc;

mod banner;
mod boot;
mod browser_bar;
mod cta;
mod history;
mod mail;
mod permissions;
mod presets;
mod routes;
mod schedules;
pub mod settings;
mod setup;
mod updates;

#[derive(Default)]
pub struct ExtensionStruct;

#[async_trait::async_trait]
impl Extension for ExtensionStruct {
    async fn initialize(&mut self, state: State) {
        use shared::models::{DeletableModel, ListenerPriority, user::User};

        // a deleted user's banners go with the account; spawned and only logged on failure, so
        // storage being slow or down never holds up or blocks the delete
        User::register_after_delete_handler(
            ListenerPriority::Normal,
            |user, _options, state, _transaction| {
                tokio::spawn(banner::remove_all(state.clone(), user.uuid));
                Box::pin(async { Ok::<(), anyhow::Error>(()) })
            },
        );

        // core's Metadata colours under `browserBarSync`: a Mint update's colours, admins' edits meanwhile
        browser_bar::spawn_boot_sync(state);

        tracing::info!("mint theme loaded");
    }

    async fn initialize_router(
        &mut self,
        state: State,
        builder: ExtensionRouteBuilder,
    ) -> ExtensionRouteBuilder {
        builder
            // public on purpose: the login page is themed too
            .add_global_router(|routes| routes.nest("/mint", routes::public(&state)))
            .add_admin_api_router(|routes| {
                routes
                    .nest("/extensions/dev.caloptreyx.mint", routes::admin(&state))
                    .nest(
                        "/extensions/dev.caloptreyx.mint/announcement-ctas",
                        cta::admin(&state),
                    )
                    .nest(
                        "/extensions/dev.caloptreyx.mint/presets",
                        presets::admin(&state),
                    )
                    .nest(
                        "/extensions/dev.caloptreyx.mint/history",
                        history::admin(&state),
                    )
                    .nest(
                        "/extensions/dev.caloptreyx.mint/schedules",
                        schedules::admin(&state),
                    )
                    .nest(
                        "/extensions/dev.caloptreyx.mint/email-templates",
                        mail::admin(&state),
                    )
                    .nest(
                        "/extensions/dev.caloptreyx.mint/browser-bar",
                        browser_bar::admin(&state),
                    )
                    .nest(
                        "/extensions/dev.caloptreyx.mint/setup",
                        setup::admin(&state),
                    )
            })
            .add_client_api_router(|routes| {
                routes
                    .nest(
                        "/extensions/dev.caloptreyx.mint/banner",
                        banner::router(&state),
                    )
                    .nest(
                        "/extensions/dev.caloptreyx.mint/announcement-ctas",
                        cta::client(&state),
                    )
                    .nest(
                        "/extensions/dev.caloptreyx.mint/theme-choices",
                        presets::client(&state),
                    )
            })
            .add_client_server_api_router(|routes| {
                routes.nest(
                    "/extensions/dev.caloptreyx.mint/announcement-ctas",
                    cta::server(&state),
                )
            })
    }

    async fn initialize_email_templates(
        &mut self,
        state: State,
        builder: ExtensionEmailTemplateBuilder,
    ) -> ExtensionEmailTemplateBuilder {
        mail::spawn_boot_sync(state);
        mail::register(builder)
    }

    /// `mint-theme.update`: saving the theme without the panel wide `settings.update`.
    async fn initialize_permissions(
        &mut self,
        _state: State,
        builder: ExtensionPermissionsBuilder,
    ) -> ExtensionPermissionsBuilder {
        permissions::register(builder)
    }

    async fn settings_deserializer(
        &self,
        _state: State,
    ) -> shared::extensions::settings::ExtensionSettingsDeserializer {
        Arc::new(settings::ExtensionSettingsDataDeserializer)
    }

    /// Offers the newest GitHub release on Admin → Updates, with every newer release's notes.
    async fn check_for_updates(
        &self,
        state: State,
        current_version: &semver::Version,
    ) -> Result<Option<ExtensionUpdateInfo>, anyhow::Error> {
        updates::check(&state, current_version).await
    }
}
