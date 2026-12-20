//! `GET /mint/boot.css`: the stored theme's first frame. app.css `@import`s it on its first line, and the browser
//! holds its first paint (and core's script) until an imported stylesheet has loaded, so a reload never shows
//! another look before Mint's script paints the theme.
//!
//! The stored JSON is operator supplied and this stylesheet is served to every visitor, so like normalizeTheme()
//! (lib/normalize.ts) every value is checked again before it is written: hex colours, SAFE_URL, clamped numbers,
//! booleans. Each rule is scoped to `html:not([data-nebula-layout])`: applyTheme() (lib/apply.ts) sets that attribute
//! along with buildCss()'s stylesheet, which paints the same values, so nothing changes on screen when it takes over.
//! `boot-cases.json` holds expected output that the tests here produce and tests/boot.test.ts checks against
//! buildCss(); change both sides together.

use serde_json::Value;

/// DEFAULT_THEME's look (lib/theme.ts, the Mint preset), what normalizeTheme() falls back to field by field.
pub(crate) const DEFAULT_ACCENT: &str = "#2fbf8f";
pub(crate) const DEFAULT_BACKGROUND: &str = "#101a1b";
const DEFAULT_BACKGROUND_DIM: i64 = 75;

const SCOPE: &str = ":not([data-nebula-layout])";

/// The stored theme's JSON, base64 in a CSS string (no character in it needs a CSS escape), read by bootTheme()
/// through lib/boot.ts. Empty: nothing stored, the default look.
const THEME_PROPERTY: &str = "--nebula-boot-theme";

fn is_hex(v: &str) -> bool {
    v.len() == 7 && v.starts_with('#') && v.as_bytes()[1..].iter().all(u8::is_ascii_hexdigit)
}

/// normalizeTheme()'s `color()`.
pub(crate) fn color(theme: &Value, key: &str, fallback: &str) -> String {
    match theme.get(key).and_then(Value::as_str) {
        Some(v) if is_hex(v) => v.to_ascii_lowercase(),
        _ => fallback.to_owned(),
    }
}

/// normalizeTheme()'s `optional()` over DEFAULT_THEME's `''`: None keeps the derived colour.
fn optional_color(theme: &Value, key: &str) -> Option<String> {
    theme
        .get(key)
        .and_then(Value::as_str)
        .filter(|v| is_hex(v))
        .map(str::to_ascii_lowercase)
}

/// normalizeTheme()'s `clamp()` (Math.round, then the range).
fn clamped(theme: &Value, key: &str, min: i64, max: i64, fallback: i64) -> i64 {
    match theme.get(key).and_then(Value::as_f64) {
        // `as` saturates, and the clamp brings any huge value into range as Math.min/Math.max do
        Some(n) => (n.round() as i64).clamp(min, max),
        None => fallback,
    }
}

/// JavaScript's `\s`.
fn is_js_space(c: char) -> bool {
    ('\u{2000}'..='\u{200a}').contains(&c)
        || "\t\n\u{b}\u{c}\r \u{a0}\u{1680}\u{2028}\u{2029}\u{202f}\u{205f}\u{3000}\u{feff}"
            .contains(c)
}

/// SAFE_URL (lib/normalize.ts): http(s) or root relative (not `//host`), and nothing that could close the
/// `url("...")` or the rule it sits in.
fn safe_url(v: &str) -> bool {
    let prefixed = |prefix: &str| {
        v.get(..prefix.len())
            .is_some_and(|p| p.eq_ignore_ascii_case(prefix))
    };
    let rest = if prefixed("https://") {
        &v[8..]
    } else if prefixed("http://") {
        &v[7..]
    } else if let Some(rest) = v.strip_prefix('/')
        && !rest.starts_with('/')
    {
        rest
    } else {
        return false;
    };
    !rest.is_empty()
        && rest.chars().all(|c| {
            !is_js_space(c)
                && !matches!(
                    c,
                    '"' | '\'' | '(' | ')' | '\\' | '<' | '>' | ';' | '{' | '}'
                )
        })
}

/// normalizeTheme()'s `url()` over DEFAULT_THEME's empty `backgroundImage`.
fn image(theme: &Value) -> &str {
    match theme.get("backgroundImage").and_then(Value::as_str) {
        Some(v) if safe_url(v) => v,
        _ => "",
    }
}

// lib/color.ts

type Rgb = [f64; 3];

fn rgb(hex: &str) -> Rgb {
    let channel = |i: usize| u8::from_str_radix(&hex[i..i + 2], 16).map_or(0.0, f64::from);
    [channel(1), channel(3), channel(5)]
}

/// `mix()`: `weight` is how much of `a` ends up in the result.
fn mix(a: &str, b: &str, weight: f64) -> String {
    let (x, y) = (rgb(a), rgb(b));
    let c = |i: usize| (x[i] * weight + y[i] * (1.0 - weight)).round() as u8;
    format!("#{:02x}{:02x}{:02x}", c(0), c(1), c(2))
}

fn luminance(hex: &str) -> f64 {
    let [r, g, b] = rgb(hex).map(|v| {
        let c = v / 255.0;
        if c <= 0.03928 {
            c / 12.92
        } else {
            ((c + 0.055) / 1.055).powf(2.4)
        }
    });
    0.2126 * r + 0.7152 * g + 0.0722 * b
}

