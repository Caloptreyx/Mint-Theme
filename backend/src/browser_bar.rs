//! Opt-in `browserBarSync`: writes the browser bar colour into core's Metadata settings, so the first bytes of
//! index.html, link previews (crawlers run no script) and the installed app (`/site.webmanifest`, panel 1.2.10+)
//! carry it, not only the page once Mint's script runs (lib/apply.ts `applyBrowserBar`).
//!
//! Core renders one `theme-color` meta with no `media`, so this is one colour for every scheme: the dark one (core's
//! default scheme, what the first frame shows): the dark page background for 'background', the accent for 'accent'.
//! The PWA's splash (`pwa_background_color`) takes the dark page background either way. Light mode and Pure Black
//! still switch at runtime.
//!
//! The panel's own values are remembered in Mint's `browser_bar` setting (`Record`) and put back when the sync
//! stops (`browserBarSync` off, `browserBarColor` back to 'panel', or the theme reset), field by field and only
//! where the value is still the one Mint wrote. An admin's Metadata edit made after Mint's write becomes the
//! remembered value; a theme save writes Mint's colour over it again, the boot sync never does. Nothing is read or
//! written while the sync is off and nothing is remembered, so a 2.5.1 theme leaves core's settings alone.
//!
//! `pwa_background_color` does not exist before panel 1.2.10 (the 1.2.1 floor), so the metadata is edited through
//! a serde round-trip that only touches the fields the running panel has, never naming them in Rust.

use serde::{Deserialize, Serialize};
use serde_json::Value;
use shared::State;
use std::collections::BTreeMap;
use utoipa_axum::{router::OpenApiRouter, routes};

const THEME_COLOR: &str = "theme_color";
/// Panel 1.2.10+ only.
const PWA_BACKGROUND: &str = "pwa_background_color";

/// Core metadata field name to its value (`#rrggbb`).
type Fields = BTreeMap<String, String>;

/// What Mint keeps while it manages core's colours, stored as JSON in the `browser_bar` setting.
#[derive(Serialize, Deserialize, Default, Clone, PartialEq, Debug)]
struct Record {
    /// The panel's own values, put back when the sync stops.
    #[serde(default)]
    panel: Fields,
    /// What Mint last wrote. A field in `panel` but not here holds an admin's edit that the boot sync stepped back
    /// from; the next theme save takes it again.
    #[serde(default)]
    wrote: Fields,
}

/// Empty or unreadable: Mint manages nothing.
fn read_record(raw: &str) -> Option<Record> {
    serde_json::from_str(raw).ok()
}

/// The colours the stored theme wants in core's metadata, or None when it does not sync (normalizeTheme()'s
/// checks: `browserBarSync` must be `true`, `browserBarColor` 'background' or 'accent', colours fall back to
/// DEFAULT_THEME's).
fn desired(theme: Option<&Value>) -> Option<Fields> {
    use crate::boot::{DEFAULT_ACCENT, DEFAULT_BACKGROUND, color};

    let t = theme?;
    if t.get("browserBarSync") != Some(&Value::Bool(true)) {
        return None;
    }
    let background = color(t, "background", DEFAULT_BACKGROUND.to_string());
    let bar = match t.get("browserBarColor").and_then(Value::as_str) {
        Some("background") => background.clone(),
        Some("accent") => color(t, "accent", DEFAULT_ACCENT.to_string()),
        _ => return None,
    };
    Some(Fields::from([
        (THEME_COLOR.to_owned(), bar),
        (PWA_BACKGROUND.to_owned(), background),
    ]))
}

/// Who asks for the sync: an admin's theme save may take an edited field back, the boot sync may not.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) enum Mode {
    Save,
    Boot,
}

#[derive(PartialEq, Debug)]
struct Plan {
    /// The core metadata values to write (only those that differ from the current ones).
    writes: Fields,
    /// The record to keep; None clears it.
    record: Option<Record>,
}

