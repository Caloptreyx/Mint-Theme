import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Tooltip } from '@mantine/core';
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
import { Button, Menu } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import { findLink, groupNav, isNavActive, isNavDivider } from './nav.ts';
import { fitTopNav, leavesServer, type MoreKind, moreEntries, type NavEntry } from './navTree.ts';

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
          data-nebula-current={active || undefined}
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
 * How many of the row's entries fit before 'More' and `end` (`fitTopNav`). Entries past the count stay laid out after
 * them, hidden (app.css), so their widths can still be measured; one that renders nothing measures nothing.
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
      const items = [...el.querySelectorAll(':scope > .nebula-topnav-item')];
      setFitting(
        fitTopNav({
          widths: items.map(room),
          rules: items.map((item) => item.hasAttribute('data-nebula-rule')),
          room: el.clientWidth + gap,
          more: room(el.querySelector(':scope > .nebula-topnav-more')),
          end: room(el.querySelector(':scope > .nebula-topnav-end')),
        }),
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);

    return () => observer.disconnect();
  }, [signature]);

  return fitting;
}

/** A link out of the server as its icon, named by a tooltip (its text stays for screen readers, app.css). */
function withIcon(node: ReactNode, iconsOut: boolean): ReactNode {
  const link = iconsOut ? findLink(node) : null;
  if (!link?.icon || !link.name || !leavesServer(link.to)) return node;
  return (
    <Tooltip label={link.name} position='bottom' events={{ hover: true, focus: true, touch: false }}>
      <div className='nebula-topnav-icon'>{node}</div>
    </Tooltip>
  );
}

/**
 * The horizontal layout's menu: core's Sidebar.Link elements in a row. With `sidebarGroups` on, each labelled
 * divider's links go in a dropdown; other dividers are thin rules. What runs out of room goes into a trailing
 * 'More' dropdown (measured with a ResizeObserver), and `end` comes last in the row ('Arrange menu'). A section
 * whose links all render nothing (core's `ServerCan` without access) shows neither its dropdown nor its label in
 * 'More': a hidden copy of its links tells app.css. `iconsOut` (the one-row bar on server pages) shows the links that
 * lead out of the server as icons with tooltips, which leaves the row to the server's own; 'More' names them in full.
 */
export default function TopNav({
  items,
  groups,
  iconsOut,
  end,
}: {
  items: ReactNode[];
  groups: boolean;
  iconsOut: boolean;
  end: ReactNode;
}) {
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
  const kinds = entries.map((entry): MoreKind => {
    if (entry.kind === 'section') return 'section';
    if (!isNavDivider(entry.node)) return 'item';
    return entry.node.props.label ? 'label' : 'rule';
  });
  const overflow = fitting < entries.length;
  const shownInMore = moreEntries(kinds.slice(fitting));

  return (
    <nav ref={nav} className='nebula-topnav' aria-label={t('topBar.navigation', {})}>
      {entries.map((entry, index) => {
        const over = index >= fitting;
        return (
          <div
            key={keys[index]}
            className={`nebula-topnav-item${over ? ' nebula-topnav-over' : ''}`}
            data-nebula-rule={kinds[index] === 'rule' || kinds[index] === 'label' || undefined}
            inert={over}
            aria-hidden={over || undefined}
          >
            {entry.kind === 'section' ? (
              <>
                <NavMenu label={entry.label} active={active[index]}>
                  {entry.items}
                </NavMenu>
                <div className='nebula-topnav-probe' hidden>
                  {entry.items}
                </div>
              </>
            ) : isNavDivider(entry.node) ? (
              <span className='nebula-topnav-rule' />
            ) : (
              withIcon(entry.node, iconsOut)
            )}
          </div>
        );
      })}
      <div className={`nebula-topnav-more${overflow ? '' : ' nebula-topnav-spare'}`} inert={!overflow}>
        <NavMenu label={t('topBar.more', {})} active={active.slice(fitting).some(Boolean)}>
          {entries.slice(fitting).map((entry, index) =>
            shownInMore[index] ? (
              <Fragment key={keys[fitting + index]}>
                {entry.kind === 'section' ? (
                  <div className='nebula-topnav-group'>
                    <Menu.Label>{entry.label}</Menu.Label>
                    {entry.items}
                  </div>
                ) : !isNavDivider(entry.node) ? (
                  entry.node
                ) : entry.node.props.label ? (
                  // with `sidebarGroups` off the row draws a labelled divider as a rule; 'More' keeps its name
                  <Menu.Label>{entry.node.props.label}</Menu.Label>
                ) : (
                  <Menu.Divider />
                )}
              </Fragment>
            ) : null,
          )}
        </NavMenu>
      </div>
      <div className='nebula-topnav-end'>{end}</div>
    </nav>
  );
}
