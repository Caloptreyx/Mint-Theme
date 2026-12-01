// Every language file has exactly the English keys of frontend/src/translations.ts: a renamed or new English key
// would otherwise fall back to English (or a raw key) in 17 languages without anyone noticing.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// translations.ts only needs `defineTranslations` from the panel's `shared` package, stubbed here to hand back its input
registerHooks({
  resolve: (specifier, context, nextResolve) =>
    specifier === 'shared'
      ? {
          url: `data:text/javascript,${encodeURIComponent(
            'export const defineTranslations = (data) => ({ ...data, useTranslations() {}, getTranslations() {} });',
          )}`,
          shortCircuit: true,
        }
      : nextResolve(specifier, context),
});
// imported after the hook above is in place, which a static import would run before
const { default: english } = (await import('../frontend/src/translations.ts')) as unknown as {
  default: { items: unknown; translations: unknown };
};

/** `a.b.c` for every string leaf, plus a marker for anything that is neither a string nor an object. */
function flatKeys(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') return [prefix];
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [`${prefix} (not a string)`];
  return Object.entries(value).flatMap(([key, inner]) => flatKeys(inner, prefix ? `${prefix}.${key}` : key));
}

const DIR = new URL('../frontend/public/translations/', import.meta.url);
const EXPECTED = {
  items: new Set(flatKeys(english.items)),
  translations: new Set(flatKeys(english.translations)),
};
const languages = readdirSync(DIR, { withFileTypes: true }).filter((entry) => entry.isDirectory());

test('there are language files', () => {
  assert.ok(languages.length > 0);
});

for (const { name } of languages) {
  test(`${name} has exactly the English keys`, () => {
    const file = JSON.parse(readFileSync(new URL(`${name}/dev.caloptreyx.mint.json`, DIR), 'utf8')) as Record<
      string,
      unknown
    >;
    const problems: string[] = [];
    for (const part of ['items', 'translations'] as const) {
      const keys = new Set(flatKeys(file[part] ?? {}));
      const missing = [...EXPECTED[part]].filter((key) => !keys.has(key));
      const extra = [...keys].filter((key) => !EXPECTED[part].has(key));
      if (missing.length) problems.push(`missing in ${part}:\n  ${missing.join('\n  ')}`);
      if (extra.length) problems.push(`not in English ${part}:\n  ${extra.join('\n  ')}`);
    }
    assert.equal(problems.length, 0, `${name}/dev.caloptreyx.mint.json\n${problems.join('\n')}`);
  });
}
