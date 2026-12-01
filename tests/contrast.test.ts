// fixContrast() and fixAllContrast(): the editor's 'Fix' buttons. Run with `node --test "tests/*.test.ts"`.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { mix } from '../frontend/src/lib/color.ts';
import { type ContrastIssue, contrastIssues, fixAllContrast, fixContrast } from '../frontend/src/lib/contrast.ts';
import { DEFAULT_THEME, type NebulaTheme } from '../frontend/src/lib/theme.ts';

const theme = (patch: Partial<NebulaTheme>): NebulaTheme => ({ ...DEFAULT_THEME, ...patch });

const same = (a: ContrastIssue, b: ContrastIssue) =>
  a.fg === b.fg && a.bg === b.bg && a.role === b.role && a.min === b.min;
const has = (t: NebulaTheme, issue: ContrastIssue) => contrastIssues(t).some((other) => same(other, issue));

function findIssue(t: NebulaTheme, match: Partial<ContrastIssue>): ContrastIssue {
  const issue = contrastIssues(t).find((i) =>
    (Object.keys(match) as (keyof ContrastIssue)[]).every((k) => i[k] === match[k]),
  );
  assert.ok(issue, `expected an issue like ${JSON.stringify(match)}`);
  return issue;
}

/**
 * Asserts the fix only sets `issue.fg`, clears the issue, and is the first 1% step from `start` (the colour
 * painted before) toward black or white that does: the step before it still fails.
 */
