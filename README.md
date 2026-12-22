<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo-light.svg" alt="Mint Theme" width="420">
  </picture>
</h1>

A theme for [Calagopus Panel](https://calagopus.com) with dark and light palettes and a live, built-in theme editor.

[![Calagopus 1.2.1+](https://img.shields.io/badge/Calagopus-1.2.1%2B-3b6cde)](https://calagopus.com)
[![Latest release](https://img.shields.io/github/v/release/Caloptreyx/Mint-Theme?label=release)](https://github.com/Caloptreyx/Mint-Theme/releases/latest)
[![License: MIT](https://img.shields.io/github/license/Caloptreyx/Mint-Theme)](LICENSE)
[![Built with Claude Code](https://img.shields.io/badge/built%20with-Claude%20Code-D97757?logo=claude&logoColor=white)](https://claude.com/claude-code)

<img src="docs/cover.png" alt="Mint Theme for Calagopus Panel" width="100%">

</div>

## Features

- **Server list:** a table, cards or a board by status, with search, status filters, sorting, sections by location, node, game or status, game artwork, selectable servers, and bulk start/restart/stop actions with Undo. Seven card styles, one of them with live CPU, memory and disk bars against each server's limits, and several table styles.
- **Server home:** configurable banner, power controls, server information, image switcher, console preview, usage, network and card order. It can be disabled to keep the console as the first page.
- **Console:** configurable presets and layouts for the banner, stats, server info, usage rings, quick commands, connection details, charts and extension cards. The terminal supports glass or borderless styling, full-window mode, variable height, cursor styles, custom line height and its own 16-colour palette (one per preset, or your own). Charts support area/line styles, multiple heights and layouts.
- **Navigation:** five menu layouts (default, floating, pill, slim and horizontal) with the logo and search docked in the sidebar, header or top bar, a sidebar that folds to icons (button or hover) and has an adjustable width, four top bar styles, one-click layout presets users can also pick for themselves, collapsible sections, menu ordering per user, admin menu ordering, link styles, quick actions, server/user search and phone bottom navigation.
- **Mobile:** responsive server tables, an optional top bar with the menu, the page and the search, a phone menu with its own logo height, width, compact spacing and a header that can scroll away, and a phone-friendly Monaco editor with wrapping, a larger font, hidden minimap/popups and an extra keyboard toolbar.
- **Account and announcements:** user-uploaded profile banners and avatars, plus optional call-to-action buttons on announcements.
- **Login pages:** multiple card, banner and split layouts, custom logo/background and support links.
- **Appearance:** dark and light palettes, custom fonts, monospace code font, background images, artwork per game, browser icon, card/stat/table styles, glass effects, borders, radius and button styles, a compact density, and themes scheduled for dates or holidays. On panel 1.2.11 and newer, an admin switch lets users pick the panel's Pure Black dark variant.
- **Browser and link previews:** an optional browser bar colour (the panel's Theme colour, Mint's page background per light/dark mode, or the accent) for phone browsers and installed apps, and an editor preview of how links to the panel and the installed app look, read from the panel's own Metadata settings.
- **Email templates (opt-in):** the panel's emails in Mint's layout and your theme's colours, with their own palette, logo and footer and a live preview in the editor. Off until an admin turns on **Use Mint email templates**; turning it off restores the panel's stock templates.
- **Animations:** configurable page, card, row, hover, click, dialog and menu animations with speed controls and a global motion switch. Reduced-motion devices are respected.
- **Theme editor:** a short setup guide for new sites (look, layout, logo, save), live preview of the real panel in either mode, searchable settings, a What's new list after updates that opens each new option, presets, undo/redo, import/export, contrast warnings with one-click fixes, validation, resizable settings panel, home layout controls and unsaved-change protection.
- **Themes and permissions:** nine built-in presets (including high-contrast, light-first and monochrome looks), save up to 20 personal presets, choose built-in or saved presets on the account page, restore the last 10 saved themes, or apply a draft only in the current browser. Saving requires Settings update or Mint theme → Update permission.
- **Sharing:** copy any theme or preset as a share code or link, paste one into the editor, or pick a look from the [theme gallery](https://cala-extensions.caloptreyx.com/mint-themes/).
- **Languages:** English, Arabic, Chinese, Danish, French, German, Italian, Japanese, Latvian, Polish, Portuguese, Romanian, Russian, Slovak, Spanish, Swedish, Turkish and Vietnamese.

## Screenshots

![Server home](docs/server-home.png)

| Server list | Cards with live usage |
| --- | --- |
| ![Server list](docs/dashboard.png) | ![Cards with live CPU, memory and disk bars](docs/dashboard-grid.png) |

| Console with side columns | Theme editor |
| --- | --- |
| ![Console](docs/console.png) | ![Theme editor](docs/theme-editor.png) |

| Top bar with tabs, servers as a board | Phone |
| --- | --- |
| ![Horizontal layout with tabs over a board of servers by status](docs/top-bar.png) | <img src="docs/phone.png" alt="Server home on a phone with a top bar and a bottom bar" width="260"> |

## Demo

Try the demo at https://mintdemo.caloptreyx.com. It resets hourly and saving is disabled.

## Installation

> [!NOTE]
> Requires Calagopus Panel **1.2.1** or newer; tested up to **1.2.11**.

1. Download `dev_caloptreyx_mint.c7s.zip` from the [latest release](https://github.com/Caloptreyx/Mint-Theme/releases/latest).
2. In the panel, open **Admin → Extensions** and install the file.
3. Restart the panel.

The extension is **Mint Theme** (`dev.caloptreyx.mint`); new releases appear under **Admin → Updates**. What changed in each release is in [docs/CHANGELOG.md](docs/CHANGELOG.md).

> [!IMPORTANT]
> Upgrading from 1.2.1 or older requires removing the old `dev.s4way.nebula` extension, installing the new zip and rebuilding once. Saved themes and announcement buttons carry over.

## Usage

Open **Admin → Theme Editor** to preview changes and save them for all users, including the login page. To add an announcement button, open **Admin → Announcements**, select an announcement and use its **Call to Action** tab.

Mint changes the panel at runtime and does not override core files; disabling it restores the stock panel.

## Support and contributing

For help or feature requests, join the [Caloptreyx Discord](https://discord.gg/4qjMWU7S8x). See [AGENTS.md](AGENTS.md) for build, integration and testing guidance.

## License

Code is [MIT](LICENSE). Bundled fonts (Exo 2, Montserrat, Outfit, Plus Jakarta Sans, Space Grotesk, JetBrains Mono and Fira Code) use the SIL Open Font License 1.1; their licence texts are in [`frontend/src/fonts`](frontend/src/fonts).
