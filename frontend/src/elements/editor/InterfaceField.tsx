import { faCheck } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Stack, Switch } from '../../lib/core.ts';
import {
  CONTENT_WIDTHS,
  type ContentWidth,
  DENSITIES,
  type Density,
  type NebulaTheme,
  TAB_STYLES,
  type TabStyle,
  TOAST_STYLES,
} from '../../lib/theme.ts';
import { useExtTranslations } from '../../translations.ts';
import ChoiceCards from './ChoiceCards.tsx';

interface Props {
  theme: NebulaTheme;
  set: (patch: Partial<NebulaTheme>) => void;
}

/** Core's toast (a card with Mantine's colour bar) or the glassy one: tinted glass, an icon tile, a countdown bar. */
function ToastMock({ glassy }: { glassy: boolean }) {
  const lines = (
    <div className='flex flex-1 flex-col gap-1'>
      <span className='h-1 w-3/4 rounded-full bg-(--mantine-color-text)' />
      <span className='h-1 w-1/2 rounded-full bg-(--mantine-color-dimmed)' />
    </div>
  );

  return glassy ? (
    <div className='relative flex w-full items-center gap-2 overflow-hidden rounded-(--mantine-radius-md) border border-(--mantine-color-green-filled)/40 bg-(--mantine-color-green-filled)/15 p-2'>
      <span className='flex size-5 shrink-0 items-center justify-center rounded-(--mantine-radius-sm) bg-(--mantine-color-green-filled) text-[10px] text-white'>
        <FontAwesomeIcon icon={faCheck} />
      </span>
      {lines}
      <span className='absolute bottom-0 left-0 h-0.5 w-2/3 bg-(--mantine-color-green-filled)' />
    </div>
  ) : (
    <div className='relative flex w-full items-center overflow-hidden rounded-(--mantine-radius-md) bg-(--nebula-card) py-2 pr-2 pl-4 shadow-md'>
      <span className='absolute top-1.5 bottom-1.5 left-1 w-1 rounded-full bg-(--mantine-color-green-filled)' />
      {lines}
    </div>
  );
}

/** Toast style, shown in the Components section with the other component looks. */
export function ToastStyleField({ theme, set }: Props) {
  const { t } = useExtTranslations();

  return (
    <ChoiceCards
      label={t('editor.interface.toastStyle', {})}
      description={t('editor.interface.toastStyleDescription', {})}
      value={theme.toastStyle}
      choices={TOAST_STYLES.map((style) => ({
        value: style,
        label: t(`editor.interface.toasts.${style}`, {}),
        preview: <ToastMock glassy={style === 'glassy'} />,
      }))}
      onChange={(toastStyle) => set({ toastStyle })}
    />
  );
}

/** Each style's row and tabs, after TAB_CSS in lib/css/page.ts; 'default' is Mantine's underlined tabs. */
const TAB_MOCKS: Record<TabStyle, { row: string; tab: string; idle: string; active: string }> = {
  default: {
    row: 'border-b-2 border-(--mantine-color-default-border)',
    tab: '-mb-0.5 border-b-2',
    idle: 'border-transparent text-(--mantine-color-text)',
    active: 'border-(--mantine-color-blue-filled) text-(--mantine-color-text)',
  },
  pills: {
    row: 'gap-1',
    tab: 'rounded-full',
    idle: 'text-(--mantine-color-dimmed)',
    active: 'bg-(--mantine-color-blue-filled) text-(--mantine-primary-color-contrast)',
  },
  segmented: {
    row: 'gap-0.5 rounded-(--mantine-radius-sm) border border-(--mantine-color-default-border) bg-(--mantine-color-dark-8) p-0.5 light:bg-(--mantine-color-gray-1)',
    tab: 'rounded-[3px]',
    idle: 'text-(--mantine-color-dimmed)',
    active: 'bg-(--mantine-color-dark-5) text-(--mantine-color-text) shadow-sm light:bg-(--mantine-color-white)',
  },
  underline: {
    row: 'gap-2 border-b border-(--mantine-color-default-border)',
    tab: '-mb-px border-b-[3px] px-0.5!',
    idle: 'border-transparent text-(--mantine-color-dimmed)',
    active: 'border-(--mantine-color-blue-filled) text-(--mantine-color-text)',
  },
};

/** A row of three page tabs, the first one current; the labels are bars. */
function TabMock({ style }: { style: TabStyle }) {
  const mock = TAB_MOCKS[style];
  return (
    <div className={`flex w-fit ${mock.row}`}>
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className={`flex h-5 items-center px-1.5 ${mock.tab} ${index === 0 ? mock.active : mock.idle}`}
        >
          <span className='h-1 w-4 rounded-full bg-current' />
        </span>
      ))}
    </div>
  );
}

