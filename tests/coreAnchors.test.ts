// Core DOM anchors (ids, class combinations, attributes) and runtime strings Mint's CSS and code rely on, checked
// against a panel checkout: a core rename breaks no build, it only restyles nothing. Runs against the checkout
// `PANEL_SRC` points at (the panel's root), else against `../panel` beside this repo when it exists (the shared
// CI's layout); skipped otherwise. Run with `PANEL_SRC=<panel> node --test tests/coreAnchors.test.ts`.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

interface Anchor {
  /** What core renders, as Mint's selector or code expects it. */
  pattern: RegExp;
  /** File or directory (searched recursively) relative to the panel's root. */
  in: string;
  /** The first panel version with it; older panels skip the check. */
  since?: string;
  /** The Mint code that relies on it. */
  uses: string;
}

const SRC = 'frontend/src';
const ANCHORS: Anchor[] = [
  // the side menu and the routers' content columns
  { pattern: /id='sidebar-desktop'/, in: `${SRC}/elements/navigation/Sidebar.tsx`, uses: 'app.css, css/nav.ts' },
  {
    pattern: /className='[^']*\bsticky![^']*\bw-64![^']*'\s*p='sm'\s*id='sidebar-desktop'/,
    in: `${SRC}/elements/navigation/Sidebar.tsx`,
    uses: "css/nav.ts (sidebarCollapse: the open card's 16rem, which its margin gives back, and its z-index)",
  },
  {
    pattern: /body\s*\{[^}]*container-type: inline-size;\s*container-name: page;/,
    in: `${SRC}/app.css`,
    since: '1.2.2',
    uses: "app.css (the same declaration for the 1.2.1 floor's bar grid)",
  },
  { pattern: /id='sidebar-content'/, in: `${SRC}/elements/navigation/Sidebar.tsx`, uses: 'app.css, css/nav.ts' },
  {
    pattern: /<div className='shrink-0'>\{header\}<\/div>/,
    in: `${SRC}/elements/navigation/Sidebar.tsx`,
    uses: 'css/nav.ts (#sidebar-content > .shrink-0:first-child)',
  },
  {
    pattern: /className='[^']*\boverflow-y-auto\b[^']*'>\{children\}/,
    in: `${SRC}/elements/navigation/Sidebar.tsx`,
    uses: 'app.css, css/nav.ts (#sidebar-content > .overflow-y-auto)',
  },
  { pattern: /id='sidebar-account-card'/, in: `${SRC}/elements/navigation/Sidebar.tsx`, uses: 'app.css, css/nav.ts' },
  {
    pattern: /className='lg:hidden -mt-12\b/,
    in: `${SRC}/elements/navigation/Sidebar.tsx`,
    since: '1.2.4',
    uses: "app.css (core's mobile page title beside the bottom bar)",
  },
  {
    pattern: /<Card\s[^>]*'[^']*\blg:hidden!/,
    in: `${SRC}/elements/navigation/Sidebar.tsx`,
    uses: "BottomNav.tsx, app.css (core's phone menu button, first after the phone bars' markers)",
  },
  {
    pattern: /\bpageHeader: PageHeader \| null;/,
    in: `${SRC}/stores/slices/relativePage`,
    since: '1.2.4',
    uses: "MobileTopBar.tsx (the page's title)",
  },
  {
    pattern: /\{indicator\}<\/span>\s*<span\b[^>]*>\{label\}<\/span>\s*\{uptime && /,
    in: `${SRC}/elements/ServerStatusIndicator.tsx`,
    uses: "app.css (the one-row top bar's server block: the uptime is the state row's third child)",
  },
  {
    pattern: /'flex items-center justify-center py-6'/,
    in: `${SRC}/elements/feedback/Spinner.tsx`,
    uses: "app.css (Spinner.Centered in the top bar's menu while the links load)",
  },
  { pattern: /id='server-root'/, in: `${SRC}/routers/ServerRouter.tsx`, uses: 'app.css, PageTransition.tsx' },
  { pattern: /id='dashboard-root'/, in: `${SRC}/routers/DashboardRouter.tsx`, uses: 'app.css, PageTransition.tsx' },
  { pattern: /id='admin-root'/, in: `${SRC}/routers/AdminRouter.tsx`, uses: 'app.css, PageTransition.tsx' },
  {
    pattern: /'px-4 lg:px-6 mb-4 lg:mt-6 mt-2'/,
    in: `${SRC}/elements/containers`,
    uses: "css/density.ts (the content containers' edges and top margin, .px-4.lg\\:px-6.lg\\:mt-6)",
  },
  {
    pattern: /isNormal\s*\?\s*'flex flex-col justify-between min-w-full h-full'/,
    in: `${SRC}/elements/layout/Container.tsx`,
    uses: 'css/page.ts (contentWidth: the content root > .min-w-full)',
  },
  {
    pattern: /<NavLink to='\/' className='w-full'>\s*<AppIcon \/>/,
    in: `${SRC}/routers/DashboardRouter.tsx`,
    uses: "SchemeToggle.tsx (after the header's logo link), app.css (a:has(+ .nebula-scheme-toggle))",
  },
  // the logo heights and the phone menu (logoHeight, mobileLogoHeight, mobileMenuWidth, mobileMenuDensity, mobileMenuHeader)
  {
    pattern: /<Drawer\b[\s\S]*?<div id='sidebar-content'/,
    in: `${SRC}/elements/navigation/Sidebar.tsx`,
    uses: 'css/nav.ts (the phone menu: .mantine-Drawer-content:has(#sidebar-content))',
  },
  {
    pattern: /classNames\('w-full mt-1 select-none', className\)}>\s*<img\b/,
    in: `${SRC}/elements/AppIcon.tsx`,
    uses: 'css/nav.ts (logoHeight, mobileLogoHeight: the banner, a > div.select-none:has(> img))',
  },
  {
    pattern: /'h-16 w-full flex flex-row items-center justify-between mt-1 select-none'[\s\S]*?<h1\b/,
    in: `${SRC}/elements/AppIcon.tsx`,
    uses: "css/nav.ts (logoHeight, mobileLogoHeight: the icon beside the panel's name, :has(> h1) > img)",
  },
  {
    pattern: /<QuickActionsTrigger \/>\s*<div className='mt-2' \/>/,
    in: `${SRC}/routers/DashboardRouter.tsx`,
    uses: "css/nav.ts (mobileMenuDensity: the header's spacer, > * > .mt-2:empty)",
  },
  {
    pattern: /<CloseButton size='xl' className='absolute! right-4 z-10'/,
    in: `${SRC}/elements/navigation/Sidebar.tsx`,
    uses: "app.css (the light/dark button moves before the drawer's close button)",
  },
  {
    pattern: /\{footer && <div className='shrink-0 pt-2'>\{footer\}<\/div>\}/,
    in: `${SRC}/elements/navigation/Sidebar.tsx`,
    uses: "css/nav.ts (mobileMenuDensity: the footer's gap; mobileMenuHeader: the sticky footer)",
  },
  {
    pattern: /<NavLink[^>]*>\s*<Tabs\.Tab\b/,
    in: `${SRC}/elements/navigation/SubNavigation.tsx`,
    uses: 'css/page.ts (tabStyle: .mantine-Tabs-list:has(> a > .mantine-Tabs-tab))',
  },
  // cards, charts, stat cards and tables
  { pattern: /id='title-card-header'/, in: `${SRC}/elements/data-display/TitleCard.tsx`, uses: 'css/blocks.ts (boxStyle)' },
  {
    pattern: /<div className=\{classNames\('p-4 h-full', wrapperClassName\)\}>/,
    in: `${SRC}/elements/data-display/TitleCard.tsx`,
    uses: "css/density.ts (TitleCard's body, #title-card-header + div[class='p-4 h-full'])",
  },
  {
    pattern: /verticalSpacing=\{verticalSpacing\}/,
    in: `${SRC}/elements/data-display/Table.tsx`,
    uses: "css/density.ts (Mantine's inline --table-vertical-spacing on core's Table)",
  },
  {
    pattern: /className='@container border-b [^']*'>\s*<div[^>]*>\s*<h3\b/,
    in: `${SRC}/elements/charts/ChartBlock.tsx`,
    uses: 'css/blocks.ts (boxStyle on chart headers)',
  },
  {
    pattern: /<div className='flex flex-row items-center'>\s*\{icon && \(\s*<ThemeIcon\b/,
    in: `${SRC}/elements/data-display/StatCard.tsx`,
    uses: 'css/blocks.ts (statStyle)',
  },
  {
    pattern: /<MantineTable\.ScrollContainer\b/,
    in: `${SRC}/elements/data-display/Table.tsx`,
    uses: 'css/blocks.ts (tableStyle)',
  },
  {
    pattern: /hoverable && 'transition-all! [^']*cursor-pointer/,
    in: `${SRC}/elements/data-display/Card.tsx`,
    uses: 'css/motion.ts (hoverEffect)',
  },
  {
    pattern: /'absolute top-1\/2 z-20\b/,
    in: `${SRC}/elements/data-display/PreviewCard.tsx`,
    since: '1.2.8',
    uses: "app.css (PreviewCard's hover copy)",
  },
  {
    pattern: /'h-full order-60\b|\bavatar: 60\b/,
    in: SRC,
    uses: "app.css (the account grid's avatar card, .order-60)",
  },
  // overlays fixed to the window
  { pattern: /'fixed z-999\b/, in: `${SRC}/providers/ToastProvider.tsx`, uses: 'app.css, css/interface.ts (toasts)' },
  { pattern: /\bbottom-4 z-998\b/, in: `${SRC}/elements/files/UploadsCard.tsx`, uses: 'app.css (the uploads card)' },
  {
    pattern: /className='(?=[^']*\bfixed\b)(?=[^']*\bbottom-0\b)[^']*\bz-90\b/,
    in: `${SRC}/elements/ActionBar.tsx`,
    uses: "app.css (core's ActionBar over the bottom bar)",
  },
  // pages
  {
    pattern: /<div data-file-manager-page\b/,
    in: `${SRC}/pages/server/files/ServerFiles.tsx`,
    uses: 'css/blocks.ts (pageTitles off)',
  },
  {
    pattern: /data-file-manager-workspace-grid\b/,
    in: `${SRC}/pages/server/files`,
    since: '1.2.4',
    uses: "app.css (the tree view's height above the bottom bar)",
  },
  {
    pattern: /path: '\/webauthn'/,
    in: `${SRC}/pages/admin/settings/AdminSettings.tsx`,
    uses: 'css/blocks.ts (boxStyle on Admin Settings)',
  },
  { pattern: /path: '\/console\/history'/, in: `${SRC}/routers`, since: '1.2.9', uses: 'ConsoleWidgets.tsx (HistoryLink)' },
  { pattern: /\bhideTitleComponent\b/, in: `${SRC}/elements/containers/ServerContentContainer.tsx`, uses: 'PageTitles.tsx' },
  // the document, boot and settings
  { pattern: /class="app-icon"/, in: 'frontend/index.html', uses: 'lib/apply.ts (favicon)' },
  { pattern: /'app-icon'/, in: `${SRC}/App.tsx`, uses: 'lib/apply.ts (favicon)' },
  {
    pattern: /meta\[name="inactive-extensions"\]/,
    in: `${SRC}/main.tsx`,
    since: '1.2.9',
    uses: 'lib/apply.ts (bootTheme skips a disabled Mint)',
  },
  {
    pattern: /'dashboard::server_groups_expanded'/,
    in: `${SRC}/plugins/server/useServerGroupsDnd.ts`,
    uses: 'ServerGroupCard.tsx (expanded groups)',
  },
  { pattern: /'app::redact_addresses'/, in: SRC, since: '1.2.3', uses: 'lib/redact.ts' },
  { pattern: /'theme_variant'/, in: `${SRC}/stores`, since: '1.2.11', uses: 'lib/themeVariant.ts' },
  { pattern: /\.page-enter\s*\{/, in: `${SRC}/app.css`, since: '1.3.0', uses: "css/motion.ts (stops core's page animation)" },
  {
    pattern: /dataset\.animations = /,
    in: `${SRC}/plugins/motion/useAnimations.ts`,
    since: '1.3.0',
    uses: "css/motion.ts (core's animations switch counts as reduced motion)",
  },
  // dependencies' DOM (installed packages)
  {
    pattern: /xterm-scrollable-element/,
    in: 'frontend/node_modules/@xterm/xterm/css/xterm.css',
    uses: 'css/colors.ts (light terminal viewport)',
  },
  {
    pattern: /diffs-container/,
    in: 'frontend/node_modules/@pierre/diffs/dist',
    uses: 'app.css, EditorKeys.tsx (Pierre editor focus)',
  },
];

const beside = new URL('../../panel', import.meta.url).pathname;
const PANEL = process.env.PANEL_SRC || (existsSync(join(beside, SRC)) ? beside : '');

const version = (text: string) => text.split('.').map(Number);
const older = (a: number[], b: number[]) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
};

