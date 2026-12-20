import { faTableCellsLarge } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { LAYOUT_CHOICE_SCHEMA, useNebulaTheme } from '../../lib/apply.ts';
import { removeUserSetting, Select, setUserSetting, TitleCard, useUserSetting } from '../../lib/core.ts';
import {
  LAYOUT_CHOICE_KEY,
  LAYOUT_PRESETS,
  type LayoutChoice,
  NO_LAYOUT_CHOICE,
  parseLayoutChoice,
  storedLayoutChoice,
} from '../../lib/layoutPresets.ts';
import { DENSITIES } from '../../lib/theme.ts';
import { useExtTranslations } from '../../translations.ts';

/**
 * The account page's layout picker, a card in core's account grid beside ThemeChoiceCard: a layout preset's
 * navigation and the density, each only while the site's `userLayout` allows it, '' being the site's. Stored in the
 * core user setting `nebula::layout_choice`, so it follows the user across devices; `lib/apply.ts` repaints as soon as
 * it changes. Hidden while neither is allowed.
 */
export default function LayoutChoiceCard({ requireTwoFactorActivation }: { requireTwoFactorActivation?: boolean }) {
  const { t } = useExtTranslations();
  const { userLayout } = useNebulaTheme();
  const [choice] = useUserSetting(LAYOUT_CHOICE_KEY, LAYOUT_CHOICE_SCHEMA, NO_LAYOUT_CHOICE);

  if (!userLayout.navigation && !userLayout.density) return null;

  /** An empty choice removes the setting, so nothing is left behind once both are the site's again. */
  const save = (next: LayoutChoice) => {
    const stored = storedLayoutChoice(next);
    if (stored) setUserSetting(LAYOUT_CHOICE_KEY, stored);
    else removeUserSetting(LAYOUT_CHOICE_KEY);
  };

  return (
    <TitleCard
      title={t('library.layoutChoice.title', {})}
      icon={<FontAwesomeIcon icon={faTableCellsLarge} />}
      // after ThemeChoiceCard (order-70); blurred like core's cards until 2FA is set up
      className={`h-full order-71${requireTwoFactorActivation ? ' blur-xs pointer-events-none select-none' : ''}`}
    >
      {/* TitleCard takes no inert; the selects are what must stop working while locked */}
      <div inert={requireTwoFactorActivation} className='flex flex-col gap-4'>
        {userLayout.navigation && (
          <Select
            label={t('library.layoutChoice.navigation', {})}
            description={t('library.layoutChoice.navigationDescription', {})}
            value={choice.navigation ?? ''}
            data={[
              { value: '', label: t('library.layoutChoice.default', {}) },
              ...LAYOUT_PRESETS.map((preset) => ({ value: preset.id, label: t(preset.name, {}) })),
            ]}
            onChange={(value) =>
              save({ ...choice, navigation: undefined, ...parseLayoutChoice({ navigation: value }) })
            }
          />
        )}
        {userLayout.density && (
          <Select
            label={t('library.layoutChoice.density', {})}
            description={t('library.layoutChoice.densityDescription', {})}
            value={choice.density ?? ''}
            data={[
              { value: '', label: t('library.layoutChoice.default', {}) },
              ...DENSITIES.map((density) => ({
                value: density,
                label: t(`library.layoutChoice.densities.${density}`, {}),
              })),
            ]}
            onChange={(value) => save({ ...choice, density: undefined, ...parseLayoutChoice({ density: value }) })}
          />
        )}
      </div>
    </TitleCard>
  );
}
