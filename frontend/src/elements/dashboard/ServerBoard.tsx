import type { CSSProperties, ReactNode } from 'react';
import type { ServerGroup } from './serverOrder.ts';
import type { Server } from './ServerRow.tsx';
import { useExtTranslations } from '../../translations.ts';
import SectionHeading from './SectionHeading.tsx';
import { type BoardColumn, type ServerPlace, splitColumns } from './serverBoard.ts';

const DOT: Record<BoardColumn, string> = {
  online: 'bg-(--mantine-color-green-filled)',
  changing: 'bg-(--mantine-color-yellow-filled)',
  offline: 'bg-(--mantine-color-red-filled)',
  suspended: 'bg-(--mantine-color-red-filled)',
  unknown: 'bg-(--mantine-color-dimmed)',
};

interface Layout {
  grid: string;
  /** The column's place, for its heading and lane. */
  cell: string;
  card: string;
  lane: string;
  empty: string;
}

/**
 * The columns stand side by side once the board itself has room for them: container queries on its own width, since
 * the panel's `lg:` counts the side menu in. Below that they stack as sections, where an empty one has nothing to
 * show. A lone column (a status filter) spreads its cards over the page instead. Side by side, every row under the
 * headings is as tall as the tallest card, so the cards are equal and line up across the columns.
 */
const LAYOUTS: Record<number, Layout> = {
  1: { grid: 'sm:grid-cols-2 xl:grid-cols-3', cell: '', card: '', lane: 'hidden', empty: '' },
  3: {
    grid: 'sm:grid-cols-2 @min-[42rem]:auto-rows-fr @min-[42rem]:grid-cols-3 @min-[42rem]:grid-rows-[auto] @min-[42rem]:pb-2',
    cell: '@min-[42rem]:[grid-area:var(--cell)] @min-[42rem]:mt-0',
    card: '@min-[42rem]:[grid-area:var(--cell)] @min-[42rem]:mx-2',
    lane: 'hidden @min-[42rem]:block',
    empty: '@max-[42rem]:hidden',
  },
  4: {
    grid: 'sm:grid-cols-2 @min-[50rem]:auto-rows-fr @min-[50rem]:grid-cols-4 @min-[50rem]:grid-rows-[auto] @min-[50rem]:pb-2',
    cell: '@min-[50rem]:[grid-area:var(--cell)] @min-[50rem]:mt-0',
    card: '@min-[50rem]:[grid-area:var(--cell)] @min-[50rem]:mx-2',
    lane: 'hidden @min-[50rem]:block',
    empty: '@max-[50rem]:hidden',
  },
  5: {
    grid: 'sm:grid-cols-2 @min-[58rem]:auto-rows-fr @min-[58rem]:grid-cols-5 @min-[58rem]:grid-rows-[auto] @min-[58rem]:pb-2',
    cell: '@min-[58rem]:[grid-area:var(--cell)] @min-[58rem]:mt-0',
    card: '@min-[58rem]:[grid-area:var(--cell)] @min-[58rem]:mx-2',
    lane: 'hidden @min-[58rem]:block',
    empty: '@max-[58rem]:hidden',
  },
};

const cell = (area: string) => ({ '--cell': area }) as CSSProperties;

interface Props {
  groups: ServerGroup[];
  /** Each group's heading, over a board of its own; without it there is one board. */
  groupHeading: ((group: ServerGroup) => ReactNode) | null;
  /** The columns to show, the same in every group's board. */
  shown: readonly BoardColumn[];
  place: (server: Server) => ServerPlace;
  selected: readonly string[];
  onSelect: (uuids: string[], checked: boolean) => void;
  renderCard: (server: Server) => ReactNode;
}

/**
 * The servers in columns by status. Within a board every card is a sibling placed in its column by CSS, so one whose
 * state changes moves there instead of remounting, and keeps its open menu, tick and focus; the DOM order is column
 * by column, which is also how the columns stack on a phone.
 */
export default function ServerBoard({ groups, groupHeading, shown, place, selected, onSelect, renderCard }: Props) {
  const { t } = useExtTranslations();

  const boards = groups.map((group) => ({ group, columns: splitColumns(group.servers, place) }));
  const layout = LAYOUTS[shown.length];
  const names: Record<BoardColumn, string> = {
    online: t('servers.filter.running', {}),
    changing: t('servers.board.changing', {}),
    offline: t('servers.filter.offline', {}),
    suspended: t('servers.filter.suspended', {}),
    unknown: t('servers.board.unknown', {}),
  };

  return (
    <div className='@container flex flex-col gap-5'>
      {boards.map(({ group, columns }) => {
        const rows = Math.max(...shown.map((column) => columns[column].length));
        return (
          <div key={group.key}>
            {groupHeading?.(group)}
            <div className={`grid gap-2 ${layout.grid}`}>
              {shown.map((column, index) => (
                <div
                  key={`lane:${column}`}
                  aria-hidden
                  style={cell(`1 / ${index + 1} / span ${rows + 1}`)}
                  className={`${layout.lane} ${layout.cell} -mb-2 rounded-(--mantine-radius-default) bg-(--mantine-color-text)/5`}
                />
              ))}
              {/* one flat list, no element per column: a card keyed inside its column would remount when it moves */}
              {shown.flatMap((column, index) => {
                const servers = columns[column];
                return [
                  <SectionHeading
                    key={`column:${column}`}
                    name={names[column]}
                    selectName={groupHeading ? `${group.label}, ${names[column]}` : undefined}
                    ids={servers.map((server) => server.uuid)}
                    selected={selected}
                    onSelect={onSelect}
                    level={groupHeading ? 'h4' : 'h3'}
                    marker={<span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[column]}`} />}
                    style={cell(`1 / ${index + 1}`)}
                    className={`col-span-full gap-2! px-3 py-2 ${index > 0 ? 'mt-3' : ''} ${layout.cell} ${servers.length === 0 ? layout.empty : ''}`}
                  />,
                  ...servers.map((server, row) => (
                    <div
                      key={server.uuid}
                      style={cell(`${row + 2} / ${index + 1}`)}
                      className={`grid min-w-0 ${layout.card}`}
                    >
                      {renderCard(server)}
                    </div>
                  )),
                ];
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
