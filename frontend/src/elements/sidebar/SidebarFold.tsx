import { faAnglesLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Tooltip } from '@mantine/core';
import {
  createElement,
  Fragment,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { inPreviewFrame, useNebulaTheme } from '../../lib/apply.ts';
import { ActionIcon } from '../../lib/core.ts';
import { FOLD_LEAVE_MS, FOLDED_KEY, foldMode, foldView, parseFolded, railState } from '../../lib/sidebarFold.ts';
import { useExtTranslations } from '../../translations.ts';

/** The desktop card beside a router's content column; the setup wizard's (its steps) never folds. */
const DESKTOP = '#sidebar-desktop:has(~ :is(#dashboard-root,#server-root,#admin-root))';

function readFolded(): boolean {
  try {
    return parseFolded(localStorage.getItem(FOLDED_KEY));
  } catch {
    return false;
  }
}

// One state for every copy of the footer (the drawer's and the desktop card's) and every tab: the stored fold
// ('toggle') and whether the 'hover' card is open, which only lives in this page.
let fold = { folded: readFolded(), open: false };
const listeners = new Set<() => void>();

function publish(next: typeof fold) {
  fold = next;
  for (const listener of listeners) listener();
}

const onStorage = (event: StorageEvent) => {
  if (event.key === FOLDED_KEY) publish({ ...fold, folded: readFolded() });
};

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

const snapshot = () => fold;

/** The fold button: kept per browser, never written from the editor's preview frame (it shares the admin's storage). */
function setFolded(folded: boolean) {
  if (!inPreviewFrame()) {
    try {
      if (folded) localStorage.setItem(FOLDED_KEY, '1');
      else localStorage.removeItem(FOLDED_KEY);
    } catch {
      // it just opens again on the next load
    }
  }
  publish({ ...fold, folded });
}

function setOpen(open: boolean) {
  if (fold.open !== open) publish({ ...fold, open });
}

/** Whether the rail's pieces render (`railable`) and name the icons in tooltips (`tips`): see `railState`. */
export function useRail() {
  const theme = useNebulaTheme();
  const { folded, open } = useSyncExternalStore(subscribe, snapshot);
  const mode = foldMode(theme);
  return railState(theme.sidebarLayout, mode, foldView(mode, folded, open));
}

/**
 * 'hover': the card opens while the pointer is over it or the keyboard (`:focus-visible`, so a mouse click's focus
 * does not count) is in it, and folds FOLD_LEAVE_MS after both left, not while a menu opened from inside it (the
 * account menu, the server switcher) is still open. Escape folds it until both have left. A touch opens it, a touch
 * outside folds it.
 */
function useHoverOpen(card: HTMLElement | null) {
  useEffect(() => {
    if (!card) return;
    let timer: number | undefined;
    let pointer = false;
    let keyboard = false;
    let dismissed = false;

    const stop = () => {
      window.clearTimeout(timer);
      timer = undefined;
    };
    const show = () => {
      stop();
      if (!dismissed) setOpen(true);
    };
    const later = () => {
      if (card.querySelector('[aria-haspopup][aria-expanded="true"]')) timer = window.setTimeout(later, FOLD_LEAVE_MS);
      else {
        timer = undefined;
        setOpen(false);
      }
    };
    const hide = () => {
      stop();
      dismissed = false;
      timer = window.setTimeout(later, FOLD_LEAVE_MS);
    };

    const enter = () => {
      pointer = true;
      show();
    };
    // a touch "leaves" as soon as the finger lifts; the next touch outside folds it instead
    const leave = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointer = false;
      if (!keyboard) hide();
    };
    const outside = (event: PointerEvent) => {
      if (card.contains(event.target as Node)) return;
      pointer = false;
      if (!keyboard) hide();
    };
    const focusIn = (event: FocusEvent) => {
      if (!(event.target instanceof Element) || !event.target.matches(':focus-visible')) return;
      keyboard = true;
      show();
    };
    const focusOut = (event: FocusEvent) => {
      if (event.relatedTarget instanceof Node && card.contains(event.relatedTarget)) return;
      keyboard = false;
      if (!pointer) hide();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !fold.open) return;
      dismissed = true;
      stop();
      setOpen(false);
    };

    card.addEventListener('pointerenter', enter);
    card.addEventListener('pointerleave', leave);
    card.addEventListener('focusin', focusIn);
    card.addEventListener('focusout', focusOut);
    card.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', outside);

    return () => {
      stop();
      card.removeEventListener('pointerenter', enter);
      card.removeEventListener('pointerleave', leave);
      card.removeEventListener('focusin', focusIn);
      card.removeEventListener('focusout', focusOut);
      card.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', outside);
      setOpen(false);
    };
  }, [card]);
}

/**
 * `sidebarCollapse` at the foot of the sidebar. Only the copy inside the desktop card acts (the drawer keeps the
 * full menu): it mirrors how the card shows onto html as `data-nebula-fold` ('rail' or 'open'), which `buildCss`
 * scopes the folded rail and the open card by and app.css the rail's static tweaks, and for 'hover' follows the
 * pointer and the keyboard. 'toggle' shows the fold button, which app.css keeps in the rail's footer too.
 */
function SidebarFold() {
  const { t } = useExtTranslations();
  const theme = useNebulaTheme();
  const { folded, open } = useSyncExternalStore(subscribe, snapshot);
  const mode = foldMode(theme);
  const view = foldView(mode, folded, open);
  const ref = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState<HTMLElement | null>(null);

  // in the same effect that finds the card, before the bars measure and before the first paint, so a folded sidebar
  // never starts open and slides shut
  useLayoutEffect(() => {
    const found = ref.current?.closest<HTMLElement>('#sidebar-desktop');
    const desktop = found?.matches(DESKTOP) ? found : null;
    setCard(desktop);
    if (!desktop || !view) return;
    const data = document.documentElement.dataset;
    data.nebulaFold = view;
    return () => {
      delete data.nebulaFold;
    };
  }, [view]);

  useHoverOpen(mode === 'hover' ? card : null);

  if (mode === 'hover') return <div ref={ref} hidden />;
  if (mode !== 'toggle') return null;

  const label = t(folded ? 'sidebarFold.unfold' : 'sidebarFold.fold', {});
  return (
    <div ref={ref} className='nebula-fold'>
      <Tooltip label={label} position='right' offset={10}>
        <ActionIcon
          variant='subtle'
          color='gray'
          size='lg'
          aria-label={label}
          aria-expanded={!folded}
          aria-controls='sidebar-desktop'
          onClick={() => setFolded(!folded)}
        >
          <FontAwesomeIcon icon={faAnglesLeft} className='nebula-fold-icon' />
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

/** Sidebar props interceptor: SidebarFold goes last in the footer (renders nothing unless the theme folds). */
export function withSidebarFold<P extends { footer?: ReactNode }>(props: P): P {
  if (!props.footer) return props;
  return {
    ...props,
    footer: createElement(Fragment, null, props.footer, createElement(SidebarFold, { key: 'nebula-fold' })),
  };
}
