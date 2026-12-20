import {
  faBars,
  faCalendarDays,
  faChevronDown,
  faCubes,
  faDroplet,
  faEnvelope,
  faFont,
  faHouse,
  faImage,
  faListOl,
  faRightToBracket,
  faServer,
  faShareNodes,
  faSliders,
  faSwatchbook,
  faTableCellsLarge,
  faTableColumns,
  faTerminal,
  faWandMagicSparkles,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Collapse } from '@mantine/core';
import { useRef, useState } from 'react';
import type { Section } from './Sections.tsx';
import { useExtTranslations } from '../../translations.ts';

type SectionGroup = 'look' | 'navigation' | 'pages' | 'interface';

/** The editor's sections in the order the menu lists them, under their group. */
const SECTION_GROUPS: { id: SectionGroup; sections: { id: Section; icon: IconDefinition }[] }[] = [
  {
    id: 'look',
    sections: [
      { id: 'presets', icon: faSwatchbook },
      { id: 'schedules', icon: faCalendarDays },
      { id: 'colours', icon: faDroplet },
      { id: 'style', icon: faFont },
      { id: 'background', icon: faImage },
      { id: 'sharing', icon: faShareNodes },
    ],
  },
  {
    id: 'navigation',
    sections: [
      { id: 'layouts', icon: faTableCellsLarge },
      { id: 'sidebar', icon: faTableColumns },
      { id: 'menu', icon: faBars },
      { id: 'menuOrder', icon: faListOl },
    ],
  },
  {
    id: 'pages',
    sections: [
      { id: 'home', icon: faHouse },
      { id: 'console', icon: faTerminal },
      { id: 'servers', icon: faServer },
      { id: 'login', icon: faRightToBracket },
      { id: 'emails', icon: faEnvelope },
    ],
  },
  {
    id: 'interface',
    sections: [
      { id: 'interface', icon: faSliders },
      { id: 'motion', icon: faWandMagicSparkles },
      { id: 'components', icon: faCubes },
    ],
  },
];

export const SECTION_ICONS = Object.fromEntries(
  SECTION_GROUPS.flatMap(({ sections }) => sections.map(({ id, icon }) => [id, icon])),
) as Record<Section, IconDefinition>;

/**
 * The editor's section menu: each group's sections under a heading that folds them away. A folded group holding
 * the open section keeps its heading in the accent colour, so the open section is never lost. `fill` is the
 * phone layout, where the menu is a pane of its own. `section` is null while search results show. The list is one
 * tab stop (roving tab index): the arrow keys, Home and End move between the headings and the shown sections.
 * `changed` sections (the draft differs from the saved theme there) get a dot, and so does a folded group holding
 * one; the dot's text, 'Unsaved changes', is for screen readers only.
 */
