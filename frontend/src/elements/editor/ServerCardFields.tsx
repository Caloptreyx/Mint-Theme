import { Select, Stack, Text } from '../../lib/core.ts';
import {
  patchForServerListChoice,
  SERVER_LIST_CHOICES,
  type ServerListChoice,
  serverListChoiceOf,
} from '../../lib/serverListView.ts';
import { type NebulaTheme, SERVER_LIST_GROUPS, TABLE_STYLES, type TableStyle } from '../../lib/theme.ts';
import { useExtTranslations } from '../../translations.ts';
import ChoiceCards from './ChoiceCards.tsx';

interface Props {
  theme: NebulaTheme;
  set: (patch: Partial<NebulaTheme>) => void;
}

// skeleton pieces drawn with the panel's live variables, so the tiles follow the draft
const CARD = 'overflow-hidden rounded-sm border border-(--mantine-color-default-border) bg-(--nebula-card)';
const NAME = 'h-1 rounded-full bg-(--mantine-color-text)';
const DIM = 'h-0.5 rounded-full bg-(--mantine-color-dimmed)';
const STATUS = <span className='h-1.5 w-3 shrink-0 rounded-full bg-(--mantine-color-green-filled)' />;
const EMBLEM = <span className='size-2.5 shrink-0 rounded-[2px] bg-(--mantine-color-blue-filled)' />;
const STATS = (
  <>
    <span className={`${DIM} flex-1`} />
    <span className={`${DIM} flex-1`} />
    <span className={`${DIM} flex-1`} />
  </>
);

