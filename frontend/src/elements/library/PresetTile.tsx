import { faUsers } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Badge, Card, Group, Text, UnstyledButton } from '../../lib/core.ts';
import { isFullStylePreset, PRESETS, presetMatchesTheme } from '../../lib/presets.ts';
import { type NebulaTheme, presetLook } from '../../lib/theme.ts';
import { useExtTranslations } from '../../translations.ts';
import Swatches from './Swatches.tsx';

/** A preset's card: one button with its name and colours that lays its look over the draft; `children` sit beside it. */
export default function PresetTile({
  name,
  theme,
  active,
  kind,
  users = false,
  onApply,
  children,
}: {
  name: string;
  theme: Partial<NebulaTheme>;
  active: boolean;
  /** Built-in presets show whether they only touch colours or also replace layout, typography and motion. */
  kind?: 'colours' | 'full';
  /** Offered to users. */
  users?: boolean;
  onApply: () => void;
  children?: React.ReactNode;
}) {
  const { t } = useExtTranslations();

  return (
    <Card
      p='xs'
      className={
        active
          ? 'border-(--mantine-primary-color-filled)! ring-1 ring-(--mantine-primary-color-filled)/40 bg-(--mantine-primary-color-light)/15!'
          : undefined
      }
    >
      <div className='flex items-start gap-1'>
        <UnstyledButton
          aria-label={t('library.apply', { name })}
          aria-pressed={active}
          onClick={onApply}
          className='nebula-touch-slop group flex min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-sm px-1.5 py-1 -ms-1.5 -my-1 text-start transition-colors hover:bg-(--mantine-color-default-hover) focus-visible:ring-2 focus-visible:ring-(--mantine-primary-color-filled)'
        >
          <div className='min-w-0 flex-1'>
            <Group gap={6} wrap='nowrap'>
              <Text size='sm' fw={600} truncate>
                {name}
              </Text>
              {active ? (
                <Badge size='xs' variant='light' className='shrink-0'>
                  {t('library.active', {})}
                </Badge>
              ) : (
                <Badge
                  size='xs'
                  variant='default'
                  className='shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100'
                >
                  {t('library.applyAction', {})}
                </Badge>
              )}
            </Group>
            {kind && (
              <Text
                size='xs'
                c={kind === 'full' ? undefined : 'dimmed'}
                className={
                  kind === 'full'
                    ? 'text-(--mantine-primary-color-light-color) leading-tight mt-0.5'
                    : 'leading-tight mt-0.5'
                }
              >
                {kind === 'full' ? t('library.kindFull', {}) : t('library.kindColours', {})}
              </Text>
            )}
            {users && (
              <Text size='xs' c='dimmed' className='leading-tight mt-0.5'>
                <FontAwesomeIcon icon={faUsers} className='me-1' />
                {t('library.offered', {})}
              </Text>
            )}
          </div>
          <Swatches theme={theme} />
        </UnstyledButton>
        {children}
      </div>
    </Card>
  );
}

/** The built-in presets as tiles alone (the setup guide), their looks without the navigation layout. */
export function BuiltinPresetTiles({
  theme,
  onApply,
}: {
  theme: NebulaTheme;
  onApply: (name: string, look: Partial<NebulaTheme>) => void;
}) {
  return PRESETS.map((preset) => {
    const look = presetLook(preset.theme, false);
    return (
      <PresetTile
        key={preset.name}
        name={preset.name}
        theme={preset.theme}
        active={presetMatchesTheme(look, theme)}
        kind={isFullStylePreset(preset.theme) ? 'full' : 'colours'}
        onApply={() => onApply(preset.name, look)}
      />
    );
  });
}