const TEXT = /\.(tsx?|css|html|m?js)$/;
function files(path: string): string[] {
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
    const child = join(path, entry.name);
    if (entry.isDirectory()) return files(child);
    return TEXT.test(entry.name) ? [child] : [];
  });
}

describe('core anchors', { skip: PANEL ? false : 'set PANEL_SRC to a panel checkout' }, () => {
  const cargo = PANEL ? readFileSync(join(PANEL, 'Cargo.toml'), 'utf8') : '';
  const panelVersion = version(/^\s*(?:package\.)?version\s*=\s*"(\d+\.\d+\.\d+)/m.exec(cargo)?.[1] ?? '0.0.0');

  for (const anchor of ANCHORS) {
    const path = join(PANEL, anchor.in);
    const skip =
      anchor.since && older(panelVersion, version(anchor.since))
        ? `panel ${panelVersion.join('.')} is older than ${anchor.since}`
        : anchor.in.includes('node_modules') && !existsSync(path)
          ? 'dependencies not installed'
          : false;
    test(`${anchor.pattern} in ${anchor.in}`, { skip }, () => {
      assert.ok(existsSync(path), `${anchor.in} is gone; Mint relies on it in ${anchor.uses}`);
      const found = files(path).some((file) => anchor.pattern.test(readFileSync(file, 'utf8')));
      assert.ok(found, `${anchor.pattern} not found in ${anchor.in}; Mint relies on it in ${anchor.uses}`);
    });
  }
});
