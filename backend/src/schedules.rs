//! Scheduled themes: a look that replaces the site theme's for a date range, once or every year (holidays). They
//! live in the `schedules` setting as `{ schedules: [Schedule] }`, apart from the theme, so theme saves, the history
//! and share codes never see them. A schedule's theme is a snapshot the editor made of a preset or a saved theme
//! (built in presets only exist in the frontend), opaque here like the saved theme and checked like the theme PUT.
//!
//! Time: `start` and `end` are wall clock times `YYYY-MM-DDTHH:MM` at a fixed UTC offset (`offset`, minutes east of
//! UTC), so a range means the same instants whatever the server's or a visitor's time zone. A schedule is active from
//! `start` (included) to `end` (excluded). A yearly one ignores both years and repeats every year; when its end comes
//! before its start in the year (`12-20` to `01-06`) it runs over New Year. February 29 outside a leap year is March 1.
//! The server's clock decides. When several are active, the one whose current run started last wins (a tie: the one
//! listed later, the newer), so a short holiday inside a long season shows, then the season again.

use serde::{Deserialize, Serialize};
use shared::State;
use std::{
    collections::HashSet,
    sync::{Arc, PoisonError, RwLock},
};
use utoipa::ToSchema;
use utoipa_axum::{router::OpenApiRouter, routes};

const MAX_SCHEDULES: usize = 20;
/// Each schedule's theme gets the theme PUT's cap, all of them together four times that (as the presets).
const MAX_TOTAL_BYTES: usize = 4 * crate::routes::MAX_THEME_BYTES;
const MAX_SOURCE_ID_CHARS: usize = 64;
/// UTC-12:00 to UTC+14:00, the offsets in use.
const MIN_OFFSET: i32 = -12 * 60;
const MAX_OFFSET: i32 = 14 * 60;
const MINUTE_MS: i64 = 60_000;

/// Where the editor took the theme from, so it can name it and take a custom preset's later edits again.
#[derive(ToSchema, Serialize, Deserialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum SourceKind {
    Builtin,
    Custom,
    History,
}

#[derive(ToSchema, Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Source {
    kind: SourceKind,
    /// A built in preset's id, a custom preset's uuid, a history entry's save time; letters, digits and dashes.
    #[serde(default)]
    id: String,
}

#[derive(ToSchema, Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Schedule {
    id: uuid::Uuid,
    name: String,
    /// The editor config laid over the site theme while active; only its look fields apply (USER_THEME_FIELDS).
    #[schema(value_type = Object)]
    theme: serde_json::Value,
    #[serde(default)]
    source: Option<Source>,
    /// `YYYY-MM-DDTHH:MM` at `offset`, included.
    start: String,
    /// `YYYY-MM-DDTHH:MM` at `offset`, excluded.
    end: String,
    /// Minutes east of UTC.
    #[serde(default)]
    offset: i32,
    /// Every year: the years of `start` and `end` are ignored.
    #[serde(default)]
    yearly: bool,
    #[serde(default = "enabled")]
    enabled: bool,
}

const fn enabled() -> bool {
    true
}

#[derive(ToSchema, Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Schedules {
    schedules: Vec<Schedule>,
}

// civil dates (Howard Hinnant's algorithms), so no date crate is needed

fn is_leap(year: i64) -> bool {
    year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)
}

fn days_in_month(year: i64, month: i64) -> i64 {
    match month {
        2 if is_leap(year) => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        _ => 31,
    }
}

/// Days since 1970-01-01. A day past the month's end runs on into the next month (February 29 of a common year is
/// March 1).
fn days_from_civil(year: i64, month: i64, day: i64) -> i64 {
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5 + day - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

/// The year holding the day `days` since 1970-01-01.
fn year_of(days: i64) -> i64 {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    yoe + era * 400 + i64::from(month <= 2)
}

/// A wall clock time, `YYYY-MM-DDTHH:MM`.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Wall {
    year: i64,
    month: i64,
    day: i64,
    hour: i64,
    minute: i64,
}

impl Wall {
    fn parse(text: &str) -> Option<Self> {
        let bytes = text.as_bytes();
        if bytes.len() != 16
            || bytes[4] != b'-'
            || bytes[7] != b'-'
            || bytes[10] != b'T'
            || bytes[13] != b':'
        {
            return None;
        }
        let number = |from: usize, to: usize| {
            bytes[from..to].iter().try_fold(0_i64, |n, b| {
                b.is_ascii_digit().then(|| n * 10 + i64::from(b - b'0'))
            })
        };
        let wall = Self {
            year: number(0, 4)?,
            month: number(5, 7)?,
            day: number(8, 10)?,
            hour: number(11, 13)?,
            minute: number(14, 16)?,
        };
        ((1970..=9999).contains(&wall.year)
            && (1..=12).contains(&wall.month)
            && (1..=days_in_month(wall.year, wall.month)).contains(&wall.day)
            && (0..24).contains(&wall.hour)
            && (0..60).contains(&wall.minute))
        .then_some(wall)
    }

