import { Children, type ComponentProps, cloneElement, createElement, Fragment, isValidElement } from 'react';
import { matchPath, useLocation } from 'react-router';
import { z } from 'zod';
import { useNebulaTheme } from '../../lib/apply.ts';
import { getUserSetting, removeUserSetting, Sidebar, setUserSetting, useUserSetting } from '../../lib/core.ts';
import {
  EMPTY_NAV_ORDER,
  isEmptyNavOrder,
  NAV_MENUS,
  type NavMenu,
  type NavOrder,
  navMenuOf,
  normalizeNavOrder,
} from '../../lib/navOrder.ts';
import { navTree } from './navTree.ts';

export type SidebarProps = ComponentProps<typeof Sidebar>;
export type SidebarLinkProps = ComponentProps<typeof Sidebar.Link>;

// the menu logic (navTree.ts) over React and core's sidebar
export const {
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
} = navTree<SidebarLinkProps>({
  Children,
  isValidElement,
  cloneElement,
  createElement,
  Fragment,
  Divider: Sidebar.Divider,
  Link: Sidebar.Link,
  matchPath,
});

/** Each user's own order per menu, a core synced user setting so it follows them to every device. */
const NAV_ORDER_KEY = 'nebula::nav_order';
type OwnOrders = Partial<Record<NavMenu, NavOrder>>;
// core caches the parse per schema and raw value, so every reader of one stored value gets the same objects
const OWN_ORDERS_SCHEMA = z
  .record(z.string(), z.unknown())
  .transform((map): OwnOrders => Object.fromEntries(NAV_MENUS.map((menu) => [menu, normalizeNavOrder(map[menu])])));
const NO_ORDERS: OwnOrders = {};

/** Stores the user's order for one menu; null (or an empty order) goes back to the site's. */
export function saveOwnNavOrder(menu: NavMenu, order: NavOrder | null) {
  const map: OwnOrders = { ...getUserSetting(NAV_ORDER_KEY, OWN_ORDERS_SCHEMA, NO_ORDERS) };
  if (order && !isEmptyNavOrder(order)) map[menu] = order;
  else delete map[menu];

  const kept = Object.fromEntries(Object.entries(map).filter(([, saved]) => saved && !isEmptyNavOrder(saved)));
  if (Object.keys(kept).length === 0) removeUserSetting(NAV_ORDER_KEY);
  else setUserSetting(NAV_ORDER_KEY, kept);
}

/**
 * The orders over the current page's menu: the theme's for the admin menu, then the user's own. `menu` is null in
 * the setup wizard, which is never arranged. Where the theme's `userArrange` turns a menu off, the user's saved order
 * is ignored (not removed, so turning it back on restores it): the menu is drawn here, so a stored order can't get
 * around the switch.
 */
export function useNavOrders(): { menu: NavMenu | null; arrangeable: boolean; site: NavOrder; own: NavOrder } {
  const { pathname } = useLocation();
  const { adminNavOrder, userArrange } = useNebulaTheme();
  const [stored] = useUserSetting(NAV_ORDER_KEY, OWN_ORDERS_SCHEMA, NO_ORDERS);
  const menu = navMenuOf(pathname);
  const arrangeable = menu !== null && userArrange[menu];

  return {
    menu,
    arrangeable,
    site: menu === 'admin' ? adminNavOrder : EMPTY_NAV_ORDER,
    own: (arrangeable && stored[menu]) || EMPTY_NAV_ORDER,
  };
}
