import { faPlus, faRotateLeft, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ColorInput, Slider } from '@mantine/core';
import { derivedColors } from '../../lib/color.ts';
import { contrastIssues, fixAllContrast, fixContrast } from '../../lib/contrast.ts';
import { ActionIcon, Button, Card, Group, Stack, Switch, Text, TextInput } from '../../lib/core.ts';
import { FONT_STACKS, MONO_FONT_STACKS } from '../../lib/css/colors.ts';
import { toHexColor } from '../../lib/editorDraft.ts';
import { COLOR_GROUPS } from '../../lib/editorSearch.ts';
import {
  type Article,
  BUTTON_STYLES,
  FONTS,
  type Font,
  MAX_ARTICLES,
  MONO_FONTS,
  type MonoFont,
  type NebulaTheme,
} from '../../lib/theme.ts';
import { useExtTranslations } from '../../translations.ts';
import PresetsSection from '../library/PresetsSection.tsx';
import SchedulesSection from '../library/SchedulesSection.tsx';
import AuthLayoutFields, { AuthTextFields, SupportLinksFields } from './AuthLayoutFields.tsx';
import BoxFields from './BoxFields.tsx';
import ChoiceCards from './ChoiceCards.tsx';
import ConsoleLayoutField from './ConsoleLayoutField.tsx';
import { ContrastSummary, ContrastWarnings } from './ContrastWarnings.tsx';
import EggImagesField from './EggImagesField.tsx';
import EmailFields from './EmailFields.tsx';
import FaviconField from './FaviconField.tsx';
import InterfaceField, { TabStyleField, ToastStyleField } from './InterfaceField.tsx';
import LayoutField from './LayoutField.tsx';
import LayoutPresetsField from './LayoutPresetsField.tsx';
import MotionFields from './MotionFields.tsx';
import NavOrderField from './NavOrderField.tsx';
import NavStyleFields from './NavStyleFields.tsx';
import ServerCardFields, { TableStyleField } from './ServerCardFields.tsx';
import SharingFields from './SharingFields.tsx';
import SidebarLayoutFields from './SidebarLayoutFields.tsx';
import { ButtonStyleMock, BlockMock, FontMock, GlassMock, InputMock } from './StyleMocks.tsx';
import UrlInput from './UrlInput.tsx';

const HEX = /^#[0-9a-f]{6}$/i;
/** The block opacity the Glassy hint offers: enough see-through for the blur to show, cards still readable. */
const GLASS_OPACITY = 85;
const FONT_LABELS = {
  exo: 'editor.fontExo',
  montserrat: 'editor.fontMontserrat',
  outfit: 'editor.fontOutfit',
  jakarta: 'editor.fontJakarta',
  space: 'editor.fontSpace',
  panel: 'editor.fontPanel',
} as const satisfies Record<Font, string>;
const MONO_FONT_LABELS = {
  panel: 'editor.fontPanel',
  jetbrains: 'editor.monoFontJetbrains',
  fira: 'editor.monoFontFira',
} as const satisfies Record<MonoFont, string>;

export type Section =
  | 'presets'
  | 'schedules'
  | 'colours'
  | 'style'
  | 'background'
  | 'sharing'
  | 'layouts'
  | 'sidebar'
  | 'menu'
  | 'menuOrder'
  | 'home'
  | 'console'
  | 'servers'
  | 'login'
  | 'emails'
  | 'interface'
  | 'motion'
  | 'components';

interface Props {
  section: Section;
  theme: NebulaTheme;
  /** The last valid version of the draft: half-typed colours would turn derived values and ratios into NaN. */
  valid: NebulaTheme;
  set: (patch: Partial<NebulaTheme>) => void;
}

function Labelled({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div>
      <Group justify='space-between' mb={6}>
        <Text size='sm' fw={500}>
          {label}
        </Text>
        {value && (
          <Text size='xs' c='dimmed'>
            {value}
          </Text>
        )}
      </Group>
      {children}
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <Text size='xs' fw={600} tt='uppercase' c='dimmed' className='tracking-wider'>
      {children}
    </Text>
  );
}