    /// Its place in any year, what a yearly schedule compares.
    fn in_year(self) -> (i64, i64, i64, i64) {
        (self.month, self.day, self.hour, self.minute)
    }

    /// Unix milliseconds of this time in `year` at `offset` minutes east of UTC.
    fn at(self, year: i64, offset: i64) -> i64 {
        let minutes =
            days_from_civil(year, self.month, self.day) * 1440 + self.hour * 60 + self.minute;
        (minutes - offset) * MINUTE_MS
    }
}

/// A schedule's range, read once.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Window {
    start: Wall,
    end: Wall,
    offset: i64,
    yearly: bool,
}

impl Window {
    /// The message is shown to the admin as is.
    fn new(start: &str, end: &str, offset: i32, yearly: bool) -> Result<Self, String> {
        let start = Wall::parse(start).ok_or("start: must be a date and time, YYYY-MM-DDTHH:MM")?;
        let end = Wall::parse(end).ok_or("end: must be a date and time, YYYY-MM-DDTHH:MM")?;
        if !(MIN_OFFSET..=MAX_OFFSET).contains(&offset) {
            return Err("offset: must be between -720 and 840 minutes".into());
        }
        let window = Self {
            start,
            end,
            offset: i64::from(offset),
            yearly,
        };
        let empty = if yearly {
            start.in_year() == end.in_year()
        } else {
            end.at(end.year, window.offset) <= start.at(start.year, window.offset)
        };
        if empty {
            return Err("end: must come after start".into());
        }
        Ok(window)
    }

    /// The run holding `now` as unix milliseconds `(start, end)`, if any.
    fn run_at(&self, now: i64) -> Option<(i64, i64)> {
        let holds = |run: (i64, i64)| (run.0 <= now && now < run.1).then_some(run);
        if !self.yearly {
            return holds((
                self.start.at(self.start.year, self.offset),
                self.end.at(self.end.year, self.offset),
            ));
        }
        let local_day = (now.div_euclid(MINUTE_MS) + self.offset).div_euclid(1440);
        let year = year_of(local_day);
        let over_new_year = self.end.in_year() < self.start.in_year();
        // a run over New Year may have started last year
        [year - 1, year].into_iter().find_map(|y| {
            holds((
                self.start.at(y, self.offset),
                self.end
                    .at(if over_new_year { y + 1 } else { y }, self.offset),
            ))
        })
    }
}

/// The schedule showing now: its index in the list and its current run's end.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Active {
    pub(crate) index: usize,
    pub(crate) until: i64,
}

/// The stored schedules read once per stored string, for the public routes: what is active is worked out on every
/// request from these.
#[derive(Default)]
pub(crate) struct Plan {
    raw: compact_str::CompactString,
    schedules: Vec<Schedule>,
    windows: Vec<Window>,
    /// Each schedule's theme as JSON, what boot.css carries.
    themes: Vec<String>,
}

impl Plan {
    fn new(raw: &str) -> Self {
        let (schedules, windows) = windowed(parse(raw));
        let themes = schedules.iter().map(|s| s.theme.to_string()).collect();
        Self {
            raw: raw.into(),
            schedules,
            windows,
            themes,
        }
    }

    pub(crate) fn active(&self, now: i64) -> Option<Active> {
        active(&self.schedules, &self.windows, now)
    }

    /// The active schedule's id, name and theme (as a value and as JSON).
    pub(crate) fn get(&self, index: usize) -> (uuid::Uuid, &str, &serde_json::Value, &str) {
        let schedule = &self.schedules[index];
        (
            schedule.id,
            &schedule.name,
            &schedule.theme,
            &self.themes[index],
        )
    }
}

/// Each schedule beside its range (every stored one has a valid range: parse() checked it).
fn windowed(list: Schedules) -> (Vec<Schedule>, Vec<Window>) {
    list.schedules
        .into_iter()
        .filter_map(|s| {
            let window = Window::new(&s.start, &s.end, s.offset, s.yearly).ok()?;
            Some((s, window))
        })
        .unzip()
}

static PLAN: RwLock<Option<Arc<Plan>>> = RwLock::new(None);

/// The plan for the stored schedules, kept until they change.
pub(crate) fn plan(raw: &str) -> Arc<Plan> {
    let cached = PLAN.read().unwrap_or_else(PoisonError::into_inner).clone();
    if let Some(cached) = cached
        && cached.raw == raw
    {
        return cached;
    }

    let fresh = Arc::new(Plan::new(raw));
    *PLAN.write().unwrap_or_else(PoisonError::into_inner) = Some(fresh.clone());
    fresh
}

/// The enabled schedule whose current run started last (a tie: the later one in the list).
fn active(schedules: &[Schedule], windows: &[Window], now: i64) -> Option<Active> {
    schedules
        .iter()
        .zip(windows)
        .enumerate()
        .filter(|(_, (schedule, _))| schedule.enabled)
        .filter_map(|(index, (_, window))| {
            window
                .run_at(now)
                .map(|(start, until)| (start, index, until))
        })
        .max_by_key(|&(start, index, _)| (start, index))
        .map(|(_, index, until)| Active { index, until })
}

