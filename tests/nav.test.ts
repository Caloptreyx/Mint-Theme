// The side menu's node logic (elements/sidebar/navTree.ts) over plain element objects: core's dividers open and close
// sections, the header splits into dock and links, saved orders move links and sections without dropping any, and
// a link counts as the current page the way core's Sidebar.Link decides it. Then the top bar's fitting and its 'More'.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { ReactNode } from 'react';
import { EMPTY_NAV_ORDER, type NavOrder, navLinkId } from '../frontend/src/lib/navOrder.ts';
import { fitTopNav, leavesServer, moreEntries, type NavKit, navTree } from '../frontend/src/elements/sidebar/navTree.ts';

// a stand-in for React: elements are plain objects, children are arrays or single nodes
const ELEMENT = Symbol('element');
type El = { $$typeof: symbol; type: unknown; key: string | null; props: Record<string, unknown> };
const isEl = (node: unknown): node is El => typeof node === 'object' && node !== null && '$$typeof' in node;

function make(type: unknown, props: Record<string, unknown> | null, children: unknown[]): El {
  const { key = null, ...rest } = props ?? {};
  if (children.length > 0) rest.children = children.length === 1 ? children[0] : children;
  return { $$typeof: ELEMENT, type, key: key === null ? null : String(key), props: rest };
}

const toArray = (children: unknown): unknown[] =>
  Array.isArray(children)
    ? children.flatMap(toArray)
    : children === null || children === undefined || typeof children === 'boolean'
      ? []
      : [children];

const Fragment = Symbol('fragment');
const Divider = () => null;
const Link = () => null;
const Wrapper = () => null;

const kit = {
  Children: {
    toArray,
    map: (children: unknown, fn: (child: unknown, index: number) => unknown) => toArray(children).map(fn),
  },
  isValidElement: isEl,
  cloneElement: (el: El, props?: Record<string, unknown>, ...children: unknown[]) => {
    const { key = el.key, ...rest } = props ?? {};
    return make(el.type, { ...el.props, ...rest, key }, children);
  },
  createElement: (type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) =>
    make(type, props, children),
  Fragment,
  Divider,
  Link,
  // core's matchPath, reduced to what the menu asks: a prefix (end: false) or the exact path
  matchPath: ({ path, end }: { path: string; end: boolean }, pathname: string) =>
    pathname === path || (!end && pathname.startsWith(`${path}/`)) ? {} : null,
} as unknown as NavKit;

type LinkProps = { to: string; end?: boolean; activeMatches?: string[]; name?: string };
const nav = navTree<LinkProps>(kit);

const el = (type: unknown, props: Record<string, unknown> = {}, ...children: unknown[]) =>
  make(type, props, children) as unknown as ReactNode;
const link = (to: string, props: Partial<LinkProps> = {}) => el(Link, { key: to, to, ...props });
const divider = (key: string, label?: string) => el(Divider, label ? { key, label } : { key });
const fragment = (key: string, ...children: unknown[]) => el(Fragment, { key }, ...children);

const describeNode = (node: ReactNode): string => {
  if (!isEl(node)) return String(node);
  if (node.type === Divider) return node.props.label ? `[${node.props.label as string}]` : '---';
  if (node.type === Link) return node.props.to as string;
  if (node.type === Wrapper) return `wrap(${toArray(node.props.children).map((n) => describeNode(n as ReactNode))})`;
  return `<${String(node.key)}>`;
};
const shape = (nodes: ReactNode[]) => nodes.map(describeNode);
const order = (top: string[], sections: Record<string, string[]> = {}): NavOrder => ({ top, sections });

describe('flatten', () => {
  test('unwraps nested fragments and prefixes their children keys with the fragment keys', () => {
    const nodes = nav.flatten([fragment('a', link('/x'), fragment('b', link('/y'))), link('/z')]);
    assert.deepEqual(shape(nodes), ['/x', '/y', '/z']);
    assert.deepEqual(
      nodes.map((node) => (node as unknown as El).key),
      ['a//x', 'a/b//y', '/z'],
    );
  });

  test('drops empty slots like React does', () => {
    assert.deepEqual(shape(nav.flatten([null, false, link('/x'), undefined])), ['/x']);
  });
});

