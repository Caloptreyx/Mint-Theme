# Working on this theme

Mint is a Calagopus Panel extension (`dev.caloptreyx.mint`). It needs panel **1.2.1 or newer**.
Up to 1.2.1 it was `dev.s4way.nebula`; the migration in `migrations/` copies that ID's saved theme and
announcement buttons to the new one. Names nobody sees keep the old name on purpose: `NebulaTheme`,
`--nebula-*`, `nebula:` browser storage keys, the `nebula::account_banner` user setting and the
`publicdata/nebula/banners` path (renaming the last two would lose every user's banner).
Everything visible uses the new name: the editor is `/admin/mint`, its auth page previews `/mint/login-preview`,
`/mint/register-preview` and `/mint/forgot-password-preview`,
the public theme route `/mint/theme`, activity events `mint:*`.
An extension is a Rust crate plus a TypeScript frontend that the panel compiles into itself.

## Layout

```
Metadata.toml              package name, display name, panel version range
backend/src/lib.rs         Extension impl: mounts the routers, hands over the settings deserializer
backend/src/settings.rs    eight opaque settings: `theme` (the editor's JSON), `announcement_ctas`, `presets`, `theme_history`, `schedules`, `email_templates` (bool, off unless "true"), `browser_bar` (browser_bar.rs's record), `first_version` (setup.rs)
backend/src/routes.rs      GET /mint/theme (public, `{ theme, version, scheduled? }` with an ETag), GET /mint/boot.css (public, the first frame) and PUT /api/admin/.../theme (settings.update or mint-theme.update)
backend/src/boot.rs        the stored theme's first-frame stylesheet served as /mint/boot.css; boot-cases.json beside it is its expected output
backend/src/browser_bar.rs opt-in `browserBarSync`: writes the browser bar colour into core's Metadata settings (theme PUT, boot sync), puts the panel's own back; GET .../browser-bar (admin API)
backend/src/permissions.rs the `mint-theme.update` admin permission and the checks every theme, preset and history route uses
backend/src/banner.rs      per user account banner GET/upload/remove (client API), removal on user deletion
backend/src/cta.rs         announcement call to action buttons: GET (client API) and PUT (admin API)
backend/src/presets.rs     custom presets and user selectable presets: GET/POST/PATCH/DELETE (admin API), theme-choices GET (client API)
backend/src/history.rs     the last 10 replaced themes (written by the theme PUT), GET (admin API)
backend/src/setup.rs       whether the site ever saved a theme and which Mint version saved the first one: GET .../setup (admin API)
backend/src/schedules.rs   scheduled themes: GET/POST/PATCH/DELETE (admin API), the time matching and the cached plan the public routes ask which one shows now
backend/src/mail.rs        opt-in email templates (`backend/mails/*.html`): GET/PUT .../email-templates (admin API), boot reconcile, `mint_email_*` globals synced from the saved theme
backend/src/updates.rs     check_for_updates: GitHub releases of Caloptreyx/Mint-Theme, cached 10 min in memory, ETag revalidated; a failed check (5 s timeout) is not retried for 2 min, a stale list is served meanwhile
migrations/                copies the old `dev.s4way.nebula` settings to this ID (see the top of this file)
frontend/src/index.ts      entry point: hooks, route interceptors, Mantine theme
frontend/src/lib/core.ts   the one module that re-exports every core import (see the end of "How it hooks into the panel")
frontend/src/lib/theme.ts  the theme model: fields and their options, DEFAULT_THEME, USER_THEME_FIELDS, pickUserTheme()
frontend/src/lib/normalize.ts  normalizeTheme(), SAFE_URL, withUserTheme(): the security boundary, alone in its file
frontend/src/lib/presets.ts  the built-in presets
frontend/src/lib/layoutPresets.ts  the layout presets (navigation, density, server pages), the console page presets, users' own layout (resolveLayoutChoice())
frontend/src/lib/color.ts  colour maths (mix, shades, luminance, readable()) and derivedColors()
frontend/src/lib/contrast.ts  contrastIssues(), fixContrast(), fixAllContrast(): the WCAG checks behind the editor's contrast warnings and their fixes
frontend/src/lib/shareCode.ts  share codes (`mint1.`): encodeShareCode(), decodeShareCode()
frontend/src/lib/css/     buildCss() (index.ts) from one module per area: colors, blocks, interface, motion, nav, page, density, console
frontend/src/lib/apply.ts  applies CSS (the site theme or the user's pick), caches it, preview bridge, useNebulaTheme(), the local theme
frontend/src/lib/paint.ts  apply.ts's DOM-free decisions: schemeFor() (the boot scheme), needsPendingGuard(), pickKey()
frontend/src/lib/boot.ts   readBootTheme(): the site theme /mint/boot.css carries in `--nebula-boot-theme`
frontend/src/lib/themeVariant.ts  panel 1.2.11+ theme variants (Pure Black): syncPanelThemeVariants() follows `allowPureBlack`, clears a stale variant; no-op on older panels
frontend/src/lib/localTheme.ts  'Apply in this browser': parseLocalTheme() and paintedTheme() (local ?? saved, then the user's pick)
frontend/src/lib/navOrder.ts  side menu orders: NavOrder, normalizeNavOrder(), arrange(), mergeOrder(), link and section ids
frontend/src/lib/routeOrder.ts  withConsoleRoute(): fixes an egg's route order for Home at `/` and the console at `/console`
frontend/src/lib/customIcon.ts  menu link custom icons (panel 1.2.7+), read defensively for older panels
frontend/src/lib/cta.ts, ctaStore.ts  announcement buttons: the checks shared with backend/src/cta.rs, and their fetch/cache hooks
frontend/src/lib/serverListView.ts  the servers list layout choice (table, board or a card style) and grouping: stored user choice, theme default, the views offered, editor picker patch
frontend/src/lib/sidebarFold.ts  `sidebarCollapse`'s decisions: foldMode(), foldView(), railState(), the stored fold key (SidebarFold.tsx binds them); customSidebarWidth(): which layouts take `sidebarWidth`
frontend/src/lib/appBarTitle.ts  appBarTitle(): what the phone's top app bar names the page (MobileTopBar.tsx draws it)
frontend/src/lib/previewViewport.ts  the editor preview's device widths, scale to fit and stored device choice
frontend/src/lib/previewCard.ts  watchPreviewCards(): marks a hovered PreviewCard on its grid's first row (app.css)
frontend/src/lib/editorReturn.ts  the pages visited (RouteTrail) and the one the editor's close button returns to
frontend/src/lib/terminal.ts  xterm options from the theme (font, cursor, line height, palette) and attach/detach; terminalIn() finds a card's terminal
frontend/src/lib/terminalLog.ts  the 'Download log' button's bufferText() (xterm buffer to plain text) and logFileName()
frontend/src/lib/mobileEditor.ts  the phone-friendly Monaco options and the active editor for the keys toolbar
frontend/src/lib/permissions.ts  useCanSaveTheme(): settings.update or mint-theme.update
frontend/src/lib/library.ts  presets, users' theme choices and history: ids, normalizers, resolveUserTheme()
frontend/src/lib/setup.ts  the setup guide's steps and decisions: asksForSetup(), opensSetup(), lookStart(), setupLook(), readSetupStatus()
frontend/src/lib/whatsNew.ts  What's new: the entries per version (WHATS_NEW), whatsNewState() (who gets the card), setting links (settingLink(), parseSettingHash())
frontend/src/lib/schedule.ts  scheduled themes: scheduledSite() (the overlay), snapshots, the range checks, the API's normalizers
frontend/src/lib/editorSearch.ts  the editor's settings index (SETTINGS, COLOR_GROUPS) and searchSettings()
frontend/src/lib/editorSections.ts  SECTION_FIELDS (from SETTINGS' fields), sectionChanges(), changedSections(), revertSection()
frontend/src/lib/editorDraft.ts   checks on the editor's raw draft: urlValid, invalidUrls, isThemeFile, toHexColor
frontend/src/lib/email.ts  resolveEmailPalette() (matches backend/src/mail.rs), renderEmailPreviewHtml() for the editor's live email preview, parseEmailTemplatesStatus()/templatesWithoutMint()
frontend/src/lib/redact.ts  core's 'Hide server addresses' setting: useRedactAddresses(), shownAddress(), maskAddress()
frontend/src/lib/sharing.ts  browserBarColor() (meta theme-color per scheme), readLinkPreview(), readManifest() and readBrowserBarStatus(): what the editor's Browser & sharing section reads from the panel and from browser_bar.rs
frontend/src/lib/initials.ts  initials(): a server name's letters (game icon fallback); railInitials(): the same as a CSS string for the slim rail's tile
frontend/src/lib/gameIcons.ts  gameGlyph(): an egg name's glyph family; serverEmblem(): uploaded icon, glyph or initials
frontend/src/api/          the extension's own requests: updateTheme, library (presets, history), schedules, emailTemplates, browserBar, setup, updateAnnouncementCta
frontend/src/pages/        ServerHome, ServerConsole, ServerList and GroupedServerList (dashboard), ThemeEditor
frontend/src/elements/     account/, announcements/, auth/, console/, home/, dashboard/, editor/, files/ (phone editor keys), library/ (presets, history, scheduled themes, theme and layout choice), sidebar/, page/ pieces
frontend/src/elements/sidebar/navTree.ts  the side menu's node logic (flatten, groupNav, arrangeMenu, isNavActive…) over injected React and Sidebar parts; nav.ts binds it to the real ones
frontend/src/elements/console/quickCommands.ts  snippetCommands(): the commands widget's list of the visitor's own command snippets for the open server's egg
frontend/src/elements/dashboard/serverBoard.ts  serverPlace() (each server's status and why, for every view), listContext() (the orderings' context), the board's shownColumns() and splitColumns(); ServerBoard.tsx draws it
frontend/src/elements/dashboard/serverUsage.ts  usageShare(): the detailed card's bars against the limits (UsageMeter.tsx)
frontend/src/elements/dashboard/powerUndo.ts  PendingPower: Stop and Restart from the servers pages wait UNDO_DELAY_MS for Undo; usePowerUndo.ts binds it to core's toasts and power requests
frontend/src/app.css       static CSS: @font-face, flush sidebar, active link, sidebar sections, keyframes
frontend/src/translations.ts  every user facing string
tests/theme.test.ts        node:test cases for normalizeTheme() and buildCss() (not shipped)
tests/cssSnapshot.test.ts  buildCss() output per built-in preset and for themes off every default, in its .snapshot (not shipped)
tests/motion.test.ts       node:test cases for the Animations section's fields (not shipped)
tests/console.test.ts      node:test cases for the console page's fields, the named terminal schemes and lib/terminalLog.ts (not shipped)
tests/library.test.ts      node:test cases for lib/library.ts and the per user fields (not shipped)
tests/layoutPresets.test.ts node:test cases for lib/layoutPresets.ts: the layout presets and users' own layout (not shipped)
tests/editorSearch.test.ts node:test cases for the editor search's matching and ranking, and that every theme field is in some `SETTINGS` entry's `fields` (not shipped)
tests/editorSections.test.ts node:test cases for lib/editorSections.ts: every theme field in exactly one section, changes, revert (not shipped)
tests/editorDraft.test.ts  node:test cases for lib/editorDraft.ts (not shipped)
tests/localTheme.test.ts   node:test cases for lib/localTheme.ts (not shipped)
tests/setup.test.ts        node:test cases for lib/setup.ts: when the setup guide opens by itself, its looks over the draft (not shipped)
tests/whatsNew.test.ts     node:test cases for lib/whatsNew.ts: every item's setting, the versions against backend/Cargo.toml, who gets the card, setting links (not shipped)
tests/schedule.test.ts     node:test cases for lib/schedule.ts: the paint order with picks and the local theme, snapshots, ranges (not shipped)
tests/contrast.test.ts, shareCode.test.ts  node:test cases for the contrast fixes and the share codes (not shipped)
tests/navOrder.test.ts     node:test cases for lib/navOrder.ts (not shipped)
tests/nav.test.ts          node:test cases for elements/sidebar/navTree.ts on plain element objects, the top bar's fitTopNav, moreEntries and leavesServer (not shipped)
tests/navLayout.test.ts    node:test cases for lib/sidebarFold.ts, the sidebarCollapse and sidebarWidth rules (not shipped)
tests/appBar.test.ts       node:test cases for lib/appBarTitle.ts and mobileTopBar's logo rule (not shipped)
tests/paint.test.ts        node:test cases for lib/paint.ts (not shipped)
tests/boot.test.ts         node:test cases for backend/src/boot-cases.json against buildCss(), lib/boot.ts and app.css's import (not shipped)
tests/initials.test.ts, gameIcons.test.ts  node:test cases for lib/initials.ts and lib/gameIcons.ts (not shipped)
tests/cta.test.ts, serverOrder.test.ts, routeOrder.test.ts  node:test cases for lib/cta.ts, the servers list ordering and status filter counts, and lib/routeOrder.ts (not shipped)
tests/serverBoard.test.ts  node:test cases for the board's columns and the detailed card's usage levels (not shipped)
tests/quickCommands.test.ts, powerUndo.test.ts  node:test cases for the commands widget's snippets and the servers pages' power undo (not shipped)
tests/email.test.ts        node:test cases for the email fields, palette parity with mail.rs, preview and template checks (not shipped)
tests/sharing.test.ts      node:test cases for lib/sharing.ts and the browserBarColor field (not shipped)
tests/themeVariant.test.ts, previewViewport.test.ts, serverListView.test.ts, editorReturn.test.ts  node:test cases for those lib/ modules (not shipped)
tests/page.test.ts         node:test cases for tabStyle, contentWidth and the navigation switches (skipLink, schemeToggle, menuSupportLinks) (not shipped)
tests/phoneMenu.test.ts    node:test cases for the logo heights (logoHeight, mobileLogoHeight) and the phone menu options (mobileMenuWidth, mobileMenuDensity, mobileMenuHeader) (not shipped)
tests/density.test.ts      node:test cases for the whole panel's density (lib/css/density.ts) (not shipped)
tests/translations.test.ts every language file has exactly translations.ts's English keys; lists what is missing or extra (not shipped)
tests/coreAnchors.test.ts  the core DOM anchors and strings Mint's CSS and code rely on, grepped in a panel checkout (`PANEL_SRC`, else `../panel`; skipped without one)
docs/                      README images and CHANGELOG.md (not shipped)
scripts/package.py         packs a zip locally without panel-rs; releases use a real panel-rs export (release.yml)
scripts/gallery.ts         prints the built-in presets' share codes for the Cala-Extensions gallery (not shipped)
.github/workflows/check.yml  CI: the org's shared extension check against the newest release and the 1.2.1 floor on every push, panel main weekly (see "Verifying a change")
```

## How the theming works

The look is **not** baked in at startup. `buildCss(theme)` turns the saved JSON into CSS custom
properties and `applyTheme()` injects them into one `<style id="nebula-theme">`. That is why the
editor can repaint the panel live without a reload.

- Selectors use `html:root` (and `html:root[data-mantine-color-scheme="dark"]`) so they outrank both
  Mantine's own `:root` output and the panel's pinned scheme overrides in its `app.css`.
- Palettes are generated from five colours (accent, highlight, background, surface, text). Everything
  else is optional and falls back to a derived value; `derivedColors()` returns those fallbacks so the
  editor can show the colour actually in use. `paintedColors()` (`lib/color.ts`) holds the per scheme derived
  colours `colorCss` paints and `contrastIssues` checks (placeholders, input borders, focus ring, light dimmed text,
  links and status inks, text on accent), so the two cannot drift. `DEFAULT_THEME`'s look is the Mint preset's;
  `mail.rs`'s `DEFAULT_*` constants and `GLOBAL_DEFAULTS` and app.css's first-frame fallbacks follow it
  (`tests/email.test.ts` parses mail.rs, `tests/theme.test.ts` parses app.css).
- `contrastIssues()` checks the pairs actually painted (derived values included, links in their anchor shade,
  dimmed text on raised chips, placeholders, input borders and the focus ring on the card and the page, light
  mode's own text, dimmed text, placeholders, links and status text on its surface and background, status badge
  text on its tint, a set status colour's dark text) and returns those below WCAG AA. A derived colour that fell
  back to its scheme's ink is left out: the ink's own pair reports it. Text on accent is checked at 4.5:1 (role
  `accentFills`: badges are small text; also the solid menu styles' label, checkboxes, switches, filled action
  icons). Button text is checked on solid buttons (text on accent when only that is set); the tinted, glass and
  outline styles check their label against their fill (`mix(buttonColor || accent, surface, BUTTON_MIX[style].fill)`)
  over both the dark surface and `lightSurface` (the two `bg` values keep the warnings' keys unique): a set
  `buttonText`, else the derived label (fg `buttonColor`, role `buttonLabel`). The Colours section lists them on top
  and under each input (`ContrastWarnings.tsx`); they never block saving. Keep the pairs in step with `buildCss`
  when a colour moves. Built-in presets must have none (`tests/theme.test.ts`).
  `fixContrast(theme, issue)` (`lib/contrast.ts`) proposes the smallest change to the issue's `fg` field only (its
  derived fallback while empty). Text on a fill (`textOnAccent`, `buttonText`) first tries the theme's own
  background, surface and text, then black and white, taking the first that clears the issue and leaves fewer
  issues. Otherwise it mixes that colour toward black and toward white in 1% steps, each direction
  stopping at the first colour where `contrastIssues` no longer has that issue (same fg, bg, role, min), then prefers
  fewer issues overall and then the shorter move; null when neither direction clears it. `fixAllContrast` applies
  fixes one at a time, stricter minimum first and recomputing after each, skips the ones with no fix and stops after
  32 passes; it returns the combined `patch` and the `unfixed` issues. `Sections` works out the fixes from `valid` and
  hands them to `ContrastWarnings.tsx`, which shows a 'Use #hex' button with a swatch on each issue and 'Fix all' on
  the summary. Both apply through `set`, so each is one undo step. Covered by `tests/contrast.test.ts`.
- Status, offline and chart colours: the 0-9 scales go in plain `html:root` (the server-status variables too,
  since core defines them in Tailwind's `@theme`), while the `-filled`, `-filled-hover`, `-light`,
  `-light-hover`, `-light-color`, `-outline`, `-outline-hover` and `-text` variants of green, yellow, red (and
  gray when `offline` is set) and `--chart-series-1/2` go in both scheme blocks, because core and Mantine pin
  them on `:root[data-mantine-color-scheme]`. Light mode's `-text` is made readable on the light surface and
  background, `-light-color` on its own 10% tint of them. Unset colours emit nothing in dark mode; light mode
  always emits the green, yellow and red `-text`/`-light-color` inks (from Mantine's 6 shades), since Mantine's
  (yellow 1.8:1) do not read on Mint's light surfaces.
- Inputs and focus: both scheme blocks set `--nebula-input-border` (a set `line`, else dark-4 / gray-4 pulled toward
  the text until 3:1 on the card and the page) and `--nebula-focus` (the accent pulled toward the text until 3:1).
  `--input-bd` of default variant inputs reads the first (not with `inputBorder` off; card hairlines keep the soft
  `--mantine-color-default-border`), Mantine's focus outlines (`.mantine-focus-auto`/`-always`, switch and chip
  tracks) take the second as `outline-color`; use `var(--nebula-focus)` for Mint's own focus rings. The
  placeholder is a set `textFaint`, else dark-3 / gray-5 pulled toward the text until 4.5:1 on the surface. Light
  mode's off switch track is 22% text with a 1px inset edge in the input border colour (a `box-shadow`, so the
  track keeps its size). A greyscale accent (`isGreyscale`) underlines Mantine anchors, which would otherwise
  read as body text.
- `scrollbar`: app.css paints the page scrollbar in dark mode with `var(--nebula-scrollbar, var(--mantine-color-dark-4))`
  (dark-4 is 14% text over the background, also the hairline's fallback); `buildCss` sets `--nebula-scrollbar` in the
  dark block only when the colour is set. Like the other dark only overrides, light mode keeps `gray-4`. Core's own
  scrollers (the file tree) use `--mantine-color-default-border`, so `line` reaches those.
  Core sets `scrollbar-gutter: stable` on html; app.css drops it (`auto`) on auth pages (`html.nebula-auth`) and while
  the editor is open (`data-nebula-editor` on html, set by `ThemeEditor`), full window surfaces that never scroll the
  page and would otherwise end 15px short of the edge.
- Scroll cues (app.css, static): the side menu's scroller (`#sidebar-content > .overflow-y-auto`) fades out at either
  end while there is more to scroll there, core's tables (`.mantine-TableScrollContainer-scrollContainer`) at the
  inline end. A `mask-image` gradient (works over any fill) whose widths are registered properties
  (`--nebula-fade-start`/`-end`) driven by `animation-timeline: scroll(self …)` with `animation-range`; with nothing
  to scroll the timeline is inactive and the widths stay 0. Behind `@supports (animation-timeline: scroll())`.
- Touch layer (app.css, one `@media (pointer: coarse)` block): 44px targets. Mantine's size variables go up on the
  elements that define them (`--input-height-sm`, `--button-height-sm`, `--ai-size-sm/md/lg/input-sm`, checkbox
  `xs`/`sm` to 24px; Mantine defines them on each component's class, so `html .mantine-…` outranks that), core's
  drawer button fills its 48px card, Mint's own small controls take `.nebula-touch-target` (a 44px minimum: the
  sign-in support links, the `xs` power and command buttons), `.nebula-touch-row` (the minimum height alone, for the row
  around a small control) or `.nebula-touch-slop` (an invisible `::before` hit area, the look unchanged: the charts'
  history link; 24px on a fine pointer, outside the block; not on an ActionIcon, which clips its overflow:
  `.nebula-touch-inline`), menu items, modal close buttons and the theme editor's controls grow, the editor keys grow to
  44px, and the 'Arrange menu' grip's `::before` covers its row. Touch layouts get taller. An address or another value
  to copy is a `CopyValue` (`elements/page/`): core's `CopyOnClick` with Mint's focus ring and that hit area.
- What sticks over the page: controls keep clear of the bars when the keyboard moves to them by `scroll-margin-top`
  (`--nebula-bar-h`) and `-bottom` (`--nebula-bottom-nav-h`, and `--nebula-bulk-h`, which `BulkPowerBar` measures while it
  is up, and `--nebula-corner-h` while `CornerNotices` shows a card; the page's end keeps that room too). On the page's controls, not as a scroll padding on html, which would also
  scroll the page for the bar's own controls.
- `favicon` is not CSS: `applyTheme()` parks core's icon links (`.app-icon`, whose href core's App sets from
  `settings.app.icon`) under another rel and adds its own `icon` link, plus an `apple-touch-icon` only where one of the
  parked links was one (panels before 1.2.11), so core can keep updating its links and clearing the option restores
  them. Panel 1.2.11+ renders the home screen icon from its Metadata settings (PWA icons) without the class; Mint never
  touches that one. The public theme route covers logged out pages.
- The panel's Metadata settings (Admin → Settings → Metadata: description, Theme colour, OG image, Twitter card,
  indexing, and from 1.2.10 the PWA's name, display, background colour and icons) belong to the panel: Mint never
  writes the description, `og:`/`twitter:` tags, `robots`, the name or the icons, and writes the Theme colour and the
  PWA background colour only under the opt-in `browserBarSync` (below). Core renders them into index.html; nothing in
  core writes them at runtime. `browserBarColor` (site wide, not in `USER_THEME_FIELDS`, so share
  codes are unchanged; 'panel' by default) is the one thing laid over them: `applyBrowserBar()` (apply.ts, from
  `applyTheme()`, so bootTheme's first paint, users' picks, Apply in this browser and the preview frame all follow)
  writes `browserBarColor()` (`lib/sharing.ts`: 'background' is the page colour buildCss paints per scheme, black for
  Pure Black when `allowPureBlack`; 'accent' the accent) into core's `meta[name="theme-color"]`, keeps the panel's value
  in `data-nebula-panel` and puts it back for 'panel' and in `dropTheme()`; a MutationObserver on html's
  `data-mantine-color-scheme` and `data-theme-variant` follows scheme changes while set. Crawlers run no script, so link
  previews (Discord's embed edge) and the installed app's splash (manifest `theme_color`/`background_color`) keep the
  panel's colours; the HTML's first bytes too, until Mint's module runs (CSS cannot set a meta tag, so boot.css carries
  nothing for it), unless `browserBarSync` is on.
- `browserBarSync` (site wide, not in `USER_THEME_FIELDS`, off by default: core's settings are then never read or
  written, so a 2.5.1 theme behaves as before) writes the colour into core's Metadata settings themselves
  (`backend/src/browser_bar.rs`), so index.html's first bytes, crawlers and `/site.webmanifest` (1.2.10+) carry it.
  Core renders one `theme-color` meta with no `media`, so it is one colour for every scheme: the dark one (boot.rs's
  `color()` and defaults: the dark background for 'background', the accent for 'accent'), and the PWA background
  colour (the splash) is the dark background; light mode and Pure Black still switch at runtime. Nothing is written
  for 'panel'. `sync()` runs inside the theme PUT's settings write guard, before its `save()`, and from a boot task
  (`spawn_boot_sync()`, from `initialize`; it saves only when something changed, since core's `save()` invalidates
  permissions on every node, and skips the write lock when nothing syncs). It remembers the panel's values in Mint's
  `browser_bar` setting (`{ panel, wrote }`, JSON): turning the sync off (the switch, 'panel', a theme reset or a
  history load without it) puts each `panel` value back only where core still holds Mint's `wrote` one. A value that
  differs from `wrote` is an admin's Metadata edit: it becomes the remembered `panel` value; a theme save writes Mint's
  colour over it, the boot sync never does (the field is dropped from `wrote`, "held", until the next theme save).
  Core's Metadata form re-sends the unchanged colour on every save, which equals `wrote` and is no edit.
  `pwa_background_color` does not exist before 1.2.10, so the metadata is edited through a serde round-trip
  (`to_value`, change the fields present, `from_value`) that never names it; the 1.2.1 floor compiles and only the
  Theme colour syncs there (the manifest is a static file). Starting or stopping the writes changes a core setting,
  so the theme PUT takes `settings.update` for a save that flips `sync_on()` (`browserBarSync` on with a colour other
  than 'panel': the switch, or the colour to or from 'panel' while it is on; 403 with core's error, as `can_update()` does);
  later syncs from saves by `mint-theme.update` holders are fine. `GET .../browser-bar` (`can_read()`) returns
  `{ managed, panel, held }` for the editor. Disabling or uninstalling Mint leaves Mint's colours in core's settings
  (there is no hook); turn the sync off first. Other replicas of a 1.2.1 panel keep a stale index.html until their own
  save or restart. Tested by browser_bar.rs's unit tests and `tests/sharing.test.ts`.
- The editor's Browser & sharing section
  (`elements/editor/SharingFields.tsx`) shows the option over phone-top mocks, then a link preview read from the panel
  itself: it fetches `/` (index.html as served, parsed with DOMParser through `readLinkPreview()`) and
  `/site.webmanifest` (`readManifest()`; 404 when the PWA is off on 1.2.10+, a static file before), draws a chat embed
  and a social card in the twitter:card layout, the indexing state, the installed app's splash, copyable colour swatches
  (panel Theme colour, Mint accent and background) and a new-tab link to `/admin/settings/metadata` (with
  `settings.read`); Reload fetches again after the admin saved there. Under the colour choice, the `browserBarSync`
  switch (disabled with a tooltip without `settings.update`; a note while 'panel' is chosen and while a field is held).
  While Mint manages the colours, the panel Theme colour swatch and the 'panel' previews show the remembered value
  (`panelOwnThemeColor()`, `readBrowserBarStatus()` in `lib/sharing.ts`) and the app shows the panel's splash colour
  too. Tested in `tests/sharing.test.ts`.
- Button styles (solid, tinted, outline, glass) are CSS rules keyed off `--button-bg`, the per-colour
  value Mantine sets inline. That keeps red and green buttons their own colour. Their fill and label shares are
  `BUTTON_MIX` (`lib/color.ts`), which the contrast checks read too. Tinted (the default) is a 34% fill with a
  full colour border, so a primary button stands apart from Mantine's `light` secondary ones (20%, no border).
- `buttonColor` redefines the accent variables **on the button element**, so the inline
  `var(--mantine-color-blue-filled)` reference resolves to it without touching anything else.
- `textOnAccent`: core and Mantine pin `--mantine-primary-color-contrast` on `:root[data-mantine-color-scheme]`,
  which the plain `html:root` block loses to, so it goes in both scheme blocks. Mantine gives filled
  buttons, action icons and badges white text through inline `--button-color`/`--ai-color`/`--badge-color`, so
  those are replaced (`!important`) where the inline fill is `var(--mantine-color-blue-filled)`; a badge with no
  colour or variant has no inline style and is the accent. Only the variable changes, so tinted, outline and
  glass buttons and `buttonText` (they set `color`) still win. Empty derives it (`textOn()`): core's white where
  white reads at 4.5:1 (nothing is emitted then), else whichever of white and the darker of background/surface
  (black if neither is dark) reads better; buttons and action icons derive theirs from `buttonColor` when set.
  The glassy toast's untoned glyph uses it too. Built-in presets always set `textOnAccent` (Mint `#0b1314`, the
  others `''`), so applying one over another resets it.
- "Blocks" are Mantine cards (the sidebar is one) and bordered papers. `blockOpacity` turns
  `--nebula-card` into an rgba colour and paints cards with it, so treat `--nebula-card` as possibly
  translucent; overlays (modals, menus, popovers, dialogs, the fixed bulk action bar, core's PreviewCard hover
  copy) are never matched and stay solid. Styles that match nothing by default are only emitted when an option
  leaves its default, so an older saved theme builds the same CSS. The default `clickEffect`, 'drop', is
  Mantine's own `.mantine-active:active` 1px nudge.
- Core's `PreviewCard` (panel 1.2.8+: admin extension cards, egg library cards) lays a fuller copy of the card over
  it on hover, centred, 24px wider each side and 48px taller, so the card's buttons (Configure, the toggle, delete,
  Open) moved out from under the pointer. `app.css` pins that copy (`.relative > .mantine-Card-root +
  .absolute.z-20[class~='top-1/2']`) to the card's bottom edge at its width and at least its height, and gives its
  borderless content card a transparent border like the card's, so it grows upward only and the buttons stay to
  the pixel. On the grid's first row that would cover the page heading, so `watchPreviewCards()` (`lib/previewCard.ts`,
  one `pointerover` listener) marks a hovered card there `data-nebula-preview-down` and the copy is pinned to its top
  edge instead (it grows downward; its buttons move by the rows the card leaves out). A static rule, not a hook:
  `PreviewCard` does not exist on the 1.2.1 floor.
- `boxStyle` restyles the title row of titled cards: core's `TitleCard` (`#title-card-header`, which the Home
  cards use too; its divider is an inline style, hence `!important`) and `ChartBlock` (a `border-b` header
  holding an h3). Admin Settings (1.2.0 to 1.2.3) has no titled cards, only flat FormEngine grids, so there it
  styles the section structure instead, scoped by `:has()` to the content after core's tab list with the
  `/admin/settings/webauthn` tab: each tab's heading row, an open `CollapsibleSection` header (User; open when
  the collapse after the button has `aria-hidden="false"`), the Mail templates panes' header bands (a
  `bg-(--mantine-color-default)` div before a `Divider`) and card titles (Ratelimits). The ratelimit endpoint
  cards only carry a `Code` label, no title. `statStyle` reshapes core's `StatCard`, which is not hookable, by
  its structure: a card whose row holds a `ThemeIcon` then the label column. Custom tiles only follow it if they
  render `StatCard`.
- `navHover` restyles core's menu links (`Sidebar.Link`: a NavLink around a subtle `Button` that gets `active`)
  in `#sidebar-content`, the top bar's `.nebula-topnav` and its portaled `.nebula-topnav-menu` dropdowns, hovered
  (inside `@media (hover:hover)`) and current.
  The accent is captured on the link (`--nebula-nav-accent`), not the button, so `buttonColor` leaves the menu
  alone; 'iconPill' pads FontAwesome's content-box svg into a tile. 'default' is `app.css`'s tint, no rules.
- `tabStyle` and `contentWidth` (`lib/css/page.ts`; 'default' emits nothing). Core's sub navigation (admin pages, server
  pages with sub pages, account) is a Mantine `Tabs` whose list holds each `Tabs.Tab` inside a router link, which nothing
  else does, so every rule is scoped to `.mantine-Tabs-list:has(> a > .mantine-Tabs-tab)`. 'pills' hides the list's 2px
  line (`::before`) and fills the current tab with the accent, 'segmented' draws Mantine's SegmentedControl track and
  thumb (dark-8/dark-5, gray-1/white), 'underline' a hairline with a 3px accent bar and dimmed idle tabs; logical sides
  only. `tabStyle` is in `USER_THEME_FIELDS`. Core's content column fills its width at any size, so `contentWidth`
  caps core's `Container` (the root's `.min-w-full` child, normal layout only, not core's windows) at
  `CONTENT_MAX_WIDTH` (narrow 70rem, medium 85rem, wide 100rem) with `min-width:0` and `margin-inline:auto`, page and
  copyright together. Breakpoints still follow core's `page` container (body), not the capped width.
- `density` (`lib/css/density.ts`, `tests/density.test.ts`; site wide, not in `USER_THEME_FIELDS`; 'default' emits
  nothing). 'compact' is Mantine's own scales, redefined on the content columns (`#dashboard-root`, `#server-root`,
  `#admin-root`) and the desktop side menu card: `--mantine-spacing-xs..xl` at 8/10/12/16/24px (Mantine's 10/12/16/20/32)
  reach every card's `--card-padding`, Group and Stack gaps, tabs, the table's side padding and the inline `p`/`px`/`py`
  props core passes (TitleCard's header, the side menu card, its server block and account card), since those resolve
  `var(--mantine-spacing-*)` where they are used. Beside them: core's page edges (`.px-4.lg:px-6`, `.mx-4.lg:mx-6`,
  `.mr-4.lg:mr-6`) take their below-lg 16px, the content containers' 24px top margin 12px (inside `@container page`, so
  1.2.1, whose `lg` is a media query, keeps it), TitleCard's `p-4` body 12px (only `[class='p-4 h-full']`, a page's own
  `wrapperClassName` wins), the menu's dividers and rail rules tighter. Those go under `@media (pointer:fine),
  (min-width:64rem)`: touch tablets at desktop widths get the paddings too, since no hit area shrinks, and phones keep
  theirs (the phone menu has `mobileMenuDensity`). What is clicked shrinks under `@media (pointer:fine)` only, so
  app.css's coarse touch layer keeps its 44px: `--button-height-sm`, `--input-height-sm` and `--ai-size-input-sm` to
  30px (also in SidebarShell's `.nebula-bar`; the menu's links are small buttons), GroupedNav's section toggles to 30px,
  and core's table rows to 4px of vertical padding (Mantine writes `--table-vertical-spacing` inline, hence
  `!important`). Text sizes never change. Modals, menus, the phone drawer and Mint's editor are portaled to body, outside
  every scope, so they keep their sizes; the preview frame shows the draft's density. The editor's Behaviour section
  (`InterfaceField.tsx`) shows it after Content width.
- Light mode has its own palette (`lightBase()`): the dark background becomes the ink, the surfaces are
  near white with a hint of accent, and Mantine's `gray` scale plus `white`/`black` are repainted,
  because that is what Mantine's light styles draw cards, inputs, borders and hovers from. The dark only
  overrides (raised, overlay, muted, faint, hairline) are ignored there; `lightBackground`,
  `lightSurface` and `lightText` override the three base colours. Anchors, `-light-color`, `-text` and `-outline` (the
  label and border of Mantine's outline buttons, core's Autofill and Cancel) take the readable link ink, not the raw
  accent. It also repaints what core hardcodes for
  a white page: xterm's viewport (core's light terminal theme paints `#ffffff` inline on
  `.xterm-scrollable-element`, which core's xterm.css misses) goes transparent and its default text takes the
  theme's, the chart tick grey becomes the dimmed colour, and so do core's Tailwind greys (`text-neutral-400`,
  `text-gray-400/500/600`, bare, `!` and `light:`; core <1.2.7 only, delete once the floor is 1.2.7). Those are
  `!important` utilities in a layer, which nothing unlayered beats, so `buildCss` redefines the `--color-*` variable
  they read on those elements.
- The first frame is the site theme's. `app.css` starts with `@import url('/mint/boot.css?first-frame')` (the query
  stops vite resolving it at build time; vite leaves the import as is and hoists it to the top of the extension's
  CSS file, on 1.2.1 and 1.2.11 alike), and a stylesheet's imports hold the first paint and core's module script
  until they have loaded. The route (`backend/src/boot.rs`, ETag = sha256 of the stylesheet, `no-cache`, 304)
  re-checks every value it writes as `normalizeTheme()` would (hex colours, SAFE_URL, Math.round and clamp,
  booleans) and falls back field by field to `DEFAULT_THEME`'s look, then writes, scoped to
  `html:root:not([data-nebula-layout])` (applyTheme() sets that attribute with its own stylesheet), the dark page
  (`--mantine-color-body`) and accent (`--mantine-color-blue-filled`, which app.css gives the boot spinner), the light
  page (`lightBase()`) under the light scheme, the Pure Black page (black when `allowPureBlack`, else the theme's
  background over core's variant) and the dimmed background image, each the value buildCss() paints, so nothing changes
  when the script takes over. No scheme attribute (panels before 1.2.11 have no `themeBoot.js`) is core's dark. It also
  carries the stored JSON base64 in a CSS string (`--nebula-boot-theme`, nothing to escape). While a scheduled theme
  shows, those values are the scheduled look over the stored theme (`LOOK_FIELDS`, the `USER_THEME_FIELDS` boot.rs
  reads, each falling back to the stored theme's value as withUserTheme() does; `allowPureBlack` stays the site's) and
  the schedule's JSON rides along in `--nebula-boot-scheduled` (absent otherwise; a case's `scheduled` in
  boot-cases.json). boot.rs mirrors
  normalizeTheme's checks, `lightBase()`, `mix()`, `luminance()` and `dimmedImage()`: change them together, rewrite
  `backend/src/boot-cases.json` with `UPDATE_BOOT_CASES=1 node --test tests/boot.test.ts` (it derives every value from
  buildCss()) and make boot.rs's cargo test reproduce it. A disabled Mint's stylesheet is disabled by core (in
  index.html from 1.2.9, as core's script starts before), its import with it. A user's own pick (`theme_choice`) and
  'Apply in this browser' can't be known without the session, so they show from bootTheme() on (below), the site's
  colours before that. app.css's own fallbacks (`#101a1b`, `#2fbf8f`) are only for a failed boot stylesheet.
- The look paints before core mounts. Core's entry awaits its startup requests (settings, and icons from 1.2.7)
  before it initialises extensions, showing its boot spinner meanwhile, so `index.ts` calls `bootTheme()` as the module
  loads: it reads the site theme from `--nebula-boot-theme` (`readBootTheme()`, through `normalizeTheme()`) and the
  scheduled look from `--nebula-boot-scheduled` (`readBootScheduled()`), sets
  Mantine's `data-mantine-color-scheme` as the provider will (the stored choice, `auto` resolved, else core's dark) and
  paints that theme (or the user's pick, from core's settings replica) without a fetch, caching it in `nebula:theme`.
  Without it (the boot stylesheet failed) it paints the cached theme and starts `loadTheme()`, so a stale cache is
  usually corrected before the page mounts. It skips a Mint that index.html's `inactive-extensions` meta lists (1.2.9+);
  on older panels a disabled Mint is only noticed when core's first render into `#root` finds `startTheme()` (called by
  `initialize()`) never ran, and `dropTheme()` takes the paint back. The editor still calls `loadTheme()` for the
  version.
- A first visit whose boot stylesheet failed has no cached theme (`nebula:theme`): `applyCachedTheme()` paints nothing
  and sets `data-nebula-pending` on html, which `app.css` turns into a hidden body, until `loadTheme()` settles (the
  fetched theme, or the default if it failed) or 1.5s pass; `repaint()` does nothing meanwhile. The trade off is
  a blank page in core's background for one small request instead of the default look switching to the real
  one. A cached theme never waits. The guard covers only the site theme: a user's pick needs the choices, which
  arrive after sign-in.
- `applyTheme()` rewrites the style text and the html attributes only when they change, and keeps `current`
  (no listeners fired) for a JSON-equal theme. `watchUserTheme()` follows other tabs' `nebula:theme` and
  `nebula:theme-choices` writes through `storage` events (not while previewing).
- The editor's light/dark toggle only affects the preview frame. `listenForPreview()` sets the
  attribute and fires a synthetic `storage` event so Mantine's React state follows (terminal colours,
  logos), and blocks the frame's writes of `mantine-color-scheme-value`: the frame shares localStorage
  with the editor, and a write there would switch the admin's own scheme.

**`normalizeTheme()` is the security boundary.** The saved JSON is operator supplied and ends up in a
stylesheet served to every visitor, including the login page. Colours must match a hex pattern,
numbers are clamped, URLs must be http(s) or root relative with no quotes, parens, semicolons or
braces, and unknown fields are dropped. Never interpolate a raw value into CSS without it.

## How it hooks into the panel

No `overrides.ts`. Build time overrides ignore the extension's enable toggle, clash with other themes
and break silently when core moves a file. Everything here is runtime:

- `Sidebar.addPropsInterceptor` wraps the menu in `GroupedNav`, which turns the panel's own **labelled
  dividers** into collapsible sections. Labels come from the egg's route order, so operators name them
  in the panel. Unlabelled dividers stay plain rules. Closed sections (`nebula:sidebar-closed`) are one
  page-wide store read through `useSyncExternalStore`, shared by the drawer and desktop copies and other tabs
  (`storage`); navigating to a page inside a closed section opens and saves it.
- Menu order (`lib/navOrder.ts`, `elements/sidebar/nav.ts`, `ArrangeMenu.tsx`, `NavArranger.tsx`,
  `elements/editor/NavOrderField.tsx`, `tests/navOrder.test.ts`). Core already orders the server menu (each egg
  configuration's route order) and the dashboard menu (Admin settings, User), not the admin menu and nothing per user.
  Mint lays orders over what core renders: the theme's `adminNavOrder` on the admin menu (site wide, not in
  `USER_THEME_FIELDS`), then the user's own order for the page's menu (`navMenuOf`: server, dashboard or admin; the
  setup wizard never) in core's synced user setting `nebula::nav_order` (`{ server?, dashboard?, admin? }`, each a
  `NavOrder`; an empty one is removed). A `NavOrder` is `{ top, sections }`: the top level's ids (links outside a
  section and `section:` ids) and per section its links' ids. Link ids are the link's `to` without a server's id
  (`/server/files`, `/admin/servers/:server`), so one order fits every server. Section ids are the admin category key
  (read from the key the category's fragment gives the divider once flattened, since its label is translated) or the
  divider's label elsewhere. `arrange()` puts known ids in the saved order, an unknown id after the entry core shows
  before it, and leaves entries without an id (plain rules) in their slot, so routes added later or hidden by a role
  never vanish. `arrangeMenu()` applies the orders to the flat nodes before GroupedNav groups them, and closes a
  section with a plain rule when a loose link follows it (it would join the section once grouped again). GroupedNav,
  the top bar (`SidebarShell`) and the bottom bar use it. 'Arrange menu' (a copy of core's link button at the end of
  the menu, an icon in the top bar, a `RailTip` style tooltip in the slim rail) opens a modal with core's drag and
  drop kit: links and whole sections at the top level, links inside their section (nested `DndContainer`s). On a
  touch screen the whole row is the grip (app.css; core's touch sensor still wants a long press, so swipes scroll).
  While `mobileNav` is not 'drawer' and the list is an order (one is saved, or a row was moved), a labelled rule
  follows the last link the bottom bar would show (`barEndOf`, as BottomNav picks them: the Sidebar's header links
  first, so GroupedNav gets `header` from its props interceptor; a server's pages only take that server's links).
  Core keeps links the user may not open in the menu inside `ServerCan`, which renders nothing, so the modal renders
  each link's wrappers with a marker in a hidden probe first and lists only links that left one; the list is read once
  per open. A save is merged into the previous order (`mergeNavOrder`), so ids not on screen (another egg's links)
  keep their place. The editor's Menu order section arranges `adminNavOrder` over the admin menu GroupedNav publishes
  beside the editor (`publishAdminMenu`), as core renders it for the signed in admin. Above it, `userArrange` (theme,
  site wide, `{ server, dashboard, admin }` booleans, all true by default) turns users' arranging off per menu, admins
  included: `useNavOrders()` reports `arrangeable`, ArrangeMenu renders nothing and the user's saved order is ignored,
  not deleted, so turning it back on restores it. The menu is drawn in the browser, so writing `nebula::nav_order`
  through core's settings API cannot get around it.
- A second `Sidebar.addPropsInterceptor` (`withNavSearch`, `elements/sidebar/NavSearch.tsx`) walks the routers'
  header and footer fragments and swaps core's `QuickActionsTrigger` and footer `ServerSwitcher` in place (by
  identity) for `NavSearch` and `NavSearchFooter`, which read `searchComponent` live. 'palette' renders core's
  own elements, 'serverSelector' moves core's switcher to the top, 'searchBar' is a combobox over the user's
  servers (in the admin area every server and user the admin may read; the placeholder says which) whose last row
  opens core's palette with the query (`useQuickActionsStore` `setQuery`/`setOpen`), with the palette's shortcut as a
  `Kbd` hint except on touch screens (`coarsePointer()`). The palette registers its own shortcut, so it
  works in every mode. In the slim rail both fold to an icon that opens the palette (`#` is its server search).
  The search box is a `role=combobox` with `aria-expanded`; its three result lists use `useQuery` with a 150 ms
  debounce, and the first row (announced through `aria-activedescendant`) is auto-selected only once the
  results belong to the current term and none is loading or placeholder data, so Enter never opens a stale
  result. Escape on a closed list clears the query.
- `sidebarLayout` and `dockPosition` (`elements/sidebar/SidebarShell.tsx`). `Sidebar.addRenderInterceptor` runs
  after every props interceptor, so the shell sees the final header, footer and menu. With the defaults it
  returns core's element untouched. Otherwise core still renders its drawer and desktop card from the same
  props, and the shell adds a `.nebula-bar` card after it: the dock (the header minus its `Sidebar.Link`s and
  dividers, which stay in the menu), the pill layout's account (`Sidebar.Footer`) or page title, or the
  horizontal layout's whole menu (`TopNav`: core's links in a row, each labelled divider's links in a core `Menu`;
  what does not fit goes into a trailing 'More' menu, measured with a ResizeObserver: the entries past the cut stay
  laid out after 'More' and `end`, hidden by app.css, so their widths stay measurable). A moved dock is wrapped in `.nebula-dock-origin` in the header, hidden in the desktop card
  only, so the drawer below `lg` keeps everything. app.css makes the router's root a grid while a bar exists and
  puts the bar in the content column's cell, so it sticks; the column is pushed down by `--nebula-bar-h`, which
  the bar measures with a ResizeObserver. `buildCss` reshapes `#sidebar-desktop`, scoped to the one beside
  `#dashboard-root`, `#server-root` or `#admin-root` (the setup wizard's sidebar holds its steps). Core pads that card
  and its server block and account cards with Mantine's `p`, an inline style, so the rail's paddings need `!important`.
  The slim rail gets `RailTip` (a `Sidebar.Link` render interceptor, a tooltip only inside the desktop card) and
  `RailLogo` (an `AppIcon` one, the square icon), and GroupedNav renders every section's links there under a rule.
  `withRailServer` (a Sidebar props interceptor, `elements/sidebar/Rail.tsx`) wraps core's `ServerStatusIndicator` in
  `RailServer` while the rail shows it (slim with the dock in the sidebar): a `.nebula-rail-server` div with the
  server's name as a tooltip (desktop card only) and its initials (`railInitials()`, `lib/initials.ts`, a CSS string)
  in `--nebula-rail-initials`. `buildCss` turns core's block into a tile showing those initials with the status
  indicator on its corner, over icon-only power buttons, and the account card into its avatar at 2.25rem over a
  flat `…` menu button. From panel 1.2.5 core's server block is a `Card` inside a `NavLink`, so selectors reach it
  as `a > .mantine-Card-root` too (the dock's rules in app.css match both shapes).
  `applyTheme()` mirrors both options onto html as `data-nebula-layout` and `data-nebula-dock` for static CSS.
  The top bar's fitting is `fitTopNav` (navTree.ts, `tests/nav.test.ts`): every entry when all fit beside `end`, else
  as many as fit beside 'More' too, backing off past rules (a labelled divider is one while `sidebarGroups` is off) and
  entries that render nothing, so the row never ends on a divider before 'More'. 'More' lists what `moreEntries` keeps
  (no rule at its ends or after a rule or label; a labelled divider while `sidebarGroups` is off shows its label, kept
  only over a link). A section whose links all render nothing (`ServerCan` without access) is dropped: the row item
  holds a `hidden` copy of its links (`.nebula-topnav-probe`) and app.css hides the item while that is `:empty`; in
  'More' the section is a `display: contents` group hidden while it holds no link.
  `topBarStyle` (horizontal only; site wide, not in `USER_THEME_FIELDS`) is SidebarShell's choice of the bar's classes
  (`TOP_BAR_CLASS`) and children plus `data-nebula-top-bar` on the bar ('stacked', the 2.5.1 bar, sets none), styled
  by static app.css, so `buildCss` emits nothing for it. 'row' puts the dock, `TopNav` and the account in one row
  and gives the menu all the room it can (`flex: 1 1 0`, at least 9rem for 'More' and the end icons): the search is
  `BarSearch` (NavSearch.tsx), 34px icons with tooltips ('palette': core's palette, plus on a server page its `#`
  server search, since core's switcher is left out; 'serverSelector': the `#` one alone; 'searchBar': the field in a
  popover), the server block is its name over its state beside icon-only power buttons, the panel's name shows from
  96rem on a server page, the account is its avatar, and on a server page `TopNav`'s `iconsOut` draws the links out of
  the server (`leavesServer`: the servers list, the admin area, the server in it) as icons with tooltips. What is
  hidden keeps its text for screen readers (clipped, or `font-size: 0`). 'floating' is the stacked rows in an inset rounded card, the links
  centred by auto margins before them and before `end` (0 once the row overflows); 'tabs' drops the button fills
  (outranking `navHover`'s rules), dims idle links and underlines the current link, section or 'More'
  (`data-nebula-current` on NavMenu's trigger) with a 2px inset shadow in the accent read on the bar
  (`--nebula-tab-accent`; `buttonColor` repaints it on buttons) over a hairline the bar's `::after` draws at
  `z-index: -1` (the card's own border is off). The fitting is the same in every style.
- `sidebarCollapse` ('default' and 'floating' layouts only, `FOLDING_LAYOUTS`; site wide, not in `USER_THEME_FIELDS`;
  `lib/sidebarFold.ts`, `elements/sidebar/SidebarFold.tsx`, `tests/navLayout.test.ts`). A Sidebar props interceptor
  (`withSidebarFold`) puts `SidebarFold` last in the footer. Only the copy inside the desktop card beside a router's
  content column acts: in a layout effect it sets `data-nebula-fold` on html, 'rail' or 'open' (before the bars
  measure and before the first paint, so a folded sidebar never slides shut on load). `buildCss` (`foldCss`) scopes
  `railCss()` to `html:root[data-nebula-fold='rail']`, gives the open card `max-width: 16rem` (core pins `w-64!`, so
  widths are max-widths) and moves `max-width`, `margin-inline-end` and the shadow under `motion.moving()`. 'toggle'
  is a fold button (`ActionIcon` with a tooltip, `aria-expanded`, `aria-controls='sidebar-desktop'`), kept per browser
  in `nebula:sidebar-folded` ('1'), never written from the preview frame, followed across tabs; the content column
  moves with the card. 'hover' rests as the rail and opens over the page: `margin-inline-end: -12rem` gives back what
  the card grows by and `z-index: 40` lifts it (core's card is `sticky!`) over the bars. It opens on `pointerenter` and
  on focus that is `:focus-visible` (a click's focus does not count), folds `FOLD_LEAVE_MS` after both left (also
  under reduced motion; only the width change is instant there), not while a menu opened from inside it is expanded
  (`[aria-haspopup][aria-expanded='true']`), at once on Escape (until pointer and focus have left), and on touch a
  touch outside folds it. The rail's pieces ask `useRail()`: `railable` (slim or a folding layout) renders the same
  tree folded or not (RailTip's wrapper, RailLogo's icon, RailServer's tile, GroupedNav's rules and closed sections'
  links), so folding never remounts core's links; `tips` (slim, or 'toggle' while folded) turns their tooltips on.
  app.css keeps the fold button in the rail's footer (`!important` over the rail's hiding) and extends the slim
  rail's static rules (search icon, light/dark button) to `html[data-nebula-fold='rail']`. The drawer below `lg`
  keeps the full menu, and the setup wizard's sidebar never folds. The editor's Sidebar & dock section shows both
  options after Dock position as tiles (`FoldMock`, `TopBarMock`), each resting (`inert`, dimmed, the description
  saying why) while the layout ignores it.
- `sidebarWidth` (px, `SIDEBAR_WIDTH` 208 to 384, 256 = core's and emits nothing; site wide, in no preset; `widthCss` in
  lib/css/nav.ts, `tests/navLayout.test.ts`) sizes the full sidebar of `FULL_SIDEBAR_LAYOUTS` ('default', 'floating',
  'pill') and a folding one while open; slim and horizontal ignore it. Core's layered `w-64!` cannot be overridden, but
  `min-width` and `max-width` bound it, so both are set. With folding, the rail gets `min-width: 4rem`, `min-width` moves
  in the same transition as `max-width`, and 'hover' gives back `calc(4rem - <width>px)`. Link labels become blocks so
  a long name ends in an ellipsis (core clips it), and under 240px the search's shortcut hint goes so its text fits. A
  user's own layout keeps the site's width. The editor's slider (`SizeField`) sits under the folding tiles and rests
  while the layout has no full sidebar.
- `mobileNav: 'bottomBar' | 'floatingBar'` (`elements/sidebar/BottomNav.tsx`), a second `Sidebar.addRenderInterceptor`
  registered after the shell: below `lg` a fixed bar with up to four links taken from the menu the Sidebar received,
  wrappers kept, so a `ServerCan` without access renders nothing and the next link fills in. 'bottomBar' spans the
  bottom edge and reaches under the system navigation bar (`.nebula-bn-edge` in app.css, Chrome's advice for its
  Android "chin" since 135: `padding-bottom` is `safe-area-max-inset-bottom`, set once, and only `bottom` follows the
  live `safe-area-inset-bottom`, which changes while the chin slides; elsewhere the max falls back to the plain
  inset); 'floatingBar' is a rounded pill (`max-w-md`, centred) held 0.75rem plus the live inset above the edge, with
  its own shadow (`.nebula-bn-float`, `!important` over Mantine's card shadow). The
  links stay within `max-w-xl` on tablets. Links come first and Menu last in the DOM;
  links past the fourth are hidden (`[&>a:nth-of-type(n+5)]:hidden`). Both get a focus-visible outline, with `!`
  because core's `button:focus` reset is unlayered. Colours and the current page's accent pill are app.css's
  (`.nebula-bn-*`, the link's `aria-current`): the pill grows in from its middle (durations times `--nebula-speed`,
  none under reduced motion), a press shows a lighter one at once, and Menu takes the current look through `:has()`
  while none of the first four links is the current page, so the bar never shows nowhere. Server pages prefer Home,
  Console, Files, Backups, Settings; the admin area Back, Overview, Servers, Users; the dashboard Servers, Account,
  Admin. A menu with an order (the site's or the user's, see Menu order) gives its own first links instead, after the
  header's. Core keeps the drawer's open state inside the Sidebar, so Menu clicks core's own floating menu button: the
  bar renders a hidden `[data-nebula-bottom-nav-marker]` just before core's element, Menu looks for
  `.mantine-Card-root > .mantine-ActionIcon-root` among the nodes from the marker up to the desktop card (`openDrawer`;
  one console warning if none), and app.css hides that card. Core's mobile page title (1.2.4+, the id-less div right after that card,
  pulled up beside it with `-mt-12`) gets its own margin back there, and an `:empty` one (pages that put nothing in it:
  Home, the file editor, Account) is hidden instead of leaving a blank 84px band. The bar uses core's `lg:` variant (a container
  query since 1.2.2) and writes the room it covers into `--nebula-bottom-nav-h` on html as
  `calc(<height>px + <gap> + env(safe-area-inset-bottom, 0px))` (the measured height without the padding under the
  system bar), so the live inset stays CSS's and nothing goes stale while the chin moves. It sets
  `data-nebula-bottom-nav` while displayed, which app.css turns into bottom padding for the content
  column and a lift for core's `ActionBar`, bottom toasts and the uploads card. Files' tree view (1.2.4+) is out of the
  page's flow and measured to the window's bottom (`--file-manager-workspace-height`, inline on
  `[data-file-manager-workspace]`), so app.css passes that value down under another name on
  `[data-file-manager-workspace-grid]` and redefines it on the grid's children minus the bar; without it the tree's last
  rows sat behind the bar with nothing to scroll. Core's panes keep at least 60% of the window and the page scrolls
  then, its end lining up with the workspace's, so the workspace also gets the bar's height as bottom padding. On a touch screen (`pointer: coarse`)
  app.css hides the bar (`[data-nebula-bottom-nav-bar]`) while a text field that is not read only has focus, or
  core's Pierre file editor (`diffs-container`, which matches `:focus` while its shadow root's contenteditable has
  it), since core's viewport (`interactive-widget=resizes-content`) would carry it up on the keyboard; it then measures 0 and
  the room goes back. It also hides the bar while the phone file editor's key row (EditorKeys) shows, and gives core's
  menu button card and page title back meanwhile (the marker rules are scoped `html:not(:has([data-nebula-editor-keys]))`).
  'drawer' returns core's element untouched. The bar and the 'Arrange menu' modal draw link
  icons themselves, so they resolve the route icon an admin picked (panel 1.2.7+, `customIcon` on `Sidebar.Link`) with
  `lib/customIcon.ts`, a copy of core's `useCustomIcon` that reads the link prop and the global store's `icons` only
  where they exist.
  `mobileTopBar` (`elements/sidebar/MobileTopBar.tsx`, `lib/appBarTitle.ts`, `tests/appBar.test.ts`; site wide, one of
  `LAYOUT_NAV_FIELDS` and off in every layout preset, so a user's own navigation replaces it like `mobileNav`) is a third
  render interceptor, registered last so its bar comes first in the page: below `lg` a sticky 56px row plus the top
  safe area, in place of core's floating menu button and its page title band (both hidden after
  `[data-nebula-app-bar-marker]`, with BottomNav's marker between them when both are on; core's components do not
  change). It holds a Menu button (`openDrawer`, shared with BottomNav), the title and a search button for the palette
  (`useOpenQuickActions`; none for a suspended account, like core's). With a bottom bar, which has its own Menu, the
  logo linking home takes the Menu button's place, and the button comes back (`.nebula-app-bar-spare`) while the phone
  file editor's key row stands in for that bar. The title is `appBarTitle()`: core's `pageHeader` (`useRelativePageStore`,
  1.2.4+, read defensively) or, on a server's pages, the page part of the document title over the server's name; a page
  without one shows AppIcon. Up to 1.2.3 pages keep their title in the content and the bar only names the server. It is
  the page's `h1` only where the band was, since core hides the page's own heading then. The bar's height goes to
  `--nebula-app-bar-h` on html, with `data-nebula-app-bar` while it shows, for the page controls' `scroll-margin-top`, the content's top
  padding and toasts at the top. Its logo follows `mobileLogoHeight`/`logoHeight` up to 2.5rem. The setup wizard keeps
  core's button. Core swallows Enter and Space on Files (its shortcuts call `preventDefault` whatever has focus), also on
  its own Quick actions button, so no bar's buttons take them there.
  The phone menu itself (core's drawer, whichever of the three opens it) has four site wide options, not in
  `USER_THEME_FIELDS` (`phoneMenuCss`, lib/css/nav.ts, `tests/phoneMenu.test.ts`; every rule is scoped to
  `.mantine-Drawer-content:has(#sidebar-content)`, the only drawer holding a side menu, and the defaults emit nothing).
  Core keeps the header (logo, Quick actions, server block) and footer fixed and scrolls only the links between them,
  and core's AppIcon draws a banner logo at the drawer's full width (`w-full h-auto`), so a tall banner left the links
  a strip. `mobileLogoHeight` (px; 0 follows `logoHeight`, which is 0 = core's by default) sets the AppIcon's image
  (`a > div.select-none:has(> img)`, `logoCss()`) to that
  height, `width:auto`, `max-width:100%`, `object-fit:contain`; the icon beside the name stays square as core draws it,
  and with `schemeToggle` its row keeps 44px for the button. `mobileMenuHeader: 'scroll'` makes `#sidebar-content`
  the scroller (the links' own `overflow-y-auto` box grows to its content, `flex:1 0 auto`) and keeps the footer
  `position:sticky` at the bottom on `--mantine-color-body`. `mobileMenuWidth` sets Mantine's `--drawer-size`
  (`PHONE_MENU_WIDTH`; core's is 100% from 1.2.4, an inline 16rem cap before, which still wins below it).
  `mobileMenuDensity: 'compact'` drops `--button-height-sm` to 36px there (over the touch layer's 44px), the drawer's
  `--mb-padding`, divider margins, the routers' empty `.mt-2` spacers, the footer's gap and the cards' inline `p`
  (`!important`). The editor shows them under the phone navigation tiles.
  `logoHeight` (site wide, `desktopLogoCss`, 0 = core's, emits nothing) is the same `logoCss()` on the desktop card's
  header (`#sidebar-desktop`), `min(<px>,4rem)` on the bars' logo (`.nebula-dock > a > div`, app.css's 2.5rem) and, in
  the slim rail, `min(<px>,3rem)` on RailLogo's square icon instead (the header rules would outrank the rail's hiding of
  core's AppIcon). Light mode logos are core's own (`settings.app.iconLight`/`bannerLight`, Admin → Settings →
  Application, 1.2.1+), which AppIcon and RailLogo already follow; Mint adds `loginLogoLight` (AuthLogo, while the
  computed scheme is light; '' = `loginLogo`) and `emailLogoLight` (mail.rs and `resolveEmailPalette`: the logo while
  the resolved email `color_scheme` is light; '' = `emailLogo`).
- `routes.addServerRouteInterceptor` puts Home at `/` and replaces the console route with a copy
  (`{ ...route, path: '/console', element: ServerConsole }`), never changing it in place: core runs server route
  interceptors on its shared route objects in ServerRouter, the quick actions palette and the egg configuration
  editor. `ServerConsole` is core's terminal with the `consoleLayout` widgets (`elements/console/`) in rows
  above and below it and in columns beside it, which stack under it below `lg` (`xl` when both are used).
  Core's `ServerStats` only exports all three charts together, so `ConsoleChartsProvider` runs core's
  `useStreamChart` for each and feeds them the same way, and `ChartsWidget` renders core's `ChartBlock`/`StreamChart`
  from that context. From panel 1.2.9 core's charts carry a clock linking to the server's resource history
  (`/server/<id>/console/history`, a core route); the server route interceptor notes once it has seen that route
  (`noteResourceHistory`, never reset: core's quick actions palette, mounted on every page, runs the interceptors too,
  with only the extension routes until it has loaded core's) and Mint's `HistoryLink` is the chart's `action` only
  then (core.ts types `ChartBlock` with an optional `action`, which panels before 1.2.9 ignore). The provider wraps
  the whole page, above the slots, so a chart moved to another slot (a remount) keeps its history. Where the history
  route exists the provider also fetches the last `SEED_SECONDS` of core's `GET .../resources/history` once
  (`lib/resourceSeed.ts`, `tests/console.test.ts`; one point per second, snake case, a failure only loses it): core's
  `useStreamChart` stamps each push with the time it happens, so `seedChart()` draws those points in front of the
  live samples (inside the window, older than the first live one; the y axis grows for a higher history peak) and
  the gauges show the newest one until the first stats arrive. The offline zero is only pushed once stats say
  offline, not while none have arrived. The network chart's legend is one wrapping row (`LEGEND_ROW_CLASS`), so its
  plot starts level with the CPU and memory ones. Core's
  `statBlocks` slot follows the last chart run, or the extension cards when no
  chart is placed. The default is the page from before. `HeroCard` is the one server header (Home and the console's
  full banner): the name over the status pills, `PowerButtons` on the right, the console's stat pills across the card
  under both; `min-h-44` only with a banner image. `compactOnPhone` (the full banner) hides the stat pills and the
  image height below `sm`, close to the compact banner. Core's `pages.server.console.indicatorComponents` (panel
  1.3.0+, looked up by name in `elements/home/Indicators.tsx`) render around Mint's status pills in every banner
  shape. `PowerButtons` (in `HeroCard`, and in the compact and minimal banners with `size`) renders core's
  `pages.server.console.powerButtonComponents` prepended and appended slots as core's `ServerPowerControls` does,
  closes the kill confirmation when the server goes offline, and while mounted sets `data-nebula-page-power` on html,
  which app.css turns into hiding the power row of core's server block (sidebar header, drawer, dock, rail).
  `GroupedNav` sets it from the route on for the pages known to bring them (`useRoutePagePower`), so the block and the
  bars do not change height once the page has loaded.
  The console options (editor: `ConsoleLayoutField.tsx` with `ConsoleFields.tsx`, `tests/console.test.ts`; all site
  wide, not in `USER_THEME_FIELDS`) are read by the page, so only the cursor and the 'crt' frame add CSS:
  `terminalFrame` restyles core's terminal card (the terminal box's only element child but for 'window''s title bar;
  its drawers and modals portal out) with layered `!` arbitrary variants on the box, because core pins the card's
  padding with `p-2!` and nothing unlayered beats a layered `!important`. 'window' renders `WindowBar` (three dots
  and the server's name, else core's 'Console') above the card, which then takes the rest of the box (`flex-1
  min-h-0`, flat top); its border is Mantine's card border per scheme, only with `blockBorder`. 'crt' marks the box
  `nebula-frame-crt` and `terminalFrameCss` (css/console.ts) paints its card: bezel, curved screen (radial gradient
  as `background-image` over blockCss's card colour), vignette, accent glow, static scanlines in an `::after` with
  `pointer-events:none` (text stays selectable; nothing animates, so reduced motion has nothing to stop) and a text
  glow in dark mode only; light mode keeps a light screen because core's light terminal text is dark. Both frames
  keep the box, so 'fill', the keyboard inset and the side columns work as with 'card'. `terminalHeight` swaps the
  box's height classes, 'fill' measuring the room from its top to
  the window's bottom edge (page scrolled to the top: the window's and every ancestor's scroll are added back, since
  core's inset layout scrolls the content column) into `--nebula-terminal-fill` at every width, minus
  `--nebula-bottom-nav-h` (the phone bar). The terminal box (and Home's) carries `nebula-console`, which app.css gives
  a 16px command input on a coarse pointer so iOS does not zoom.
  `consoleBanner` picks the banner widget's shape. `chartStyle`, `chartHeight` and `chartArrangement` are classes on
  `ChartsWidget` and its `ChartBlock`s only ('line' sets `fill:none` on recharts' `.recharts-area-area`, the heights
  outrank `ChartBlock`'s `min-h-60` plot), so core's charts elsewhere never change. The editor's console layout presets
  (`CONSOLE_PRESET_PATCHES` in `lib/layoutPresets.ts`, which the page layout presets reuse: `classic`, `sidebar`,
  `focus`, `dashboard`; `focus` also sets the compact banner and 'fill') are not stored: a
  tile patches the draft and shows as selected while the draft matches it. The `gauges`, `commands` and `connect`
  widgets are in `elements/console/ExtraWidgets.tsx`: Mantine `RingProgress` rings from the server store's live
  stats against the limits (empty without one); `consoleCommands` (at most 8, labels up to 40 and commands up to 200
  characters, control characters dropped so a button is one console line, buttons missing either text dropped) as
  buttons that send `SocketRequest.SEND_COMMAND` over the store's socket like core's console input, wrapped in
  `ServerCan action='control.console'` as that input is, and disabled while it would be (socket down or server
  offline). Under their own 'Your snippets' label (a rule above it when both show) follow the visitor's own command
  snippets: core's server store `commandSnippets` (1.2.1+; core's ServerRouter fills it from
  `getEggCommandSnippets`, so no Mint request or store), through `snippetCommands` (`quickCommands.ts`,
  `tests/quickCommands.test.ts`): only snippets for the open server's egg (1.2.1's `eggs`, empty meaning every egg;
  1.2.11+'s `matcher` tree, a kind Mint does not know left to the API's own filtering), since the store keeps the
  previous server's list until the new one loads; the name as label, the command sent as core's console sends a
  picked snippet (trimmed, line breaks kept); none repeating a site button's or an earlier snippet's command. Same
  send path, permission and disabled rules as the site's buttons; the widget renders nothing while both lists are
  empty. The connect widget: the allocation and SFTP host, port and username (`<user>.<short id>`, as core's SFTP
  modal) with copy buttons, masked with `shownAddress()`, and core's `sftp://` link.
  Paths are also the keys of an egg configuration's `routeOrder`, and core hides (sidebar and router) every named
  route the order leaves out. `ConsoleRouteOrder` (`pages.global.prependComponent`, inside core's server store
  provider) subscribes to the server store and, inside `setServer`, fixes such orders both ways
  (`withConsoleRoute` in `lib/routeOrder.ts`, `tests/routeOrder.test.ts`): an order with `/` but no `/console`
  (saved without Mint) gets `/console` right after `/`, and one with `/console` but no `/` gets `/` right before
  `/console`, because Home is the server root that core's links and its `ServerStateGuard` send users to. Orders
  with both or neither come back unchanged (same reference). So Home and the console can only be hidden together
  through the route order.
  `serverHome` (theme, site wide, default true) turns Home off: the interceptor then swaps only the console's
  element for `ServerConsole` and leaves it at `/`, as in core, and adds no Home. It reads `currentTheme()` when core
  runs it, which ServerRouter does once per mount (its `useMemo` has no deps), so open server pages change on their
  next load and the editor reloads its preview when the option flips (a preview on `/console` moves to the root).
  Without Home `withConsoleRoute(order, false)` renames a lone `/console` (an order saved while Home was on) to `/`
  and leaves the rest alone; an order with both shows the console in the slot of `/`. `ConsoleRedirect` sends every
  visit to the open server's `/console` to the root then. The editor's Server home section starts with the switch
  and rests (`inert`, dimmed) the Home settings below it while it is off.
  The Home `extensions` card ('More stats') renders core's `pages.server.console.statCards` and `statBlocks`
  registries (what core's console shows under its stats) through core's `ExtensionSlot`: the cards in an auto-fill
  grid sized by the card's own width (the panel's breakpoints go by the page, not the column), the blocks full width
  below. While both registries are empty the card is `null`, so no frame and no gap in its column.
  `homePhoneOrder` (site wide, default 'smart'): below `xl`, where Home's columns stack, the columns become
  `contents` and each card gets `max-xl:order-N` (`PHONE_ORDER` in ServerHome: console, usage, information,
  network, extensions, installed, articles) in the one column grid; 'saved' keeps the layout's order. Below `sm` the Home
  terminal drops the title card's padding and core's card frame, so xterm gets the phone's width.
  `homeHideRepeats` (site wide, default off): `HeroCard` always shows the status and the address, so Information drops
  its address and status rows and Network its address and node rows (the node stays in Network while Information is
  hidden). The power row of core's server block is already hidden while Home shows (`data-nebula-page-power`).
  While a server installs, restores or transfers (`server.status !== null || server.isTransferring`), core's
  `ServerStateGuard` blocks every page except the server root, so Home always shows its console card then
  (whatever the Home layout says; `normalizeTheme` keeps every card in the layout) and hides the 'Full log' link
  (a Mantine `Anchor component={Link}`). `elements/console/ConsoleFallback.tsx` sends the console there meanwhile:
  core's `isConflictingState` (which also covers a suspended server for non admins), minus node maintenance and
  failed installs or restores, which block the root too. A `Sidebar.Link` render interceptor (registered before
  `RailTip`, so it gets core's element; only links to a `/server/<id>/console` path read the server store) points
  the open server's Console link to the server root with `end`, so it lights up with Home there only.
  `ConsoleRedirect` (`pages.server.prependComponent`, which core's ServerRouter renders beside its `<Routes>`, whose
  layout route is `ServerStateGuard`, not under it) replaces a visit to the open server's exact console path (uuid
  or short id) with the root via `useNavigate` in a layout effect; core's `HistoryRouter` applies it in a transition,
  so the block screen may show for a frame.
  Home's Information and Network cards, `HeroCard`'s allocation pill, the console's `InfoWidget` and
  `ServerCard` mask allocation and SFTP addresses with `shownAddress(value, useRedactAddresses())`
  (`lib/redact.ts`), following core's 'Hide server addresses' user setting (`app::redact_addresses`, read directly
  because core's own helper only exists from 1.2.3; never set on older panels). `CopyOnClick` still copies the
  raw value.
- `pages.dashboard.account.container` hides the account title and prepends `ProfileCard`. The banner
  (`backend/src/banner.rs`) is `GET/PUT/DELETE /api/client/extensions/dev.caloptreyx.mint/banner` (GET needs
  `settings.read`; PUT and DELETE `account.avatar`, and both answer 409 `account is frozen` for a frozen account, as
  core's avatar upload does; activity `mint:banner.update|delete`).
  Each upload is re-encoded to a 1500x500 JPEG (cropped to 3:1 around the centre, transparency laid over grey 128)
  at a new `publicdata/nebula/banners/<user>/<random>.jpg` (the storage prefix core serves for extensions), and the
  previous file is removed. The backend writes the file's absolute URL plus `?v=<millis>` into core's user setting
  `nebula::account_banner` itself (under core's settings lock; a failed save removes the new file): the format 2.0
  wrote and reads, so rolling back keeps every banner. GET and the cleanup use only the value's path suffix
  (`publicdata/nebula/banners/<user>/<name>.jpg` or legacy `<user>.jpg`, any host or prefix; a bare path from
  2.1 pre-releases too), and GET rebuilds the URL from the current storage settings. Only the user's own files
  are ever deleted (`owned()`),
  since users can write their own settings through core's API. A User after-delete handler removes the user's
  banners in a background task (failures only logged). `ProfileCard` fetches GET whenever the setting changes, shows
  no default banner while it loads, still checks the URL with `SAFE_URL`, and after an upload sets the returned URL
  and `setSaved(value)` to keep core's synced store in step; nothing else reads the stored format. The avatar opens core's
  `AvatarContainer` in a modal; `app.css` hides the grid copy (`.order-60`). The avatar button is disabled like core's card
  is hidden when the panel's `allowChangingAvatar` (1.2.6+) is off; older panels lack it, which allows it. For a frozen
  account (core's red notice above the page) the banner buttons are disabled and get the look core gives its own
  account cards then (`pointer-events-none select-none blur-sm opacity-60`, `aria-disabled`). Core's settings API
  itself does not refuse frozen accounts, so users' own picks (`nebula::theme_choice`, `nebula::layout_choice`,
  `nebula::nav_order`) stay theirs to change, like core's own preferences; the theme and layout choice cards sit in
  core's account grid, which core locks.
- Presets, users' own themes and the theme history (`backend/src/presets.rs`, `history.rs`, `lib/library.ts`,
  `elements/library/`). Custom presets are full normalized themes in the `presets` setting
  (`{ custom: [{ id, name, theme, users }], builtin: [id] }`, at most 20, each theme under the theme PUT's
  64 KiB and all four times that; built-in ones are only ids, `builtinId()` slugs of `PRESETS` names).
  Admin API under `/api/admin/extensions/dev.caloptreyx.mint/presets`: GET (`settings.read` or `mint-theme.update`), POST,
  and PATCH/DELETE `/{id}` (`settings.update` or `mint-theme.update`, activity `mint:preset.create|update|delete`); a built-in id can
  only toggle `users` (a `theme` gets 400). PATCH on a custom preset may also replace its `theme` (checked like
  POST, id kept so users' picks follow it); the editor's custom preset cards offer 'Save draft into this preset'
  with a confirmation, sending `{ theme: normalizeTheme(draft) }`. Applying a preset in the editor lays its
  **look** over the draft (`presetLook()`: `pickUserTheme()` minus `LAYOUT_FIELDS`, the navigation layout, unless the
  section's 'Include navigation layout' is ticked; users' picks still take every look field) and toasts the sections
  it changed (`changedSections()`, `lib/editorSections.ts`) with Undo, which puts back the fields it set. The card's
  name and swatches are one 'Apply {name}' button; everything that saves at once (offer to users or stop, and for
  custom presets copy share code, rename, save draft into, delete) sits in the card's 'Actions for {name}' menu.
  Built-in presets (`lib/presets.ts`): every one sets `textOnAccent`, its `terminalColors` palette (each colour reads
  at 4.5:1 on its surface, bright black 3:1) and the optional colours in `UNSET`, so applying one over another leaves
  no colour behind. The first six are colours only. Contrast (near-black, white text, a yellow accent with black text
  on accent, explicit muted, faint and line colours, solid buttons), Daylight (explicit `lightBackground`/
  `lightSurface`/`lightText` with a calm dark side) and Mono (greys, near-neutral accent) also set the same style
  fields: fonts, radii, button, block and input borders, click, toast, page transition, card entrance, hover, overlay
  motion, box, stat, server card and table styles, menu hover and sidebar layout; the colour presets leave those
  alone. `tests/theme.test.ts` checks that every preset gives no `contrastIssues` over the default, sets only
  `USER_THEME_FIELDS`, sets every colour any preset sets, and that the styled ones share their style keys.
  The user selectable ones (custom ones with their theme) come from
  `GET /api/client/extensions/dev.caloptreyx.mint/theme-choices` (any signed in user, so visitors never get preset
  themes): `watchUserTheme()` fetches them through axiosInstance at startup when a user is signed in and on each
  sign-in or user switch, drops answers that arrive after sign-out or a switch, and caches them in
  `nebula:theme-choices` (kept when the fetch fails or nobody is signed in). `setChoicesFromLibrary()` refreshes
  them after every preset change in the editor. Users pick one in `ThemeChoiceCard`, appended to core's account grid through
  `pages.dashboard.account.accountContainers`, stored in core's synced user setting `nebula::theme_choice`.
  `apply.ts` paints `withUserTheme(site, pick)`: the site theme with only `USER_THEME_FIELDS` (theme.ts)
  taken from the pick, so content, layouts, auth pages and every field not listed stay site wide; a pick no
  longer offered is the site theme. `watchUserTheme()` follows core's user settings store (live, other tabs,
  sign out), and `holdSiteTheme()` forces the site theme on auth pages (`AuthScope`), in the editor and in
  its preview frame (which then shows the draft). Every theme PUT that changes the theme moves the replaced
  one into `theme_history` with who saved it and when (the last 10, and at most 4 × 64 KiB in total, oldest
  dropped first); the editor's clock icon lists them (`GET .../history`, `settings.read` or `mint-theme.update`) and loads one into the draft.
- Layout presets and users' own layout (`lib/layoutPresets.ts`, `elements/editor/LayoutPresetsField.tsx`,
  `elements/library/LayoutChoiceCard.tsx`, `tests/layoutPresets.test.ts`). Apart from the look presets: the editor's
  Layout presets section (first in the Navigation group) has tiles (Classic sidebar, Top bar, Console first, Compact
  admin, Rail & dock), each a `patch` setting every `LAYOUT_PRESET_FIELDS` field, the navigation (`LAYOUT_NAV_FIELDS`:
  `sidebarLayout`, `dockPosition`, `sidebarCollapse`, `topBarStyle`, `mobileNav`, `searchComponent`, `sidebarGroups`),
  `density` and the server pages (`serverHome`, `consoleLayout`, `consoleBanner`, `terminalHeight`), so applying one
  over another leaves nothing behind; Classic is `DEFAULT_THEME`'s values. Nothing about them is stored: a tile applies
  through `useApplyPatch()` (`elements/editor/useApplyPatch.ts`, which the Presets section uses too: one `set`, so one
  undo step, and a toast naming `changedSections()` with Undo putting back only the fields the patch set) and shows as
  selected while the draft has exactly its fields (`matchingLayoutPreset()`). Below the tiles, `userLayout` (theme,
  site wide, not in `USER_THEME_FIELDS`, both off by default) lets users pick a preset's navigation and/or the density
  for themselves: `LayoutChoiceCard`, appended to core's account grid after `ThemeChoiceCard` (order-71, blurred and
  inert like it until 2FA is set up; core's grid locks both for a frozen account), shows a Navigation select (Panel
  default and each preset's name) and a Density select (Panel default, Default, Compact), only those the site allows,
  and renders nothing while neither is. The pick is core's synced user setting `nebula::layout_choice`
  (`{ navigation?, density? }`, removed when both are the panel's). `repaint()` (apply.ts) lays it over the painted
  theme after the look pick with `resolveLayoutChoice(theme, choice)`: the preset's `LAYOUT_NAV_FIELDS` only where
  `userLayout.navigation`, the density only where `userLayout.density`, through `normalizeTheme`; unknown ids and
  densities (`parseLayoutChoice()`) are the site's, and a disallowed part is ignored, not removed, so allowing it again
  restores it. The look, the server pages and every other field stay the site's. Like the pick, it is skipped while
  signed out and while `holdSiteTheme()` holds (auth pages, the editor, its preview frame), and `watchUserTheme()`
  repaints when it changes.
- Share codes (`lib/shareCode.ts`, `elements/library/ShareCodeModal.tsx`, `tests/shareCode.test.ts`).
  `encodeShareCode(theme)` takes the normalized theme's look (`pickUserTheme`), keeps the fields that differ from
  `SHARE_BASE`, and writes them as JSON, deflate-raw (`CompressionStream`), base64url, prefixed `mint1.`. `SHARE_BASE`
  is the look `DEFAULT_THEME` had up to 2.4.10 (the violet Midnight colours), frozen: codes already shared omit those
  values, so moving it would recolour them (a test pins its hash; a new baseline needs a new prefix).
  `decodeShareCode(text)` finds `mint1.<base64url>` anywhere in the text (a pasted link works), refuses input over
  16 KiB and stops inflating past 64 KiB, needs a plain object, and returns
  `{ ...SHARE_BASE, ...pickUserTheme(parsed) }`: a full look, absent fields being the baseline's. Its
  values are unchecked; callers lay it over the draft with `normalizeTheme({ ...draft, ...look }, draft)`, so
  normalizeTheme stays the security boundary (the modal's swatches show `normalizeTheme(look)` for the same reason).
  The editor's More actions menu has Copy share code, Copy share link (`<origin>/admin/mint#mint-share=<code>`,
  `SHARE_HASH`) and Paste share code; the modal decodes live, shows the swatches, and Apply lays the look over the
  draft as one undo step, with no permission needed. Opening the editor with a `#mint-share=` hash opens that modal
  prefilled and removes the hash with `history.replaceState` (keeping react-router's state). Every preset card,
  built-in and custom, has a copy share code action; a built-in preset's code carries its colours over the default
  look. `useShareCode(theme)` returns a code only for the theme it was made from. Copying goes through core's
  `handleRawCopyToClipboard` (`lib/core.ts`, `@/lib/clipboard/copy.ts`, in 1.2.0), which shows core's Copied/Failed
  toast. `node scripts/gallery.ts > ../Cala-Extensions/data/mint-themes.json` prints
  `[{ name, colors: { accent, highlight, background, surface, text, light*? }, code }]` for every built-in preset
  (laid over the default and normalized) for the Cala-Extensions gallery at `/mint-themes/`, which opens codes in a
  visitor's panel through the share link. Rerun it whenever `PRESETS` or the look fields change.
- Theme version and conflicts. `GET /mint/theme` returns `{ theme, version }` (`version` = sha256 hex of the stored
  string, `""` for none), built once per stored string and active schedule, with `ETag`, `Cache-Control: no-cache` and
  304 on a matching `If-None-Match`; `loadTheme()` resolves to `{ theme, version }` (or null) and relies on the
  browser's revalidation. `theme` and `version` are always the stored (base) theme; a scheduled theme comes beside it.
  The theme PUT body is `{ theme, base? }`: `theme` is required (null resets, missing is 400); a `base` that is not
  the current version gives 409 and saves nothing; success returns `{ version }`. The logic is `routes::store_theme`,
  tested with cargo. `updateTheme(theme | null, base?)` returns that version.
- The editor's layout (`pages/ThemeEditor.tsx`). It is a `role=dialog` (`aria-modal`, labelled by its title) portaled
  to body; while it is mounted every child of `#root` except core's toast stack is `inert` (`useInertPanel`, new
  children too), so Mantine's modals, menus and tooltips (also in body, above its z-120) and toasts with their actions
  stay usable. Focus starts on the dialog; on unmount the visible `a[href=<editor path>]` (admin menu link, extension
  card's Configure) gets it back once the page renders. Close goes back to the page it was opened from
  (`lib/editorReturn.ts`, fed by the global `RouteTrail`), else `/admin/extensions` (or `/admin`). The editor (and
  everything only it imports) is a lazy chunk (`index.ts`, `Suspense` with core's `Spinner.Centered`); `buildCss`,
  `normalizeTheme` and `apply.ts` stay in the entry chunk. A top bar holds close, the title with the draft's state (unsaved or
  saved), undo, redo, history, a 'More actions' menu (import, export, copy share code and link, paste share
  code, Setup guide, What's new, Discord support, Reset to default), then 'Apply
  in this browser' (and its Stop while a local theme is active), 'Discard changes' (only while dirty) and Save. Below
  it: the section menu (`elements/editor/EditorNav.tsx`: the settings search on top, then the sections under four
  foldable groups, Look, Navigation, Pages and Interface; a folded group holding the open section keeps its heading
  in the accent colour; a section whose fields differ from the saved theme gets a yellow dot, a folded group holding
  one too, with 'Unsaved changes' as screen reader text), the settings panel (the section's title and description,
  with Revert while that section changed, the load and permission notices,
  then `Sections`), the resize handle (`elements/editor/PanelResizer.tsx`: drag, arrow keys, Home/End, double click
  for the default; 320 to 720px, kept per browser in `nebula:editor-width`; the preview frame ignores the pointer
  while it drags) and the preview with its own toolbar (device, scheme or email template, page, a 'Live panel' chip,
  zoom, hold-to-compare). Hold-to-compare (pointer down, captured, or Space/Enter held; touch too; off while clean)
  sends the saved theme through the preview bridge (`sendPreview`; the `compareTheme` ref makes the debounced draft
  send and the READY reply use it too; the email preview renders the saved theme) with a 'Saved theme' badge over the
  stage, and the draft again on release or blur; nothing is saved. The device is kept per browser and per layout in
  `nebula:editor-device` (`lib/previewViewport.ts`), Desktop
  on wide screens and Mobile below until picked. Opening Login (unless another auth preview is showing), Server home,
  Console or Servers list points
  the preview at that page; the server is the admin's own first server, else another user's (`getServers(1)`, then
  `other`). Opening a section from the menu focuses its title (`tabIndex=-1`), the phone's back button the menu; the
  menu is one tab stop (roving tab index, arrows, Home, End). While searching the panel's header reads 'Search results'
  and the menu marks no section. A new section needs its id in `Section` (`Sections.tsx`), an entry in
  `SECTION_GROUPS` (`EditorNav.tsx`) and `editor.section.<id>` plus `<id>Description` keys. Below 64em of window width
  (`WIDE_EDITOR`, a `matchMedia` store; core's Biome config up to 1.2.9 banned Mantine's `useMediaQuery` and its `usePageBreakpoint` only
  exists from 1.2.7) the editor shows one pane at a time: a Settings/Preview switch under the top bar, the search above
  the section list (one input, so typing keeps focus while results replace the list), a section with a back button to
  the list, and the preview with a wrapping toolbar. The panes stay mounted (`hidden`), so the frame keeps its page.
  The top bar keeps undo, redo, More and Save; history, Apply in this browser, its Stop and Discard move into More.
- The editor (`pages/ThemeEditor.tsx`) only saves once `loadTheme()` has returned the stored theme; until then it
  shows a loader, or an error with Retry. It keeps the loaded version and sends it as `base`; a 409 opens a modal to
  reload the stored theme or overwrite it (resent without `base`). A load only replaces the draft if the draft has not
  changed since the request started, and a save only if the draft is the one sent. Unsaved drafts are guarded by
  core's `useBlocker` (in-app navigation, with a confirmation) and react-router's `useBeforeUnload`. Shortcuts
  (core's `useKeyboardShortcuts`): Mod+S saves like the Save button, also inside inputs; Mod+Z and Mod+Shift+Z undo
  and redo outside text fields, and flush the pending draft first. Per section changes (`lib/editorSections.ts`):
  `SECTION_FIELDS` is derived from `SETTINGS`' `fields` (no second list; tests/editorSections.test.ts fails unless
  every theme field sits in exactly one section); `sectionChanges(saved, normalizeTheme(draft, saved))` compares each
  field JSON-equal and feeds the menu's dots, the header's Revert and the review. Revert sets the section's fields to
  the saved values as one undo step (`history.checkpoint()` ends the pending step first). Save while two or more
  sections changed opens 'Review changes' (`elements/editor/SaveReview.tsx`: each section with its changed field
  count and Revert, then 'Save changes'; Mod+S there confirms; it closes once nothing is left); changes inside one
  section save at once, since its dot and Revert already show them. Permission, load and URL gating and the 409 flow
  are the same either way. 'Discard changes' returns to the saved theme; 'Reset to default'
  asks first. `lib/editorDraft.ts` checks the raw draft: URL fields use `elements/editor/UrlInput.tsx`, which flags
  values `SAFE_URL` refuses, and Save is off while any are left; colour inputs convert `#fff`, `rgb()`, `hsl()` and
  the like to `#rrggbb` on blur (not on change, which would break typing) and flag what is still not hex; an import
  needs at least one theme field. Derived colours and contrast warnings use the last valid normalized draft
  (`Sections`' `valid` prop), not the half-typed one.
- Email templates (`backend/src/mail.rs`, `elements/editor/EmailFields.tsx`, `api/emailTemplates.ts`, `lib/email.ts`,
  `tests/email.test.ts`) are **opt-in**: the `email_templates` setting is off by default and is not part of the theme
  draft. 2.4.9 replaced core's template defaults (`mutate_template`) unasked; from 2.4.10 `register()` only declares the
  `mint_email_*` globals (every boot, so turning the templates on needs no restart) and core's defaults stay stock. While
  on, Mint saves its HTML as each core template's content (`email_templates.content`, the row core's Mail Templates
  editor writes). `classify()` sorts a template's saved content into `stock` (none), `mint` (exactly the current
  `mails/<id>.html`), `outdated` (sha256 in `RELEASED_TEMPLATE_SHA256`: a layout an older release shipped) or `custom`
  (anything else, even one character off), and `plan(mode, state)` decides per template: `Off` clears `mint` and
  `outdated` (stock again), `Enable` writes stock and `outdated`, `Refresh` (boot while on) writes `outdated` only, so a
  template reset to stock in core stays stock, and `Overwrite` (the editor's 'Use Mint layout', which also turns the
  setting on) writes everything not `mint`. `custom` is only ever replaced by `Overwrite`. At boot the setting picks
  `Off` or `Refresh`, which is the upgrade path from 2.4.9: the setting is missing, so off, and any template whose
  content is exactly 2.4.9's layout (saved unchanged through core's editor) goes back to stock. Whenever a file in
  `backend/mails/` changes, add its new hash to `RELEASED_TEMPLATE_SHA256` and keep the old ones (a cargo test fails
  otherwise). `GET .../email-templates` (`settings.read` or `mint-theme.update`) returns `{ enabled, templates: [{
  identifier, state }] }`; `PUT` (`email-templates.update`, activity `mint:email_templates.enable|disable`) takes `{
  enabled, overwrite? }`. The `mint_email_*` sync (`emailSync` in the theme, on by default) runs on theme saves and at
  boot only while the templates are on. Writes go through one `LOCK`. The editor's Emails section shows the switch on
  top (applied at once, disabled without `email-templates.update`), a notice that sent emails are stock while it is
  off, and, while on, the templates not using Mint's layout with 'Use Mint layout'; the palette, branding and preview
  work either way.
- `routes.addAdminRoute` adds the editor (`permission: ['settings.read', 'mint-theme.update']`, any of them; core's
  `AdminGuard` lets every role with an admin permission into `/admin`); it is also the extension's
  `cardConfigurationPage`, which core's extensions page gates with `extensions.*`. The close button goes back to the
  page the editor was opened from, else `/admin/extensions`, or `/admin` without `extensions.*`.
- Permissions (`backend/src/permissions.rs`, `lib/permissions.ts`). `initialize_permissions` adds the admin group
  `mint-theme` with `update` (core's `add_admin_permission_group`, since 1.2.0; core's role editor shows it as MINT
  THEME with the palette icon from `enterPermissionIcons`). `can_update()` (theme PUT, preset POST/PATCH/DELETE)
  takes `settings.update` or `mint-theme.update`, `can_read()` (presets and history GET) `settings.read` or
  `mint-theme.update`; both refuse with the first one's core error (`... this action: settings.update`), so a role
  can save the theme without being able to change panel settings. One exception: a theme save that starts or stops
  the Metadata writes (`browserBarSync`, or its colour to or from 'panel') also needs `settings.update` (see browser_bar.rs).
  The editor asks `useCanSaveTheme()` (core's
  `useAdminCan`, true for admins): without it Save (Mod+S too), the conflict's Overwrite and every preset change
  ('Save as preset', save into, rename, delete, offering to users) are off with `editor.noPermission` as their
  tooltip and as a line in the Presets section and above the settings panel; drafts, presets applied to the draft,
  history loads, import and export still work.
- Scheduled themes (`backend/src/schedules.rs`, `lib/schedule.ts`, `elements/library/SchedulesSection.tsx`,
  `api/schedules.ts`, `tests/schedule.test.ts`). The `schedules` setting, apart from the theme (saves, the history and
  share codes never see it), holds `{ schedules: [{ id, name, theme, source, start, end, offset, yearly, enabled }] }`:
  at most 20, each theme under the theme PUT's 64 KiB (`presets::validate_theme`, the PUT's checks) and all four times
  that. `theme` is a snapshot the editor makes when scheduling (`snapshotOf()`: normalized, only the fields the source
  sets, so a full theme for custom presets and saved themes and a colours only built-in preset's own fields, as users'
  picks of it lay them); `source` is `{ kind: builtin|custom|history, id }` (a preset id or uuid, a save's time) so the
  list can name it and offer 'Update from preset' once that preset's look (`sourceSnapshot()`, built-ins as this
  version ships them) differs. Time: `start`/`end` are wall clock `YYYY-MM-DDTHH:MM` at a fixed `offset` (minutes east
  of UTC, -720 to 840), start included, end excluded; `yearly` ignores both years, and an end before the start in the
  year runs over New Year; February 29 in a common year is March 1. The editor's time zone defaults to the browser's
  offset at the start (summer time) until picked. The server's clock decides (`history::now()`). Overlaps: the enabled
  schedule whose current run started last shows (a tie: the later in the list), so a holiday inside a season shows,
  then the season again. Admin API `/api/admin/extensions/dev.caloptreyx.mint/schedules`: GET (`can_read`), POST,
  PATCH/DELETE `/{id}` (`can_update`, activity `mint:schedule.create|update|delete`), each answering
  `{ schedules, active: { id, until } | null, now }`; every field is checked server side (`Window::new`, mirrored by
  `rangeProblem()`). Serving: the public routes parse the setting once per stored string (`schedules::plan()`) and
  ask it per request which schedule shows; `Built` is cached per stored theme, plan and active run. `GET /mint/theme`
  adds `scheduled: { id, name, until, theme }` (left out while none shows, so the answer is 2.5.1's) and its ETag
  becomes `"<version>~<id>~<hash of the answer>"` (the plain `"<version>"` while none). Painting:
  `paintedTheme(saved, local, choices, pick, scheduled)` lays the look over the saved theme with `scheduledSite()`
  (`withUserTheme()`, the users' picks semantics and security boundary), the user's pick over that; a theme applied
  in this browser stands in for the saved theme and its schedule, so a draft tried there shows as it is. Auth pages
  show the schedule (boot.css paints it before any session is known); `holdSiteTheme(true)` (the editor and its
  preview frame) drops it, so the editor and its draft only ever see the saved theme, and `ScheduleNotice` above the
  settings says which schedule visitors see until when (`useActiveSchedule()`). Open tabs ask `/mint/theme` again
  every 15 minutes while shown, when shown again after a minute or more, and a second after the run showing ends
  (again every 15 s while the server still shows a run this browser's clock says has ended: a fast clock)
  (`startTheme()`, `setSchedule()`; 304 while nothing moved; boot.css carries only the look, so a page that booted
  into a schedule asks once at start for its end); a change in the section refetches at once.
- 'Apply in this browser' (`localTheme.*`). The editor's top bar button stores `normalizeTheme(draft, saved)` in
  `nebula:local-theme`; `apply.ts` paints `paintedTheme(saved, local, choices, pick)`: the local theme stands in for
  the site theme in this browser only (auth pages included, `holdSiteTheme()` holds it too), users' picks still go
  over it. It is read with `parseLocalTheme()` (normalizeTheme, the security boundary) at startup, where it also
  skips the first visit guard, and from other tabs' `storage` events (removal included). The preview frame keeps
  painting drafts. `LocalThemeNotice` shows a card in the bottom right corner while one
  is active (below `sm` a one line pill, 'Local theme', with the full text as its title), with Stop
  (`clearLocalTheme()`); it never renders in the preview frame. It sits in `CornerNotices` (`global.appendComponent`),
  the corner's stack: z-80 keeps it under core's ActionBar and toasts, app.css lifts it over the bottom bar, and other
  notices join it through `InCorner` (a portal, for those that need core's AuthProvider, which `global` is outside of).
  The editor shows the same state with its own Stop.
  `siteTheme()` (local ?? saved with the active schedule) is what the account page's theme choice shows as the panel
  default.
- The editor's search (`elements/editor/SettingsSearch.tsx`, `lib/editorSearch.ts`) runs over `SETTINGS`, a
  hand kept index: each setting's section, its label key and the keys of its descriptions, headings and options
  (a key ending in `.` takes every key under it), searched in the current language and in English, with
  `SEARCH_ALIASES` (English: 'mobile' finds Phone, 'transparency' Block opacity; a word of 4+ letters takes the
  aliases of the keys it starts). A result
  opens the section and `revealLabel()` scrolls to the innermost element whose text is exactly the label and
  flashes it (`data-nebula-search-hit`, app.css), so the label must render as is; it retries for 2s for
  sections that fetch first; it then focuses the matching control (with `preventScroll`; the scroll is instant
  under reduced motion). A new editor field goes into `SETTINGS` too, with the theme fields it edits in its
  `fields` (tests/editorSearch.test.ts fails for a theme field no setting lists).
- The setup guide (`elements/editor/SetupGuide.tsx`, `lib/setup.ts`, `backend/src/setup.rs`, `tests/setup.test.ts`) is a
  mode of the editor's settings panel (`setup` in `ThemeEditor`, the step or null) in place of the section menu and the
  settings: look (`BuiltinPresetTiles`), layout (`LayoutPresetTiles`), logo (`PanelLogoField`, `LoginLogoFields`), save
  (`ChangeList`), all shared with the sections that own them. A choice only patches the draft, so the preview, undo, the
  draft guard, the phone panes and the 409 modal are the editor's own; a look goes over the style the draft had before
  the guide's first look (`lookStart()`, `setupLook()`), so trying a full style preset leaves nothing behind. The login
  page the logo step previews is `inert` until rendered (`AuthPreviewScope`), so its autofocused field can't take the
  keyboard out of the editor. The last step's Save is `doSave()` without the review (it lists the sections itself) and
  closes the guide once stored. Focus moves to each step's heading, whose name starts with 'Step n of 4'. Skipping,
  finishing or following a setting link leaves the normal editor with the draft as it is and sets core's synced user
  setting `nebula::setup_done`. It opens by itself only once the theme loaded and there is none, for an admin who may
  save it and has not done it, when no share or setting link opened the editor, nothing was started meanwhile and `GET
  .../setup` (`can_read`, `{ saved, first_version }`) says `saved: false`: no theme and no history, so a reset theme is
  not a first run. The theme PUT records the crate version in `first_version` with the first theme ever
  (`note_first_save()`); sites from before 2.5.2 never get one. More actions → Setup guide opens it any time, without
  the save permission too (Save is off with the usual reason).
- What's new (`lib/whatsNew.ts`, `elements/page/WhatsNewNotice.tsx`, `elements/editor/WhatsNewModal.tsx`,
  `tests/whatsNew.test.ts`). `WHATS_NEW` ships the entries, newest first; add one for a release with new options, with its
  `whatsNew.items.<id>` texts. An item names the theme field it opens; `settingFor()` (editorSearch.ts) finds the setting
  that edits it in `SETTINGS`. Settings that edit no field go by their label key, `setup` is the guide. The card
  (`pages.global.appendComponent`, inside core's AuthProvider, in the corner) shows in the admin area, not in the editor,
  core's windows or the preview frame, once per version to whoever may open the editor (`EDITOR_PERMISSIONS`):
  `whatsNewState()` compares core's synced user setting `nebula::whats_new` (the version seen, set by opening the list or
  dismissing) and only for an unseen version asks `GET .../setup` once; never on a site that never saved a theme or whose
  `first_version` is that version or newer, and a failed request shows nothing. The list is a lazy chunk, since it brings
  the settings index. Its links are `/admin/mint#mint-setting=<target>`: the editor opens the section, reveals the
  setting once the theme loaded and removes the hash like the share link's; an unknown target opens the editor normally.
  More actions → What's new opens the same list, whose links then stay inside the editor (`openTarget()`).
- The preview frame is the live panel. `LiveGuard` (`elements/page/LiveGuard.tsx`, a global component) confirms
  `guardLive()` calls while `inPreviewFrame()` (apply.ts: the editor's bridge has sent a draft): Mint's power buttons
  (Home and console banners, server card menus, bulk bar, group power) and the console's command buttons. Core's own
  controls (terminal input, the rail's power icons) are not guarded. Kill already confirms, so it is not asked twice.
- `pages.dashboard.home.enterContainerAll(...).addPropsInterceptor` replaces the servers list. The
  list route is hardcoded in the panel's router, so this props interceptor (it can replace `children`
  and `title`) is the only runtime way in. Its sort, grouping and status filter (`elements/dashboard/serverOrder.ts`,
  tested in `tests/serverOrder.test.ts`), the badges and the board take each server's status from one function,
  `serverPlace()` (`serverBoard.ts`): what the panel knows first (suspended; transferring, installing, restoring are
  Changing; a failed install or restore is Offline), then the node (in maintenance, unreachable, not heard from:
  Unknown, in no status filter and under Other when grouped by status), then the live state from core's
  `serverResourceUsage`. A node in maintenance may still answer: core's resources route does not look at the flag, so
  never read a power state for display without `serverPlace`. `listContext()` makes the orderings' context from it.
  The list reads that usage only when `needsUsage(sort, group, filter)` and passes it in as an
  argument (React Compiler), and subscribes the held servers' nodes itself (`subscribeToNode`) for the orderings and
  the status filter's counts. Each filter option shows a count ('Online (3)'): `statusCounts` over the servers the
  list holds, by the same status the filter uses (an unknown one is in none), through a `useShallow`
  user store selector so a stats tick re-renders only when a count moves. `filterCounts`: while the list holds every
  server (one API page, or every page fetched for an ordering) they are exact and 'All' is how many it holds; while it
  holds one page of several, 'All' is the API's total and the statuses count that page only, shown as lower bounds
  ('Online (3+)').
  Core's servers API has no sort parameter, so while an ordering is active and the list has 2 to 10 API pages
  (`FETCH_ALL_MAX_PAGES`) every page is fetched in parallel and paged in the browser (changing an ordering goes back
  to page 1); above that, or if the fetch fails, only the loaded page is ordered and `servers.pageOnly` says so.
  Row and card badges come from `StatusBadge.tsx` (an Unknown one has the reason as its tooltip, except on the detailed
  card, which writes it); an Unknown server shows no live values. `ServerRow` is a real `NavLink` on the name with an
  `after:absolute after:inset-0` overlay (as `ServerCard`), with the checkbox above it. `ServerCard`'s power menu
  copies core `ServerItem`'s permission (`control.*`) and state checks, including Kill (confirmed) while stopping.
  Stop and Restart from the servers pages (card menus, both bulk bars, group power) go through `usePowerUndo`
  (`elements/dashboard/powerUndo.ts`, `tests/powerUndo.test.ts`): the request waits `UNDO_DELAY_MS` (4 s) under core's
  progress toast (1.2.1's API: `addProgressToast`, `updateToast`, `dismissToast`, an action with an icon and name)
  counting down, whose Undo cancels it before anything is sent and whose close button sends it at once. Sending Start
  after a Stop would not undo it (players are already thrown off) and a Restart has no inverse, hence the delay.
  Start and Kill go straight out and take their servers out of a waiting request first (a request left empty ends
  without sending), and so does any action from Mint's `PowerButtons` on a server's own page (`releasePendingPower`);
  core's own power controls (the sidebar block, the rail) can't be hooked, so a waiting Stop still lands after those.
  An empty list (a group whose servers are all busy) skips the wait. The waiting list is module wide, so a request
  still goes out after its card or page unmounts; while one waits, `beforeunload` asks before the tab closes or
  reloads, which would drop it.
  Group headings are siblings of the rows (grid: `col-span-full`), so a row changing group moves, not
  remounts. Sort, group and view persist as `nebula:server-sort`, `nebula:server-group`, `nebula:server-view`.
  `serverListGroup` is the site's grouping until a user picks one: `parseGroup` answers null for nothing stored and
  'none' for a picked "No grouping", which wins (`resolveServerListGroup`; the editor's preview ignores storage).
  The board (`serverListView: 'board'`; `serverBoard.ts`, tested in `tests/serverBoard.test.ts`, `ServerBoard.tsx`) is
  the same rows, search, filter, sort, groups, selection and power in columns by status (`serverPlace()`, an Unknown
  card says why). `failedNodesOf` reads core's `failedResourceNodes` (panel 1.2.5+); before that an unreachable
  node reads as one that has not answered. The switch offers the board only while it is the theme's own view (`offeredViews`), so a stored 'board'
  falls back elsewhere, and grouping by status is not in its menu (a stored one counts as none). It opens once every
  node answered or failed, after 2 s at the latest (`STATES_WAIT_MS`; so does a list or grid that opens grouped or sorted by state), so servers do not all pass through Unknown
  first. Online, Changing and Offline always show; Suspended and Unknown from the first server in them on
  (`useSeenColumns`), so nothing reflows when one leaves. It is an ordering, so it fetches up to
  `FETCH_ALL_MAX_PAGES` pages and then shows them all on one page; above that it pages and `servers.board.pageOnly`
  says so. All cards of a board are flat siblings that CSS grid areas (`--cell`) put into the columns: one element per
  column would remount a card that moves and drop its focus and open menu. The columns stand side by side by a container
  query on the board's own width (it depends on the side menu) and stack below that, empty ones hidden.
  The toolbar is one shape in both views (the sort select and direction stay in the list too; the 'other users'
  switch is `ml-auto`), and the list's CPU and RAM cells put their bar under the value (RAM's track is 10.5rem).
  Both servers pages start with `ServersHeader` (title, subtitle, the All/Grouped switch on the right; core keeps the
  grouped page on `/` when the user's `useStartOnGroupedServers` says so, and the paths follow), so the switch sits in
  the same place on both.
- `pages.dashboard.home.enterContainerGrouped(...)` replaces the grouped servers page the same way with
  `GroupedServerList` (`pages/GroupedServerList.tsx`, `elements/dashboard/ServerGroupCard.tsx`): the user's server
  groups with each group's servers as Mint's `ServerCard`s in the theme's `serverCardStyle` grid. The data is
  core's, from the floor's paths: the groups in the user store (`getServerGroups`, order by `order`), the group's
  servers (`getServerGroupServers` under core's query key `[...servers.all(), group uuid]`), the group power actions
  (core skips busy servers), Remove from group (a `menuItems` entry in `ServerCard`'s menu, confirmed), the expanded
  state in core's `dashboard::server_groups_expanded` setting, and the drag and drop: core's `useServerGroupsDnd`
  with core's ids (groups by uuid in `SERVER_GROUPS_CONTAINER_ID`, cards by `serverDndId` in a list per group
  carrying `{ server }`), so cards move between groups and groups reorder by their grip. Core's empty state and
  error state elements are newer than 1.2.0, so those are Mint's. So are the create/rename, add servers and add to
  group modals (`elements/dashboard/ServerGroupModals.tsx`) and the bulk power bar on core's `ActionBar`
  (`BulkPowerBar.tsx`): copies of core's page modules, which panel main deleted or moved, built on core's `FormModal`,
  `ServerMultiSelect`, `ResourceSelectModal` and group APIs with core's strings.
- `pages.server.console.xterm` init, after open and unmount handlers (`lib/terminal.ts`) hand the
  theme's `monoFont`, `terminalCursor`, `terminalCursorBlink` and `terminalLineHeight` to xterm, which sizes its cell
  grid from its `fontFamily` and `lineHeight` options, not the CSS, and follow theme changes live. The font
  is only set once `document.fonts` has loaded it, because xterm measures its cells when the option changes;
  a font still loading leaves the grid sized for the fallback. Its colours are core's `getXtermTheme()`, reset
  on every scheme change; xterm 6 draws with DOM spans, so light mode fixes them in `buildCss` instead.
  `terminalColors` (in `USER_THEME_FIELDS`; `[]` is core's) is the terminal's 16 ANSI colours in xterm order (normal
  0-7, bright 8-15). `normalizeTheme` keeps `[]`, checks each of exactly 16 entries (an invalid one falls back to the
  fallback theme's colour there, else core's) and keeps the fallback for anything else. Core's dark xterm theme sets
  no ANSI colours, so `CORE_TERMINAL_COLORS` (theme.ts) is xterm 6's `DEFAULT_ANSI_COLORS`. xterm 6's DOM renderer
  paints palette colour N with the classes `xterm-fg-N`/`xterm-bg-N` (after the inverse swap, N+8 for bold) and
  `xterm-dim` at half opacity, from injected `.xterm-dom-renderer-owner-<n> .xterm-fg-N` rules. `terminalColorsCss`
  (css/console.ts, after the cursor) outranks those on `.xterm.nebula-terminal` without `!important`, so a shown
  cursor still wins. Backgrounds go in plain `html:root`; text colours go in the dark block as given and in the light
  block through `readable(c, light.text, light.surface)`, because light mode's terminal is transparent over the card.
  Core's palette emits nothing. The editor's Console section has 'Terminal colours' (`TerminalColorsField.tsx`):
  `TERMINAL_PALETTES` tiles (core's first, then one per preset, then `TERMINAL_SCHEMES`: Dracula, Nord, Gruvbox Dark,
  One Dark, Monokai, Tokyo Night, Catppuccin Mocha, Rosé Pine with their published ANSI colours, palettes only) patch
  the draft and show as selected while it has exactly their colours; below them 16 colour inputs in Normal and Bright
  groups, prefilled with core's palette while none are stored; editing one stores all 16.
  `pages.server.console.terminalHeaderRightComponents` (every panel since 1.2.1, no detection needed) gets
  `elements/console/DownloadLogButton.tsx` appended: it finds the terminal Mint attached inside its own card
  (`terminalIn`, so the console page, Home's live console and the popout each save theirs) and downloads its active
  buffer as `<server name>-<yyyy-mm-dd-hhmm>.log` (lib/terminalLog.ts: wrapped rows rejoined, trailing spaces and
  blank rows dropped; file system characters in the name become `-`). Always shown; it is not a theme option.
  Core hides the cursor: it writes `ESC[?25l` right after the after open handlers, strips `?25h`/`?25l` from the
  output and paints the cursor transparent. `terminalCursor: 'none'` (the default) touches none of that. Another
  shape sets `cursorStyle` and `cursorInactiveStyle` (so it shows without focus too) and, in a microtask after core's
  hide, writes `ESC[?47l ESC[?25h`: core's hide does not depend on the alternate screen, but xterm draws no cursor
  until it counts as initialised (a focus, a key press or a screen switch), and leaving the alternate screen while on
  the normal one switches nothing and only sets that flag. Going back to 'none' writes `ESC[?25l`. xterm's `reset()`
  (core's reconnect) keeps both. The colour is CSS (`terminalCursorCss`, scoped to `.nebula-terminal`, the class the
  after open handler adds to core's console terminals): an unblinking cursor with `!important`, since xterm paints its
  block that way, a blinking one with Mint's own keyframes, as xterm's animate the transparent colour. xterm only
  blinks a focused terminal; `cursorBlink` is off with `reduceMotion` or reduced motion, and the keyframes stop under
  `prefers-reduced-motion: reduce`.
- `mobileEditor` (`lib/mobileEditor.ts`, `elements/files/EditorKeys.tsx`). `elements.monacoEditor.addOnMountHandler`
  runs for every Monaco editor (file editor, tree pane, database console, logs; not diff editors): on a touch device
  whose editor node is under 768px wide it swaps in phone options (wrap, no minimap, folding, gutter extras or
  popups, font at least 16px so iOS doesn't zoom) and restores them when a layout change (rotation) or the option
  says so. Core's editor wrapper (`@monaco-editor/react` up to 1.2.6, core's own from 1.2.7) hands core's `options`
  prop (wordWrap, minimap, fontSize from the file manager's editor settings) to `updateOptions` again on re-renders,
  so the handler wraps that editor's `updateOptions` while the
  phone options are on: a repeated value keeps the phone value, a changed one is the user's and stands (fonts only
  from 16px up). The handler keeps a registry of mounted editors, most recently focused last. Its types come from
  core's registry (`ExtensionContext`), since 1.2.7 no longer ships `@monaco-editor/react`.
  `lib/monacoTheme.ts` (mount and diff mount handlers) defines 'mint-dark' and 'mint-light' (`inherit` from 'vs-dark'
  and 'vs': the painted theme's surface behind the text and gutter, faint line highlight, accent selection and
  cursor), redefined on every theme change. Core's wrapper ignores a page's `theme` prop and calls `setTheme('vs-dark'
  | 'vs')` ('light' up to 1.2.6) on mount and on each scheme change, so Mint wraps that Monaco's `editor.setTheme`
  once to swap those for Mint's; any other theme name passes through. Monaco's themes are global per Monaco.
  `pages.server.files.editorContainer.appendContentComponent(EditorKeys)` adds the key row to the file editor
  page, `lg:hidden!`, for editable editors of both engines: on 'monaco' it drives the registry's latest editor inside
  the same content div (Monaco commands), on 'pierre' (core's default on touch devices, not exposed to extensions) the
  contenteditable inside `diffs-container`'s shadow root (`execCommand` for typing and undo, keydown for Tab,
  `Selection.modify` for the cursor keys). Order: undo, redo, indent, outdent (and find on Monaco), then Home, the
  arrows and End, then the symbols. While the editor has focus (`hasTextFocus()` or the host's `:focus`, checked a
  frame after focusin/focusout) a Hide keyboard key is pinned at the right and blurs it. It is
  fixed above the on-screen keyboard (core's `useVisualViewportBottomInset`), else app.css puts it on the bottom
  edge (Mint's bottom bar steps aside while it shows); it reserves the strip it covers with Monaco's `padding.bottom` and
  `cursorSurroundingLines` (Pierre: the host's `padding-bottom`). Keys `preventDefault` pointer and mouse down so the
  editor keeps focus.
- `pages.auth.prependComponent(AuthScope)` (`elements/auth/AuthScope.tsx`) puts `nebula-auth` on html
  while any auth page is mounted; `buildCss` scopes `loginBackground` to it, and `loginBackgroundLight` to it under
  `[data-mantine-color-scheme="light"]` (empty: the first one in both schemes). `AppIcon.addRenderInterceptor`
  wraps core's logo in `AuthLogo`, which shows `loginLogo` instead only while that scope is active.
  Auth routes redirect signed in users, so `routes.addGlobalRoute` serves core's real `Login`, `Register` and
  `ForgotPassword` pages (lazy imported in index.ts) at the `AUTH_PREVIEWS` paths for the editor's preview page menu.
  Every auth page renders through core's hookable `AuthWrapper` (a scroller sized to the window below its
  top edge, the logo, the form in a `Card`, the copyright). `AuthWrapper.addRenderInterceptor` wraps it in
  `AuthLayout` (`elements/auth/AuthLayout.tsx`), which returns it untouched for the defaults and otherwise
  puts it in a column: `[&>div]:h-full!` sizes core's scroller to that column so a top bar fits above it,
  the form's `Card` is flattened by class (phones get `px-2` on top of core's 8px, the panel's 16px edges), and the
  banner (`loginBackground`, else `backgroundImage`, each under its own dim via `dimmedImage()`, else an accent
  gradient, whose light mode end is the highlight mixed 45% into white: light mode's highlight is darkened for text;
  `loginBackgroundLight` replaces any of them in light mode through `light:` and a CSS variable)
  sits beside it from `lg` up; the banner
  layouts cover the page, so there the dim only reaches the image through the banner. With `authLogoPosition: 'header'` the top bar renders
  its own `AppIcon` inside the `HeaderLogo` context and `AuthLogo` hides core's copy.
  `AuthWrapper.addPropsInterceptor(withAuthContent)` wraps the page's children: `authTitle` (an `h1`) and
  `authSubtitle`, then support links placed above the form, first; `authFooter` last, under the form. The texts are
  plain React text with `dir='auto'`, one line each (`normalizeTheme()` drops control characters, trims and cuts to
  `MAX_AUTH_TITLE`/`MAX_AUTH_TEXT` code points); each renders nothing while empty.
- Announcement call to action buttons. Core's `announcements` table has no room for them, so
  `backend/src/cta.rs` keeps a map `announcement uuid -> { title, url }` in the `announcement_ctas`
  setting. A user only ever receives buttons of announcements core shows them: the client GET
  `/api/client/extensions/dev.caloptreyx.mint/announcement-ctas` (any signed in user, since announcements only show
  in the signed in layout) returns those of `Announcement::all_by_active` (enabled, in their window, not scoped to a
  location, node, backup configuration or egg), and `/api/client/servers/{server}/extensions/dev.caloptreyx.mint/announcement-ctas`
  (`add_client_server_api_router`, so core's server access middleware runs, which is all core's server announcements
  route asks for) those of `all_by_active_server`. Both use core's query under core's cache key (60 s), so they follow
  exactly what core serves; `only_shown()` is the cargo tested filter. Admin side: `GET .../announcement-ctas/{announcement}`
  (`announcements.read`, the stored button whatever its announcement's state) and `PUT .../announcement-ctas`
  (`announcements.update`, same checks as `SAFE_URL`, URL up to 500 UTF-16 units on both sides); the PUT prunes
  buttons of deleted announcements by looking up only the stored uuids on the write pool. The admin
  side is a tab added with `pages.admin.announcements.view.subNavigation.addItemInterceptor`
  (`elements/announcements/AnnouncementCtaTab.tsx`). Users see announcements through core's
  `DismissibleAnnouncementAlert`, which is not hookable, but the `Alert` it renders is: `Alert.addPropsInterceptor`
  appends `AnnouncementCtaButton` to alerts with a string title and a markdown body, and that matches the
  alert back to its announcement (`lib/cta.ts` `matchAnnouncement()`: title, content and colour in the current
  language; two identical announcements get no button). Server scoped announcements live in the server store,
  which throws outside the server router, so a `ServerContentContainer` render interceptor provides them and the
  server's uuid through a context. An alert matching a global announcement takes its button from the global map, one
  matching a server scoped announcement from that server's map. `lib/ctaStore.ts` fetches each once per page load (a
  failed fetch is forgotten, so the next caller retries); only the global map is cached in localStorage and follows
  other tabs' `nebula:announcement-ctas` writes, server maps stay in memory. A save in the admin tab refetches the
  global map and drops the server maps instead of writing the button in. The admin tab is locked after a failed load
  (switch, inputs and Save disabled) until 'Try again' succeeds.
- Toasts, page transitions and page titles. Core's toast stack (`providers/ToastProvider.tsx`, the one
  `.fixed.z-999` element) has no hook, but the `Notification` it renders does: `Notification.addPropsInterceptor`
  exposes the Mantine colour as `data-nebula-tone` (green success, red error, yellow warning, teal info), and
  for `toastStyle: 'glassy'` `buildCss` restyles only notifications inside that stack. Mantine's colour bar
  (`::before`) becomes the icon tile with a data URI glyph per tone, white or `#111` per scheme, whichever reads
  better on the tile that scheme paints (a set status colour, else core's dark `-8` and Mantine's light `-6`
  shades; teal is fixed), and `::after` counts down core's 7.5s
  `toastTimeout` (not on progress toasts, not under reduced motion or `reduceMotion`).
  `global.prependComponent(PageTransition)` (`elements/page/PageTransition.tsx`) renders a hidden marker
  just before core's routes; on a pathname change (when `pageTransition` or `cardEntrance` is set and
  `reduceMotion` is off) it finds the content column after it (`#server-root`, `#dashboard-root` or
  `#admin-root`, the sidebar's sibling) and sets `data-nebula-page-enter` on the div core's `Container` holds
  the page in. `buildCss` animates that div's children, not an ancestor: a transform there would pin fixed
  pages (the editor) to the column while it runs. The attribute goes once no animation named `nebula-page*`
  is running and there is no fill mode, so nothing lingers for xterm's fit. The keyframes are static in
  `app.css` because the editor's option tiles play them too; `slide` comes in from the inline end
  (`--nebula-slide-dir` is -1 under `[dir="rtl"]`).
  `ServerContentContainer.addPropsInterceptor(hidePageTitle)` (`elements/page/PageTitles.tsx`) sets
  `hideTitleComponent` when `pageTitles` is off and puts the search box and `contentRight` buttons back in
  a right aligned row. Both read `currentTheme()` when they run, so the preview shows a change on its next
  navigation. Core's Files page hides the container title and draws its own heading beside its settings
  and view buttons, so `buildCss` hides just that heading (`[data-file-manager-page]`; while browsing a backup,
  panel 1.3.0+'s `BackupBrowseHeader` nests it one div deeper). Detail pages that show an item's name (a schedule,
  a database, the file editor) keep it.
- Animations (the editor's Animations section, `elements/editor/MotionFields.tsx`, `tests/motion.test.ts`):
  page transitions, `cardEntrance`, `hoverEffect`, `clickEffect`, `overlayMotion`, `animationSpeed` and
  `reduceMotion` (site wide, not in `USER_THEME_FIELDS`). `buildCss` builds every rule that moves through
  `motionOf(t)`: `ms()` scales a duration by `ANIMATION_SPEED_FACTORS` (0 with `reduceMotion`), `moving()` wraps
  rules in `prefers-reduced-motion: no-preference` (and drops them with `reduceMotion`), `still()` puts the reduced
  variant under `prefers-reduced-motion: reduce` (unconditional with `reduceMotion`). Panel 1.3.0's own animations
  switch (user setting `app::animations`, `html[data-animations='off']`) counts as reduced motion: `moving()` puts
  `:not([data-animations='off'])` after each `html:root` and `still()` repeats its rules with
  `[data-animations='off']` (so every rule passed in must start its selectors with `html:root`), the cursor blink
  stops and PageTransition marks nothing. Core 1.3.0 also fades each page in (`.page-enter`); while `pageTransition`
  or `cardEntrance` is set, or `reduceMotion`, `buildCss` stops it so a page animates once. Both are no-ops before
  1.3.0. Speeds other than normal set
  `--nebula-speed` on html, which `app.css`'s own transitions (the sidebar sections) multiply by. The glassy
  toast's countdown keeps 7500ms whatever the speed, since it shows core's real timeout.
  `cardEntrance` animates, on the same `data-nebula-page-enter` mark, the page's outermost cards (not cards
  inside cards) and every table body row, with `animation-delay` by `:nth-child` (`CARD_STAGGER_MS`, the
  `CARD_STAGGER_MAX`th and later share the last delay). Its fill mode is `backwards`, which only holds the
  first frame through the delay, so nothing is left once a card's animation ends. Delays only stagger
  siblings: cards in separate wrappers start together.
  `hoverEffect` targets core's hoverable cards (core's `Card hoverable` adds `cursor-pointer` and
  `transition-all!`; the servers list's cards and rows, core's server items), cards that are links, not the
  hoverable cards inside them, and buttons that are not subtle or transparent (the menu links), disabled or
  loading, inside `@media (hover:hover)`. 'lift' moves them up (a button only while not `:active`, so Mantine's
  press nudge stays) with a shadow, 'glow' rings them in the accent (a filled button in its own `--button-bg`,
  others in their text colour). Core's `transition-all!` is a layered `!important`, so on those cards only
  the duration is Mint's. Under reduced motion the shadow or glow changes at once and nothing moves.
  `overlayMotion` restyles `.mantine-Modal-content`, `.mantine-Drawer-content` and the Popover, Menu and
  Combobox dropdowns. Mantine's `Transition` writes its state inline (every Mantine transition has
  `opacity: 0` while closed or about to open) with an inline `transition`. 'pop' and 'slideUp' switch that
  transition off (`!important`) only while the element is not `[style*="opacity: 0;"]` and run a keyframes
  animation from mount (animations outrank inline styles while they run; a running transition would outrank
  the animation, hence switching it off). On close the inline state goes back to `opacity: 0`, the rule stops
  matching, and Mantine's own exit transition plays at Mantine's speed. 'none' and `reduceMotion` set
  `transition: none !important` on them and the modal and drawer backdrops (`reduceMotion` tooltips too), so
  they open and close at once; Mantine still unmounts a closed one after its duration, invisible meanwhile.
  'default' adds nothing. The editor's 'Default' tile plays `nebula-overlay-fade-down`, a copy of Mantine's
  modal entrance.
  The editor's tiles for these options play the same keyframes three times slower at the draft's speed, under
  `motion-safe`; the speed tiles play the chosen page transition (Fade up when none).
- Server cards and table style. `serverCardStyle` is read by the servers grid itself (`ServerCard.tsx`,
  its `GRID_CLASS` sets the grid's columns per style), so it adds no CSS. 'detailed' shows CPU, memory and disk as
  `UsageMeter`s (`role='meter'`, warning colour and icon from 80% of the limit, danger from 95%; without a limit the
  value alone, the bar's space kept so cards stay equally tall) and drops the values core still holds of a node that
  failed. The board has a narrow card of its own (`variant='board'`), whatever the card style. `tableStyle: 'cards'` restyles
  core's `Table` (`elements/Table.tsx`: a div with an inline border and fill around Mantine's
  `TableScrollContainer`) from `buildCss`: the wrapper goes transparent (`!important`, it is inline), the
  table switches to `border-collapse: separate` with row spacing, and each body row gets the card fill with
  the end cells rounding it. The fill sits on the row, not its cells, and without `!important`, so the
  fills core sets inline on a row (a selected file, a drop target) and the file manager's
  `.selection-area-preview` still win; Chrome clips a row's fill to its cells' radii. The file list's
  virtual padding rows (one empty cell) are excluded. The extension's own list view renders each
  `ServerRow` as a core `Card` instead, so it follows block opacity, glass and borders.
- Navigation extras, all off by default and rendering nothing then (site wide, not in `USER_THEME_FIELDS`).
  `skipLink` (`elements/page/SkipLink.tsx`, the first `global.prependComponent`): 'Skip to content', off screen until
  focused (app.css `.nebula-skip-link`), focuses the content root (`#server-root`/`#dashboard-root`/`#admin-root`, on
  auth pages the form) with a temporary `tabindex=-1` that goes on blur. `schemeToggle` (`elements/sidebar/SchemeToggle.tsx`,
  a Sidebar props interceptor) puts a button after the header's logo link (the node whose child is core's `AppIcon`):
  app.css sets it at the logo row's inline end, last in the dock bar, under the icon in the slim rail. It flips to the
  scheme not showing ('auto' resolved) with Mantine's `setColorScheme`, as core's theme menu (1.2.11+; 1.2.1 has none)
  does, so both share `mantine-color-scheme-value`; like core it clears 1.2.11's `theme_auto_scheme` flag
  (`clearAutoScheme()`, lib/themeVariant.ts, a synthetic `storage` event for core's store; never set on older panels,
  skipped in the preview frame). `menuSupportLinks` (`elements/sidebar/SupportNav.tsx`) lists `supportLinks` after
  'Arrange menu' in GroupedNav under a labelled `Sidebar.Divider`, each in core's link markup (a link around a subtle
  button) so menu styles and the rail apply, with a rail tooltip; the top bar gets a life ring menu in its `end`;
  the bottom bar none. Links off the panel open in a new tab (`noopener noreferrer`), root relative ones in place.
- Game icons (`lib/gameIcons.ts`, `elements/dashboard/GameIcon.tsx`, `tests/gameIcons.test.ts`). Every server
  emblem (the cards, the list rows, `HeroCard`'s egg pill) is a `GameIcon`: the egg's uploaded icon (`eggs[uuid].icon`)
  always wins, then the egg art where a card style used it, then `gameGlyph(egg name)` (an ordered table of
  case-insensitive patterns, specific before generic: apps, named games, the Minecraft proxies, Bedrock and modded
  servers, plain Minecraft-like servers, loose words like "survival" or "java" last) drawn as a FontAwesome icon
  (solid; Discord, Node, Python and Java from the brands set, a direct panel dependency since 1.2.1), else the
  server name's `initials()` on an accent tile (`--mantine-color-blue-filled`, `--mantine-primary-color-contrast`
  text), else the gamepad. The glyph families are plain names (`GAME_GLYPHS`) so the module stays testable; a new
  family gets its icon in `GameIcon`'s `GLYPH_ICONS` and a case in the test. Decorative (`aria-hidden`): the names
  are written beside it.

Core components are reused wherever possible: the console terminal, power controls, charts, stats hooks, modals and
the drag and drop kit. Every core import goes through `frontend/src/lib/core.ts`, a single re-export module, so the
paths Mint depends on are in one place and a core move is one edit; its two typed aliases (`ServerContentContainer`
as the hookable component it is, `ChartBlock` with `action`) only retype core's object. Every path must exist on the
1.2.1 floor, the newest release and panel main (check with `git show release-1.2.1:<path>` and `origin/main`); no
deprecated shim is used. Avoid core page modules (`@/pages/...`): main deleted `BulkActionBar` and the server group
modals, so Mint owns copies; only `AuthWrapper`, `AvatarContainer`, the console's `Console` and, lazy imported in
index.ts for the preview routes, `Login`, `Register` and `ForgotPassword` remain.
Core's `t()` keys are typed per panel, so a core string that main drops fails the typecheck there: move it into
`translations.ts` (main dropped `networkIn/Out`, `stats.offline`, the group delete/remove texts, and changed
`groupFull.description` to `{items}`). Core DOM anchors (ids, class combinations) have no type: `tests/coreAnchors.test.ts`
lists them with the Mint code relying on each and greps a panel checkout (`PANEL_SRC=<panel> node --test
tests/coreAnchors.test.ts`; the shared CI's checkout at `../panel` is found without it); add an entry for every new one.

## Constraints

- The panel's CSP allows fonts from `'self'` only, so fonts ship in `frontend/src/fonts` (OFL, licence
  text beside them). Do not link Google Fonts.
- Extension frontends may only import the panel's direct dependencies.
- Every user facing string goes through `translations.ts`; keys are type checked and throw at runtime
  if missing.
- Other languages live in `frontend/public/translations/<lang>/dev.caloptreyx.mint.json` (same keys as the
  English in `translations.ts`); add, rename or remove keys there too whenever the English keys change.
  `tests/translations.test.ts` fails, listing each language's missing and extra keys, until they match.
- Keep custom CSS minimal; use panel components and Tailwind utilities with Mantine variables.

## Verifying a change

`normalizeTheme()` and `buildCss()` have tests in `tests/theme.test.ts` (the Animations section's fields in
`tests/motion.test.ts`, the console page's in `tests/console.test.ts`), the announcement button checks
in `tests/cta.test.ts`, presets, user choices and history in `tests/library.test.ts`, the editor search in
`tests/editorSearch.test.ts`, the editor's sections over fields (changes, revert) in `tests/editorSections.test.ts`,
the editor's draft checks in `tests/editorDraft.test.ts`, the setup guide in `tests/setup.test.ts`, What's new in
`tests/whatsNew.test.ts`, the scheduled themes in `tests/schedule.test.ts`, the local theme in
`tests/localTheme.test.ts`, the side menu orders in `tests/navOrder.test.ts`, the contrast fixes in
`tests/contrast.test.ts`, the share codes in `tests/shareCode.test.ts`, the servers list
ordering and status filter counts in `tests/serverOrder.test.ts`, the board's columns and the usage levels in
`tests/serverBoard.test.ts`, the power undo in `tests/powerUndo.test.ts`, the
commands widget's snippets in `tests/quickCommands.test.ts`, the game icons in `tests/gameIcons.test.ts`, the browser bar
colour and the link preview readers in `tests/sharing.test.ts`, the route order fix in `tests/routeOrder.test.ts`, the side menu's node
logic and the top bar's fitting in `tests/nav.test.ts`, the sidebar folding in `tests/navLayout.test.ts`, apply.ts's
decisions in `tests/paint.test.ts`, the first-frame stylesheet in
`tests/boot.test.ts` and the language files' keys in `tests/translations.test.ts` (plain `node:test`, no
dependencies, kept outside `frontend/src` so the panel never compiles them). Run them with
`node --test "tests/*.test.ts"` (Node 24 strips the types; a bare `tests/` is not accepted as a path). Add a
case there whenever a theme field or a validation helper changes; a new theme field that users should get
from a picked preset also goes into `USER_THEME_FIELDS`. Tests can't import React, react-router or core
(nothing is installed beside the extension), so logic worth testing lives in modules that import none of them at
runtime (`import type` is fine): `lib/paint.ts` beside apply.ts, `navTree.ts` taking React and Sidebar as a kit.
`translations.ts` imports `shared`; tests/translations.test.ts stubs it with a `node:module` resolve hook.

`tests/cssSnapshot.test.ts` keeps the whole stylesheet `buildCss()` writes for the default theme, every built-in
preset and a few themes that move every option off its default, one declaration per line, in
`tests/cssSnapshot.test.ts.snapshot`. Any change to the CSS fails it until the snapshot is refreshed with
`node --test --test-update-snapshots tests/cssSnapshot.test.ts`; commit the refreshed file and read its diff like
code: it must show only what the change meant to alter. A new option that emits CSS gets a value in one of its
fixtures.

Everything else needs the panel: stage the extension into a panel checkout and run the real
toolchain; there is no standalone build. CI does this (`.github/workflows/check.yml` calls
`Caloptreyx/.github/.github/workflows/extension-check.yml`, shared by every extension repo): on a Blacksmith runner
it stages the extension into `calagopus/panel` and runs the node tests (coreAnchors included), `pnpm typecheck`, the
panel's lint and format check (`oxlint` and `oxfmt --check` from panel 1.2.10, which replaced Biome; the shared
workflow still runs `biome check` against older panels), `pnpm build` and `cargo test -p dev_caloptreyx_mint`. Every
push checks the newest `release-*` tag and the 1.2.1 floor (`lint: false`, `build-warnings: warn`: its Biome and
today's Rust disagree with the code, not Mint); a `canary` job against panel `main` runs weekly and on "Run workflow"
only, since a job calling a reusable workflow cannot be `continue-on-error`. Push and
read that run to verify a change; build by hand only when CI can't answer (a running panel, CI down), since
builds are kept off the development VM:

```
cp -r frontend/.  <panel>/frontend/extensions/dev_caloptreyx_mint/
cp -r backend/.   <panel>/backend-extensions/dev_caloptreyx_mint/
cp Metadata.toml  <panel>/backend-extensions/dev_caloptreyx_mint/
cd <panel>/frontend && pnpm typecheck && pnpm exec oxfmt extensions/dev_caloptreyx_mint && pnpm exec oxlint extensions/dev_caloptreyx_mint && pnpm build
cd <panel> && SQLX_OFFLINE=true cargo test -p dev_caloptreyx_mint
```

Sync any oxfmt changes back (oxlint's `--fix` is not always right: it once turned a string's `[...s]` spread into
`s`), then clean the panel checkout (remove the staged folders,
`frontend/public/translations/en`, and `git checkout -- Cargo.lock frontend/pnpm-lock.yaml`).

To run it: the backend extension must be registered with `panel-rs extensions resync` (it rewrites
`backend-extensions/internal-list`), then `pnpm build`, `touch shared/src/lib.rs`, `cargo build`,
restart. The frontend is embedded into the binary at compile time, so a `pnpm build` alone changes
nothing.

For a local install without panel-rs, `python3 scripts/package.py` packs `dist/dev_caloptreyx_mint.c7s.zip`:
directory entries first, then files, in sorted walk order, skipping `.git`, `node_modules`, `target`
and `dist` anywhere and `docs`, `tests`, `scripts`, `.github`, `README.md`, `.gitignore` at the root
(`AGENTS.md`, `LICENSE` and `migrations/` ship). Check it with `panel-rs extensions inspect`.

Pushing a `v*` tag runs `.github/workflows/release.yml`: the shared extension check (the same job as CI, but
pinned to the panel in its `panel-ref`, the newest one `check.yml` is known to pass on, so a panel release cannot
block a Mint release; raise it once a push's check passes on a newer panel), then a check that the tag is `v` +
`version` in `backend/Cargo.toml` (it fails otherwise, so bump that first), then it creates the GitHub release
`Mint Theme <version>` with generated notes if missing, and the org's `extension-release.yml` builds panel-rs on
Blacksmith, runs `panel-rs extensions export` on the tag and uploads the zip, also as `dev_s4way_nebula.c7s.zip`
(`gh release upload --clobber`). Last, it publishes `dev_caloptreyx_mint.c7s.zip` as a SourceXchange release of
product `vars.SOURCEXCHANGE_PRODUCT_ID` (secret `SOURCEXCHANGE_TOKEN`), named after the tag, `stable` or `beta` for
a prerelease, with the GitHub release notes as they are at that moment (the generated ones) as its changelog.
"Run workflow" on Release with a tag rebuilds an existing release's zips, and with "Also publish" ticked re-publishes
it to SourceXchange.

Installed panels see a release through `check_for_updates` (`backend/src/updates.rs`) once it is
published, not a draft or prerelease, and has the zip attached. Its changelog on **Admin → Updates** is the
`- ` bullet lines of every newer release's notes, so write the notes as bullets (the generated notes are
replaced by hand today).

## Gotchas found the hard way

- `inert` on `#root` would also freeze core's toasts (ToastProvider renders its `.fixed.z-999` stack as a direct child
  of `#root`), so a full screen overlay inerts `#root`'s other children instead (`useInertPanel`, ThemeEditor.tsx).
- `Progress` shows an hourglass and a label inside the bar by default and forces `size='xl'`; pass
  `hourglass={false} withLabel={false}` for a plain bar.
- `CopyOnClick` renders a `<button>`, which centres its text. Pass `className='text-left!'` in a grid.
- Calling `stopPropagation()` on a click around a checkbox also swallows React's synthetic change
  event. Let the click bubble and ignore it by target instead (`closest('[data-row-select]')`).
- `Children.toArray` does not flatten fragments, and the routers wrap menus in them; flatten yourself.
- A table header and its rows must share one grid definition (`ROW_GRID`) or the columns drift; hide
  columns with the same `COLUMN_CLASS` on both. Their widths are container queries on the list itself
  (`LIST_CLASS`, around the header and the rows): without that wrapper they stay at the phone's columns.
- The panel's `sm`/`md`/`lg`/`xl` (and `max-*`) are container queries on the page content beside the
  sidebar (`@container page`, see core's `breakpoints.css`), not the window, so the same class switches
  at a wider window when the sidebar is showing. Check layouts at real window sizes. Panel 1.2.1 has plain media
  queries and no `page` container (core names body one from 1.2.2), so app.css declares core's exact body rule for the
  bars' `@container page` grid; on 1.2.1 a window less than a classic scrollbar past 64rem still shows the bar
  (`lg:flex!`, a media query) without the grid.
- The panel builds with the React Compiler, which caches a component's calls by their arguments. A call that
  reads a module level store must take that store's `useSyncExternalStore` value as an argument, or the
  component keeps the first answer (see `activeEditorIn(scope, version)` in `lib/mobileEditor.ts`).
- Tailwind utilities live in a CSS layer and Mantine's styles do not, so Mantine wins over a plain
  utility on its own components (a card's `outline-2` computes to none). Add `!` (`outline-2!`).
- Core's `button:focus-visible{outline:none}` and Mantine's `button{font:inherit;text-transform:none}` are
  unlayered, so on a raw `<button>` (and core's `CopyOnClick`) focus outlines and type utilities need `!`
  (`focus-visible:outline-solid! focus-visible:outline-2!`, `text-xs! uppercase! font-semibold!`).
- RTL (core sets `dir=rtl` for Arabic): use logical properties (`*-inline-*`, Tailwind `ms/me/ps/pe/border-s/e`,
  `start-*`), `:dir(rtl)` for transforms and origins, and mirror horizontal keys and drag deltas.
- Core pins the desktop sidebar's `display`, `position` and width with Tailwind `!` utilities. A layered
  `!important` beats every unlayered one, whatever its specificity, so nothing in `buildCss` or app.css can
  change those; the rail and the hidden sidebar cap the size with `max-width`/`max-height` instead.
- An `@import` in app.css of a URL the panel serves (`/mint/boot.css`) fails `pnpm build` with ENOENT: vite's
  postcss-import looks for the file. A query string (`?first-frame`) makes vite leave the import for the browser.