fn validate_source(source: Option<Source>) -> Result<Option<Source>, String> {
    if let Some(source) = &source
        && (source.id.chars().count() > MAX_SOURCE_ID_CHARS
            || !source
                .id
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-'))
    {
        return Err("source: id must be letters, digits and dashes, at most 64".into());
    }
    Ok(source)
}

/// Every check a stored or sent schedule must pass; the message is shown to the admin as is.
fn validate(schedule: Schedule) -> Result<Schedule, String> {
    Window::new(
        &schedule.start,
        &schedule.end,
        schedule.offset,
        schedule.yearly,
    )?;
    Ok(Schedule {
        name: crate::presets::validate_name(&schedule.name)?,
        theme: crate::presets::validate_theme(schedule.theme)?,
        source: validate_source(schedule.source)?,
        ..schedule
    })
}

fn fits(list: &Schedules) -> bool {
    crate::routes::json_len(list) <= MAX_TOTAL_BYTES
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct RawSchedules {
    schedules: Vec<serde_json::Value>,
}

/// Empty or unparsable settings mean no schedules; entries that no longer pass are dropped one by one.
fn parse(raw: &str) -> Schedules {
    let raw = serde_json::from_str::<RawSchedules>(raw).unwrap_or_default();
    let mut ids = HashSet::new();
    Schedules {
        schedules: raw
            .schedules
            .into_iter()
            .filter_map(|value| serde_json::from_value::<Schedule>(value).ok())
            .filter_map(|schedule| validate(schedule).ok())
            .filter(|schedule| ids.insert(schedule.id))
            .take(MAX_SCHEDULES)
            .collect(),
    }
}

/// What a PATCH may change; absent fields stay.
#[derive(Debug, Default)]
struct Patch {
    name: Option<String>,
    theme: Option<serde_json::Value>,
    source: Option<Source>,
    start: Option<String>,
    end: Option<String>,
    offset: Option<i32>,
    yearly: Option<bool>,
    enabled: Option<bool>,
}

#[derive(Debug)]
enum Change {
    Create(Box<Schedule>),
    Update { id: String, patch: Box<Patch> },
    Delete { id: String },
}

#[derive(Debug, PartialEq)]
enum ChangeError {
    Bad(String),
    NotFound,
}

/// Returns the schedule as it is now for the activity log; on an error the list is left untouched.
fn apply(list: &mut Schedules, change: Change) -> Result<Schedule, ChangeError> {
    let mut next = list.clone();
    let logged = edit(&mut next, change)?;
    if !fits(&next) {
        return Err(ChangeError::Bad(
            "scheduled themes are too large together, delete one first".into(),
        ));
    }
    *list = next;
    Ok(logged)
}

fn find(list: &Schedules, id: &str) -> Result<usize, ChangeError> {
    let uuid = uuid::Uuid::parse_str(id).map_err(|_| ChangeError::NotFound)?;
    list.schedules
        .iter()
        .position(|s| s.id == uuid)
        .ok_or(ChangeError::NotFound)
}

fn edit(list: &mut Schedules, change: Change) -> Result<Schedule, ChangeError> {
    Ok(match change {
        Change::Create(schedule) => {
            let schedule = validate(Schedule {
                id: uuid::Uuid::new_v4(),
                ..*schedule
            })
            .map_err(ChangeError::Bad)?;
            if list.schedules.len() >= MAX_SCHEDULES {
                return Err(ChangeError::Bad(format!(
                    "at most {MAX_SCHEDULES} scheduled themes can be saved, delete one first"
                )));
            }
            list.schedules.push(schedule.clone());
            schedule
        }
        Change::Update { id, patch } => {
            let index = find(list, &id)?;
            let current = list.schedules[index].clone();
            let Patch {
                name,
                theme,
                source,
                start,
                end,
                offset,
                yearly,
                enabled,
            } = *patch;
            let schedule = validate(Schedule {
                id: current.id,
                name: name.unwrap_or(current.name),
                theme: theme.unwrap_or(current.theme),
                source: source.or(current.source),
                start: start.unwrap_or(current.start),
                end: end.unwrap_or(current.end),
                offset: offset.unwrap_or(current.offset),
                yearly: yearly.unwrap_or(current.yearly),
                enabled: enabled.unwrap_or(current.enabled),
            })
            .map_err(ChangeError::Bad)?;
            list.schedules[index] = schedule.clone();
            schedule
        }
        Change::Delete { id } => {
            let index = find(list, &id)?;
            list.schedules.remove(index)
        }
    })
}

/// The admin routes' answer: every schedule, and the one showing now by the server's clock.
#[derive(ToSchema, Serialize)]
pub struct Listing {
    schedules: Vec<Schedule>,
    active: Option<ActiveRef>,
    /// The server's clock, unix milliseconds.
    now: i64,
}

#[derive(ToSchema, Serialize)]
pub struct ActiveRef {
    id: uuid::Uuid,
    /// When its current run ends, unix milliseconds.
    until: i64,
}

fn listing(list: Schedules, now: i64) -> Listing {
    let (schedules, windows) = windowed(list);
    let active = active(&schedules, &windows, now).map(|a| ActiveRef {
        id: schedules[a.index].id,
        until: a.until,
    });
    Listing {
        schedules,
        active,
        now,
    }
}

/// Reads the list, applies the change, saves it and logs `event`.
async fn change(
    state: &State,
    activity_logger: &shared::models::admin_activity::AdminActivityLogger,
    event: &str,
    change: Change,
) -> shared::response::ApiResponseResult {
    use axum::http::StatusCode;
    use shared::response::ApiResponse;

    let mut settings = state.settings.get_mut().await?;
    let stored =
        settings.find_mut_extension_settings::<crate::settings::ExtensionSettingsData>()?;
    let mut list = parse(&stored.schedules);

    let logged = match apply(&mut list, change) {
        Ok(logged) => logged,
        Err(ChangeError::Bad(message)) => {
            return ApiResponse::error(&message)
                .with_status(StatusCode::BAD_REQUEST)
                .ok();
        }
        Err(ChangeError::NotFound) => {
            return ApiResponse::error("scheduled theme not found")
                .with_status(StatusCode::NOT_FOUND)
                .ok();
        }
    };

    stored.schedules = serde_json::to_string(&list)?.into();
    settings.save().await?;

    activity_logger
        .log(
            event,
            serde_json::json!({
                "id": logged.id,
                "name": logged.name,
                "start": logged.start,
                "end": logged.end,
                "offset": logged.offset,
                "yearly": logged.yearly,
                "enabled": logged.enabled,
            }),
        )
        .await;

    ApiResponse::new_serialized(listing(list, crate::history::now())).ok()
}

mod get {
    use shared::{
        GetState,
        models::user::GetPermissionManager,
        response::{ApiResponse, ApiResponseResult},
    };

    #[utoipa::path(get, path = "/", responses((status = OK, body = super::Listing)))]
    pub async fn route(state: GetState, permissions: GetPermissionManager) -> ApiResponseResult {
        crate::permissions::can_read(&permissions)?;

        let settings = state.settings.get().await?;
        let list = settings
            .find_extension_settings::<crate::settings::ExtensionSettingsData>()
            .map(|s| super::parse(&s.schedules))
            .unwrap_or_default();
        drop(settings);

        ApiResponse::new_serialized(super::listing(list, crate::history::now())).ok()
    }
}

mod post {
    use serde::Deserialize;
    use shared::{
        ApiError, GetState,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::ApiResponseResult,
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Deserialize)]
    pub struct Payload {
        name: String,
        /// A full editor config.
        #[schema(value_type = Object)]
        theme: serde_json::Value,
        #[serde(default)]
        source: Option<super::Source>,
        start: String,
        end: String,
        #[serde(default)]
        offset: i32,
        #[serde(default)]
        yearly: bool,
        #[serde(default = "super::enabled")]
        enabled: bool,
    }

    #[utoipa::path(post, path = "/", responses(
        (status = OK, body = super::Listing),
        (status = BAD_REQUEST, body = ApiError),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        crate::permissions::can_update(&permissions)?;

        super::change(
            &state,
            &activity_logger,
            "mint:schedule.create",
            super::Change::Create(Box::new(super::Schedule {
                id: uuid::Uuid::nil(),
                name: data.name,
                theme: data.theme,
                source: data.source,
                start: data.start,
                end: data.end,
                offset: data.offset,
                yearly: data.yearly,
                enabled: data.enabled,
            })),
        )
        .await
    }
}

