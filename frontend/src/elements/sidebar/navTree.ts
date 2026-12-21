import type * as React from 'react';
import type { ReactElement, ReactNode } from 'react';
import { arrange, isEmptyNavOrder, type NavOrder, navLinkId, navSectionId } from '../../lib/navOrder.ts';

/** What the menu logic reads off core's Sidebar.Link. */
export interface NavLinkProps {
  to: string;
  end?: boolean;
  activeMatches?: string[];
}

/**
 * React, react-router's matchPath and core's sidebar parts, handed in so the logic below runs on plain element
 * objects in tests (no React there). nav.ts binds it to the real ones.
 */
export interface NavKit {
  Children: Pick<typeof React.Children, 'toArray' | 'map'>;
  isValidElement: typeof React.isValidElement;
  cloneElement: typeof React.cloneElement;
  createElement: typeof React.createElement;
  Fragment: unknown;
  /** `Sidebar.Divider` */
  Divider: React.ComponentType<{ label?: string }>;
  /** `Sidebar.Link` */
  Link: unknown;
  matchPath: (pattern: { path: string; end: boolean }, pathname: string) => unknown;
}

export type NavSection = {
  kind: 'section';
  /** `navSectionId`: what saved orders call it. */
  id: string;
  label: string;
  divider: ReactElement<{ label?: string }>;
  items: ReactNode[];
};
export type NavEntry = { kind: 'node'; node: ReactNode } | NavSection;

/**
 * How many of the top bar's entries (TopNav) fit in its row before 'More' and `end`: all of them when they fit beside
 * `end` alone, else as many as fit beside 'More' too, backing off past entries that are rules (`rules`) or render nothing
 * (width 0) so the row never ends on a divider before 'More'. Widths include the row's gap.
 */
export function fitTopNav({
  widths,
  rules,
  room,
  more,
  end,
}: {
  widths: number[];
  rules: boolean[];
  room: number;
  more: number;
  end: number;
}): number {
  if (widths.reduce((sum, width) => sum + width, 0) + end <= room) return widths.length;
  let used = more + end;
  let count = 0;
  while (count < widths.length && used + widths[count] <= room) used += widths[count++];
  while (count > 0 && (rules[count - 1] || widths[count - 1] === 0)) count--;
  return count;
}

/** What an entry past the cut is in 'More': a link, a section (its label over its links), a rule or a lone label. */
export type MoreKind = 'item' | 'section' | 'rule' | 'label';

/**
 * Which of the entries past the cut 'More' lists: no rule at its top or bottom or right after another rule or a label,
 * and no label (a labelled divider while `sidebarGroups` is off) without a link after it.
 */
export function moreEntries(kinds: MoreKind[]): boolean[] {
  const shown = kinds.map(() => false);
  let last: MoreKind | null = null;
  kinds.forEach((kind, index) => {
    const next = kinds.slice(index + 1).find((after) => after !== 'rule' && after !== 'label');
    if (kind === 'rule') shown[index] = (last === 'item' || last === 'section') && next !== undefined;
    else if (kind === 'label') shown[index] = kinds[index + 1] === 'item';
    else shown[index] = true;
    if (shown[index]) last = kind;
  });
  return shown;
}

/** Core's links out of a server on its pages: the servers list, the admin area and the server in it. */
export const leavesServer = (to: string): boolean => /^\/(admin(\/servers\/[^/]+)?)?$/.test(to);

