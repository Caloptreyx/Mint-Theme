//! Whether the site ever saved a theme, and the Mint version that saved the first one: the theme editor opens its
//! setup guide by itself on a site that never did, and 'What's new' only shows on sites older than the version it is
//! about. A site that saved its first theme before 2.5.2 has no version.

use crate::settings::ExtensionSettingsData;
use serde::Serialize;
use shared::State;
use utoipa::ToSchema;
use utoipa_axum::{router::OpenApiRouter, routes};

#[derive(ToSchema, Serialize, Debug, PartialEq)]
pub struct Setup {
    /// False only while the site never saved a theme; going back to the built-in look still counts as saved.
    saved: bool,
    /// The Mint version that saved the first theme; null if none was saved, or by a version before 2.5.2.
    first_version: Option<String>,
}

/// No theme and no history: a reset theme leaves the one it replaced in the history.
fn never_saved(stored: &ExtensionSettingsData) -> bool {
    stored.theme.is_empty() && stored.theme_history.is_empty()
}

/// Called by the theme PUT before it changes `stored`: the first theme ever records this version.
pub(crate) fn note_first_save(stored: &mut ExtensionSettingsData) {
    if never_saved(stored) {
        stored.first_version = env!("CARGO_PKG_VERSION").into();
    }
}

fn status(stored: &ExtensionSettingsData) -> Setup {
    Setup {
        saved: !never_saved(stored),
        first_version: Some(stored.first_version.to_string()).filter(|v| !v.is_empty()),
    }
}

mod get {
    use shared::{
        GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };

    #[utoipa::path(get, path = "/", responses((status = OK, body = super::Setup)))]
    pub async fn route(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
        crate::permissions::can_read(&permissions)?;

        let settings = state.settings.get().await?;
        let status = super::status(
            settings.find_extension_settings::<crate::settings::ExtensionSettingsData>()?,
        );
        drop(settings);

        ApiResponse::new_serialized(status).ok()
    }
}

/// `GET` (`settings.read` or `mint-theme.update`, like the history).
pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .with_state(state.clone())
}

#[cfg(test)]
mod tests {
    use super::{Setup, status};
    use crate::{routes::store_theme, settings::ExtensionSettingsData};
    use serde_json::json;

    const VERSION: &str = env!("CARGO_PKG_VERSION");

    fn save(stored: &mut ExtensionSettingsData, theme: Option<serde_json::Value>) {
        store_theme(stored, theme, None, "admin", 1).unwrap();
    }

    fn saved(first_version: Option<&str>) -> Setup {
        Setup {
            saved: true,
            first_version: first_version.map(str::to_string),
        }
    }

    #[test]
    fn never_saved_until_the_first_theme() {
        let mut stored = ExtensionSettingsData::default();
        let never = Setup {
            saved: false,
            first_version: None,
        };
        assert_eq!(status(&stored), never);

        // a reset with nothing stored, and a refused theme, save nothing
        save(&mut stored, None);
        assert_eq!(status(&stored), never);
        assert!(store_theme(&mut stored, Some(json!([1])), None, "admin", 1).is_err());
        assert_eq!(status(&stored), never);

        save(&mut stored, Some(json!({ "radius": 1 })));
        assert_eq!(status(&stored), saved(Some(VERSION)));
    }

    #[test]
    fn later_saves_and_a_reset_keep_the_first_version() {
        let mut stored = ExtensionSettingsData::default();
        save(&mut stored, Some(json!({ "radius": 1 })));
        // as if an older Mint had saved the first one
        stored.first_version = "2.5.2".into();

        save(&mut stored, Some(json!({ "radius": 2 })));
        assert_eq!(status(&stored), saved(Some("2.5.2")));
        save(&mut stored, None);
        assert_eq!(status(&stored), saved(Some("2.5.2")));
        save(&mut stored, Some(json!({ "radius": 3 })));
        assert_eq!(status(&stored), saved(Some("2.5.2")));
    }

    #[test]
    fn a_site_from_before_first_version_never_gets_one() {
        // a theme from before the history existed
        let mut stored = ExtensionSettingsData {
            theme: r#"{"radius":1}"#.into(),
            ..Default::default()
        };
        assert_eq!(status(&stored), saved(None));
        save(&mut stored, Some(json!({ "radius": 2 })));
        assert_eq!(status(&stored), saved(None));

        // one that had gone back to the built-in look
        save(&mut stored, None);
        assert_eq!(status(&stored), saved(None));
        save(&mut stored, Some(json!({ "radius": 3 })));
        assert_eq!(status(&stored), saved(None));
    }
}
