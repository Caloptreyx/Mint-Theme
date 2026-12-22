import type { MantineThemeOverride } from '@mantine/core';
import { faHandPointer, faHouse, faPalette } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type ComponentType, createElement, lazy, Suspense } from 'react';
import { Extension, type ExtensionContext } from 'shared';
import ProfileCard from './elements/account/ProfileCard.tsx';
import { withAnnouncementCta, withServerAnnouncements } from './elements/announcements/AnnouncementCta.tsx';
import AnnouncementCtaTab from './elements/announcements/AnnouncementCtaTab.tsx';
import { AuthLayout, withAuthContent } from './elements/auth/AuthLayout.tsx';
import { type AuthPreview, AUTH_PREVIEWS, AuthLogo, AuthPreviewScope, AuthScope } from './elements/auth/AuthScope.tsx';
import ConsoleRedirect, { withConsoleFallback } from './elements/console/ConsoleFallback.tsx';
import ConsoleRouteOrder from './elements/console/ConsoleRouteOrder.tsx';
import { noteResourceHistory, RESOURCE_HISTORY_PATH } from './elements/console/ConsoleWidgets.tsx';
import DownloadLogButton from './elements/console/DownloadLogButton.tsx';
import RouteTrail from './elements/editor/RouteTrail.tsx';
import EditorKeys from './elements/files/EditorKeys.tsx';
import LayoutChoiceCard from './elements/library/LayoutChoiceCard.tsx';
import ThemeChoiceCard from './elements/library/ThemeChoiceCard.tsx';
import CornerNotices from './elements/page/CornerNotices.tsx';
import LiveGuard from './elements/page/LiveGuard.tsx';
import { hidePageTitle } from './elements/page/PageTitles.tsx';
import PageTransition from './elements/page/PageTransition.tsx';
import SkipLink from './elements/page/SkipLink.tsx';
import WhatsNewNotice from './elements/page/WhatsNewNotice.tsx';
import BottomNav from './elements/sidebar/BottomNav.tsx';
import GroupedNav from './elements/sidebar/GroupedNav.tsx';
import MobileTopBar from './elements/sidebar/MobileTopBar.tsx';
import { withNavSearch } from './elements/sidebar/NavSearch.tsx';
import { RailLogo, RailTip, withRailServer } from './elements/sidebar/Rail.tsx';
import { withSchemeToggle } from './elements/sidebar/SchemeToggle.tsx';
import { withSidebarFold } from './elements/sidebar/SidebarFold.tsx';
import SidebarShell from './elements/sidebar/SidebarShell.tsx';
import { bootTheme, currentTheme, listenForPreview, savedTheme, startTheme, watchUserTheme } from './lib/apply.ts';
import { Alert, AppIcon, AuthWrapper, Notification, ServerContentContainer, Sidebar, Spinner } from './lib/core.ts';
import { mountMobileEditor } from './lib/mobileEditor.ts';
import { mountDiffMonacoTheme, mountMonacoTheme } from './lib/monacoTheme.ts';
import { EDITOR_PERMISSIONS } from './lib/permissions.ts';
import { watchPreviewCards } from './lib/previewCard.ts';
import { attachTerminal, detachTerminal, initTerminal } from './lib/terminal.ts';
import { syncPanelThemeVariants } from './lib/themeVariant.ts';
import GroupedServerList from './pages/GroupedServerList.tsx';
import ServerConsole from './pages/ServerConsole.tsx';
import ServerHome from './pages/ServerHome.tsx';
import ServerList from './pages/ServerList.tsx';
import { getExtTranslations } from './translations.ts';

// core awaits its startup requests (settings, and icons from panel 1.2.7) before it initialises extensions and
// mounts, its boot spinner in the stock colours meanwhile: the cached theme paints as this module loads instead
bootTheme();

// the preview routes are the only place that loads them outside core's own lazy auth router
const AUTH_PAGES: Record<AuthPreview, ComponentType> = {
  login: lazy(() => import('@/pages/auth/Login.tsx')),
  register: lazy(() => import('@/pages/auth/Register.tsx')),
  forgotPassword: lazy(() => import('@/pages/auth/ForgotPassword.tsx')),
};

