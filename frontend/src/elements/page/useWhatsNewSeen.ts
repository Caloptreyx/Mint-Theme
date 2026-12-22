import { z } from 'zod';
import { useUserSetting, useUserSettingsStore } from '../../lib/core.ts';
import { WHATS_NEW_KEY, WHATS_NEW_VERSION } from '../../lib/whatsNew.ts';

// one schema instance, core caches parsed settings per schema
const VERSION_SCHEMA = z.string();

/** `WHATS_NEW_KEY` ('' for none, undefined until core loaded the user's settings), and what marks this version as seen. */
export function useWhatsNewSeen(): [string | undefined, () => void] {
  const loaded = useUserSettingsStore((state) => state.serverLoaded);
  const [seen, setSeen] = useUserSetting(WHATS_NEW_KEY, VERSION_SCHEMA, '');
  return [loaded ? seen : undefined, () => setSeen(WHATS_NEW_VERSION)];
}