mod patch {
    use axum::extract::Path;
    use serde::Deserialize;
    use shared::{
        ApiError, GetState,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::ApiResponseResult,
    };
    use utoipa::ToSchema;

    #[derive(ToSchema, Deserialize)]
    pub struct Payload {
        name: Option<String>,
        /// Replaces the theme (a full editor config), e.g. with its custom preset's current look.
        #[schema(value_type = Object)]
        theme: Option<serde_json::Value>,
        source: Option<super::Source>,
        start: Option<String>,
        end: Option<String>,
        offset: Option<i32>,
        yearly: Option<bool>,
        enabled: Option<bool>,
    }

    #[utoipa::path(patch, path = "/", responses(
        (status = OK, body = super::Listing),
        (status = BAD_REQUEST, body = ApiError),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        ("schedule" = uuid::Uuid, description = "The scheduled theme's uuid"),
    ), request_body = inline(Payload))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
        Path(schedule): Path<String>,
        shared::Payload(data): shared::Payload<Payload>,
    ) -> ApiResponseResult {
        crate::permissions::can_update(&permissions)?;

        super::change(
            &state,
            &activity_logger,
            "mint:schedule.update",
            super::Change::Update {
                id: schedule,
                patch: Box::new(super::Patch {
                    name: data.name,
                    theme: data.theme,
                    source: data.source,
                    start: data.start,
                    end: data.end,
                    offset: data.offset,
                    yearly: data.yearly,
                    enabled: data.enabled,
                }),
            },
        )
        .await
    }
}

