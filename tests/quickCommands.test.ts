// The console commands widget's snippet list: only snippets for the open server's egg (both core snippet shapes),
// sent as core's console sends a picked snippet, and no button sending what another already sends.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  matcherSelects,
  type SnippetLike,
  snippetApplies,
  snippetCommands,
} from '../frontend/src/elements/console/quickCommands.ts';

const EGG = 'egg-paper';
const snippet = (uuid: string, over: Partial<SnippetLike> = {}): SnippetLike => ({
  uuid,
  name: uuid,
  command: `say ${uuid}`,
  ...over,
});

describe('which snippets apply', () => {
  test('1.2.1 eggs lists: empty is every egg', () => {
    assert.equal(snippetApplies(snippet('a', { eggs: [] }), EGG), true);
    assert.equal(snippetApplies(snippet('a', { eggs: [EGG, 'egg-vanilla'] }), EGG), true);
    assert.equal(snippetApplies(snippet('a', { eggs: ['egg-vanilla'] }), EGG), false);
  });

  test('1.2.11+ matchers', () => {
    assert.equal(matcherSelects({ type: 'all' }, EGG), true);
    assert.equal(matcherSelects({ type: 'never' }, EGG), false);
    assert.equal(matcherSelects({ type: 'eggs', eggs: ['egg-vanilla'] }, EGG), false);
    assert.equal(matcherSelects({ type: 'not', matcher: { type: 'eggs', eggs: ['egg-vanilla'] } }, EGG), true);
    const paperOrVanilla = {
      type: 'or',
      matchers: [
        { type: 'eggs', eggs: ['egg-vanilla'] },
        { type: 'eggs', eggs: [EGG] },
      ],
    };
    assert.equal(matcherSelects(paperOrVanilla, EGG), true);
    assert.equal(matcherSelects({ type: 'and', matchers: [{ type: 'all' }, { type: 'never' }] }, EGG), false);
  });

  test("a matcher kind Mint does not know is left to the server's filtering, unless the rest settles it", () => {
    const unknown = { type: 'nests', nests: ['x'] };
    assert.equal(matcherSelects(unknown, EGG), null);
    assert.equal(snippetApplies(snippet('a', { matcher: unknown }), EGG), true);
    assert.equal(snippetApplies(snippet('a', { matcher: { type: 'not', matcher: unknown } }), EGG), true);
    assert.equal(matcherSelects({ type: 'and', matchers: [unknown, { type: 'never' }] }, EGG), false);
    assert.equal(matcherSelects({ type: 'or', matchers: [unknown, { type: 'all' }] }, EGG), true);
    assert.equal(matcherSelects({ type: 'and', matchers: [unknown, { type: 'all' }] }, EGG), null);
  });

  test('a matcher wins over a stale eggs field', () => {
    assert.equal(snippetApplies(snippet('a', { eggs: [], matcher: { type: 'never' } }), EGG), false);
  });
});

describe('snippetCommands', () => {
  test("keeps core's order and drops snippets for other eggs", () => {
    const list = [
      snippet('b', { eggs: [] }),
      snippet('other', { eggs: ['egg-vanilla'] }),
      snippet('a', { matcher: { type: 'eggs', eggs: [EGG] } }),
    ];
    assert.deepEqual(
      snippetCommands(list, EGG, []).map((entry) => entry.label),
      ['b', 'a'],
    );
  });

  test("the command goes out as core's console sends it: trimmed, line breaks kept; the name is one line", () => {
    const [entry] = snippetCommands([snippet('a', { name: ' Save\n', command: ' save-all\nstop\n' })], EGG, []);
    assert.deepEqual(entry, { key: 'a', label: 'Save', command: 'save-all\nstop' });
  });

  test("a site button's command or an earlier snippet's is not repeated, nor an empty one kept", () => {
    const list = [
      snippet('dup-site', { command: 'save-all' }),
      snippet('first', { command: 'list' }),
      snippet('dup-first', { command: ' list ' }),
      snippet('blank', { command: '\n' }),
    ];
    assert.deepEqual(
      snippetCommands(list, EGG, [{ label: 'Save', command: 'save-all' }]).map((entry) => entry.key),
      ['first'],
    );
  });
});