function assertJustEnough(t: NebulaTheme, issue: ContrastIssue, start: string) {
  const patch = fixContrast(t, issue);
  assert.ok(patch, 'expected a fix');
  assert.deepEqual(Object.keys(patch), [issue.fg]);
  const color = patch[issue.fg] as string;
  assert.match(color, /^#[0-9a-f]{6}$/);
  assert.notEqual(color, start);
  assert.equal(has({ ...t, ...patch }, issue), false, 'the fix must clear the issue');

  const found = ['#000000', '#ffffff'].flatMap((target) => {
    const step = Array.from({ length: 100 }, (_, i) => i + 1).find((s) => mix(target, start, s / 100) === color);
    return step ? [{ target, step }] : [];
  });
  assert.ok(found.length, `${color} is not a 1% step from ${start}`);
  const { target, step } = found[0];
  const before = mix(target, start, (step - 1) / 100);
  assert.equal(has({ ...t, [issue.fg]: before }, issue), true, `${before} already passes, so ${color} overshoots`);
  return color;
}

describe('fixContrast', () => {
  test('dim body text on the background', () => {
    const t = theme({ text: '#555555' });
    assertJustEnough(t, findIssue(t, { fg: 'text', bg: 'background' }), '#555555');
  });

  test('derived muted text starts from the colour painted', () => {
    const t = theme({ text: '#555555' });
    const issue = findIssue(t, { fg: 'textMuted', bg: 'surface' });
    assert.equal(t.textMuted, '');
    const patch = fixContrast(t, issue);
    assert.ok(patch?.textMuted);
    assert.equal(has({ ...t, ...patch }, issue), false);
  });

  test('links on the dark surface move the accent', () => {
    const t = theme({ accent: '#202040' });
    assertJustEnough(t, findIssue(t, { fg: 'accent', bg: 'surface', role: 'links' }), '#202040');
  });

  test('light links never fail on their own: they fall back to the ink, and the ink is what gets fixed', () => {
    const t = theme({ lightText: '#888888' });
    assert.equal(has(t, { fg: 'accent', bg: 'lightSurface', role: 'links', ratio: 0, min: 4.5 }), false);
    assertJustEnough(t, findIssue(t, { fg: 'lightText', bg: 'lightSurface', role: undefined }), '#888888');
  });

  test('an empty text on accent derives an ink that reads, so only a set one is reported', () => {
    assert.equal(has(theme({ accent: '#ffe066' }), { fg: 'textOnAccent', bg: 'accent', role: 'accentFills', ratio: 0, min: 4.5 }), false);
    const t = theme({ accent: '#ffe066', textOnAccent: '#ffffff' });
    assert.equal(findIssue(t, { fg: 'textOnAccent', role: 'accentFills' }).min, 4.5);
  });

  test("text on a fill takes the palette's own ink before a grey", () => {
    // white on a bright accent: the theme's background reads there, so no mid grey step
    const t = theme({ accent: '#ffe066', textOnAccent: '#ffffff' });
    const issue = findIssue(t, { fg: 'textOnAccent', role: 'accentFills' });
    assert.deepEqual(fixContrast(t, issue), { textOnAccent: t.background });
    assert.equal(has({ ...t, textOnAccent: t.background }, issue), false);
    // a dark fill skips the dark candidates and takes the theme's text
    const dark = theme({ accent: '#202860', textOnAccent: '#000000' });
    assert.deepEqual(fixContrast(dark, findIssue(dark, { fg: 'textOnAccent', role: 'accentFills' })), { textOnAccent: dark.text });
  });

  test('filled button text starts from text on accent, then the palette', () => {
    const t = theme({ buttonStyle: 'filled', buttonColor: '#ffe066', textOnAccent: '#eeeeee' });
    const issue = findIssue(t, { fg: 'buttonText', bg: 'buttonColor' });
    assert.deepEqual(fixContrast(t, issue), { buttonText: t.background });
    // empty, the derived ink of the button colour already reads
    assert.equal(has(theme({ buttonStyle: 'filled', buttonColor: '#ffe066' }), issue), false);
  });

  test("a tinted button's derived label moves its button colour", () => {
    const t = theme({ buttonColor: '#ffe066' });
    const issue = findIssue(t, { fg: 'buttonColor', role: 'buttonLabel' });
    assert.equal(issue.bg, 'lightSurface');
    assertJustEnough(t, issue, '#ffe066');
  });

  test('light mode text', () => {
    const t = theme({ lightText: '#bbbbbb' });
    assertJustEnough(t, findIssue(t, { fg: 'lightText', bg: 'lightBackground' }), '#bbbbbb');
    assertJustEnough(t, findIssue(t, { fg: 'lightText', bg: 'lightSurface', role: undefined }), '#bbbbbb');
  });

  test('null when no colour of the field clears it', () => {
    // a tinted label is mixed from the button colour, as its fill is: on a mid grey light surface neither a dark
    // nor a light button colour reads at 4.5:1
    const t = theme({ lightSurface: '#777777' });
    assert.equal(fixContrast(t, findIssue(t, { fg: 'buttonColor', role: 'buttonLabel' })), null);
  });
});

describe('fixAllContrast', () => {
  test('nothing to do on a passing theme', () => {
    assert.deepEqual(fixAllContrast(DEFAULT_THEME), { patch: {}, unfixed: [] });
  });

  for (const [name, patch] of [
    ['several fields', { text: '#555555', accent: '#ffe066', textOnAccent: '#ffffff', lightText: '#bbbbbb' }],
    ['filled buttons', { buttonStyle: 'filled', buttonColor: '#ffe066', accent: '#202040' }],
    ['an unfixable pair', { lightSurface: '#777777', text: '#444444' }],
  ] as [string, Partial<NebulaTheme>][]) {
    test(`leaves no fixable issue: ${name}`, () => {
      const t = theme(patch);
      assert.ok(contrastIssues(t).length);
      const { patch: fix, unfixed } = fixAllContrast(t);
      // only foreground fields move, never a background or surface
      const foregrounds = ['accent', 'text', 'textMuted', 'textFaint', 'line', 'textOnAccent', 'buttonColor', 'buttonText', 'lightText', 'success', 'warning', 'danger'];
      for (const key of Object.keys(fix)) assert.ok(foregrounds.includes(key), key);
      const fixed = { ...t, ...fix };
      assert.deepEqual(unfixed, contrastIssues(fixed));
      for (const issue of unfixed) assert.equal(fixContrast(fixed, issue), null, `${issue.fg} on ${issue.bg}`);
    });
  }

  test('reports what it could not fix', () => {
    const { unfixed } = fixAllContrast(theme({ lightSurface: '#777777' }));
    assert.ok(unfixed.some((i) => i.fg === 'buttonColor' && i.role === 'buttonLabel'));
  });
});