/// The pure decision: `current` holds the metadata fields the running panel has, `record` what Mint remembers,
/// `desired` what the theme wants (None: no sync).
fn plan(current: &Fields, record: Option<Record>, desired: Option<&Fields>, mode: Mode) -> Plan {
    let mut writes = Fields::new();

    let Some(desired) = desired else {
        // stopping: put the panel's value back wherever Mint's write is still there; an admin's edit stays
        if let Some(record) = record {
            for (field, wrote) in &record.wrote {
                if current.get(field) == Some(wrote)
                    && let Some(panel) = record.panel.get(field)
                    && panel != wrote
                {
                    writes.insert(field.clone(), panel.clone());
                }
            }
        }
        return Plan {
            writes,
            record: None,
        };
    };

    let mut next = record.unwrap_or_default();
    for (field, value) in current {
        let Some(want) = desired.get(field) else {
            continue;
        };
        let wrote = next.wrote.get(field);
        // the value is not Mint's: the panel's own on a first write, else an admin's edit since Mint's write
        let foreign = wrote != Some(value);
        if foreign && mode == Mode::Boot && (wrote.is_some() || next.panel.contains_key(field)) {
            // the boot sync never overwrites an admin's edit: it becomes the panel's value until a theme save
            next.panel.insert(field.clone(), value.clone());
            next.wrote.remove(field);
            continue;
        }
        if foreign {
            next.panel.insert(field.clone(), value.clone());
        }
        if value != want {
            writes.insert(field.clone(), want.clone());
        }
        next.wrote.insert(field.clone(), want.clone());
    }

    Plan {
        writes,
        record: Some(next),
    }
}

/// `record` as the next boot sync would keep it for an admin's Metadata edits made since Mint's write: those fields are
/// held, with the edit as the panel's value. The status route shows an edit at once this way, not after a restart.
fn seen(mut record: Record, current: &Fields) -> Record {
    for (field, value) in current {
        if record.panel.contains_key(field) && record.wrote.get(field) != Some(value) {
            record.wrote.remove(field);
            record.panel.insert(field.clone(), value.clone());
        }
    }
    record
}

/// The managed fields `metadata` (core's serialized `AppSettingsMetadata`) has.
fn current_fields(metadata: &Value) -> Fields {
    [THEME_COLOR, PWA_BACKGROUND]
        .into_iter()
        .filter_map(|field| {
            metadata
                .get(field)
                .and_then(Value::as_str)
                .map(|value| (field.to_owned(), value.to_owned()))
        })
        .collect()
}

/// Writes `writes` into core's metadata through serde, so fields older panels lack are never named.
fn write_metadata(
    metadata: &mut shared::settings::metadata::AppSettingsMetadata,
    writes: &Fields,
) -> Result<(), serde_json::Error> {
    let mut value = serde_json::to_value(&*metadata)?;
    if let Some(object) = value.as_object_mut() {
        for (field, color) in writes {
            if object.contains_key(field) {
                object.insert(field.clone(), Value::String(color.clone()));
            }
        }
    }
    *metadata = serde_json::from_value(value)?;
    Ok(())
}

/// What one sync changed.
#[derive(Default)]
pub(crate) struct Synced {
    /// The core metadata fields written, with their new values.
    pub(crate) written: Fields,
    /// Whether Mint's own record changed.
    pub(crate) recorded: bool,
}

impl Synced {
    /// Whether the settings need a save.
    pub(crate) fn changed(&self) -> bool {
        !self.written.is_empty() || self.recorded
    }
}