mod delete {
    use axum::extract::Path;
    use shared::{
        ApiError, GetState,
        models::{admin_activity::GetAdminActivityLogger, user::GetPermissionManager},
        response::ApiResponseResult,
    };

    #[utoipa::path(delete, path = "/", responses(
        (status = OK, body = super::Listing),
        (status = NOT_FOUND, body = ApiError),
    ), params(
        ("schedule" = uuid::Uuid, description = "The scheduled theme's uuid"),
    ))]
    pub async fn route(
        state: GetState,
        permissions: GetPermissionManager,
        activity_logger: GetAdminActivityLogger,
        Path(schedule): Path<String>,
    ) -> ApiResponseResult {
        crate::permissions::can_update(&permissions)?;

        super::change(
            &state,
            &activity_logger,
            "mint:schedule.delete",
            super::Change::Delete { id: schedule },
        )
        .await
    }
}

/// `GET` (`settings.read` or `mint-theme.update`) and `POST` on the list, `PATCH` and `DELETE` on one schedule
/// (writes: `settings.update` or `mint-theme.update`).
pub fn admin(state: &State) -> OpenApiRouter<State> {
    OpenApiRouter::new()
        .routes(routes!(get::route, post::route))
        .nest(
            "/{schedule}",
            OpenApiRouter::new().routes(routes!(patch::route, delete::route)),
        )
        .with_state(state.clone())
}

#[cfg(test)]
mod tests {
    use super::{
        Active, Change, ChangeError, MAX_SCHEDULES, Patch, Plan, Schedule, Schedules, Source,
        SourceKind, Wall, Window, apply, days_from_civil, parse, year_of,
    };
    use crate::routes::MAX_THEME_BYTES;
    use serde_json::json;

    const HOUR: i64 = 3_600_000;

    /// Unix milliseconds of a UTC wall clock time.
    fn utc(text: &str) -> i64 {
        let wall = Wall::parse(text).unwrap();
        wall.at(wall.year, 0)
    }

    fn schedule(name: &str, start: &str, end: &str, offset: i32, yearly: bool) -> Schedule {
        Schedule {
            id: uuid::Uuid::new_v4(),
            name: name.into(),
            theme: json!({ "accent": "#c0392b" }),
            source: None,
            start: start.into(),
            end: end.into(),
            offset,
            yearly,
            enabled: true,
        }
    }

    fn window(start: &str, end: &str, offset: i32, yearly: bool) -> Window {
        Window::new(start, end, offset, yearly).unwrap()
    }

    fn create(list: &mut Schedules, schedule: Schedule) -> Result<Schedule, ChangeError> {
        apply(list, Change::Create(Box::new(schedule)))
    }

    fn plan_of(list: &[Schedule]) -> Plan {
        Plan::new(&serde_json::to_string(&json!({ "schedules": list })).unwrap())
    }

    #[test]
    fn civil_dates_round_trip() {
        assert_eq!(days_from_civil(1970, 1, 1), 0);
        assert_eq!(days_from_civil(2000, 3, 1), 11_017);
        assert_eq!(days_from_civil(2027, 2, 29), days_from_civil(2027, 3, 1));
        assert_eq!(
            days_from_civil(2028, 2, 29) + 1,
            days_from_civil(2028, 3, 1)
        );
        for days in [-1, 0, 59, 365, 11_016, 11_017, 20_000, 2_932_896] {
            let year = year_of(days);
            assert!(days_from_civil(year, 1, 1) <= days, "{days}");
            assert!(days < days_from_civil(year + 1, 1, 1), "{days}");
        }
        assert_eq!(year_of(days_from_civil(2026, 12, 31)), 2026);
        assert_eq!(year_of(days_from_civil(2027, 1, 1)), 2027);
    }

    #[test]
    fn wall_times_are_strict() {
        assert_eq!(
            Wall::parse("2026-12-24T18:30"),
            Some(Wall {
                year: 2026,
                month: 12,
                day: 24,
                hour: 18,
                minute: 30
            })
        );
        assert!(Wall::parse("2028-02-29T00:00").is_some());
        for bad in [
            "",
            "2026-12-24",
            "2026-12-24 18:30",
            "2026-12-24T18:30:00",
            "2026-13-01T00:00",
            "2026-00-01T00:00",
            "2026-04-31T00:00",
            "2027-02-29T00:00",
            "2026-12-24T24:00",
            "2026-12-24T23:60",
            "1969-12-31T23:59",
            "+026-12-24T18:30",
            "2026-1é-4T18:30",
        ] {
            assert!(Wall::parse(bad).is_none(), "{bad}");
        }
    }