describe('splitHeader', () => {
  test('links and dividers go to the menu, everything else stays in the dock', () => {
    const logo = el('logo', { key: 'logo' });
    const search = el('search', { key: 'search' });
    const { dock, nav: links } = nav.splitHeader(fragment('h', logo, search, link('/home'), divider('d')));
    assert.deepEqual(shape(dock), ['<header/h/logo>', '<header/h/search>']);
    assert.deepEqual(shape(links), ['/home', '---']);
  });
});

describe('groupNav', () => {
  test('a labelled divider opens a section, an unlabelled one closes it and stays a rule', () => {
    const entries = nav.groupNav([
      link('/a'),
      divider('s', 'Files'),
      link('/b'),
      link('/c'),
      divider('r'),
      link('/d'),
    ]);
    assert.deepEqual(
      entries.map((entry) => (entry.kind === 'section' ? `${entry.label}: ${shape(entry.items)}` : describeNode(entry.node))),
      ['/a', 'Files: /b,/c', '---', '/d'],
    );
  });

  test('a section runs to the next labelled divider', () => {
    const entries = nav.groupNav([divider('s1', 'One'), link('/a'), divider('s2', 'Two'), link('/b')]);
    assert.deepEqual(
      entries.map((entry) => entry.kind === 'section' && [entry.label, shape(entry.items)]),
      [
        ['One', ['/a']],
        ['Two', ['/b']],
      ],
    );
  });
});

describe('findLink and navNodeId', () => {
  test('finds the link inside a permission wrapper', () => {
    const wrapped = el(Wrapper, { key: 'w' }, link('/files'));
    assert.equal(nav.findLink(wrapped)?.to, '/files');
    assert.equal(nav.navNodeId(wrapped), navLinkId('/files'));
  });

  test('anything without a link, render props included, has no id', () => {
    assert.equal(nav.navNodeId(divider('d', 'Files')), null);
    assert.equal(nav.navNodeId(el(Wrapper, { children: () => link('/x') })), null);
    assert.equal(nav.navNodeId('text'), null);
  });
});

describe('arrangeMenu', () => {
  const menu = [link('/a'), link('/b'), divider('s', 'Files'), link('/c'), link('/d'), divider('r'), link('/e')];
  const [files] = nav.groupNav(menu).filter((entry) => entry.kind === 'section');
  const FILES = files?.kind === 'section' ? files.id : '';
  const [A, B, E] = ['/a', '/b', '/e'].map(navLinkId);

  test('no saved order returns the nodes as they came', () => {
    assert.equal(nav.arrangeMenu(menu, [EMPTY_NAV_ORDER, EMPTY_NAV_ORDER]), menu);
  });

  test('moves top level links and reorders inside a section; a plain rule keeps its slot', () => {
    const saved = order([B, A, FILES, E], { [FILES]: [navLinkId('/d'), navLinkId('/c')] });
    assert.deepEqual(shape(nav.arrangeMenu(menu, [saved])), ['/b', '/a', '[Files]', '/d', '/c', '---', '/e']);
  });

  test('a link the order does not know follows the entry core shows before it', () => {
    assert.deepEqual(shape(nav.arrangeMenu(menu, [order([E, A, FILES])])), [
      '/e',
      '/a',
      '/b',
      '---',
      '[Files]',
      '/c',
      '/d',
    ]);
  });

  test('later orders apply over earlier ones (the site, then the user)', () => {
    const site = order([B, A, FILES, E]);
    const own = order([E, B, A, FILES]);
    assert.deepEqual(shape(nav.arrangeMenu(menu, [site, own])), ['/e', '/b', '/a', '---', '[Files]', '/c', '/d']);
  });

  test('a link moved right after a section gets a closing rule so it does not join the section', () => {
    const arranged = nav.arrangeMenu(menu, [order([FILES, A, B, E])]);
    assert.deepEqual(shape(arranged), ['[Files]', '/c', '/d', '---', '/a', '/b', '---', '/e']);
    assert.equal((arranged[3] as unknown as El).key, `nebula-close/${FILES}`);
    // the menu grouped again keeps /a out of the section
    assert.deepEqual(
      nav.groupNav(arranged).map((entry) => (entry.kind === 'section' ? shape(entry.items) : describeNode(entry.node))),
      [['/c', '/d'], '---', '/a', '/b', '---', '/e'],
    );
  });
});

