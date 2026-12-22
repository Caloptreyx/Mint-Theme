import type { z } from 'zod';
import { useLayoutEffect, useRef } from 'react';
import { ActionBar, Button, type serverPowerAction, useTranslations } from '../../lib/core.ts';

type PowerAction = z.infer<typeof serverPowerAction>;

const ACTIONS: { action: PowerAction; color: string }[] = [
  { action: 'start', color: 'green' },
  { action: 'restart', color: 'gray' },
  { action: 'stop', color: 'red' },
];

interface Props {
  selectedCount: number;
  onClear: () => void;
  onAction: (action: PowerAction) => void;
  loading: PowerAction | null;
}

/** Measures the bar while it is up: app.css keeps its height (`--nebula-bulk-h`) clear at the page's end. */
function BarRoom() {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const bar = ref.current?.closest<HTMLElement>('.fixed');
    if (!bar) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty('--nebula-bulk-h', `${bar.offsetHeight}px`));
    observer.observe(bar);
    root.dataset.nebulaBulk = '';

    return () => {
      observer.disconnect();
      delete root.dataset.nebulaBulk;
      root.style.removeProperty('--nebula-bulk-h');
    };
  }, []);

  return <span ref={ref} hidden />;
}

/**
 * The servers pages' bulk power bar on core's `ActionBar`. Mint's own: core's `BulkActionBar` page module is gone
 * after 1.2.11 (its successor `ServerPowerActionBar` does not exist on the floor).
 */
export default function BulkPowerBar({ selectedCount, onClear, onAction, loading }: Props) {
  const { t } = useTranslations();

  return (
    <ActionBar opened={selectedCount > 0}>
      <BarRoom />
      {ACTIONS.map(({ action, color }) => (
        <Button
          key={action}
          color={color}
          onClick={() => onAction(action)}
          loading={loading === action}
          disabled={loading !== null && loading !== action}
        >
          {t(`common.enum.serverPowerAction.${action}`, {})} ({selectedCount})
        </Button>
      ))}
      <Button variant='default' onClick={onClear}>
        {t('common.button.cancel', {})}
      </Button>
    </ActionBar>
  );
}