    #[test]
    fn one_off_ranges_include_the_start_and_exclude_the_end() {
        let w = window("2026-12-24T00:00", "2026-12-27T00:00", 0, false);
        assert_eq!(w.run_at(utc("2026-12-23T23:59")), None);
        assert_eq!(
            w.run_at(utc("2026-12-24T00:00")),
            Some((utc("2026-12-24T00:00"), utc("2026-12-27T00:00")))
        );
        assert!(w.run_at(utc("2026-12-26T23:59")).is_some());
        assert_eq!(w.run_at(utc("2026-12-27T00:00")), None);
        // never again
        assert_eq!(w.run_at(utc("2027-12-25T00:00")), None);
    }

    #[test]
    fn offsets_move_the_instants() {
        // midnight in UTC+01:00 is 23:00 UTC the day before
        let w = window("2026-12-24T00:00", "2026-12-25T00:00", 60, false);
        assert_eq!(w.run_at(utc("2026-12-23T22:59")), None);
        assert_eq!(
            w.run_at(utc("2026-12-23T23:00")),
            Some((utc("2026-12-23T23:00"), utc("2026-12-24T23:00")))
        );
        assert_eq!(w.run_at(utc("2026-12-24T23:00")), None);

        // UTC-05:30, and a yearly range: the local year decides which run is current
        let y = window("2026-12-31T20:00", "2026-01-01T02:00", -330, true);
        assert_eq!(
            y.run_at(utc("2027-01-01T01:30")),
            Some((utc("2027-01-01T01:30"), utc("2027-01-01T07:30")))
        );
        assert!(y.run_at(utc("2027-01-01T07:29")).is_some());
        assert_eq!(y.run_at(utc("2027-01-01T07:30")), None);
        assert_eq!(y.run_at(utc("2027-01-01T01:29")), None);
    }

    #[test]
    fn yearly_ranges_repeat_and_ignore_the_years() {
        let w = window("2020-10-31T00:00", "2020-11-01T00:00", 0, true);
        for year in [2026, 2027, 2040] {
            let start = utc(&format!("{year}-10-31T00:00"));
            assert_eq!(w.run_at(start), Some((start, start + 24 * HOUR)), "{year}");
            assert_eq!(w.run_at(start - 1), None);
            assert_eq!(w.run_at(start + 24 * HOUR), None);
        }
    }

    #[test]
    fn yearly_ranges_cross_new_year() {
        let w = window("2026-12-20T00:00", "2027-01-06T00:00", 0, true);
        let run = (utc("2026-12-20T00:00"), utc("2027-01-06T00:00"));
        assert_eq!(w.run_at(utc("2026-12-31T23:59")), Some(run));
        // after New Year the run that started last year still holds
        assert_eq!(w.run_at(utc("2027-01-01T00:00")), Some(run));
        assert_eq!(w.run_at(utc("2027-01-05T23:59")), Some(run));
        assert_eq!(w.run_at(utc("2027-01-06T00:00")), None);
        assert_eq!(w.run_at(utc("2027-06-01T00:00")), None);
        assert_eq!(w.run_at(utc("2027-12-19T23:59")), None);
        assert_eq!(
            w.run_at(utc("2027-12-20T00:00")),
            Some((utc("2027-12-20T00:00"), utc("2028-01-06T00:00")))
        );
    }

    #[test]
    fn february_29_is_march_1_in_a_common_year() {
        let w = window("2028-02-29T00:00", "2028-03-02T00:00", 0, true);
        assert_eq!(
            w.run_at(utc("2028-02-29T12:00")),
            Some((utc("2028-02-29T00:00"), utc("2028-03-02T00:00")))
        );
        assert_eq!(w.run_at(utc("2027-02-28T23:59")), None);
        assert_eq!(
            w.run_at(utc("2027-03-01T00:00")),
            Some((utc("2027-03-01T00:00"), utc("2027-03-02T00:00")))
        );
    }

    #[test]
    fn empty_or_backwards_ranges_and_bad_offsets_are_refused() {
        assert!(Window::new("2026-12-24T00:00", "2026-12-24T00:00", 0, false).is_err());
        assert!(Window::new("2026-12-24T00:00", "2026-12-23T00:00", 0, false).is_err());
        // a yearly range may end "before" it starts (over New Year), never at the same moment of the year
        assert!(Window::new("2026-12-24T00:00", "2026-01-01T00:00", 0, true).is_ok());
        assert!(Window::new("2026-12-24T00:00", "2030-12-24T00:00", 0, true).is_err());
        assert!(Window::new("2026-12-24T00:00", "2026-12-25T00:00", 841, false).is_err());
        assert!(Window::new("2026-12-24T00:00", "2026-12-25T00:00", -721, false).is_err());
        assert!(Window::new("2026-12-24T00:00", "2026-12-25T00:00", 840, false).is_ok());
        assert!(Window::new("2026-12-24", "2026-12-25T00:00", 0, false).is_err());
    }

    #[test]
    fn disabled_schedules_never_show() {
        let mut off = schedule("Off", "2026-01-01T00:00", "2027-01-01T00:00", 0, false);
        off.enabled = false;
        let plan = plan_of(&[off]);
        assert_eq!(plan.active(utc("2026-06-01T00:00")), None);
    }