/** The side menu's node logic over `kit`'s React and sidebar parts; `L` is Sidebar.Link's props. */
export function navTree<L extends NavLinkProps>(kit: NavKit) {
  const { Children, isValidElement, cloneElement, createElement, Fragment, Divider, Link, matchPath } = kit;

  /**
   * The routers wrap menus in fragments, which Children.toArray keeps as single nodes. Children of a nested fragment
   * get its key as a prefix, so the admin categories (one fragment each) don't hand out the same keys twice.
   */
  function flatten(children: ReactNode, prefix = ''): ReactNode[] {
    return Children.toArray(children).flatMap((child) => {
      if (isValidElement(child) && child.type === Fragment) {
        return flatten((child.props as { children?: ReactNode }).children, `${prefix}${child.key}/`);
      }
      return prefix && isValidElement(child) ? [cloneElement(child, { key: `${prefix}${child.key}` })] : [child];
    });
  }

  function isNavDivider(node: ReactNode): node is ReactElement<{ label?: string }> {
    return isValidElement(node) && node.type === Divider;
  }

  /**
   * Core's sidebar header holds the dock (logo, Quick actions or the menu style's search, the server block) and on
   * the dashboard and admin pages a few links above a divider. The links stay navigation wherever the dock goes.
   */
  function splitHeader(header: ReactNode): { dock: ReactNode[]; nav: ReactNode[] } {
    const dock: ReactNode[] = [];
    const nav: ReactNode[] = [];
    for (const node of flatten(header, 'header/')) {
      (isNavDivider(node) || (isValidElement(node) && node.type === Link) ? nav : dock).push(node);
    }
    return { dock, nav };
  }

  /**
   * Follows the panel's own dividers: a labelled divider opens a section that collects the links after it, an
   * unlabelled one closes it and stays a plain rule. Labels come from the egg's route order (or the admin
   * categories), so operators name the sections in the panel itself.
   */
  function groupNav(nodes: ReactNode[]): NavEntry[] {
    const out: NavEntry[] = [];
    let section: NavSection | null = null;

    for (const node of nodes) {
      if (isNavDivider(node)) {
        const { label } = node.props;
        section = label
          ? { kind: 'section', id: navSectionId(label, node.key), label, divider: node, items: [] }
          : null;
        out.push(section ?? { kind: 'node', node });
      } else if (section) {
        section.items.push(node);
      } else {
        out.push({ kind: 'node', node });
      }
    }

    return out;
  }

  /** The Sidebar.Link in a menu node, which may sit inside a permission wrapper (`ServerCan`). */
  function findLink(node: ReactNode): L | null {
    if (!isValidElement(node)) return null;
    if (node.type === Link) return node.props as L;
    const { children } = node.props as { children?: unknown };
    if (typeof children === 'function') return null;
    for (const child of Children.toArray(children as ReactNode)) {
      const found = findLink(child);
      if (found) return found;
    }
    return null;
  }

  /** A menu node's id in saved orders (`navLinkId`); null for anything but a link, which keeps its slot. */
  function navNodeId(node: ReactNode): string | null {
    const link = findLink(node);
    return link ? navLinkId(link.to) : null;
  }

  const navEntryId = (entry: NavEntry) => (entry.kind === 'section' ? entry.id : navNodeId(entry.node));

  /** One saved order over grouped entries: the top level, then each section's links. */
  function arrangeEntries(entries: NavEntry[], order: NavOrder): NavEntry[] {
    return arrange(entries, navEntryId, order.top).map((entry) => {
      const inside = entry.kind === 'section' ? order.sections[entry.id] : undefined;
      return entry.kind === 'section' && inside ? { ...entry, items: arrange(entry.items, navNodeId, inside) } : entry;
    });
  }

  /**
   * The menu's flat nodes in the saved orders, applied in turn (the site's, then the user's). A link moved right after
   * a section would join that section wherever the menu is grouped again (GroupedNav, the top bar), so a plain rule
   * closes the section first; core's own order never puts a link there.
   */
  function arrangeMenu(nodes: ReactNode[], orders: NavOrder[]): ReactNode[] {
    if (orders.every(isEmptyNavOrder)) return nodes;

    const entries = orders.reduce(arrangeEntries, groupNav(nodes));
    return entries.flatMap((entry, index) => {
      if (entry.kind === 'section') return [entry.divider, ...entry.items];
      const before = entries[index - 1];
      return before?.kind === 'section' && !isNavDivider(entry.node)
        ? [createElement(Divider, { key: `nebula-close/${before.id}` }), entry.node]
        : [entry.node];
    });
  }

  /** Replaces the Sidebar.Link inside a menu node, keeping its wrappers (`ServerCan` renders nothing without access). */
  function swapLink(node: ReactNode, render: (link: L) => ReactNode): ReactNode {
    if (!isValidElement<{ children?: ReactNode }>(node)) return node;
    if (node.type === Link) return render(node.props as L);
    return cloneElement(node, {
      children: Children.map(node.props.children, (child) => swapLink(child, render)),
    });
  }

  /** Replaces matching elements anywhere in the routers' nested fragments, keeping the fragments walkable. */
  function swapElements(node: ReactNode, replace: (element: ReactElement) => ReactNode | undefined): ReactNode {
    if (Array.isArray(node)) return Children.map(node, (child) => swapElements(child, replace));
    if (!isValidElement(node)) return node;

    const replaced = replace(node);
    if (replaced !== undefined) return replaced;
    if (node.type !== Fragment) return node;

    return cloneElement(node, undefined, swapElements((node.props as { children?: ReactNode }).children, replace));
  }

  /** Whether a menu node is the current page, the way core's Sidebar.Link decides it. */
  function isNavActive(node: ReactNode, pathname: string): boolean {
    const link = findLink(node);
    if (!link) return false;
    const path = link.to.endsWith('/*') ? link.to.slice(0, -2) : link.to;
    // redirects can point off the panel
    if (!path.startsWith('/')) return false;
    return (
      !!matchPath({ path, end: !!link.end }, pathname) ||
      (link.activeMatches ?? []).some((pattern) => !!matchPath({ path: pattern, end: false }, pathname))
    );
  }

  return {
    flatten,
    isNavDivider,
    splitHeader,
    groupNav,
    findLink,
    navNodeId,
    arrangeMenu,
    swapLink,
    swapElements,
    isNavActive,
  };
}