/// `lightBase(t).background`: the light page, `lightBackground` or derived from the accent and light mode's text.
fn light_background(theme: &Value, accent: &str, background: &str) -> String {
    if let Some(set) = optional_color(theme, "lightBackground") {
        return set;
    }
    let text = optional_color(theme, "lightText").unwrap_or_else(|| {
        if luminance(background) < 0.05 {
            background.to_owned()
        } else {
            mix(accent, "#000000", 0.15)
        }
    });
    mix(accent, &mix(&text, "#ffffff", 0.05), 0.06)
}

fn base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let byte = |i: usize| u32::from(chunk.get(i).copied().unwrap_or(0));
        let n = (byte(0) << 16) | (byte(1) << 8) | byte(2);
        for i in 0..4 {
            if i <= chunk.len() {
                out.push(char::from(ALPHABET[(n >> (18 - 6 * i)) as usize & 63]));
            } else {
                out.push('=');
            }
        }
    }
    out
}

/// The stylesheet for one stored theme string; `theme` is its parsed object (None: nothing stored or unreadable,
/// the default look).
pub(crate) fn css(stored: &str, theme: Option<&Value>) -> String {
    let none = Value::Null;
    let t = theme.unwrap_or(&none);

    let accent = color(t, "accent", DEFAULT_ACCENT);
    let background = color(t, "background", DEFAULT_BACKGROUND);
    let light = light_background(t, &accent, &background);
    let pure_black = matches!(t.get("allowPureBlack"), Some(Value::Bool(true)));
    let carried = if theme.is_some() {
        base64(stored.as_bytes())
    } else {
        String::new()
    };

    // the page and the boot spinner (app.css reads `--mantine-color-blue-filled` for it) in the scheme core shows;
    // no scheme attribute yet (panels before 1.2.11) is core's default, dark
    let mut css = format!(
        "html:root{SCOPE}{{{THEME_PROPERTY}:\"{carried}\";--mantine-color-body:{background};--mantine-color-blue-filled:{accent};"
    );
    // buildCss()'s dimmedImage(): a veil of the page colour of whichever scheme is showing
    let image = image(t);
    if !image.is_empty() {
        let dim = clamped(t, "backgroundDim", 0, 100, DEFAULT_BACKGROUND_DIM);
        let veil = format!("color-mix(in srgb,var(--mantine-color-body) {dim}%,transparent)");
        css.push_str(&format!(
            "background-image:linear-gradient({veil},{veil}),url(\"{image}\");"
        ));
    }
    css.push_str("}\n");
    css.push_str(&format!(
        "html:root[data-mantine-color-scheme=\"light\"]{SCOPE}{{--mantine-color-body:{light};}}\n"
    ));
    // core's Pure Black variant (1.2.11+) outranks the dark rule above: black when the theme allows it, else the
    // theme's own background until Mint takes the stale variant back
    css.push_str(&format!(
        "html:root[data-mantine-color-scheme=\"dark\"][data-theme-variant=\"pure-black\"]{SCOPE}{{--mantine-color-body:{};}}\n",
        if pure_black { "#000000" } else { background.as_str() }
    ));
    css
}

#[cfg(test)]
mod tests {
    use super::{base64, css, safe_url};

    #[derive(serde::Deserialize)]
    struct Case {
        name: String,
        stored: String,
        css: String,
    }

    #[test]
    fn matches_the_shared_cases() {
        let cases: Vec<Case> = serde_json::from_str(include_str!("boot-cases.json")).unwrap();
        assert!(!cases.is_empty());
        for case in cases {
            let theme = crate::routes::parse(&case.stored);
            assert_eq!(
                css(&case.stored, theme.as_ref()),
                case.css,
                "case: {}",
                case.name
            );
        }
    }

    #[test]
    fn safe_url_mirrors_normalize() {
        for ok in [
            "/bg.png",
            "https://cdn.example/a.webp?x=1&y=2#z",
            "HTTP://example.com/a",
            "/https://x",
            "/é.png",
        ] {
            assert!(safe_url(ok), "{ok}");
        }
        for bad in [
            "",
            "/",
            "//evil.example/a.png",
            "https://",
            "javascript:alert(1)",
            "data:image/png;base64,AAAA",
            "/a b.png",
            "/a\u{a0}b.png",
            "/a\u{feff}b.png",
            "/a\"b",
            "/a'b",
            "/a(b",
            "/a)b",
            "/a\\b",
            "/a<b",
            "/a>b",
            "/a;b",
            "/a{b",
            "/a}b",
            "https://x.example/a.png\");}body{",
            "é/x",
        ] {
            assert!(!safe_url(bad), "{bad}");
        }
    }

    #[test]
    fn base64_pads_like_btoa() {
        assert_eq!(base64(b""), "");
        assert_eq!(base64(b"f"), "Zg==");
        assert_eq!(base64(b"fo"), "Zm8=");
        assert_eq!(base64(b"foo"), "Zm9v");
        assert_eq!(base64(b"foob"), "Zm9vYg==");
        assert_eq!(base64("é\"\\".as_bytes()), "w6kiXA==");
        assert_eq!(base64(&[0xff, 0xfe, 0xfd]), "//79");
    }
}
