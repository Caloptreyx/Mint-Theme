import type { NebulaTheme } from '../../lib/theme.ts';
import { Stack, Switch, Text, UnstyledButton } from '../../lib/core.ts';
import { LAYOUT_PRESETS, type LayoutPreset, matchingLayoutPreset } from '../../lib/layoutPresets.ts';
import { useExtTranslations } from '../../translations.ts';
import { LayoutMock as ConsoleMock } from './ConsoleFields.tsx';
import { useApplyPatch } from './useApplyPatch.ts';

interface Props {
  theme: NebulaTheme;
  set: (patch: Partial<NebulaTheme>) => void;
}

const SURFACE = 'border-(--mantine-color-default-border) bg-(--nebula-card)';
const ACCENT = 'bg-(--mantine-color-blue-filled)';
const DIM = 'bg-(--mantine-color-dimmed)';

/** Menu links: bars in a sidebar, dots in a rail or a row. */
function Links({ dots, row = false, gap }: { dots: boolean; row?: boolean; gap: string }) {
  return (
    <span className={`flex ${row ? 'flex-row' : 'flex-col'} ${gap}`}>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className={`shrink-0 rounded-full ${dots ? 'size-1' : `h-1 ${index === 0 ? 'w-full' : 'w-3/4'}`} ${index === 0 ? ACCENT : DIM}`}
        />
      ))}
    </span>
  );
}

/**
 * A preset drawn as a desktop and a phone: the menu where it sits (a folding sidebar with its toggle, the rail, the
 * top bar), the dock across the top, the console page's slots, compact spacing, and the phone navigation.
 */
function PresetMock({ patch }: { patch: LayoutPreset['patch'] }) {
  const gap = patch.density === 'compact' ? 'gap-0.5' : 'gap-1';
  const horizontal = patch.sidebarLayout === 'horizontal';
  const slim = patch.sidebarLayout === 'slim';
  const topBar = horizontal || patch.dockPosition !== 'sidebar';

  return (
    <div className='flex size-full gap-1.5'>
      <div className={`flex min-w-0 flex-1 ${horizontal ? 'flex-col' : ''} ${gap}`}>
        {!horizontal && (
          <span
            className={`relative flex shrink-0 flex-col items-center border p-0.5 ${gap} ${SURFACE} ${slim ? 'w-2.5 rounded-full' : 'w-6 rounded-[3px]'}`}
          >
            {patch.dockPosition === 'sidebar' && <span className={`h-1.5 w-full shrink-0 rounded-[2px] ${ACCENT}`} />}
            <Links dots={slim} gap={gap} />
            {patch.sidebarCollapse !== 'off' && (
              <span className={`absolute -end-0.5 top-1/2 size-1 rounded-full border ${SURFACE}`} />
            )}
          </span>
        )}
        <div className={`flex min-w-0 flex-1 flex-col ${gap}`}>
          {topBar && (
            <span className={`flex h-2.5 shrink-0 items-center gap-1 rounded-[3px] border px-1 ${SURFACE}`}>
              <span className={`size-1.5 shrink-0 rounded-[2px] ${ACCENT}`} />
              {horizontal && <Links dots row gap='gap-1' />}
            </span>
          )}
          <ConsoleMock layout={patch.consoleLayout} />
        </div>
      </div>
      <div className='flex h-full w-6 shrink-0 flex-col overflow-hidden rounded-[5px] border-2 border-(--mantine-color-default-border)'>
        <span className={`m-0.5 min-h-0 flex-1 rounded-[2px] border ${SURFACE}`} />
        {patch.mobileNav !== 'drawer' && (
          <span
            className={`flex h-2 shrink-0 items-center justify-around border ${SURFACE} ${patch.mobileNav === 'floatingBar' ? 'mx-0.5 mb-0.5 rounded-full' : 'border-x-0 border-b-0'}`}
          >
            <span className={`size-0.5 rounded-full ${ACCENT}`} />
            <span className={`size-0.5 rounded-full ${DIM}`} />
            <span className={`size-0.5 rounded-full ${DIM}`} />
          </span>
        )}
      </div>
    </div>
  );
}

/** The layout presets as tiles; one is selected while the draft has exactly its fields. */
export function LayoutPresetTiles({
  theme,
  onApply,
}: {
  theme: NebulaTheme;
  onApply: (name: string, patch: LayoutPreset['patch']) => void;
}) {
  const { t } = useExtTranslations();
  const active = matchingLayoutPreset(theme)?.id;

  return (
    <div className='grid grid-cols-2 gap-2'>
      {LAYOUT_PRESETS.map((preset) => {
        const selected = preset.id === active;
        const name = t(preset.name, {});
        return (
          <UnstyledButton
            key={preset.id}
            aria-pressed={selected}
            aria-label={t('library.apply', { name })}
            onClick={() => onApply(name, preset.patch)}
            className='flex flex-col gap-1 text-start'
          >
            <div
              aria-hidden
              className={`h-20 overflow-hidden rounded-md border p-2 bg-(--mantine-color-body) transition-colors ${
                selected
                  ? 'border-(--mantine-color-blue-filled) ring-1 ring-(--mantine-color-blue-filled)'
                  : 'border-(--mantine-color-default-border) hover:border-(--mantine-color-dimmed)'
              }`}
            >
              <PresetMock patch={preset.patch} />
            </div>
            <Text size='xs' fw={selected ? 600 : 500} c={selected ? undefined : 'dimmed'}>
              {name}
            </Text>
            <Text size='xs' c='dimmed' className='leading-tight'>
              {t(`editor.layoutPresets.details.${preset.id}`, {})}
            </Text>
          </UnstyledButton>
        );
      })}
    </div>
  );
}

/**
 * Layout presets (the Navigation group's first section): tiles that lay a preset's navigation, density and server
 * pages over the draft as one undo step, with the toast look presets show. Below, what users may choose for themselves
 * on their account page (`userLayout`).
 */
export default function LayoutPresetsField({ theme, set }: Props) {
  const { t } = useExtTranslations();
  const apply = useApplyPatch(theme, set);

  return (
    <Stack gap='xl'>
      <div>
        <Text size='sm' fw={500}>
          {t('editor.layoutPresets.label', {})}
        </Text>
        <Text size='xs' c='dimmed'>
          {t('editor.layoutPresets.description', {})}
        </Text>
        <div className='mt-1.5'>
          <LayoutPresetTiles theme={theme} onApply={apply} />
        </div>
      </div>
      <Stack gap='md'>
        <Text size='xs' fw={600} tt='uppercase' c='dimmed' className='tracking-wider'>
          {t('editor.layoutPresets.usersTitle', {})}
        </Text>
        <Switch
          label={t('editor.layoutPresets.userNavigation', {})}
          description={t('editor.layoutPresets.userNavigationDescription', {})}
          checked={theme.userLayout.navigation}
          onChange={(e) => set({ userLayout: { ...theme.userLayout, navigation: e.currentTarget.checked } })}
        />
        <Switch
          label={t('editor.layoutPresets.userDensity', {})}
          description={t('editor.layoutPresets.userDensityDescription', {})}
          checked={theme.userLayout.density}
          onChange={(e) => set({ userLayout: { ...theme.userLayout, density: e.currentTarget.checked } })}
        />
      </Stack>
    </Stack>
  );
}