    #[test]
    fn the_run_that_started_last_wins() {
        let season = schedule("Winter", "2026-12-01T00:00", "2027-01-01T00:00", 0, false);
        let holiday = schedule("Christmas", "2026-12-24T00:00", "2026-12-27T00:00", 0, true);
        let plan = plan_of(&[holiday, season]);

        assert_eq!(
            plan.active(utc("2026-12-10T00:00")),
            Some(Active {
                index: 1,
                until: utc("2027-01-01T00:00")
            })
        );
        // listed first, but started later
        assert_eq!(
            plan.active(utc("2026-12-25T00:00")),
            Some(Active {
                index: 0,
                until: utc("2026-12-27T00:00")
            })
        );
        assert_eq!(
            plan.active(utc("2026-12-28T00:00")).map(|a| a.index),
            Some(1)
        );
        assert_eq!(plan.active(utc("2027-01-01T00:00")), None);
        // the holiday repeats without the season
        assert_eq!(
            plan.active(utc("2027-12-25T00:00")).map(|a| a.index),
            Some(0)
        );

        // the same start: the later one in the list, the newer
        let a = schedule("A", "2026-05-01T00:00", "2026-05-03T00:00", 0, false);
        let b = schedule("B", "2026-05-01T00:00", "2026-05-02T00:00", 0, false);
        let plan = plan_of(&[a, b]);
        assert_eq!(
            plan.active(utc("2026-05-01T12:00")).map(|a| a.index),
            Some(1)
        );
        assert_eq!(
            plan.active(utc("2026-05-02T12:00")).map(|a| a.index),
            Some(0)
        );
    }

