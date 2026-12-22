import type { CSSProperties, ReactNode } from 'react';
import { Badge, Checkbox, Text } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';

interface Props {
  name: string;
  /** The checkbox's name when `name` alone is not clear (a board's column inside a group). */
  selectName?: string;
  /** The servers under the heading; its checkbox ticks or clears just these. */
  ids: string[];
  selected: readonly string[];
  onSelect: (uuids: string[], checked: boolean) => void;
  level?: 'h3' | 'h4';
  /** 'md' for a group whose board has headings of its own below. */
  size?: 'sm' | 'md';
  /** Before the name (a column's status dot). */
  marker?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/** The heading of a group of servers or of a board column: a checkbox for all of them, the name and their count. */
export default function SectionHeading({
  name,
  selectName = name,
  ids,
  selected,
  onSelect,
  level = 'h3',
  size = 'sm',
  marker,
  className = '',
  style,
}: Props) {
  const { t } = useExtTranslations();
  const picked = ids.filter((uuid) => selected.includes(uuid)).length;
  const all = ids.length > 0 && picked === ids.length;

  return (
    <div className={`flex min-w-0 items-center gap-3 ${className}`} style={style}>
      <Checkbox
        checked={all}
        indeterminate={picked > 0 && !all}
        disabled={ids.length === 0}
        onChange={() => onSelect(ids, !all)}
        aria-label={t('serverSort.selectGroup', { name: selectName })}
      />
      {marker}
      <Text component={level} fw={600} size={size} truncate>
        {name}
      </Text>
      <Badge variant='light' color='gray' size='sm' className='shrink-0'>
        {ids.length}
      </Badge>
    </div>
  );
}
