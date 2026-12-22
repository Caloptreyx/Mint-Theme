import { faBars, faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useComputedColorScheme } from '@mantine/core';
import { type ReactElement, useLayoutEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import type { SidebarProps } from './nav.ts';
import { appBarTitle, type PageHeader } from '../../lib/appBarTitle.ts';
import { useNebulaTheme } from '../../lib/apply.ts';
import {
  ActionIcon,
  AppIcon,
  Card,
  useAuth,
  useGlobalStore,
  useRelativePageStore,
  useServerStore,
} from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import { openDrawer } from './BottomNav.tsx';
import { useOpenQuickActions } from './NavSearch.tsx';

/** The panel's square icon on its way home, where a bottom bar already has the Menu button. */
function HomeIcon() {
  const app = useGlobalStore((state) => state.settings.app);
  const isLight = useComputedColorScheme('dark') === 'light';

  return (
    <Link to='/' aria-label={app.name} className='nebula-app-bar-icon'>
      <img src={isLight ? (app.iconLight ?? app.icon) : app.icon} alt='' draggable={false} />
    </Link>
  );
}

function AppBar({ bottomNav }: { bottomNav: boolean }) {
  const { t } = useExtTranslations();
  const { pathname } = useLocation();
  const { user } = useAuth();
  const appName = useGlobalStore((state) => state.settings.app.name);
  const openQuickActions = useOpenQuickActions();
  const documentTitle = useRelativePageStore((state) => state.title);
  // panel 1.2.4+; before, pages keep their title in the content
  const pageHeader = useRelativePageStore(
    (state) => (state as typeof state & { pageHeader?: PageHeader | null }).pageHeader,
  );
  // empty until the server has loaded
  const serverName = useServerStore((state) => state.server.name) ?? null;
  const title = appBarTitle(pageHeader, documentTitle, pathname.startsWith('/server/') ? serverName : null);

  const marker = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const root = document.documentElement;
    const clear = () => {
      root.style.removeProperty('--nebula-app-bar-h');
      delete root.dataset.nebulaAppBar;
    };
    // display: none from `lg` up measures 0
    const measure = () => {
      if (el.offsetHeight) {
        root.style.setProperty('--nebula-app-bar-h', `${el.offsetHeight}px`);
        root.dataset.nebulaAppBar = '';
      } else {
        clear();
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);

    return () => {
      observer.disconnect();
      clear();
    };
  }, []);

  const Title = title?.heading ? 'h1' : 'p';

  return (
    <>
      <Card
        ref={bar}
        p={0}
        data-nebula-app-bar-card=''
        className='sticky! top-0 z-50 rounded-none! border-x-0! border-t-0! backdrop-blur-md lg:hidden!'
      >
        <header className='nebula-app-bar'>
          <ActionIcon
            variant='subtle'
            color='gray'
            size={44}
            aria-label={t('bottomNav.menu', {})}
            aria-haspopup='dialog'
            className={bottomNav ? 'nebula-app-bar-spare' : undefined}
            onClick={() => openDrawer(marker.current)}
          >
            <FontAwesomeIcon icon={faBars} size='lg' />
          </ActionIcon>
          {title ? (
            <>
              {bottomNav && <HomeIcon />}
              <div className='nebula-app-bar-title'>
                <Title className='truncate'>{title.title}</Title>
                {title.subtitle !== undefined && <span className='truncate'>{title.subtitle || '\u00a0'}</span>}
              </div>
            </>
          ) : (
            <div className='min-w-0 flex-1'>
              <Link to='/' aria-label={appName} className='nebula-app-bar-home'>
                <AppIcon />
              </Link>
            </div>
          )}
          {/* core has no Quick actions button for a suspended account either */}
          {!user?.suspended && (
            <ActionIcon
              variant='subtle'
              color='gray'
              size={44}
              aria-label={t('navSearch.quickActions', {})}
              aria-haspopup='dialog'
              onClick={() => openQuickActions('')}
            >
              <FontAwesomeIcon icon={faMagnifyingGlass} size='lg' />
            </ActionIcon>
          )}
        </header>
      </Card>
      <span ref={marker} hidden data-nebula-app-bar-marker='' />
    </>
  );
}

/**
 * `mobileTopBar`: below lg a 56px bar across the top in place of core's floating menu button and page title band, which
 * app.css hides after the marker. It holds a Menu button (it clicks core's, like BottomNav's), the page's title over the
 * server's name or, on a page without a title, the logo, and a search button for the palette. With a bottom bar, whose
 * Menu is always in reach, the logo takes the Menu button's place; the button comes back while the phone file editor's
 * key row stands in for that bar. `--nebula-app-bar-h` on html (with `data-nebula-app-bar` while the bar shows) is its
 * height with the top safe area, which app.css keeps clear for anchors, focus scrolling and toasts at the top.
 */
export default function MobileTopBar({ element }: SidebarProps & { element: ReactElement<SidebarProps> }) {
  const { mobileTopBar, mobileNav } = useNebulaTheme();
  const { pathname } = useLocation();
  // the setup wizard's sidebar holds its steps, so it keeps core's menu button
  if (!mobileTopBar || pathname.startsWith('/oobe')) return element;

  return (
    <>
      <AppBar bottomNav={mobileNav !== 'drawer'} />
      {element}
    </>
  );
}