/// Brings core's metadata in line with the stored theme, inside the caller's settings write guard; the caller
/// saves when `changed()`. Does nothing (and reads nothing of core's) while the theme does not sync and Mint
/// remembers nothing.
pub(crate) fn sync(
    settings: &mut shared::settings::AppSettings,
    mode: Mode,
) -> Result<Synced, anyhow::Error> {
    let stored = settings.find_extension_settings::<crate::settings::ExtensionSettingsData>()?;
    let record = read_record(&stored.browser_bar);
    let desired = desired(crate::routes::parse(&stored.theme).as_ref());
    if record.is_none() && desired.is_none() {
        return Ok(Synced::default());
    }

    let current = current_fields(&serde_json::to_value(&settings.metadata)?);
    let plan = plan(&current, record, desired.as_ref(), mode);
    if !plan.writes.is_empty() {
        write_metadata(&mut settings.metadata, &plan.writes)?;
    }

    let raw = match &plan.record {
        Some(record) => serde_json::to_string(record)?,
        None => String::new(),
    };
    let stored = settings.find_mut_extension_settings::<crate::settings::ExtensionSettingsData>()?;
    let recorded = stored.browser_bar != raw.as_str();
    if recorded {
        stored.browser_bar = raw.into();
    }

    Ok(Synced {
        written: plan.writes,
        recorded,
    })
}

/// Whether a stored or sent theme has Mint manage core's Metadata colours: `browserBarSync` on (normalizeTheme(): only
/// `true` is on) with a colour other than 'panel'. Switching the colour to or from 'panel' starts or stops the writes
/// as much as the switch does, so the theme PUT's `settings.update` check compares this.
pub(crate) fn sync_on(theme: Option<&Value>) -> bool {
    desired(theme).is_some()
}

/// Runs once at startup: applies the stored theme's colours after a Mint update and adopts Metadata edits made
/// meanwhile, saving only when something changed (core's save invalidates permissions on every node).
pub(crate) fn spawn_boot_sync(state: State) {
    tokio::spawn(async move {
        let result = async {
            // the common case, no sync and nothing remembered, takes no write lock
            {
                let settings = state.settings.get().await?;
                let stored =
                    settings.find_extension_settings::<crate::settings::ExtensionSettingsData>()?;
                if stored.browser_bar.is_empty()
                    && !sync_on(crate::routes::parse(&stored.theme).as_ref())
                {
                    return Ok(());
                }
            }

            let mut settings = state.settings.get_mut().await?;
            let synced = sync(&mut settings, Mode::Boot)?;
            if synced.changed() {
                settings.save().await?;
                if !synced.written.is_empty() {
                    tracing::info!(
                        "mint synced the browser bar colour into the panel's metadata: {:?}",
                        synced.written
                    );
                }
            }
            Ok::<(), anyhow::Error>(())
        }
        .await;
        if let Err(err) = result {
            tracing::warn!("mint browser bar boot sync failed: {err:#}");
        }
    });
}

mod get {
    use serde::Serialize;
    use shared::{
        GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Serialize)]
    pub struct Status {
        /// Whether Mint currently manages core's Metadata colours.
        managed: bool,
        /// The panel's own values while managed (field name to `#rrggbb`); empty otherwise.
        #[schema(value_type = Object)]
        panel: super::Fields,
        /// Fields holding an admin's Metadata edit that Mint stepped back from until the next theme save.
        held: Vec<String>,
    }

    #[utoipa::path(get, path = "/", responses(
        (status = OK, body = inline(Status)),
    ))]
    pub async fn route(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
        crate::permissions::can_read(&permissions)?;

        let settings = state.settings.get().await?;
        let stored =
            settings.find_extension_settings::<crate::settings::ExtensionSettingsData>()?;
        let record = match super::read_record(&stored.browser_bar) {
            Some(record) => Some(super::seen(
                record,
                &super::current_fields(&serde_json::to_value(&settings.metadata)?),
            )),
            None => None,
        };
        drop(settings);

        let status = match record {
            Some(record) => Status {
                managed: true,
                held: record
                    .panel
                    .keys()
                    .filter(|field| !record.wrote.contains_key(*field))
                    .cloned()
                    .collect(),
                panel: record.panel,
            },
            None => Status {
                managed: false,
                panel: Default::default(),
                held: Vec::new(),
            },
        };
        ApiResponse::new_serialized(status).ok()
    }
}

pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route))
        .with_state(state.clone())
}

