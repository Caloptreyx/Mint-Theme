import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useReducedMotion } from '@mantine/hooks';
import {
  Fragment,
  isValidElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useLocation } from 'react-router';
import type { NavEntry } from './navTree.ts';
import { Button, Menu } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import { groupNav, isNavActive, isNavDivider } from './nav.ts';

/** A dropdown in the top bar: a section's links, or the entries that ran out of room ('More'). */
function NavMenu({ label, active, children }: { label: string; active: boolean; children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  const { pathname } = useLocation();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    setOpened(false);
  }, [pathname]);

  return (
    <Menu
      opened={opened}
      onChange={setOpened}
      trigger='click-hover'
      openDelay={80}
      closeDelay={200}
      position='bottom-start'
      offset={6}
      shadow='md'
      transitionProps={reduceMotion ? { duration: 0 } : undefined}
    >
      <Menu.Target>
        <Button
          variant={active ? 'light' : 'subtle'}
          color={active ? 'blue' : 'gray'}
          className='nebula-topnav-section'
          rightSection={<FontAwesomeIcon icon={faChevronDown} size='xs' />}
        >
          {label}
        </Button>
      </Menu.Target>
      {/* a click on a link, even the current one, closes the menu */}
      <Menu.Dropdown className='nebula-topnav-menu' onClick={() => setOpened(false)}>
        {children}
      </Menu.Dropdown>
    </Menu>
  );
}

/**
 * How many of the row's entries fit before 'More' and `end`. Entries past the count stay laid out after them,
 * hidden (app.css), so their widths can still be measured; one that renders nothing measures nothing.
 */
function useFitting(nav: RefObject<HTMLElement | null>, signature: string): number {
  const [fitting, setFitting] = useState(Number.POSITIVE_INFINITY);

  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;

    const measure = () => {
      const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0;
      const room = (node: Element | null) =>
        node instanceof HTMLElement && node.getClientRects().length > 0 ? node.offsetWidth + gap : 0;
      const items = [...el.querySelectorAll(':scope > .nebula-topnav-item')].map(room);
      const end = room(el.querySelector(':scope > .nebula-topnav-end'));
      const available = el.clientWidth + gap;
      const all = items.reduce((sum, width) => sum + width, 0);
      if (all + end <= available) {
        setFitting(items.length);
        return;
      }
      let used = room(el.querySelector(':scope > .nebula-topnav-more')) + end;
      let count = 0;
      while (count < items.length && used + items[count] <= available) used += items[count++];
      setFitting(count);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);

    return () => observer.disconnect();
  }, [signature]);

  return fitting;
}

/**
 * The horizontal layout's menu: core's Sidebar.Link elements in a row. With `sidebarGroups` on, each labelled
 * divider's links go in a dropdown; other dividers are thin rules. What runs out of room goes into a trailing
 * 'More' dropdown (measured with a ResizeObserver), and `end` comes last in the row ('Arrange menu').
 */
export default function TopNav({ items, groups, end }: { items: ReactNode[]; groups: boolean; end: ReactNode }) {
  const { t } = useExtTranslations();
  const { pathname } = useLocation();
  const nav = useRef<HTMLElement>(null);
  const entries: NavEntry[] = groups ? groupNav(items) : items.map((node) => ({ kind: 'node', node }));
  const keys = entries.map((entry, index) =>
    entry.kind === 'section'
      ? `section-${index}-${entry.label}`
      : isValidElement(entry.node) && entry.node.key !== null
        ? entry.node.key
        : `node-${index}`,
  );
  const active = entries.map((entry) =>
    entry.kind === 'section'
      ? entry.items.some((item) => isNavActive(item, pathname))
      : isNavActive(entry.node, pathname),
  );
  const fitting = useFitting(nav, keys.join('|'));
  const overflow = entries.slice(fitting);
  // a rule right after the cut would open the dropdown
  const firstShown = overflow.findIndex((entry) => entry.kind === 'section' || !isNavDivider(entry.node));

  return (
    <nav ref={nav} className='nebula-topnav' aria-label={t('topBar.navigation', {})}>
      {entries.map((entry, index) => {
        const over = index >= fitting;
        return (
          <div
            key={keys[index]}
            className={`nebula-topnav-item${over ? ' nebula-topnav-over' : ''}`}
            inert={over}
            aria-hidden={over || undefined}
          >
            {entry.kind === 'section' ? (
              <NavMenu label={entry.label} active={active[index]}>
                {entry.items}
              </NavMenu>
            ) : isNavDivider(entry.node) ? (
              <span className='nebula-topnav-rule' />
            ) : (
              entry.node
            )}
          </div>
        );
      })}
      <div className={`nebula-topnav-more${overflow.length ? '' : ' nebula-topnav-spare'}`} inert={!overflow.length}>
        <NavMenu label={t('topBar.more', {})} active={active.slice(fitting).some(Boolean)}>
          {firstShown !== -1 &&
            overflow.slice(firstShown).map((entry, index) => (
              <Fragment key={keys[fitting + firstShown + index]}>
                {entry.kind === 'section' ? (
                  <>
                    <Menu.Label>{entry.label}</Menu.Label>
                    {entry.items}
                  </>
                ) : isNavDivider(entry.node) ? (
                  <Menu.Divider />
                ) : (
                  entry.node
                )}
              </Fragment>
            ))}
        </NavMenu>
      </div>
      <div className='nebula-topnav-end'>{end}</div>
    </nav>
  );
}