// the admin-only editor (presets, search, share codes, contrast fixes, email preview) loads on its first open, not
// with every page; buildCss, normalizeTheme and apply.ts stay in the entry chunk for the boot paint
const LazyThemeEditor = lazy(() => import('./pages/ThemeEditor.tsx'));
const ThemeEditor: React.FC = () =>
  createElement(
    Suspense,
    {
      fallback: createElement(Spinner.Centered, { className: 'fixed inset-0 z-[120] bg-(--mantine-color-body)' }),
    },
    createElement(LazyThemeEditor),
  );

class DevCaloptreyxMintExtension extends Extension {
  public cardIcon = createElement(FontAwesomeIcon, { icon: faPalette });
  public cardConfigurationPage: React.FC | null = ThemeEditor;
  public cardComponent: React.FC | null = null;

  public initialize(ctx: ExtensionContext): void {
    // panel 1.2.11+ ships theme variants (Pure Black); disable them unless the admin opted in
    syncPanelThemeVariants(ctx.extensionRegistry, savedTheme().allowPureBlack);

    // the server menu is split into collapsible groups; GroupedNav leaves other sidebars alone. It gets the header
    // too: the 'Arrange menu' modal counts its links when it shows which ones reach the bottom bar
    Sidebar.addPropsInterceptor((props) => ({
      ...props,
      children: createElement(GroupedNav, { header: props.header, children: props.children }),
    }));
    // `searchComponent` swaps core's Quick actions button (and moves its server switcher) in place, in every sidebar
    Sidebar.addPropsInterceptor(withNavSearch);
    // the slim rail shows core's server block as an initials tile with icon-only power buttons, named in a tooltip
    Sidebar.addPropsInterceptor(withRailServer);
    // `schemeToggle`: a light/dark button after core's logo (renders nothing while off)
    Sidebar.addPropsInterceptor(withSchemeToggle);
    // `sidebarCollapse`: the fold button, or the pointer and keyboard watch for 'hover', last in the footer
    Sidebar.addPropsInterceptor(withSidebarFold);
    // `sidebarLayout` and `dockPosition`: the shell adds the bars across the content (a render interceptor, so it
    // sees the props above), the slim rail names its links in tooltips and shows the square app icon
    Sidebar.addRenderInterceptor((element, props) => createElement(SidebarShell, { ...props, element }));
    // `mobileNav` 'bottomBar' or 'floatingBar': below lg a bar of menu links whose Menu button opens core's drawer;
    // registered after the shell so its first node stays core's floating menu button, which the bar clicks
    Sidebar.addRenderInterceptor((element, props) => createElement(BottomNav, { ...props, element }));
    // `mobileTopBar`: below lg an app bar across the top, first in the page, instead of core's menu button and title band
    Sidebar.addRenderInterceptor((element, props) => createElement(MobileTopBar, { ...props, element }));
    // while core's ServerStateGuard blocks every page but the server root (an install, restore or transfer), the
    // Console link points to Home, which shows the live console then; before RailTip so it gets core's own element
    Sidebar.Link.addRenderInterceptor(withConsoleFallback);
    Sidebar.Link.addRenderInterceptor((element, props) => createElement(RailTip, { ...props, link: element }));
    AppIcon.addRenderInterceptor((element, props) =>
      createElement(RailLogo, { fallback: element, className: props.className }),
    );

    // the cached theme painted as this module loaded and its fetch is on its way (lib/apply.ts)
    startTheme();
    // a user's own pick among the presets an admin offers replaces the site look for them (lib/apply.ts)
    watchUserTheme();
    listenForPreview();
    // core's PreviewCard hover copy grows downward on its grid's first row, clear of the page heading (app.css)
    watchPreviewCards();

    // the servers list route is hardcoded in the core router, so the page is replaced through its own container registry
    ctx.extensionRegistry.pages.dashboard.home.enterContainerAll((container) =>
      container.addPropsInterceptor((props) => ({
        ...props,
        title: getExtTranslations().t('servers.title', {}),
        hideTitleComponent: true,
        children: createElement(ServerList),
      })),
    );
    // the grouped list the same way, with Mint's header and server cards over core's groups and drag and drop
    ctx.extensionRegistry.pages.dashboard.home.enterContainerGrouped((container) =>
      container.addPropsInterceptor((props) => ({
        ...props,
        title: getExtTranslations().t('servers.title', {}),
        hideTitleComponent: true,
        children: createElement(GroupedServerList),
      })),
    );

    // the profile card stands in for the account page's title
    ctx.extensionRegistry.pages.dashboard.account.container
      .addPropsInterceptor((props) => ({ ...props, hideTitleComponent: true }))
      .prependContentComponent(ProfileCard);
    // users pick their own theme among the presets an admin offers, in a card of core's account grid
    ctx.extensionRegistry.pages.dashboard.account.accountContainers.appendComponent(ThemeChoiceCard);
    // and their own navigation layout and density, where the theme's `userLayout` allows it
    ctx.extensionRegistry.pages.dashboard.account.accountContainers.appendComponent(LayoutChoiceCard);

    // the login background and logo only apply while an auth page is mounted
    ctx.extensionRegistry.pages.auth.prependComponent(AuthScope);
    AppIcon.addRenderInterceptor((element, props) =>
      createElement(AuthLogo, { fallback: element, className: props.className }),
    );
    // every auth page renders through AuthWrapper: the theme's layout wraps it (the defaults leave it as is)
    // and the theme's heading, support links placed above the form and footer line go into its content
    AuthWrapper.addRenderInterceptor((element) => createElement(AuthLayout, { children: element }));
    AuthWrapper.addPropsInterceptor(withAuthContent);

    // auth routes redirect signed in users, so the editor previews the real auth pages here instead
    for (const [page, path] of Object.entries(AUTH_PREVIEWS) as [AuthPreview, string][]) {
      ctx.extensionRegistry.routes.addGlobalRoute({
        path,
        element: () => createElement(AuthPreviewScope, null, createElement(AUTH_PAGES[page])),
      });
    }

    // xterm takes its font, cursor and line height from its options, not the CSS, so the theme hands them over
    ctx.extensionRegistry.pages.server.console.xterm
      .addInitHandler(initTerminal)
      .addAfterOpenHandler(attachTerminal)
      .addOnUnmountHandler(detachTerminal);
    // core's terminal header (every panel since 1.2.1) ends in a 'Download log' button for that terminal's buffer
    ctx.extensionRegistry.pages.server.console.terminalHeaderRightComponents.appendComponent(DownloadLogButton);

    // `mobileEditor`: every Monaco editor gets phone settings on a phone, and the file editor page a row of the
    // keys phone keyboards lack, above the on-screen keyboard
    ctx.extensionRegistry.elements.monacoEditor.addOnMountHandler(mountMobileEditor);
    ctx.extensionRegistry.pages.server.files.editorContainer.appendContentComponent(EditorKeys);
    // Monaco (file editor, logs, diffs) in the painted theme's surface, gutter and selection instead of VS Code's
    ctx.extensionRegistry.elements.monacoEditor
      .addOnMountHandler(mountMonacoTheme)
      .addDiffOnMountHandler(mountDiffMonacoTheme);

    // `skipLink`: 'Skip to content' as the first tab stop of every page, registered before the other global slots
    ctx.extensionRegistry.global.prependComponent(SkipLink);
    // route changes animate the content column; the theme's CSS picks the animation, 'none' has no rule
    ctx.extensionRegistry.global.prependComponent(PageTransition);
    // the corner's small cards: 'Apply in this browser' (the editor) is on, so only this browser shows that theme, with
    // Stop; and in the admin area, once per version, what's new in Mint (rendered inside core's AuthProvider)
    ctx.extensionRegistry.global.appendComponent(CornerNotices);
    ctx.extensionRegistry.pages.global.appendComponent(WhatsNewNotice);
    // power buttons and console commands inside the editor's preview frame ask first (elements/page/LiveGuard.tsx)
    ctx.extensionRegistry.global.appendComponent(LiveGuard);
    // the pages visited, so the editor's close button returns to the page it was opened from
    ctx.extensionRegistry.global.prependComponent(RouteTrail);

    // the glassy toast style (lib/theme.ts) picks its icon from the toast's colour, exposed as `data-nebula-tone`
    Notification.addPropsInterceptor((props) =>
      props.color ? { ...props, mod: [{ 'nebula-tone': props.color }, props.mod ?? {}] } : props,
    );

    // `pageTitles` off hides the title row of core's server pages
    ServerContentContainer.addPropsInterceptor(hidePageTitle);

    // announcements can carry a call to action button: core's Alert gets it appended when it renders one, and
    // ServerContentContainer hands the server scoped announcements (only in the server store) down to it
    Alert.addPropsInterceptor(withAnnouncementCta);
    ServerContentContainer.addRenderInterceptor(withServerAnnouncements);
    ctx.extensionRegistry.pages.admin.announcements.view.subNavigation.addItemInterceptor((items, { announcement }) => {
      items.push({
        name: () => getExtTranslations().t('announcementCta.tab', {}),
        icon: faHandPointer,
        path: '/cta',
        element: createElement(AnnouncementCtaTab, { announcement }),
      });
    });

    // Home becomes the server landing page, the console keeps its name, icon and permission at /console with Mint's
    // layout; the route is a copy, core's route objects are shared with the rest of the panel (server selector).
    // With `serverHome` off the console stays at `/` (still Mint's layout) and there is no Home. Core runs this once
    // per server router (and quick actions palette, egg configuration editor), so a change shows on their next mount.
    ctx.extensionRegistry.routes.addServerRouteInterceptor((routes) => {
      // panel 1.2.9 added a resource history page that core's charts link to; Mint's charts link to it where it exists
      if (routes.some((route) => route.path === RESOURCE_HISTORY_PATH)) noteResourceHistory();
      const home = currentTheme().serverHome;
      const console = routes.findIndex((route) => route.path === '/');
      if (console !== -1) {
        routes[console] = { ...routes[console], path: home ? '/console' : '/', element: ServerConsole };
      }
      if (!home) return;

      routes.unshift({
        name: () => getExtTranslations().t('home.title', {}),
        icon: faHouse,
        path: '/',
        element: ServerHome,
        exact: true,
        permission: null,
      });
    });

    // an egg configuration's route order saved without Mint lists the console as `/`, which is Home here
    ctx.extensionRegistry.pages.global.prependComponent(ConsoleRouteOrder);
    // while the guard blocks the console (see the Console link above), visits to it (bookmarks, other links) land on
    // Home; pages.server renders beside core's ServerStateGuard, not under it, so this runs while the guard blocks it
    ctx.extensionRegistry.pages.server.prependComponent(ConsoleRedirect);

    // the backend's `mint-theme` admin permission group (backend/src/permissions.rs) in core's role editor
    ctx.extensionRegistry.enterPermissionIcons((icons) =>
      icons.addAdminPermissionIcon('mint-theme', createElement(FontAwesomeIcon, { icon: faPalette })),
    );
    ctx.extensionRegistry.routes.addAdminRoute({
      name: () => getExtTranslations().t('nav.editor', {}),
      icon: faPalette,
      path: '/mint',
      category: 'system',
      // core shows it to roles holding either; saving needs settings.update or mint-theme.update (lib/permissions.ts)
      permission: EDITOR_PERMISSIONS,
      element: ThemeEditor,
      exact: true,
    });
  }

  public initializeMantineTheme(): MantineThemeOverride {
    return { headings: { fontWeight: '600' }, respectReducedMotion: true };
  }
}

export default new DevCaloptreyxMintExtension();