/** A skeleton of the servers list in table view, as a board or in one of the grid card styles. */
function LayoutMock({ style }: { style: ServerListChoice }) {
  if (style === 'table') {
    return (
      <div className={`${CARD} flex size-full flex-col`}>
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className={`flex flex-1 items-center gap-1.5 px-1.5 ${
              row > 0 ? 'border-t border-(--mantine-color-default-border)' : ''
            }`}
          >
            {EMBLEM}
            <span className={`${NAME} w-1/3`} />
            {STATUS}
            <span className={`${DIM} ml-auto w-1/5`} />
          </div>
        ))}
      </div>
    );
  }

  if (style === 'board') {
    const columns = [
      { dot: 'bg-(--mantine-color-green-filled)', cards: 3 },
      { dot: 'bg-(--mantine-color-yellow-filled)', cards: 1 },
      { dot: 'bg-(--mantine-color-red-filled)', cards: 2 },
    ];
    return (
      <div className='grid size-full grid-cols-3 gap-1'>
        {columns.map(({ dot, cards }) => (
          <div key={dot} className='flex flex-col gap-1 rounded-sm bg-(--mantine-color-text)/10 p-1'>
            <div className='flex items-center gap-0.5'>
              <span className={`size-1 shrink-0 rounded-full ${dot}`} />
              <span className={`${DIM} w-1/2`} />
            </div>
            {Array.from({ length: cards }, (_, card) => (
              <div key={card} className={`${CARD} flex h-2.5 shrink-0 items-center px-0.5`}>
                <span className={`${NAME} w-2/3`} />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (style === 'detailed') {
    return (
      <div className={`${CARD} flex size-full flex-col justify-between p-1.5`}>
        <div className='flex items-center gap-1'>
          {EMBLEM}
          <span className={`${NAME} w-1/2`} />
          <span className='ml-auto flex'>{STATUS}</span>
        </div>
        {[
          'w-1/2 bg-(--mantine-color-blue-filled)',
          'w-4/5 bg-(--mantine-color-yellow-filled)',
          'w-1/3 bg-(--mantine-color-blue-filled)',
        ].map((bar) => (
          <div key={bar} className='h-1 overflow-hidden rounded-full bg-(--mantine-color-text)/15'>
            <div className={`h-full rounded-full ${bar}`} />
          </div>
        ))}
      </div>
    );
  }

  if (style === 'banner') {
    return (
      <div className={`${CARD} flex size-full flex-col`}>
        <div className='h-4 shrink-0 bg-linear-to-r from-(--mantine-color-blue-filled) to-(--nebula-highlight)' />
        <div className='flex items-center gap-1 px-1.5 pt-1.5'>
          {EMBLEM}
          <span className={`${NAME} flex-1`} />
          {STATUS}
        </div>
        <div className='mt-auto flex gap-1 px-1.5 pb-1.5'>{STATS}</div>
      </div>
    );
  }

  if (style === 'flat') {
    return (
      <div className='flex size-full flex-col gap-1.5 rounded-sm bg-(--nebula-card) p-1.5'>
        <div className='flex items-center gap-1'>
          <span className='size-3 shrink-0 rounded-[3px] bg-(--mantine-color-blue-filled)' />
          <span className={`${NAME} flex-1`} />
          {STATUS}
        </div>
        <div className='flex flex-1 gap-1'>
          <span className='flex-1 rounded-[2px] bg-(--mantine-color-text)/10' />
          <span className='flex-1 rounded-[2px] bg-(--mantine-color-text)/10' />
          <span className='flex-1 rounded-[2px] bg-(--mantine-color-text)/10' />
        </div>
      </div>
    );
  }

  if (style === 'linear') {
    return (
      <div className='flex size-full flex-col gap-1'>
        {[0, 1, 2].map((row) => (
          <div key={row} className={`${CARD} flex flex-1 items-center gap-1 px-1`}>
            <span className='size-1.5 shrink-0 rounded-[2px] bg-(--mantine-color-blue-filled)' />
            <span className={`${NAME} w-1/3`} />
            <span className={`${DIM} ml-auto w-1/4`} />
            {STATUS}
          </div>
        ))}
      </div>
    );
  }

  if (style === 'minimal') {
    return (
      <div className='grid size-full grid-cols-2 gap-1'>
        {[0, 1].map((card) => (
          <div key={card} className={`${CARD} flex flex-col justify-center gap-1.5 px-1.5`}>
            <div className='flex items-center gap-1'>
              <span className={`${NAME} flex-1`} />
              {STATUS}
            </div>
            <span className={`${DIM} w-4/5`} />
          </div>
        ))}
      </div>
    );
  }

  if (style === 'compact') {
    return (
      <div className='grid size-full grid-cols-3 gap-1'>
        {[0, 1, 2, 3, 4, 5].map((tile) => (
          <div key={tile} className={`${CARD} flex items-center gap-0.5 px-1`}>
            <span className='size-1.5 shrink-0 rounded-full bg-(--mantine-color-green-filled)' />
            <span className={`${NAME} flex-1`} />
          </div>
        ))}
      </div>
    );
  }

  // the art header with the name and status over it, then the stats under a line
  return (
    <div className={`${CARD} flex size-full flex-col`}>
      <div className='flex flex-1 items-end justify-between gap-1 bg-linear-to-br from-(--mantine-color-blue-filled)/40 to-transparent px-1.5 pb-1'>
        <span className={`${NAME} w-1/2`} />
        {STATUS}
      </div>
      <div className='flex gap-1 border-t border-(--mantine-color-default-border) p-1.5'>{STATS}</div>
    </div>
  );
}

/** Core's table as it is (one bordered block with dividers), or every row a card of its own. */
function TableMock({ style }: { style: TableStyle }) {
  const cards = style === 'cards';
  const cells = (
    <>
      <span className={`${NAME} w-1/3`} />
      <span className={`${DIM} w-1/5`} />
      <span className={`${DIM} ml-auto w-1.5`} />
    </>
  );

  return (
    <div
      className={`flex size-full flex-col ${
        cards
          ? 'gap-1'
          : 'overflow-hidden rounded-sm border border-(--mantine-color-default-border) bg-(--mantine-color-default)'
      }`}
    >
      <div className='flex gap-2 px-1.5 py-0.5'>
        <span className={`${DIM} w-1/4`} />
        <span className={`${DIM} w-1/6`} />
      </div>
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className={`flex flex-1 items-center gap-2 px-1.5 ${
            cards ? CARD : 'border-t border-(--mantine-color-default-border)'
          }`}
        >
          {cells}
        </div>
      ))}
    </div>
  );
}

/** Servers list section: unified layout picker (Table, Board or one of the Grid card styles) and the default grouping. */
export default function ServerCardFields({ theme, set }: Props) {
  const { t } = useExtTranslations();

  return (
    <Stack gap='xl'>
      <ChoiceCards
        label={t('editor.serverCards.cardStyle', {})}
        description={t('editor.serverCards.cardStyleDescription', {})}
        value={serverListChoiceOf(theme)}
        columns={3}
        choices={SERVER_LIST_CHOICES.map((choice) => ({
          value: choice,
          label: t(`editor.serverCards.styles.${choice}`, {}),
          preview: <LayoutMock style={choice} />,
        }))}
        onChange={(choice) => set(patchForServerListChoice(choice))}
      />
      <Select
        label={t('editor.serverCards.listGroup', {})}
        description={t('editor.serverCards.listGroupDescription', {})}
        data={SERVER_LIST_GROUPS.map((group) => ({ value: group, label: t(`serverSort.group.${group}`, {}) }))}
        value={theme.serverListGroup}
        onChange={(value) => {
          const serverListGroup = SERVER_LIST_GROUPS.find((group) => group === value);
          if (serverListGroup) set({ serverListGroup });
        }}
      />
    </Stack>
  );
}

/** Components section: the style of core's tables. */
export function TableStyleField({ theme, set }: Props) {
  const { t } = useExtTranslations();

  return (
    <Stack gap='md'>
      <Text size='xs' fw={600} tt='uppercase' c='dimmed' className='tracking-wider'>
        {t('editor.serverCards.tablesTitle', {})}
      </Text>
      <ChoiceCards
        label={t('editor.serverCards.tableStyle', {})}
        description={t('editor.serverCards.tableStyleDescription', {})}
        value={theme.tableStyle}
        choices={TABLE_STYLES.map((style) => ({
          value: style,
          label: t(`editor.serverCards.tables.${style}`, {}),
          preview: <TableMock style={style} />,
        }))}
        onChange={(tableStyle) => set({ tableStyle })}
      />
    </Stack>
  );
}
