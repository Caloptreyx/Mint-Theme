# Changelog

What changed in each Mint Theme release, newest first. Upgrading is always: replace the extension archive and
restart the panel. Older releases: [GitHub releases](https://github.com/Caloptreyx/Mint-Theme/releases).

## 2.5.4 (2027-01-01)

Calagopus panel 1.3.0 adds three core emails. Mint's email layout now covers them too; on 1.2.x nothing changes:

- **Account deleted, invited to team, removed from team**: the three templates panel 1.3.0 adds get Mint's table layout when
  Mint's email templates are on, with the same colours, logo and footer as the other ten. The invite's button opens the
  team's invites page (`teams_link`).
- **Preview and names**: the Theme Editor's email preview lists all three, and their names are translated in all 17
  languages.
- **Older panels**: on 1.2.x (the 1.2.1 floor included) the panel has no such templates; Mint lists and manages only the
  ten it knows and leaves the rest alone.

## 2.5.3 (2027-01-01)

Compatibility with Calagopus panel 1.3.0. Mint still runs on 1.2.x, the 1.2.1 floor included:

- **Panel 1.3.0**: Mint builds and runs on 1.3.0. The "Show other users' servers" switch and the default servers tab
  read their settings through the theme's own hooks, since core moved or renamed them; the switch takes its label from
  the translation both 1.2.1 and 1.3.0 ship.
- **Show other users' servers**: the switch on the servers page reads the new `server_select::show_others` setting (the
  one 1.3.0's server pickers use). On 1.2.x it saves under that key too and still works on the page.
- **Default servers tab**: the stored setting can be the old on/off value or 1.3.0's three choices; **Grouped** starts
  on the grouped tab as before.

## 2.5.2 (2026-12-22)

New options, each off by default. A saved theme keeps its settings; what looks different after the upgrade is under
Changed and Fixed:

- **Setup guide**: on a site that has never saved a Mint theme, the theme editor opens with a short guide: pick a look,
  a layout and a logo, then save. Every step has the live preview and can be skipped, and nothing is saved until you
  press Save. Open it again any time from the editor's **More actions** menu.
- **What's new**: after an update, admins who can open the theme editor see a small card in the admin area once per
  version, with a list of the new options; each opens its setting in the editor. This one covers 2.5.1 and 2.5.2. New
  sites get the setup guide instead. The list is also in the editor's **More actions** menu.
- **Board** (Pages → Servers list): the servers in columns by status: Online, Changing (starting, stopping, installing,
  restoring, transferring), Offline, Suspended and Unknown, which says why (node unreachable, in maintenance, or not
  reported yet). Cards move as their servers change. Search, the status filter, grouping, selection, bulk power and the
  Undo on Stop and Restart work as in the other views. On phones the columns stack.
- **Detailed cards** (Pages → Servers list): large cards with live CPU, memory and disk bars against the server's limits,
  uptime, address, node and location. Bars change colour near the limit and say so.
- **Sections by node** and a **Default grouping** (Pages → Servers list): the servers page can be grouped by node as well
  as by location, game and status, and the site can pick the grouping people start with. Their own pick still wins.
- **Sidebar width** (Navigation → Sidebar & dock): 208 to 384 px for the layouts with a full sidebar, also while a folding
  one is open. **Panel size** (256 px) is the default.
- **Top bar on phones** (Navigation → Sidebar & dock): one bar along the top with the menu button, the page and the server
  you are on, and the search, in place of the panel's floating menu button. With a bottom bar the logo takes the menu
  button's place.

Changed:

- **One row** top bar: more links fit on server pages before they go into **More**. The search is an icon that opens the
  same search, and the server block and the account take less room.

Fixed:

- Keyboard focus is visible on copyable addresses, the chart legend, Compact cards and the bottom bar, and stays clear
  of the bars along the top and bottom.
- Touch screens: small controls Mint draws (addresses, the console's buttons, the theme editor's lists and switches,
  section headings, menu entries) are at least 44 px to the touch.
- The servers table keeps its Name column at 1024 px: columns now go by the table's own width, not the window's.
- Long menu names end in an ellipsis instead of being cut, and the **More** menu scrolls when it is longer than the
  window.
- The bulk power bar no longer covers the last servers on the page.
- Every view of the servers page gives a server the same status. While its node is in maintenance or does not answer it
  is **Unknown**, with the reason, instead of the last state the node reported; a server being transferred says so, and
  a failed install or backup restore counts as offline.
- A wide banner logo no longer runs into the **Light and dark** button.
- The search bar's results are no longer cut off in the bars along the top.
- Opening a server that does not exist no longer breaks the menu.
- Pages move less while they load: the top bar keeps its height until a server's links are there, the console banner's
  values keep their place as they change, and a servers list ordered or grouped by state waits for the nodes' first
  answer.
- The theme editor's note about a changed Metadata colour shows at once, not after a restart.
- The **Rail & dock** layout tile drew its dots outside the rail.
- Chinese: the strings still written in Simplified characters now use Traditional ones, like the rest and the panel.

## 2.5.1 (2026-12-20)

New logo and phone menu options, most under **Theme Editor → Navigation → Sidebar & dock**; each is off by default,
so saved themes look the same:

- **Phone menu logo height**: sets the logo's height in the menu that slides in on phones and tablets (up to 160 px;
  **Panel size** keeps the panel's own). The logo keeps its proportions and never gets wider than the menu, so a large
  banner logo no longer takes most of the screen and the links get room to scroll.
- **Phone menu width**: **Wide** or **Narrow** keep the page in view beside the menu instead of covering the whole
  screen.
- **Phone menu spacing**: **Compact** fits more links: 36 px link rows instead of 44 px and less padding around the
  logo, the search, the server block and the account card.
- **Phone menu header**: **Scrolls with the links** lets the logo, the search and the server block scroll away with
  the links instead of staying on top; the account stays at the bottom. **Fixed** (the default) keeps the panel's
  behaviour.
- **Logo height** (same section): the logo's height in the desktop sidebar, the bar across the top (up to 64 px) and
  the slim rail (up to 48 px), aspect kept. The phone menu follows it unless its own height is set (its slider now
  shows **Same as desktop** at zero).
- **Light mode logos**: a **Light mode logo URL** for the sign-in pages (Pages → Login page) and a **Light palette
  logo URL** for emails (Pages → Emails), each used while the page or the email palette is light. The sidebar and the
  phone menu already use the panel's own light mode icon and banner (Admin → Settings → Application).
- **Hide repeated details** (Pages → Server home): the header card already shows the status and the address, so
  Information leaves out its address and status rows and Network its address and node rows.
- **Density** (Interface → Behaviour): **Compact** tightens the whole panel on desktop: shorter table rows, 30 px
  buttons and inputs, smaller card padding and page edges. Text sizes stay; touch screens keep their 44 px targets.
- **Layout presets** (Navigation → Layout presets): one click sets the menu layout, dock, sidebar folding, top bar,
  phone navigation, search, density and the server pages together: Classic sidebar, Top bar, Console first, Compact
  admin, Rail & dock. Colours and fonts stay; Undo in the toast puts the draft back.
- **Users choose their own layout**: two switches under the layout presets let users pick a preset's navigation and/or
  the density for themselves on their account page. Off by default.
- **Fold the sidebar** (Sidebar & dock, default and floating layouts): **Fold button** folds it to an icon rail with a
  button remembered per browser; **On hover** rests as the rail and opens over the page on hover or keyboard focus.
- **Top bar style** (horizontal layout): **One row** (logo, search, links and account in one bar), **Floating** (an
  inset rounded bar) and **Tabs** (links as tabs with an accent underline), besides the two-row bar from before. Links
  that do not fit still go into **More**.
- **Scheduled themes** (Look → Scheduled themes): show a built-in preset, a custom preset or a saved theme for a date
  range, once or every year (holidays), by the server's clock, then switch back. The look is laid over the saved theme
  for every visitor and the sign-in pages from the first frame; users' own picks still go over it.
- **Browser bar colour in the panel settings** (Look → Browser & sharing, opt-in): with **Also save it in the panel
  settings** on, Mint writes the browser bar colour into the panel's Metadata settings (theme colour, and the installed
  app's background colour on panels that have it), so the first frame, link previews and the installed app match, and
  puts the panel's own colours back when it is turned off. Turning it on or off needs the `settings.update`
  permission. It is one colour for every scheme (the dark one).

Fixed:

- With the **Light and dark** button on, the phone menu showed it under the menu's close button; it now sits just
  before it.
- On panel 1.2.1 the bars across the content (pill and horizontal layouts, a dock moved out of the sidebar) were
  never laid out beside the menu, because 1.2.1 has no page container; Mint now declares the same one newer panels do.
- The top bar's **More** menu no longer leaves a divider at the end of the row, keeps section names when collapsible
  sections are off, and drops sections with no links the user may open.

## 2.5.0 (2026-12-01)

2.4.11 was never released on its own; its fixes ship here, after the new features.

New (every new look option is off by default, so saved themes look the same):

- Server Home: a **More stats** card shows other extensions' stat cards and blocks. It is added to saved layouts and
  shows nothing until an extension fills it.
- Servers without an uploaded egg icon get a game glyph picked from the egg name, else their initials on an accent
  tile (on by default; an uploaded icon always wins).
- Console: the **commands** widget also lists your own command snippets for the server's game; eight named terminal
  palettes (Dracula, Nord, Gruvbox Dark, One Dark, Monokai, Tokyo Night, Catppuccin Mocha, Rosé Pine); **Window** and
  **CRT** terminal frames; a **Download log** button in the terminal header.
- Servers list: **Stop** and **Restart** wait 4 seconds with **Undo** before anything is sent; the status filter
  shows counts.
- Theme editor: a dot marks each section with unsaved changes, each section has **Revert**, saving changes in
  several sections shows a review first, and holding the compare button shows the saved theme in the preview.
- Look options: **Page tabs** style (pills, segmented, underline), **Content width** (narrow, medium, wide), a **Skip
  to content** link, **Support links in the menu**, and a **Light and dark** button in the navigation.
- Login page: a heading, subheading and footer line, a separate light-mode background image, and previews of the
  registration and forgot-password pages.
- **Browser & sharing** (Theme editor → Look): a **Browser bar colour** for phone browsers and installed apps (the
  panel's Theme colour by default, or Mint's page background per light/dark mode, or the accent), a preview of how
  links to the panel look in chat apps and social sites and of the installed app's splash screen, read from the
  panel's Metadata settings with a link to edit them there. Mint keeps no copy of those settings.

Fixes from the 2.4.11 review:

- Ready for the next panel release: Mint ships its own servers list bulk power bar and server group dialogs, and its
  own copies of the core strings panel `main` removed. Still works from panel 1.2.1; CI checks the 1.2.1 floor and,
  weekly, panel `main`.
- No wrong-colour flash on reload: the first frame uses the saved theme's colours and background image, from
  `/mint/boot.css`.
- The default look is the Mint preset (`#2fbf8f` on `#101a1b`); saved themes keep their colours.
- Visible colour changes: an empty **Text on accent** now gives dark text where white would be hard to read on the
  accent; light mode status text, off switches, placeholders, input borders and the focus ring meet WCAG AA; default
  *Tinted* buttons are fuller with an accent border. Contrast warnings check every painted pair, and Fix tries the
  palette's own colours first.
- Theme editor: previews your own servers, traps focus and returns to the page it was opened from, loads only when
  opened, starts the phone preview on Mobile; presets keep the navigation layout unless **Include navigation layout**
  is ticked (with Undo); offering a preset to users moved into its menu; font and button style tiles; a **Live panel**
  badge, with power buttons and commands asking first in the preview.
- Phones and touch: console first on Home (**Live cards first on phones**), compact console banner, 16 px command
  input, 44 px touch targets, scroll cues on tables and long menus, a **More** menu for the horizontal layout, bottom
  bar fixes.
- Server pages: power buttons shown once, one banner layout on Home and Console, the file editor follows the theme,
  console charts start from recent history (1.2.9+), other extensions' console indicators (1.3.0+).
- Accessibility: focus rings on raw buttons, reduced motion in dialogs and menus, named colour pickers and preset
  actions, right-to-left layouts.
- Admin → Updates backs off for 2 minutes after a failed GitHub check; translations in all 17 languages.
- With a **Browser tab icon** set, the home screen icon the panel's Metadata settings give (panel 1.2.11+) is no longer
  replaced.
- Light mode: outline buttons (the panel's **Autofill**, **Cancel** and the like) use the readable accent ink, not the
  raw accent.

## 2.4.10 (2026-11-25)

- Mint's email templates are opt-in (off by default). 2.4.9 switched every panel email to Mint's layout on install;
  now Mint writes its templates only when **Use Mint email templates** is on under **Theme Editor → Pages → Emails**,
  and turning it off puts the panel's stock templates back. Switching it needs the **Email templates: update**
  permission. The email preview, palette, logo and footer settings work while it is off.
- On the first start of 2.4.10 the setting is off: every email template whose HTML is exactly a layout Mint shipped
  goes back to the panel's stock template. Templates edited by hand are never touched. Subjects, enabled toggles and
  wording variables are kept.
- While the setting is on, templates with your own HTML keep it; only **Use Mint layout** (which asks first and turns
  the setting on) replaces them.
- The `mint_email_*` colour variables sync from the theme only while Mint's templates are on.
- Translations for the new strings in all 17 languages.

If you liked 2.4.9's emails, turn on **Use Mint email templates** after upgrading. Turn it off before you disable or
remove Mint, or the panel keeps sending Mint's layout without Mint's colours.

## 2.4.9 (2026-11-25)

- Email templates: Mint styles the panel's emails in the admin's theme colours.
- Requires panel 1.2.1 or newer.

## 2.4.8 (2026-11-25)

- **Allow Pure Black** (off by default) under **Theme Editor → Pages → Behaviour**: lets users pick panel 1.2.11's
  Pure Black dark variant in the sidebar theme menu. When on, Pure Black uses Mint's own cards, borders and
  translucency; when off, a chosen Pure Black is cleared. No effect before panel 1.2.11.
- Translations for the new switch in all 17 languages.

## 2.4.7 (2026-11-25)

- One **Servers list layout** picker under **Pages → Servers list** with seven options (Table, Default, Banner, Flat,
  Linear, Minimal, Compact); the editor's preview shows what users see by default, and users' own toggles are kept.
- The editor's first server fetch no longer takes over section navigation, and Mint's server list no longer fights
  the panel's hidden list over the URL's query parameters.
- Panel 1.2.11: its Pure Black variant can no longer override Mint's dark palette, and sidebar icons match 1.2.11's
  icon markup.
- Server list parity with the panel: the server group limit, **Add to group** on rows and cards, a badge on servers
  you don't own, and `S`+click selection.
- Translations complete in all 17 languages.

## 2.4.6 (2026-11-24)

- The editor's desktop preview renders at a real desktop width scaled to fit, with a zoom indicator and toggles to
  hide the sections menu or widen the preview.
- Presets panel: the matching preset shows as Active, Apply buttons on hover and focus, built-ins labelled Colours or
  Full style, mini preview chips, Emerald and Mint told apart, and clearer counts of presets offered to users.
- "Apply in this browser" is now "Preview in browser", in the overflow menu while nothing is unsaved.
- Server home and phone polish: a readable Restart button, clearly dimmed disabled power buttons, a softer hero card
  tint, and room above the bottom bar on phone pages.

## 2.4.5 (2026-11-23)

- Works with panel 1.2.11 (the frontend no longer built on it).
- A menu link whose icon isn't a FontAwesome icon shows the default link icon in the bottom bar and the menu arranger.

## 2.4.4 (2026-11-22)

- No stock colour flash on refresh: Mint paints its colours and light or dark scheme as soon as it loads, so the
  loading screen no longer shows the panel's default grey, blue spinner or a white strip. A stale cached palette
  corrects itself before the page mounts.

## 2.4.3 (2026-11-22)

- Extension and egg library cards no longer jump on hover: the panel's hover preview grows upward at the card's
  width, so the buttons stay under the pointer. It stays solid with translucent blocks.

## 2.4.2 (2026-11-22)

- Slim layout: the sidebar's server block is readable again (initials tile with a status dot, power buttons that fit
  the rail, the server name in a tooltip), and the account avatar lines up with the rail icons.
- Frozen accounts can't change their profile banner; its buttons are disabled.

## 2.4.1 (2026-11-20)

- Console charts show the resource history button again on panel 1.2.9 and newer.

## 2.4.0 (2026-11-20)

- Terminal colours: the console's 16 colours can be themed. Every preset brings a palette, or edit them under
  **Console → Terminal colours**; light mode keeps them readable.
- Three new presets: Contrast, Daylight (for light mode) and Mono. They also set fonts, button and menu styles,
  card styles and animations.
- Applying a colour preset also resets muted text, faint text, line and light mode colours.
- Contrast warnings get a one-click fix each and a Fix all button, changing the colour just enough to meet WCAG.
- Share codes: copy the draft or any preset as a code or link, paste one under **More actions → Paste share code**;
  a share link opens the editor.
- A [theme gallery](https://cala-extensions.caloptreyx.com/mint-themes/) with ready-made share codes.
- Translations for the new options in all 17 languages.