    #[test]
    fn plan_names_the_active_theme() {
        let s = schedule("Spooky", "2026-10-31T00:00", "2026-11-01T00:00", 0, false);
        let id = s.id;
        let plan = plan_of(&[s]);
        let (got, name, theme, json) = plan.get(0);
        assert_eq!((got, name), (id, "Spooky"));
        assert_eq!(theme, &json!({ "accent": "#c0392b" }));
        assert_eq!(json, r##"{"accent":"#c0392b"}"##);
        assert!(Plan::new("").schedules.is_empty());
    }

    #[test]
    fn create_checks_every_field_and_the_count() {
        let mut list = Schedules::default();
        let created = create(
            &mut list,
            Schedule {
                name: "  Christmas ".into(),
                source: Some(Source {
                    kind: SourceKind::Builtin,
                    id: "snow-2".into(),
                }),
                ..schedule("x", "2026-12-24T00:00", "2026-12-27T00:00", 60, true)
            },
        )
        .unwrap();
        assert_eq!(created.name, "Christmas");
        assert_ne!(created.id, uuid::Uuid::nil(), "the server picks the id");
        assert_eq!(list.schedules, [created]);

        let refused = [
            schedule("", "2026-12-24T00:00", "2026-12-27T00:00", 0, false),
            schedule("x", "2026-12-24", "2026-12-27T00:00", 0, false),
            schedule("x", "2026-12-27T00:00", "2026-12-24T00:00", 0, false),
            schedule("x", "2026-12-24T00:00", "2026-12-27T00:00", 900, false),
            Schedule {
                theme: json!([1]),
                ..schedule("x", "2026-12-24T00:00", "2026-12-27T00:00", 0, false)
            },
            Schedule {
                theme: json!({ "homeBanner": "a".repeat(MAX_THEME_BYTES) }),
                ..schedule("x", "2026-12-24T00:00", "2026-12-27T00:00", 0, false)
            },
            Schedule {
                source: Some(Source {
                    kind: SourceKind::Custom,
                    id: "a\"b".into(),
                }),
                ..schedule("x", "2026-12-24T00:00", "2026-12-27T00:00", 0, false)
            },
        ];
        for bad in refused {
            assert!(
                matches!(create(&mut list, bad.clone()), Err(ChangeError::Bad(_))),
                "{bad:?}"
            );
        }
        assert_eq!(list.schedules.len(), 1, "refused ones are not saved");

        for i in 1..MAX_SCHEDULES {
            create(
                &mut list,
                schedule(
                    &format!("S{i}"),
                    "2026-01-01T00:00",
                    "2026-01-02T00:00",
                    0,
                    false,
                ),
            )
            .unwrap();
        }
        assert!(matches!(
            create(
                &mut list,
                schedule("one more", "2026-01-01T00:00", "2026-01-02T00:00", 0, false)
            ),
            Err(ChangeError::Bad(_))
        ));
    }

    #[test]
    fn total_size_is_capped() {
        let mut list = Schedules::default();
        let big = || Schedule {
            theme: json!({ "homeBanner": "a".repeat(MAX_THEME_BYTES - 20) }),
            ..schedule("big", "2026-01-01T00:00", "2026-01-02T00:00", 0, false)
        };
        for _ in 0..3 {
            create(&mut list, big()).unwrap();
        }
        assert!(matches!(create(&mut list, big()), Err(ChangeError::Bad(_))));
        assert_eq!(list.schedules.len(), 3);
    }

    #[test]
    fn update_patches_and_checks_the_result() {
        let mut list = Schedules::default();
        let created = create(
            &mut list,
            schedule("Spring", "2026-03-20T00:00", "2026-06-21T00:00", 0, false),
        )
        .unwrap();
        let id = created.id.to_string();

        let toggled = apply(
            &mut list,
            Change::Update {
                id: id.clone(),
                patch: Box::new(Patch {
                    enabled: Some(false),
                    theme: Some(json!({ "accent": "#00ff00" })),
                    ..Patch::default()
                }),
            },
        )
        .unwrap();
        assert!(!toggled.enabled);
        assert_eq!(toggled.id, created.id);
        assert_eq!(list.schedules[0].theme, json!({ "accent": "#00ff00" }));
        assert_eq!(list.schedules[0].start, "2026-03-20T00:00");

        // an end before the stored start is refused as a whole
        let backwards = Change::Update {
            id: id.clone(),
            patch: Box::new(Patch {
                end: Some("2026-03-01T00:00".into()),
                ..Patch::default()
            }),
        };
        assert!(matches!(
            apply(&mut list, backwards),
            Err(ChangeError::Bad(_))
        ));
        assert_eq!(list.schedules[0].end, "2026-06-21T00:00");

        // made yearly, the same range is fine
        let yearly = Change::Update {
            id: id.clone(),
            patch: Box::new(Patch {
                yearly: Some(true),
                end: Some("2026-03-01T00:00".into()),
                ..Patch::default()
            }),
        };
        assert!(apply(&mut list, yearly).unwrap().yearly);

        for missing in ["nope", "00000000-0000-0000-0000-000000000000"] {
            let change = Change::Update {
                id: missing.into(),
                patch: Box::new(Patch::default()),
            };
            assert_eq!(apply(&mut list, change), Err(ChangeError::NotFound));
        }
    }

    #[test]
    fn delete_removes_one() {
        let mut list = Schedules::default();
        let a = create(
            &mut list,
            schedule("A", "2026-01-01T00:00", "2026-01-02T00:00", 0, false),
        )
        .unwrap();
        let b = create(
            &mut list,
            schedule("B", "2026-01-01T00:00", "2026-01-02T00:00", 0, false),
        )
        .unwrap();
        let deleted = apply(
            &mut list,
            Change::Delete {
                id: a.id.to_string(),
            },
        )
        .unwrap();
        assert_eq!(deleted.name, "A");
        assert_eq!(list.schedules, [b]);
        assert_eq!(
            apply(
                &mut list,
                Change::Delete {
                    id: a.id.to_string()
                }
            ),
            Err(ChangeError::NotFound)
        );
    }

    #[test]
    fn parse_keeps_valid_entries_only() {
        assert_eq!(parse(""), Schedules::default());
        assert_eq!(parse("{broken"), Schedules::default());
        assert_eq!(parse("[]"), Schedules::default());

        let id = "6a2f41a0-0000-4000-8000-000000000001";
        let list = parse(&format!(
            r##"{{"schedules": [
                {{"id": "{id}", "name": "Ok", "theme": {{}}, "start": "2026-01-01T00:00", "end": "2026-01-02T00:00"}},
                {{"id": "{id}", "name": "Duplicate", "theme": {{}}, "start": "2026-01-01T00:00", "end": "2026-01-02T00:00"}},
                {{"id": "6a2f41a0-0000-4000-8000-000000000002", "name": "Backwards", "theme": {{}}, "start": "2026-01-02T00:00", "end": "2026-01-01T00:00"}},
                {{"id": "6a2f41a0-0000-4000-8000-000000000003", "name": "No theme", "start": "2026-01-01T00:00", "end": "2026-01-02T00:00"}},
                {{"id": "not a uuid", "name": "Bad id", "theme": {{}}, "start": "2026-01-01T00:00", "end": "2026-01-02T00:00"}}
            ]}}"##
        ));
        assert_eq!(list.schedules.len(), 1);
        let kept = &list.schedules[0];
        assert_eq!(kept.name, "Ok");
        // missing flags: enabled, one-off, UTC
        assert!(kept.enabled);
        assert!(!kept.yearly);
        assert_eq!(kept.offset, 0);
        assert_eq!(kept.source, None);
    }

    #[test]
    fn stored_form_round_trips() {
        let mut list = Schedules::default();
        create(
            &mut list,
            Schedule {
                source: Some(Source {
                    kind: SourceKind::History,
                    id: "1767225600000".into(),
                }),
                ..schedule("Saved", "2026-01-01T00:00", "2026-01-02T00:00", -300, false)
            },
        )
        .unwrap();
        let raw = serde_json::to_string(&list).unwrap();
        assert!(raw.contains(r#""source":{"kind":"history","id":"1767225600000"}"#));
        assert_eq!(parse(&raw), list);
    }
}