export default function Sections({ section, theme, valid, set }: Props) {
  const { t } = useExtTranslations();
  const derived = derivedColors(valid) as Record<string, string>;

  const setArticle = (index: number, patch: Partial<Article>) =>
    set({ articles: theme.articles.map((a, i) => (i === index ? { ...a, ...patch } : a)) });

  switch (section) {
    case 'presets':
      return <PresetsSection theme={theme} set={set} />;
    case 'schedules':
      return <SchedulesSection />;
    case 'colours': {
      const issues = contrastIssues(valid);
      // fixes come from the valid draft and go through `set`, so each is one undo step
      const fixes = issues.map((issue) => fixContrast(valid, issue));
      const fixAll = issues.length ? fixAllContrast(valid).patch : {};
      return (
        <Stack gap='lg'>
          <ContrastSummary issues={issues} fixes={fixes} fixAll={fixAll} onFix={set} />
          {COLOR_GROUPS.map(({ group, keys, optional }) => (
            <Stack gap='xs' key={group}>
              <Heading>{t(`editor.group.${group}`, {})}</Heading>
              {keys.map((key) => (
                <div key={key}>
                  <ColorInput
                    label={t(`editor.${key}`, {})}
                    eyeDropperButtonProps={{ 'aria-label': t('editor.pickColor', { name: t(`editor.${key}`, {}) }) }}
                    description={
                      optional
                        ? !theme[key]
                          ? t('editor.derived', {})
                          : undefined
                        : t(
                            `editor.${key as 'accent' | 'highlight' | 'background' | 'surface' | 'text'}Description`,
                            {},
                          )
                    }
                    value={theme[key] || derived[key] || ''}
                    error={theme[key] && !HEX.test(theme[key]) ? t('editor.colorInvalid', {}) : undefined}
                    onChange={(value) => set({ [key]: value })}
                    // Mantine also takes #fff, rgb() and hsl(); the theme only stores #rrggbb
                    onBlur={() => {
                      const hex = toHexColor(theme[key]);
                      if (hex && hex !== theme[key]) set({ [key]: hex });
                    }}
                    rightSection={
                      optional && theme[key] ? (
                        <ActionIcon
                          variant='subtle'
                          color='gray'
                          aria-label={t('editor.clearColor', { name: t(`editor.${key}`, {}) })}
                          onClick={() => set({ [key]: '' })}
                        >
                          <FontAwesomeIcon icon={faRotateLeft} />
                        </ActionIcon>
                      ) : undefined
                    }
                  />
                  <ContrastWarnings field={key} issues={issues} fixes={fixes} onFix={set} />
                </div>
              ))}
            </Stack>
          ))}
        </Stack>
      );
    }
    case 'style':
      return (
        <Stack gap='lg'>
          <ChoiceCards
            label={t('editor.font', {})}
            columns={3}
            value={theme.font}
            choices={FONTS.map((font) => ({
              value: font,
              label: t(FONT_LABELS[font], {}),
              preview: <FontMock family={FONT_STACKS[font]} />,
            }))}
            onChange={(font) => set({ font })}
          />
          <ChoiceCards
            label={t('editor.monoFont', {})}
            description={t('editor.monoFontDescription', {})}
            columns={3}
            value={theme.monoFont}
            choices={MONO_FONTS.map((monoFont) => ({
              value: monoFont,
              label: t(MONO_FONT_LABELS[monoFont], {}),
              preview: <FontMock family={MONO_FONT_STACKS[monoFont]} mono />,
            }))}
            onChange={(monoFont) => set({ monoFont })}
          />
          <ChoiceCards
            label={t('editor.buttonStyle', {})}
            value={theme.buttonStyle}
            choices={BUTTON_STYLES.map((buttonStyle) => ({
              value: buttonStyle,
              label: t(`editor.buttons.${buttonStyle}`, {}),
              preview: <ButtonStyleMock style={buttonStyle} label={t('editor.boxes.mockButton', {})} />,
            }))}
            onChange={(buttonStyle) => set({ buttonStyle })}
          />
          <Stack gap='md'>
            <Heading>{t('editor.blocks.title', {})}</Heading>
            <Labelled label={t('editor.radius', {})} value={`${theme.radius}px`}>
              <Slider
                min={0}
                max={24}
                thumbLabel={t('editor.radius', {})}
                value={theme.radius}
                onChange={(radius) => set({ radius })}
              />
            </Labelled>
            <div>
              <Labelled label={t('editor.blocks.opacity', {})} value={`${theme.blockOpacity}%`}>
                <Slider
                  min={0}
                  max={100}
                  thumbLabel={t('editor.blocks.opacity', {})}
                  value={theme.blockOpacity}
                  onChange={(blockOpacity) => set({ blockOpacity })}
                />
              </Labelled>
              <Text size='xs' c='dimmed' mt={6}>
                {t('editor.blocks.opacityDescription', {})}
              </Text>
            </div>
            <ChoiceCards
              label={t('editor.blocks.glass', {})}
              description={t('editor.blocks.glassHint', {})}
              value={theme.glass ? 'on' : 'off'}
              choices={[
                { value: 'off', label: t('editor.blocks.glassOff', {}), preview: <GlassMock glass={false} /> },
                { value: 'on', label: t('editor.blocks.glassOn', {}), preview: <GlassMock glass /> },
              ]}
              onChange={(value) => set({ glass: value === 'on' })}
            />
            {/* glass blurs what shows through the blocks, and nothing does while they are opaque */}
            {theme.glass && theme.blockOpacity >= 100 && (
              <Group gap='xs' wrap='nowrap' align='center' className='-mt-2'>
                <Text size='xs' c='dimmed' className='flex-1'>
                  {t('editor.blocks.glassOpaque', {})}
                </Text>
                <Button
                  size='xs'
                  variant='light'
                  className='shrink-0'
                  onClick={() => set({ blockOpacity: GLASS_OPACITY })}
                >
                  {t('editor.blocks.glassUseOpacity', { percent: GLASS_OPACITY })}
                </Button>
              </Group>
            )}
            <ChoiceCards
              label={t('editor.blocks.border', {})}
              value={theme.blockBorder ? 'on' : 'off'}
              choices={[
                { value: 'on', label: t('editor.blocks.withBorder', {}), preview: <BlockMock border /> },
                { value: 'off', label: t('editor.blocks.withoutBorder', {}), preview: <BlockMock border={false} /> },
              ]}
              onChange={(value) => set({ blockBorder: value === 'on' })}
            />
          </Stack>
          <Stack gap='md'>
            <Heading>{t('editor.elements.title', {})}</Heading>
            <Labelled label={t('editor.elementRadius', {})} value={`${theme.elementRadius}px`}>
              <Slider
                min={0}
                max={20}
                thumbLabel={t('editor.elementRadius', {})}
                value={theme.elementRadius}
                onChange={(elementRadius) => set({ elementRadius })}
              />
            </Labelled>
            <ChoiceCards
              label={t('editor.elements.inputBorder', {})}
              value={theme.inputBorder ? 'on' : 'off'}
              choices={[
                { value: 'on', label: t('editor.elements.withBorder', {}), preview: <InputMock border /> },
                {
                  value: 'off',
                  label: t('editor.elements.withoutBorder', {}),
                  preview: <InputMock border={false} />,
                },
              ]}
              onChange={(value) => set({ inputBorder: value === 'on' })}
            />
          </Stack>
        </Stack>
      );
    case 'background':
      return (
        <Stack gap='lg'>
          <UrlInput
            label={t('editor.backgroundImage', {})}
            description={t('editor.backgroundImageDescription', {})}
            value={theme.backgroundImage}
            onChange={(backgroundImage) => set({ backgroundImage })}
          />
          <Labelled label={t('editor.backgroundDim', {})} value={`${theme.backgroundDim}%`}>
            <Slider
              min={0}
              max={100}
              thumbLabel={t('editor.backgroundDim', {})}
              disabled={!theme.backgroundImage}
              value={theme.backgroundDim}
              onChange={(backgroundDim) => set({ backgroundDim })}
            />
          </Labelled>
          <FaviconField theme={theme} set={set} />
        </Stack>
      );
    case 'login':
      return (
        <Stack gap='xl'>
          <AuthLayoutFields theme={theme} set={set} />
          <AuthTextFields theme={theme} set={set} />
          <Stack gap='md'>
            <Heading>{t('editor.authLayout.appearanceTitle', {})}</Heading>
            <UrlInput
              label={t('editor.login.background', {})}
              description={t('editor.login.backgroundDescription', {})}
              value={theme.loginBackground}
              onChange={(loginBackground) => set({ loginBackground })}
            />
            <UrlInput
              label={t('editor.login.backgroundLight', {})}
              description={t('editor.login.backgroundLightDescription', {})}
              value={theme.loginBackgroundLight}
              onChange={(loginBackgroundLight) => set({ loginBackgroundLight })}
            />
            <Labelled label={t('editor.login.dim', {})} value={`${theme.loginDim}%`}>
              <Slider
                min={0}
                max={100}
                thumbLabel={t('editor.login.dim', {})}
                disabled={!theme.loginBackground && !theme.loginBackgroundLight}
                value={theme.loginDim}
                onChange={(loginDim) => set({ loginDim })}
              />
            </Labelled>
            <UrlInput
              label={t('editor.login.logo', {})}
              description={t('editor.login.logoDescription', {})}
              value={theme.loginLogo}
              onChange={(loginLogo) => set({ loginLogo })}
            />
            <UrlInput
              label={t('editor.login.logoLight', {})}
              description={t('editor.login.logoLightDescription', {})}
              value={theme.loginLogoLight}
              onChange={(loginLogoLight) => set({ loginLogoLight })}
            />
          </Stack>
          <SupportLinksFields theme={theme} set={set} />
          <Text size='xs' c='dimmed'>
            {t('editor.login.previewPages', {})}
          </Text>
        </Stack>
      );
    case 'home':
      return (
        <Stack gap='xl'>
          <Switch
            label={t('editor.serverHome', {})}
            description={t('editor.serverHomeDescription', {})}
            checked={theme.serverHome}
            onChange={(e) => set({ serverHome: e.currentTarget.checked })}
          />
          {/* without Home nothing below is shown anywhere, so it rests until Home is back */}
          <div inert={!theme.serverHome} className={`flex flex-col gap-8 ${theme.serverHome ? '' : 'opacity-50'}`}>
            <Stack gap='md'>
              <Heading>{t('editor.homeCards', {})}</Heading>
              <LayoutField theme={theme} set={set} />
              <Switch
                label={t('editor.homePhoneOrder', {})}
                description={t('editor.homePhoneOrderDescription', {})}
                checked={theme.homePhoneOrder === 'smart'}
                onChange={(e) => set({ homePhoneOrder: e.currentTarget.checked ? 'smart' : 'saved' })}
              />
              <Switch
                label={t('editor.homeHideRepeats', {})}
                description={t('editor.homeHideRepeatsDescription', {})}
                checked={theme.homeHideRepeats}
                onChange={(e) => set({ homeHideRepeats: e.currentTarget.checked })}
              />
            </Stack>
            <Stack gap='md'>
              <Heading>{t('editor.homeImages', {})}</Heading>
              <UrlInput
                label={t('editor.homeBanner', {})}
                description={t('editor.homeBannerDescription', {})}
                value={theme.homeBanner}
                onChange={(homeBanner) => set({ homeBanner })}
              />
              <EggImagesField theme={theme} set={set} />
            </Stack>
            <Stack gap='xs'>
              <div>
                <Heading>{t('editor.articles', {})}</Heading>
                <Text size='xs' c='dimmed' mt={4}>
                  {t('editor.articlesDescription', { max: MAX_ARTICLES })}
                </Text>
              </div>
              {theme.articles.map((article, index) => (
                <Card key={index} p='sm'>
                  <Stack gap='xs'>
                    <Group gap='xs' wrap='nowrap' align='flex-end'>
                      <TextInput
                        className='flex-1'
                        label={t('editor.articleTitle', {})}
                        value={article.title}
                        onChange={(e) => setArticle(index, { title: e.target.value })}
                      />
                      <ActionIcon
                        size='lg'
                        color='red'
                        variant='subtle'
                        aria-label={t('editor.removeArticle', {})}
                        onClick={() => set({ articles: theme.articles.filter((_, i) => i !== index) })}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </ActionIcon>
                    </Group>
                    <TextInput
                      label={t('editor.articleDescription', {})}
                      value={article.description}
                      onChange={(e) => setArticle(index, { description: e.target.value })}
                    />
                    <UrlInput
                      label={t('editor.articleUrl', {})}
                      value={article.url}
                      onChange={(url) => setArticle(index, { url })}
                    />
                  </Stack>
                </Card>
              ))}
              {theme.articles.length < MAX_ARTICLES && (
                <Button
                  variant='default'
                  leftSection={<FontAwesomeIcon icon={faPlus} />}
                  onClick={() => set({ articles: [...theme.articles, { title: '', description: '', url: '' }] })}
                >
                  {t('editor.addArticle', {})}
                </Button>
              )}
            </Stack>
          </div>
        </Stack>
      );
    case 'layouts':
      return <LayoutPresetsField theme={theme} set={set} />;
    case 'sidebar':
      return <SidebarLayoutFields theme={theme} set={set} />;
    case 'menu':
      return <NavStyleFields theme={theme} set={set} />;
    case 'menuOrder':
      return <NavOrderField theme={theme} set={set} />;
    case 'servers':
      return <ServerCardFields theme={theme} set={set} />;
    case 'interface':
      return <InterfaceField theme={theme} set={set} />;
    case 'motion':
      return <MotionFields theme={theme} set={set} />;
    case 'components':
      return (
        <Stack gap='xl'>
          <BoxFields theme={theme} set={set} />
          <TableStyleField theme={theme} set={set} />
          <TabStyleField theme={theme} set={set} />
          <ToastStyleField theme={theme} set={set} />
        </Stack>
      );
    case 'console':
      return <ConsoleLayoutField theme={theme} set={set} />;
    case 'emails':
      return <EmailFields theme={theme} valid={valid} set={set} />;
    case 'sharing':
      return <SharingFields theme={theme} valid={valid} set={set} />;
  }
}