/** Page tabs, shown in the Components section. */
export function TabStyleField({ theme, set }: Props) {
  const { t } = useExtTranslations();

  return (
    <ChoiceCards
      label={t('editor.interface.tabStyle', {})}
      description={t('editor.interface.tabStyleDescription', {})}
      value={theme.tabStyle}
      choices={TAB_STYLES.map((style) => ({
        value: style,
        label: t(`editor.interface.tabStyles.${style}`, {}),
        preview: <TabMock style={style} />,
      }))}
      onChange={(tabStyle) => set({ tabStyle })}
    />
  );
}

// the page's share of the content column in each width's tile ('default' fills it)
const WIDTH_MOCKS: Record<ContentWidth, string> = {
  default: 'w-full',
  wide: 'w-[85%]',
  medium: 'w-[70%]',
  narrow: 'w-[55%]',
};

/** A sidebar strip beside the content column, the page centred in it at the width's share. */
function WidthMock({ width }: { width: ContentWidth }) {
  return (
    <div className='flex size-full gap-1.5'>
      <span className='w-3 shrink-0 rounded-sm bg-(--nebula-card)' />
      <div className='flex flex-1 justify-center'>
        <div className={`flex flex-col gap-1 ${WIDTH_MOCKS[width]}`}>
          <span className='h-1 w-1/2 rounded-full bg-(--mantine-color-text)' />
          <span className='flex-1 rounded-sm border border-(--mantine-color-default-border) bg-(--nebula-card)' />
        </div>
      </div>
    </div>
  );
}

/** The side menu's links and a card of table rows; compact fits more of both with less padding around them. */
function DensityMock({ density }: { density: Density }) {
  const compact = density === 'compact';
  const bar = 'h-0.5 shrink-0 rounded-full';
  return (
    <div className={`flex size-full ${compact ? 'gap-1' : 'gap-1.5'}`}>
      <div
        className={`flex w-4 shrink-0 flex-col rounded-sm bg-(--nebula-card) ${compact ? 'gap-1 p-0.5' : 'gap-1.5 p-1'}`}
      >
        {[0, 1, 2, 3, ...(compact ? [4, 5] : [])].map((index) => (
          <span
            key={index}
            className={`${bar} ${index === 0 ? 'bg-(--mantine-color-blue-filled)' : 'bg-(--mantine-color-dimmed)'}`}
          />
        ))}
      </div>
      <div
        className={`flex flex-1 flex-col rounded-sm border border-(--mantine-color-default-border) bg-(--nebula-card) ${compact ? 'gap-1 p-1' : 'gap-2 p-1.5'}`}
      >
        <span className='h-1 w-1/3 shrink-0 rounded-full bg-(--mantine-color-text)' />
        {[0, 1, 2, ...(compact ? [3, 4] : [])].map((index) => (
          <span key={index} className={`${bar} w-full bg-(--mantine-color-dimmed)`} />
        ))}
      </div>
    </div>
  );
}

/** Content width, density, page titles, the phone file editor, Pure Black and the skip link. */
export default function InterfaceField({ theme, set }: Props) {
  const { t } = useExtTranslations();

  return (
    <Stack gap='lg'>
      <ChoiceCards
        label={t('editor.interface.contentWidth', {})}
        description={t('editor.interface.contentWidthDescription', {})}
        value={theme.contentWidth}
        choices={CONTENT_WIDTHS.map((width) => ({
          value: width,
          label: t(`editor.interface.contentWidths.${width}`, {}),
          preview: <WidthMock width={width} />,
        }))}
        onChange={(contentWidth) => set({ contentWidth })}
      />
      <ChoiceCards
        label={t('editor.interface.density', {})}
        description={t('editor.interface.densityDescription', {})}
        value={theme.density}
        choices={DENSITIES.map((density) => ({
          value: density,
          label: t(`editor.interface.densities.${density}`, {}),
          preview: <DensityMock density={density} />,
        }))}
        onChange={(density) => set({ density })}
      />
      <Switch
        label={t('editor.interface.pageTitles', {})}
        description={t('editor.interface.pageTitlesDescription', {})}
        checked={theme.pageTitles}
        onChange={(e) => set({ pageTitles: e.currentTarget.checked })}
      />
      <Switch
        label={t('editor.interface.mobileEditor', {})}
        description={t('editor.interface.mobileEditorDescription', {})}
        checked={theme.mobileEditor}
        onChange={(e) => set({ mobileEditor: e.currentTarget.checked })}
      />
      <Switch
        label={t('editor.interface.allowPureBlack', {})}
        description={t('editor.interface.allowPureBlackDescription', {})}
        checked={theme.allowPureBlack}
        onChange={(e) => set({ allowPureBlack: e.currentTarget.checked })}
      />
      <Switch
        label={t('editor.interface.skipLink', {})}
        description={t('editor.interface.skipLinkDescription', {})}
        checked={theme.skipLink}
        onChange={(e) => set({ skipLink: e.currentTarget.checked })}
      />
    </Stack>
  );
}