describe('swapLink and swapElements', () => {
  test('swapLink replaces the link and keeps its wrapper', () => {
    const swapped = nav.swapLink(el(Wrapper, { key: 'w' }, link('/files')), (props) => link(`${props.to}/new`));
    assert.equal(describeNode(swapped), 'wrap(/files/new)');
  });

  test('swapElements walks fragments but not into other elements', () => {
    const tree = [fragment('f', link('/a'), el(Wrapper, { key: 'w' }, link('/b'))), link('/c')];
    const swapped = nav.swapElements(tree, (element) => (element.type === Link ? divider('x') : undefined));
    assert.deepEqual(shape(nav.flatten(swapped)), ['---', 'wrap(/b)', '---']);
  });
});

describe('isNavActive', () => {
  test('matches the link path, a trailing /* as a prefix', () => {
    assert.equal(nav.isNavActive(link('/server/1/files/*'), '/server/1/files/edit'), true);
    assert.equal(nav.isNavActive(link('/server/1', { end: true }), '/server/1/files'), false);
    assert.equal(nav.isNavActive(link('/server/1'), '/server/1/files'), true);
  });

  test('extra active patterns count, links off the panel never do', () => {
    assert.equal(nav.isNavActive(link('/admin/nodes', { activeMatches: ['/admin/node'] }), '/admin/node/3'), true);
    assert.equal(nav.isNavActive(link('https://docs.example.com'), '/'), false);
    assert.equal(nav.isNavActive(divider('d'), '/'), false);
  });
});

describe('leavesServer', () => {
  test("the links the one-row bar shows as icons: out of the server, not its own pages or other links", () => {
    for (const to of ['/', '/admin', '/admin/servers/5a100000']) assert.equal(leavesServer(to), true, to);
    for (const to of ['/server/5a100000', '/server/5a100000/files', '/account', '/admin/servers', 'https://a.example/'])
      assert.equal(leavesServer(to), false, to);
  });
});

describe('fitTopNav', () => {
  const fit = (widths: number[], room: number, rules: boolean[] = widths.map(() => false)) =>
    fitTopNav({ widths, rules, room, more: 50, end: 30 });

  test('every entry stays in the row when all of them fit beside the end alone, without More', () => {
    assert.equal(fit([40, 40, 40], 150), 3);
  });

  test('otherwise as many as fit beside More and the end', () => {
    assert.equal(fit([40, 40, 40, 40], 170), 2);
    assert.equal(fit([100, 40], 120), 0);
  });

  test('the row never ends on a rule or on an entry that renders nothing before More', () => {
    assert.equal(fit([40, 10, 40, 40], 140, [false, true, false, false]), 1);
    assert.equal(fit([40, 10, 0, 40, 40], 140, [false, true, false, false, false]), 1);
    assert.equal(fit([10, 40, 40], 100, [true, false, false]), 0);
  });
});

describe('moreEntries', () => {
  test('drops rules at the top, at the bottom and after another rule', () => {
    assert.deepEqual(moreEntries(['rule', 'item', 'rule', 'rule', 'item', 'rule']), [
      false,
      true,
      true,
      false,
      true,
      false,
    ]);
  });

  test('keeps a label (sidebarGroups off) only over a link, and no rule right under it', () => {
    assert.deepEqual(moreEntries(['label', 'rule', 'item', 'label', 'item', 'label']), [
      false,
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  test('sections count as content for the rules around them', () => {
    assert.deepEqual(moreEntries(['section', 'rule', 'section']), [true, true, true]);
  });
});
