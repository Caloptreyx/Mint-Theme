import { useSyncExternalStore } from 'react';
import { inPreviewFrame } from '../../lib/apply.ts';
import { ConfirmationModal } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';

/** What a guarded action does: a power action (its label as shown) or a console command. */
type LiveAction = { power: string } | { command: string };

let pending: { action: LiveAction; run: () => void } | null = null;
const listeners = new Set<() => void>();
const setPending = (next: typeof pending) => {
  pending = next;
  for (const listener of listeners) listener();
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * Runs a power action or console command, or, inside the theme editor's preview frame (the live panel, signed in as
 * the admin), asks first through `LiveGuard`.
 */
export function guardLive(action: LiveAction, run: () => void) {
  if (inPreviewFrame()) setPending({ action, run });
  else run();
}

/** The confirmation `guardLive` opens; mounted once for the whole panel (`global.appendComponent`). */
export default function LiveGuard() {
  const { t } = useExtTranslations();
  const current = useSyncExternalStore(subscribe, () => pending);
  if (!current) return null;
  const { action, run } = current;

  return (
    <ConfirmationModal
      opened
      onClose={() => setPending(null)}
      title={t('editor.live.confirmTitle', {})}
      confirm={t('editor.live.confirm', {})}
      onConfirmed={() => {
        setPending(null);
        run();
      }}
    >
      {'power' in action
        ? t('editor.live.confirmPower', { action: action.power })
        : t('editor.live.confirmCommand', { command: action.command })}
    </ConfirmationModal>
  );
}