#[cfg(test)]
mod tests {
    use super::{
        Fields, Mode, Plan, Record, current_fields, desired, plan, read_record, seen, sync_on,
    };
    use serde_json::json;

    fn fields(pairs: &[(&str, &str)]) -> Fields {
        pairs
            .iter()
            .map(|(k, v)| ((*k).to_owned(), (*v).to_owned()))
            .collect()
    }

    fn want(bar: &str, background: &str) -> Fields {
        fields(&[("theme_color", bar), ("pwa_background_color", background)])
    }

    #[test]
    fn sync_on_counts_the_colour_too() {
        // the theme PUT asks for settings.update when this flips: a 'panel' colour writes nothing, so leaving it
        // starts the writes as much as the switch does
        let panel = json!({ "browserBarSync": true, "browserBarColor": "panel" });
        let accent = json!({ "browserBarSync": true, "browserBarColor": "accent" });
        assert!(!sync_on(Some(&panel)));
        assert!(sync_on(Some(&accent)));
        assert!(!sync_on(None));
    }

    #[test]
    fn desired_follows_normalize() {
        let theme = json!({ "browserBarSync": true, "browserBarColor": "accent", "accent": "#FF8800", "background": "#102030" });
        assert_eq!(desired(Some(&theme)), Some(want("#ff8800", "#102030")));

        let theme = json!({ "browserBarSync": true, "browserBarColor": "background", "background": "nope" });
        assert_eq!(
            desired(Some(&theme)),
            Some(want("#101a1b", "#101a1b")),
            "a bad colour falls back to DEFAULT_THEME's"
        );

        for off in [
            json!({ "browserBarSync": true, "browserBarColor": "panel" }),
            json!({ "browserBarSync": true }),
            json!({ "browserBarSync": "true", "browserBarColor": "accent" }),
            json!({ "browserBarSync": false, "browserBarColor": "accent" }),
            json!({ "browserBarColor": "accent" }),
        ] {
            assert_eq!(desired(Some(&off)), None, "{off}");
        }
        assert_eq!(desired(None), None, "the built-in look");
    }

    #[test]
    fn nothing_to_do_by_default() {
        let current = want("#6c5ce7", "#222222");
        for mode in [Mode::Save, Mode::Boot] {
            assert_eq!(
                plan(&current, None, None, mode),
                Plan {
                    writes: Fields::new(),
                    record: None
                }
            );
        }
    }

    #[test]
    fn first_write_remembers_the_panel() {
        let current = want("#6c5ce7", "#222222");
        let desired = want("#2fbf8f", "#101a1b");
        let result = plan(&current, None, Some(&desired), Mode::Save);
        assert_eq!(result.writes, desired);
        assert_eq!(
            result.record,
            Some(Record {
                panel: current.clone(),
                wrote: desired.clone()
            })
        );

        // a value that already matches is remembered but not written
        let current = want("#2fbf8f", "#222222");
        let result = plan(&current, None, Some(&desired), Mode::Save);
        assert_eq!(result.writes, fields(&[("pwa_background_color", "#101a1b")]));
        assert_eq!(result.record.unwrap().panel, current);
    }

    #[test]
    fn unchanged_writes_nothing() {
        let desired = want("#2fbf8f", "#101a1b");
        let record = Record {
            panel: want("#6c5ce7", "#222222"),
            wrote: desired.clone(),
        };
        for mode in [Mode::Save, Mode::Boot] {
            let result = plan(&desired, Some(record.clone()), Some(&desired), mode);
            assert!(result.writes.is_empty());
            assert_eq!(result.record, Some(record.clone()));
        }
    }

    #[test]
    fn a_new_colour_replaces_mint_s_own() {
        let record = Record {
            panel: want("#6c5ce7", "#222222"),
            wrote: want("#2fbf8f", "#101a1b"),
        };
        let desired = want("#ff8800", "#101a1b");
        for mode in [Mode::Save, Mode::Boot] {
            let result = plan(&record.wrote, Some(record.clone()), Some(&desired), mode);
            assert_eq!(result.writes, fields(&[("theme_color", "#ff8800")]));
            let next = result.record.unwrap();
            assert_eq!(next.panel, record.panel, "the panel's value is kept");
            assert_eq!(next.wrote, desired);
        }
    }