export default function EditorNav({
  section,
  changed,
  onSection,
  search,
  fill = false,
  hidden = false,
  navRef,
}: {
  section: Section | null;
  changed: readonly Section[];
  onSection: (id: Section) => void;
  search: React.ReactNode;
  fill?: boolean;
  hidden?: boolean;
  navRef?: React.Ref<HTMLElement>;
}) {
  const { t } = useExtTranslations();
  const changedDot = (
    <span className='ms-auto flex shrink-0 items-center' title={t('editor.status.unsaved', {})}>
      <span aria-hidden className='size-2 rounded-full bg-(--mantine-color-yellow-filled)' />
      <span className='sr-only'>{t('editor.status.unsaved', {})}</span>
    </span>
  );
  const [folded, setFolded] = useState<SectionGroup[]>([]);
  // the entry that last had focus; the tab stop stays there while it is shown
  const [focused, setFocused] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // every entry the list shows, in order: a group's heading, then its sections unless folded
  const shown = SECTION_GROUPS.flatMap(({ id, sections }) => [
    `group:${id}`,
    ...(folded.includes(id) ? [] : sections.map((entry) => entry.id)),
  ]);
  const sectionGroup = SECTION_GROUPS.find(({ sections }) => sections.some((entry) => entry.id === section));
  const tabStop =
    focused && shown.includes(focused)
      ? focused
      : section && shown.includes(section)
        ? section
        : sectionGroup
          ? `group:${sectionGroup.id}`
          : shown[0];

  const onKeyDown = (e: React.KeyboardEvent) => {
    const index = shown.indexOf(tabStop);
    const next =
      e.key === 'ArrowDown'
        ? shown[Math.min(shown.length - 1, index + 1)]
        : e.key === 'ArrowUp'
          ? shown[Math.max(0, index - 1)]
          : e.key === 'Home'
            ? shown[0]
            : e.key === 'End'
              ? shown[shown.length - 1]
              : null;
    if (!next) return;
    e.preventDefault();
    listRef.current?.querySelector<HTMLElement>(`[data-nav-key="${next}"]`)?.focus();
  };

  return (
    <nav
      ref={navRef}
      aria-label={t('editor.sections', {})}
      hidden={hidden}
      className={`flex flex-col bg-(--nebula-card) ${fill ? 'flex-1 min-w-0' : 'w-60 shrink-0 border-e border-(--mantine-color-default-border)'}`}
    >
      {search && <div className='p-3'>{search}</div>}
      <div
        ref={listRef}
        onKeyDown={onKeyDown}
        onFocus={(e) => setFocused(e.target.getAttribute('data-nav-key'))}
        className={`flex-1 min-h-0 overflow-y-auto px-2 pb-3 ${search ? '' : 'pt-3'}`}
      >
        {SECTION_GROUPS.map(({ id, sections }) => {
          const open = !folded.includes(id);
          const holdsSection = sections.some((entry) => entry.id === section);
          const holdsChanged = sections.some((entry) => changed.includes(entry.id));

          return (
            <div key={id} className='mb-2'>
              <button
                type='button'
                data-nav-key={`group:${id}`}
                tabIndex={tabStop === `group:${id}` ? 0 : -1}
                aria-expanded={open}
                onClick={() =>
                  setFolded((current) => (open ? [...current, id] : current.filter((entry) => entry !== id)))
                }
                className={`flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs! font-semibold! uppercase! tracking-wider outline-none hover:bg-(--mantine-color-default-hover) focus-visible:ring-2 focus-visible:ring-(--mantine-primary-color-filled) ${
                  !open && holdsSection ? 'text-(--mantine-primary-color-light-color)' : 'text-(--mantine-color-dimmed)'
                }`}
              >
                {t(`editor.groups.${id}`, {})}
                <span className='flex items-center gap-2'>
                  {!open && holdsChanged && changedDot}
                  <FontAwesomeIcon
                    icon={faChevronDown}
                    className={`text-[10px] transition-transform motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}
                  />
                </span>
              </button>
              <Collapse expanded={open}>
                <div className='flex flex-col gap-0.5 pt-0.5'>
                  {sections.map((entry) => {
                    const active = entry.id === section;

                    return (
                      <button
                        type='button'
                        key={entry.id}
                        data-nav-key={entry.id}
                        tabIndex={tabStop === entry.id ? 0 : -1}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onSection(entry.id)}
                        className={`flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 text-left text-sm! outline-none focus-visible:ring-2 focus-visible:ring-(--mantine-primary-color-filled) ${fill ? 'py-2.5' : 'py-1.5'} ${
                          active
                            ? 'bg-(--mantine-primary-color-light) font-medium! text-(--mantine-primary-color-light-color)'
                            : 'hover:bg-(--mantine-color-default-hover)'
                        }`}
                      >
                        <FontAwesomeIcon
                          icon={entry.icon}
                          fixedWidth
                          className={active ? undefined : 'text-(--mantine-color-dimmed)'}
                        />
                        <span className='truncate'>{t(`editor.section.${entry.id}`, {})}</span>
                        {changed.includes(entry.id) && changedDot}
                      </button>
                    );
                  })}
                </div>
              </Collapse>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
