import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import LocalThemeNotice from './LocalThemeNotice.tsx';

let corner: HTMLElement | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const setCorner = (el: HTMLElement | null) => {
  corner = el;
  for (const listener of listeners) listener();
};

/** Shows `children` in the corner, for notices rendered elsewhere (those needing core's AuthProvider). */
export function InCorner({ children }: { children: React.ReactNode }) {
  const el = useSyncExternalStore(subscribe, () => corner);
  return el && createPortal(children, el);
}

/**
 * The bottom right corner's stack of small notices, one for the whole page (`global.appendComponent`). Below core's
 * ActionBar (z-90) and toasts (z-999), above the bottom bar (app.css); only the notices take clicks. Each notice's Card
 * sits right inside this `.fixed` box, which keeps it solid under `blockOpacity` (lib/css/blocks.ts).
 */
export default function CornerNotices() {
  return (
    <div
      ref={setCorner}
      data-nebula-corner
      className='pointer-events-none fixed right-3 bottom-3 z-80 flex max-w-[calc(100vw-1.5rem)] flex-col items-end gap-2 print:hidden'
    >
      <LocalThemeNotice />
    </div>
  );
}