    #[test]
    fn an_admin_edit_is_adopted() {
        let record = Record {
            panel: want("#6c5ce7", "#222222"),
            wrote: want("#2fbf8f", "#101a1b"),
        };
        let desired = record.wrote.clone();
        // the admin set the Theme colour in Metadata after Mint's write
        let current = want("#abcdef", "#101a1b");

        // a theme save takes the field back and remembers the edit as the panel's value
        let saved = plan(&current, Some(record.clone()), Some(&desired), Mode::Save);
        assert_eq!(saved.writes, fields(&[("theme_color", "#2fbf8f")]));
        let next = saved.record.unwrap();
        assert_eq!(next.panel, want("#abcdef", "#222222"));
        assert_eq!(next.wrote, desired);

        // the boot sync never overwrites it: it is held until a theme save
        let booted = plan(&current, Some(record.clone()), Some(&desired), Mode::Boot);
        assert!(booted.writes.is_empty());
        let held = booted.record.unwrap();
        assert_eq!(held.panel, want("#abcdef", "#222222"));
        assert_eq!(held.wrote, fields(&[("pwa_background_color", "#101a1b")]));

        // and stays held on the next boots, even after another edit
        let again = plan(
            &want("#123456", "#101a1b"),
            Some(held.clone()),
            Some(&desired),
            Mode::Boot,
        );
        assert!(again.writes.is_empty());
        assert_eq!(again.record.as_ref().unwrap().panel["theme_color"], "#123456");
        assert!(!again.record.unwrap().wrote.contains_key("theme_color"));

        // the next theme save takes it back
        let taken = plan(&current, Some(held), Some(&desired), Mode::Save);
        assert_eq!(taken.writes, fields(&[("theme_color", "#2fbf8f")]));
        assert_eq!(taken.record.unwrap().wrote, desired);
    }

    #[test]
    fn the_status_shows_an_edit_before_any_sync() {
        let record = Record {
            panel: want("#6c5ce7", "#222222"),
            wrote: want("#2fbf8f", "#101a1b"),
        };
        assert_eq!(seen(record.clone(), &record.wrote), record, "no edit");

        // the same record the boot sync would keep
        let edited = want("#abcdef", "#101a1b");
        let booted = plan(
            &edited,
            Some(record.clone()),
            Some(&record.wrote),
            Mode::Boot,
        );
        assert_eq!(Some(seen(record.clone(), &edited)), booted.record);
        assert!(!seen(record, &edited).wrote.contains_key("theme_color"));
    }

    #[test]
    fn turning_off_restores_only_untouched_fields() {
        let record = Record {
            panel: want("#6c5ce7", "#222222"),
            wrote: want("#2fbf8f", "#101a1b"),
        };
        for mode in [Mode::Save, Mode::Boot] {
            let untouched = plan(&record.wrote, Some(record.clone()), None, mode);
            assert_eq!(untouched.writes, record.panel);
            assert_eq!(untouched.record, None);

            // the admin changed the Theme colour since: it stays, the splash colour goes back
            let edited = plan(&want("#abcdef", "#101a1b"), Some(record.clone()), None, mode);
            assert_eq!(edited.writes, fields(&[("pwa_background_color", "#222222")]));
            assert_eq!(edited.record, None);
        }

        // a held field is the admin's: nothing to restore
        let held = Record {
            panel: want("#abcdef", "#222222"),
            wrote: fields(&[("pwa_background_color", "#101a1b")]),
        };
        let off = plan(&want("#abcdef", "#101a1b"), Some(held), None, Mode::Save);
        assert_eq!(off.writes, fields(&[("pwa_background_color", "#222222")]));
    }

