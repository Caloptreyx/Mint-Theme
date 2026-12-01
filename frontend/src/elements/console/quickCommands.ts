// The commands widget's second list: the visitor's own command snippets (core's, from the server store) that apply
// to the open server. No runtime imports, so tests/quickCommands.test.ts can load it.
import type { ConsoleCommand } from '../../lib/theme.ts';

/**
 * The part of core's command snippet the widget reads. Panel 1.2.1 scopes a snippet with `eggs` (empty: every egg),
 * 1.2.11+ with a `matcher` tree; both are read defensively since the store's type differs between them.
 */
export interface SnippetLike {
  uuid: string;
  name: string;
  command: string;
  eggs?: readonly string[];
  matcher?: unknown;
}

export interface SnippetCommand extends ConsoleCommand {
  key: string;
}

// oxlint-disable-next-line no-control-regex -- a snippet's name is one button label, so they are dropped
const CONTROL = /[\u0000-\u001f\u007f]/g;

/**
 * Whether a 1.2.11+ matcher selects the egg: true, false, or null when it holds a kind Mint does not know (a newer
 * panel's), which the caller leaves to the server's own filtering.
 */
export function matcherSelects(matcher: unknown, egg: string): boolean | null {
  if (!matcher || typeof matcher !== 'object') return null;
  const m = matcher as { type?: unknown; matchers?: unknown; matcher?: unknown; eggs?: unknown };
  switch (m.type) {
    case 'never':
      return false;
    case 'all':
      return true;
    case 'eggs':
      return Array.isArray(m.eggs) ? m.eggs.includes(egg) : null;
    case 'not': {
      const inner = matcherSelects(m.matcher, egg);
      return inner === null ? null : !inner;
    }
    case 'and':
    case 'or': {
      if (!Array.isArray(m.matchers)) return null;
      const results = m.matchers.map((entry) => matcherSelects(entry, egg));
      // `and` is settled by one false, `or` by one true; an unknown matcher only matters when nothing settles it
      const decisive = m.type === 'or';
      if (results.includes(decisive)) return decisive;
      return results.includes(null) ? null : !decisive;
    }
    default:
      return null;
  }
}

/** Whether the snippet applies to the egg; core's API already filters by egg, this drops a list left from another server. */
export function snippetApplies(snippet: SnippetLike, egg: string): boolean {
  if (snippet.matcher !== undefined) return matcherSelects(snippet.matcher, egg) ?? true;
  if (Array.isArray(snippet.eggs)) return snippet.eggs.length === 0 || snippet.eggs.includes(egg);
  return true;
}

/**
 * The snippets for this egg as buttons, in core's order. The command goes out exactly as core's console sends a
 * picked snippet (trimmed, line breaks kept); the name loses control characters.
 * None without a name or command, and none sending what a site button or an earlier snippet already sends.
 */
export function snippetCommands(
  snippets: readonly SnippetLike[],
  egg: string,
  site: readonly ConsoleCommand[],
): SnippetCommand[] {
  const sent = new Set(site.map((entry) => entry.command));
  const out: SnippetCommand[] = [];
  for (const snippet of snippets) {
    if (!snippetApplies(snippet, egg)) continue;
    const label = snippet.name.replace(CONTROL, '').trim();
    const command = snippet.command.trim();
    if (!label || !command || sent.has(command)) continue;
    sent.add(command);
    out.push({ key: snippet.uuid, label, command });
  }
  return out;
}