    #[test]
    fn a_panel_without_the_pwa_field() {
        // panel 1.2.1's metadata: no pwa_background_color
        let metadata = json!({
            "description": null,
            "theme_color": "#6c5ce7",
            "og_image": null,
            "twitter_card": "summary_large_image",
            "indexable": true,
        });
        let current = current_fields(&metadata);
        assert_eq!(current, fields(&[("theme_color", "#6c5ce7")]));

        let desired = want("#2fbf8f", "#101a1b");
        let on = plan(&current, None, Some(&desired), Mode::Save);
        assert_eq!(on.writes, fields(&[("theme_color", "#2fbf8f")]));
        let record = on.record.unwrap();
        assert_eq!(record.wrote, fields(&[("theme_color", "#2fbf8f")]));

        let off = plan(&record.wrote.clone(), Some(record), None, Mode::Save);
        assert_eq!(off.writes, fields(&[("theme_color", "#6c5ce7")]));

        // after an upgrade the PWA field appears: the boot sync writes it like a first write
        let upgraded = want("#2fbf8f", "#222222");
        let record = Record {
            panel: fields(&[("theme_color", "#6c5ce7")]),
            wrote: fields(&[("theme_color", "#2fbf8f")]),
        };
        let booted = plan(&upgraded, Some(record), Some(&desired), Mode::Boot);
        assert_eq!(booted.writes, fields(&[("pwa_background_color", "#101a1b")]));
        assert_eq!(booted.record.unwrap().panel, want("#6c5ce7", "#222222"));
    }

    #[test]
    fn the_running_panel_round_trips_through_serde() {
        let mut metadata: shared::settings::metadata::AppSettingsMetadata =
            serde_json::from_value(sample()).unwrap();
        let before = current_fields(&serde_json::to_value(&metadata).unwrap());
        assert_eq!(before["theme_color"], "#6c5ce7");

        super::write_metadata(&mut metadata, &want("#2fbf8f", "#101a1b")).unwrap();
        let after = serde_json::to_value(&metadata).unwrap();
        assert_eq!(after["theme_color"], "#2fbf8f");
        // the PWA field only where the running panel has it; nothing added on older panels
        assert_eq!(
            after.get("pwa_background_color").is_some(),
            before.contains_key("pwa_background_color")
        );
        if before.contains_key("pwa_background_color") {
            assert_eq!(after["pwa_background_color"], "#101a1b");
        }
        let mut untouched = serde_json::to_value(sample()).unwrap();
        for key in ["theme_color", "pwa_background_color"] {
            untouched.as_object_mut().unwrap().remove(key);
        }
        for (key, value) in untouched.as_object().unwrap() {
            assert_eq!(&after[key], value, "{key} is left alone");
        }
    }

    /// Core's metadata with every field set, as the running panel serializes it.
    fn sample() -> serde_json::Value {
        let defaults = json!({
            "description": "A panel",
            "theme_color": "#6c5ce7",
            "og_image": "/og.png",
            "twitter_card": "summary",
            "indexable": false,
            "pwa_enabled": true,
            "pwa_name": "Panel",
            "pwa_short_name": "P",
            "pwa_display": "standalone",
            "pwa_background_color": "#222222",
            "pwa_icons": [],
            "pwa_screenshots": [],
            "pwa_shortcuts": [],
            "pwa_categories": ["games"],
        });
        // keep only the fields the running panel's struct has (serde ignores unknown ones on the way in)
        let parsed: shared::settings::metadata::AppSettingsMetadata =
            serde_json::from_value(defaults).unwrap();
        serde_json::to_value(parsed).unwrap()
    }

    #[test]
    fn records_read_back() {
        assert_eq!(read_record(""), None);
        assert_eq!(read_record("{broken"), None);
        let record = Record {
            panel: want("#6c5ce7", "#222222"),
            wrote: want("#2fbf8f", "#101a1b"),
        };
        assert_eq!(
            read_record(&serde_json::to_string(&record).unwrap()),
            Some(record)
        );
    }
}
