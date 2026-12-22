import { faDiscord } from '@fortawesome/free-brands-svg-icons';
import {
  faArrowLeft,
  faArrowRotateLeft,
  faArrowRotateRight,
  faArrowUpRightFromSquare,
  faBars,
  faBullhorn,
  faClockRotateLeft,
  faCodeCompare,
  faCompress,
  faDisplay,
  faDownload,
  faEllipsisVertical,
  faExpand,
  faLink,
  faListCheck,
  faPaste,
  faRotateRight,
  faShareNodes,
  faStop,
  faTrashArrowUp,
  faUpload,
  faXmark,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Loader, Title, useComputedColorScheme } from '@mantine/core';
import { isAxiosError } from 'axios';
import { useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useBeforeUnload, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { getSetupStatus } from '../api/setup.ts';
import updateTheme from '../api/updateTheme.ts';
import { type AuthPreview, AUTH_PREVIEWS, isAuthPreview } from '../elements/auth/AuthScope.tsx';
import EditorNav, { SECTION_ICONS } from '../elements/editor/EditorNav.tsx';
import PanelResizer, { storedPanelWidth } from '../elements/editor/PanelResizer.tsx';
import SaveReview from '../elements/editor/SaveReview.tsx';
import Sections, { type Section } from '../elements/editor/Sections.tsx';
import {
  revealLabel,
  type SettingHit,
  SettingResults,
  SettingSearchInput,
  useSettingSearch,
  useSettingText,
} from '../elements/editor/SettingsSearch.tsx';
import SetupGuide from '../elements/editor/SetupGuide.tsx';
import WhatsNewModal from '../elements/editor/WhatsNewModal.tsx';
import HistoryModal from '../elements/library/HistoryModal.tsx';
import { ScheduleNotice } from '../elements/library/SchedulesSection.tsx';
import ShareCodeModal, { useShareCode } from '../elements/library/ShareCodeModal.tsx';
import { useWhatsNewSeen } from '../elements/page/useWhatsNewSeen.ts';
import {
  applyLocalTheme,
  clearLocalTheme,
  holdSiteTheme,
  loadTheme,
  type PreviewScheme,
  READY_MSG,
  rememberTheme,
  savedTheme,
  sendPreview,
  useLocalTheme,
} from '../lib/apply.ts';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  ConfirmationModal,
  Group,
  getServers,
  handleRawCopyToClipboard,
  httpErrorToHuman,
  Menu,
  Modal,
  ModalFooter,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Tooltip,
  useAdminCan,
  useBlocker,
  useGlobalStore,
  useKeyboardShortcuts,
  useToast,
  useUserSetting,
  useUserSettingsStore,
} from '../lib/core.ts';
import { invalidUrls, isThemeFile } from '../lib/editorDraft.ts';
import { editorReturnPath } from '../lib/editorReturn.ts';
import { settingFor } from '../lib/editorSearch.ts';
import { revertSection, sectionChanges } from '../lib/editorSections.ts';
import { EMAIL_PREVIEW_PAGE, EMAIL_TEMPLATES, type EmailTemplateId, renderEmailPreviewHtml } from '../lib/email.ts';
import { normalizeTheme } from '../lib/normalize.ts';
import { useCanSaveTheme } from '../lib/permissions.ts';
import {
  type PreviewDevice,
  previewDeviceFor,
  previewViewport,
  storedPreviewDevices,
  storePreviewDevices,
} from '../lib/previewViewport.ts';
import { asksForSetup, opensSetup, SETUP_DONE_KEY, type SetupStatus, type SetupStep } from '../lib/setup.ts';
import { SHARE_HASH } from '../lib/shareCode.ts';
import { DEFAULT_THEME, type NebulaTheme } from '../lib/theme.ts';
import { parseSettingHash, SETUP_TARGET } from '../lib/whatsNew.ts';
import { useExtTranslations } from '../translations.ts';

const SUPPORT_URL = 'https://discord.gg/4qjMWU7S8x';

/** Below this the editor shows one pane at a time (section list, a section's settings or the preview). The editor
 * covers the whole window, so the window's width is the one that counts, not core's page container. */
const WIDE_EDITOR = '(min-width: 64em)';
const wideQuery = typeof matchMedia === 'function' ? matchMedia(WIDE_EDITOR) : null;
// useSyncExternalStore's subscribe and snapshot, stable so it never resubscribes
const subscribeWide = (onChange: () => void) => {
  wideQuery?.addEventListener('change', onChange);
  return () => wideQuery?.removeEventListener('change', onChange);
};
const isWide = () => wideQuery?.matches ?? true;
const HISTORY = 50;
// one schema instance, core caches parsed settings per schema
const SETUP_DONE_SCHEMA = z.boolean();

/** Sections that point the preview at a page of their own without needing a server (`openSection`). */
const OWN_PAGES: (Section | undefined)[] = ['login', 'emails', 'servers'];

/** Core's toast stack, a direct child of `#root` (ToastProvider): left out of `inert` so toasts and their actions work. */
const TOAST_STACK = '.fixed.z-999';

/**
 * While the editor is open, everything core renders in `#root` but the toast stack is `inert` (no focus, no clicks,
 * hidden from screen readers); the editor itself is portaled to body, as are Mantine's modals, menus and tooltips, so
 * those stay usable. Nodes core adds meanwhile are made inert too. On close the panel comes back and the link that
 * opened the editor at `path` (the admin menu's, the extension card's Configure) gets the focus once it renders.
 */
function useInertPanel(path: string) {
  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;
    const touched: HTMLElement[] = [];
    const hide = (node: Node) => {
      if (!(node instanceof HTMLElement) || node.inert || node.matches(TOAST_STACK)) return;
      node.inert = true;
      touched.push(node);
    };
    root.childNodes.forEach(hide);
    const observer = new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach(hide)));
    observer.observe(root, { childList: true });

    return () => {
      observer.disconnect();
      for (const node of touched) node.inert = false;
      // the page the editor closes to may still be loading, so look for the opener for a moment
      const started = performance.now();
      const focusOpener = () => {
        if (document.activeElement && document.activeElement !== document.body) return;
        const link = Array.from(root.querySelectorAll<HTMLElement>(`a[href="${path}"]`)).find(
          (el) => el.getClientRects().length > 0,
        );
        if (link) (link.querySelector<HTMLElement>('button') ?? link).focus();
        else if (performance.now() - started < 1500) requestAnimationFrame(focusOpener);
      };
      requestAnimationFrame(focusOpener);
    };
  }, []);
}

/** Debounced undo/redo over whole drafts. */
function useHistory(draft: NebulaTheme, setDraft: (theme: NebulaTheme) => void) {
  const past = useRef<NebulaTheme[]>([]);
  const future = useRef<NebulaTheme[]>([]);
  const committed = useRef(draft);
  const latest = useRef(draft);
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  /** Records the live draft as a step of its own, so undo inside the debounce window doesn't lose it. */
  const flush = () => {
    if (latest.current === committed.current) return;
    past.current = [...past.current.slice(-(HISTORY - 1)), committed.current];
    future.current = [];
    committed.current = latest.current;
  };

  useEffect(() => {
    latest.current = draft;
    const id = setTimeout(() => {
      flush();
      rerender();
    }, 400);
    return () => clearTimeout(id);
  }, [draft]);

  const step = (from: typeof past, to: typeof past) => {
    flush();
    const next = from.current.pop();
    if (!next) return rerender();
    to.current.push(committed.current);
    committed.current = next;
    latest.current = next;
    setDraft(next);
    rerender();
  };

  const pending = draft !== committed.current;
  return {
    canUndo: past.current.length > 0 || pending,
    canRedo: future.current.length > 0 && !pending,
    undo: () => step(past, future),
    redo: () => step(future, past),
    /** Ends the pending step, so the next change is an undo step of its own. */
    checkpoint: flush,
    restart: (theme: NebulaTheme) => {
      past.current = [];
      future.current = [];
      committed.current = theme;
      latest.current = theme;
    },
  };
}

export default function ThemeEditor() {
  const { t } = useExtTranslations();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [draft, setDraft] = useState<NebulaTheme>(savedTheme);
  const [saved, setSaved] = useState<NebulaTheme>(savedTheme);
  // the cache can be stale or missing (then it is the default), so nothing is saved until the real one loaded
  const [load, setLoad] = useState<'pending' | 'ok' | 'failed'>('pending');
  // the stored theme's version, sent as `base` so a save never replaces a theme saved elsewhere meanwhile
  const version = useRef('');
  // the theme a save was refused for (409), until the admin reloads or overwrites
  const [conflict, setConflict] = useState<NebulaTheme | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [section, setSection] = useState<Section>('presets');
  const [query, setQuery] = useState('');
  // the label key of the setting a search result or a link jumps to, revealed once its section has rendered
  const [reveal, setReveal] = useState<string | null>(null);
  // the preview device per layout, kept per browser: Desktop on wide screens and Mobile below until one is picked
  const [devices, setDevices] = useState(storedPreviewDevices);
  // the preview starts in the admin's own scheme; the toggle only ever touches the frame
  const adminScheme = useComputedColorScheme('dark', { getInitialValueInEffect: false });
  const [scheme, setScheme] = useState<PreviewScheme>(adminScheme);
  const [page, setPage] = useState('/');
  const [emailTemplate, setEmailTemplate] = useState<EmailTemplateId>('account_created');
  const [serverId, setServerId] = useState<string | null>(null);
  const app = useGlobalStore((state) => state.settings.app);
  const [saving, setSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  // the text in the 'Paste share code' modal, null while it is closed
  const [shareText, setShareText] = useState<string | null>(null);
  const [panelWidth, setPanelWidth] = useState(storedPanelWidth);
  const [resizing, setResizing] = useState(false);
  const [stage, setStage] = useState({ width: 0, height: 0 });
  // the draft can hold half-typed values; the preview, derived colours and contrast use the last valid one
  const [valid, setValid] = useState(draft);
  const wide = useSyncExternalStore(subscribeWide, isWide);
  const device = previewDeviceFor(devices, wide);
  // phones: the preview pane, else the section list (`listing`) or the open section's settings
  const [previewPane, setPreviewPane] = useState(false);
  const [listing, setListing] = useState(true);
  // wide screens: collapse the section menu or expand the preview full-width on 1280-1440px screens
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  // the 'Review changes' modal Save opens while more than one section changed
  const [reviewing, setReviewing] = useState(false);
  // the setup guide's step while it stands in for the section menu and the settings, null for the normal editor
  const [setup, setSetup] = useState<SetupStep | null>(null);
  const [setupStatus, setSetupStatus] = useState<SetupStatus | null>(null);
  const [setupDone, setSetupDone] = useUserSetting(SETUP_DONE_KEY, SETUP_DONE_SCHEMA, false);
  const settingsLoaded = useUserSettingsStore((state) => state.serverLoaded);
  // a share or setting link opened the editor, so the guide never opens by itself over what it shows
  const byLink = useRef(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [, markWhatsNewSeen] = useWhatsNewSeen();
  // hold-to-compare: the preview shows the saved theme while the button is held (`compareTheme` for the bridge)
  const [comparing, setComparing] = useState(false);
  const compareTheme = useRef<NebulaTheme | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const sectionTitleRef = useRef<HTMLHeadingElement>(null);
  // a section opened from the menu focuses its title, the phone's back button the menu's tab stop (a new object each
  // time, so opening the same section again still moves the focus)
  const [focusTarget, setFocusTarget] = useState<{ to: 'title' | 'nav' } | null>(null);
  const titleId = useId();
  // the path the editor is open at (`/admin/mint` or core's extension configure page), fixed for its lifetime
  const { pathname } = useLocation();
  const [editorPath] = useState(pathname);
  const frame = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const shown = useRef(draft);
  // tracks manual section/page navigation so the initial getServers() resolve never hijacks the preview
  const userNavigated = useRef(false);
  const history = useHistory(draft, setDraft);
  const hits = useSettingSearch(query);
  const settingText = useSettingText();
  // looked up on every render: the language may still load when a link opens the editor
  const revealText = reveal && settingText(reveal);
  const shareCode = useShareCode(valid);

  const set = (patch: Partial<NebulaTheme>) => setDraft((d) => ({ ...d, ...patch }));
  // the draft as it would be saved; the sections where it differs from the saved theme get the menu's dot, a Revert in
  // their header and a row in the save review
  const normalized = useMemo(() => normalizeTheme(draft, saved), [draft, saved]);
  const changes = useMemo(() => sectionChanges(saved, normalized), [saved, normalized]);
  const changedIds = useMemo(() => changes.map((change) => change.section), [changes]);
  const dirty = JSON.stringify(normalized) !== JSON.stringify(saved);
  const badUrls = invalidUrls(draft).length > 0;
  // without settings.update or mint-theme.update the draft can only be tried out with 'Apply in this browser'
  const canSaveTheme = useCanSaveTheme();
  const canSave = dirty && load === 'ok' && !badUrls && canSaveTheme;
  const local = useLocalTheme();
  // a role with only the Mint permission reaches the admin area, not necessarily its extensions page
  const closeTo = useAdminCan('extensions.*') ? '/admin/extensions' : '/admin';
  useInertPanel(editorPath);

  const blocker = useBlocker(dirty);
  useBeforeUnload((e) => {
    if (!dirty) return;
    e.preventDefault();
    e.returnValue = '';
  });

  // the editor edits the saved site theme, so it shows that, never the admin's own pick or a scheduled theme
  useEffect(() => holdSiteTheme(true), []);

  // the panel behind is inert and its focused element gone, so focus starts on the dialog
  useEffect(() => dialogRef.current?.focus({ preventScroll: true }), []);

  // the editor covers the window, so app.css drops core's reserved scrollbar strip while it is open
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.nebulaEditor = '';
    return () => {
      delete root.dataset.nebulaEditor;
    };
  }, []);

  // a share link (`/admin/mint#mint-share=<code>`) opens the paste modal with its code, a setting link
  // (`#mint-setting=<field>`) that setting; the hash goes at once so a reload or a copied address doesn't bring it back
  const followLink = (opening: boolean) => {
    const { hash, pathname, search } = window.location;
    const target = parseSettingHash(hash);
    if (hash.startsWith(`#${SHARE_HASH}`)) {
      byLink.current = true;
      setShareText(hash.slice(SHARE_HASH.length + 1));
    } else if (target !== null) {
      byLink.current = openTarget(target);
      // nobody picked a page yet: unless the section has its own, the preview still opens the admin's first server
      if (opening) userNavigated.current = OWN_PAGES.includes(settingFor(target)?.section);
    } else return;
    // a pasted hash is a history entry the router did not make: left there, its blocker would stop asking about a draft
    if (!opening && window.history.state?.idx === undefined) window.history.back();
    else window.history.replaceState(window.history.state, '', pathname + search);
  };
  useEffect(() => followLink(true), []);
  // one pasted while the editor is open; the router never sees it while the blocker guards a draft
  useEffect(() => {
    const onHash = () => followLink(false);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  });

  /** Loads the stored theme; `replace` drops the draft, otherwise edits made meanwhile are kept. */
  const fetchTheme = (replace: boolean) => {
    const start = draft;
    setLoad('pending');
    loadTheme().then((res) => {
      if (!res) {
        setLoad('failed');
        return;
      }
      version.current = res.version;
      setSaved(res.theme);
      setDraft((d) => {
        if (!replace && d !== start) return d;
        history.restart(res.theme);
        return res.theme;
      });
      setLoad('ok');
    });
  };

  useEffect(() => {
    fetchTheme(false);
    // the admin's own servers first; an admin with none of their own previews another user's
    getServers(1)
      .then((res) => (res.data.length > 0 ? res : getServers(1, undefined, true)))
      .then((res) => {
        const id = res.data[0]?.uuidShort;
        if (!id) return;
        setServerId(id);
        if (!userNavigated.current) setPage(`/server/${id}`);
      })
      .catch(() => {
        // server pages are simply left out of the picker
      });
  }, []);

  // before the first paint, so the preview does not open small and jump to its size
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStage({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    shown.current = normalizeTheme(draft, shown.current);
    setValid(shown.current);
    const id = setTimeout(() => sendPreview(frame.current, compareTheme.current ?? shown.current, scheme), 60);
    return () => clearTimeout(id);
  }, [draft, scheme]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if ((event.data as { type?: string } | null)?.type === READY_MSG) {
        sendPreview(frame.current, compareTheme.current ?? shown.current, scheme);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [scheme]);

  useEffect(() => {
    // a link opens the editor before the theme loaded; the notices and fields still move until then
    if (!revealText || load === 'pending' || !contentRef.current) return;
    return revealLabel(contentRef.current, revealText, () => setReveal(null));
  }, [revealText, load]);

  // a site with no theme: ask whether it ever saved one, then open the setup guide
  useEffect(() => {
    const asks = asksForSetup({
      loaded: load === 'ok',
      version: version.current,
      canSave: canSaveTheme,
      done: settingsLoaded ? setupDone : undefined,
      byLink: byLink.current,
    });
    if (asks) getSetupStatus().then(setSetupStatus);
  }, [load, canSaveTheme, settingsLoaded, setupDone]);
  useEffect(() => {
    // not over anything the admin started meanwhile
    const busy =
      dirty ||
      byLink.current ||
      userNavigated.current ||
      setup !== null ||
      query !== '' ||
      shareText !== null ||
      historyOpen ||
      whatsNewOpen ||
      confirmReset;
    if (opensSetup(setupStatus, busy)) openSetup();
  }, [setupStatus]);

  useEffect(() => {
    if (focusTarget?.to === 'title') sectionTitleRef.current?.focus({ preventScroll: true });
    if (focusTarget?.to === 'nav') navRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
  }, [focusTarget]);

  const home = valid.serverHome;
  const consolePage = home ? `/server/${serverId}/console` : `/server/${serverId}`;
  const pages = useMemo(
    () => [
      ...(serverId && home ? [{ value: `/server/${serverId}`, label: t('editor.pages.home', {}) }] : []),
      ...(serverId ? [{ value: consolePage, label: t('editor.pages.console', {}) }] : []),
      { value: '/', label: t('editor.pages.servers', {}) },
      { value: '/account', label: t('editor.pages.account', {}) },
      { value: '/admin', label: t('editor.pages.admin', {}) },
      ...(Object.keys(AUTH_PREVIEWS) as AuthPreview[]).map((key) => ({
        value: AUTH_PREVIEWS[key],
        label: t(`editor.pages.${key}`, {}),
      })),
      { value: EMAIL_PREVIEW_PAGE, label: t('editor.pages.emails', {}) },
    ],
    [serverId, home, consolePage, t],
  );
  const isEmailPreview = page === EMAIL_PREVIEW_PAGE;
  const emailHtml = useMemo(
    () => (isEmailPreview ? renderEmailPreviewHtml(emailTemplate, comparing ? saved : valid, app.name, app.url) : ''),
    [isEmailPreview, emailTemplate, comparing, saved, valid, app.name, app.url],
  );

  // core builds the server routes once per server router, so turning Home on or off reloads the preview; without
  // Home the console's own path is gone, so the preview opens the console at the server root instead
  const shownHome = useRef(home);
  useEffect(() => {
    if (shownHome.current === home) return;
    shownHome.current = home;
    if (!serverId || !page.startsWith(`/server/${serverId}`)) return;
    if (!home && page === `/server/${serverId}/console`) setPage(consolePage);
    else frame.current?.contentWindow?.location.reload();
  }, [home]);

  /** Stores `theme` (made from the draft `sent`); without `base` it replaces whatever is stored. */
  const store = (theme: NebulaTheme, sent: NebulaTheme, base?: string) => {
    setSaving(true);
    // saving is the setup guide's last step
    const finishes = setup === 'save';
    updateTheme(theme, base)
      .then((res) => {
        version.current = res.version;
        rememberTheme(theme);
        setSaved(theme);
        // edits made while the request was out stay in the draft (and count as unsaved)
        setDraft((d) => (d === sent ? theme : d));
        setConflict(null);
        if (finishes) closeSetup();
        addToast(
          t(res.emailSyncFailed ? 'editor.savedEmailSyncFailed' : 'editor.saved', {}),
          res.emailSyncFailed ? 'warning' : 'success',
        );
      })
      .catch((err) => {
        if (base !== undefined && isAxiosError(err) && err.response?.status === 409) setConflict(theme);
        else addToast(httpErrorToHuman(err), 'error');
      })
      .finally(() => setSaving(false));
  };

  /** Save and Mod+S. Changes in one section save at once (its dot and Revert already show them); more open the review
   * first, whose Confirm (or Mod+S while it is open) passes `reviewed`; the setup guide's last step lists them too. */
  const doSave = (reviewed = false) => {
    if (!canSave || saving) return;
    if (!reviewed && setup !== 'save' && changes.length > 1) return setReviewing(true);
    setReviewing(false);
    store(normalized, draft, version.current);
  };

  /** Puts `id`'s fields back as saved, as an undo step of its own; the review closes once nothing is left. */
  const revert = (id: Section) => {
    history.checkpoint();
    set(revertSection(saved, id));
    if (changes.every((change) => change.section === id)) setReviewing(false);
  };

  /** Hold-to-compare: the preview shows the saved theme while held and the draft again on release; nothing is saved. */
  const compare = (on: boolean) => {
    if (on === (compareTheme.current !== null)) return;
    compareTheme.current = on ? saved : null;
    setComparing(on);
    sendPreview(frame.current, compareTheme.current ?? shown.current, scheme);
  };

  // a save or a discard while the button is held leaves nothing to compare (the button is disabled then)
  useEffect(() => {
    if (!dirty) compare(false);
  }, [dirty]);

  useKeyboardShortcuts({
    shortcuts: [
      { key: 's', modifiers: ['ctrlOrMeta'], allowWhenInputFocused: true, callback: () => doSave(reviewing) },
      // not while typing: there the field's own undo wins
      { key: 'z', modifiers: ['ctrlOrMeta', 'shift'], callback: history.redo },
      { key: 'z', modifiers: ['ctrlOrMeta'], callback: history.undo },
    ],
  });

  const openSection = (id: Section) => {
    userNavigated.current = true;
    setSection(id);
    setListing(false);
    // the real auth pages redirect signed in admins, so the login section jumps to a preview route (login unless
    // another auth page is showing)
    if (id === 'login') setPage((current) => (isAuthPreview(current) ? current : AUTH_PREVIEWS.login));
    if (id === 'emails') setPage(EMAIL_PREVIEW_PAGE);
    if (id === 'servers') setPage('/');
    if (id === 'home' && serverId) setPage(`/server/${serverId}`);
    if (id === 'console' && serverId) setPage(consolePage);
  };

  const pick = (hit: SettingHit) => {
    openSection(hit.doc.setting.section);
    setQuery('');
    setReveal(hit.doc.setting.label);
  };

  /** Shows the settings pane, whatever the editor showed before. */
  const showSettings = () => {
    setQuery('');
    setPreviewPane(false);
    setPreviewExpanded(false);
  };

  /** Switches the preview between the login page and the panel, leaving the panel page that shows alone. */
  const showLogin = (login: boolean) => {
    if (login) setPage(AUTH_PREVIEWS.login);
    else if (isAuthPreview(page) || isEmailPreview) setPage(serverId ? `/server/${serverId}` : '/');
  };

  const openSetup = () => {
    showSettings();
    showLogin(false);
    setSetup('look');
  };

  /** The normal editor with the draft as it is; the guide no longer opens by itself. */
  const leaveSetup = () => {
    showLogin(false);
    setSetup(null);
    setSetupDone(true);
  };

  /** Skipped or finished. */
  const closeSetup = () => {
    leaveSetup();
    setFocusTarget({ to: wide || !listing ? 'title' : 'nav' });
  };

  /** Opens the setting a link names (its section, scrolled to and flashed) or the setup guide; false if there is none. */
  const openTarget = (target: string): boolean => {
    if (target === SETUP_TARGET) {
      openSetup();
      return true;
    }
    const setting = settingFor(target);
    if (!setting) return false;
    if (setup) leaveSetup();
    showSettings();
    openSection(setting.section);
    setReveal(setting.label);
    return true;
  };

  /** 'Apply in this browser': the draft becomes the site theme here only, auth pages included, until 'Stop'. */
  const doApplyLocal = () => {
    applyLocalTheme(normalizeTheme(draft, saved));
    addToast(t('localTheme.applied', {}), 'success');
  };

  const doStopLocal = () => {
    clearLocalTheme();
    addToast(t('localTheme.stopped', {}), 'success');
  };

  const doExport = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(normalizeTheme(draft, saved), null, 2)], { type: 'application/json' }),
    );
    link.download = 'mint-theme.json';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  /** A share code's look over the draft, as a preset is applied; normalizeTheme checks every value the code carries. */
  const applyShared = (look: Partial<NebulaTheme>) => setDraft((d) => normalizeTheme({ ...d, ...look }, d));

  const copyShare = (link: boolean) => {
    if (!shareCode) return;
    handleRawCopyToClipboard(
      link ? `${window.location.origin}/admin/mint#${SHARE_HASH}${shareCode}` : shareCode,
      addToast,
    );
  };

  const doImport = (file: File) =>
    file
      .text()
      .then((body) => {
        const parsed = JSON.parse(body);
        if (!isThemeFile(parsed)) throw new Error();
        setDraft(normalizeTheme(parsed));
        addToast(t('editor.imported', {}), 'success');
      })
      .catch(() => addToast(t('editor.importFailed', {}), 'error'));

  const { stagePadding, logicalWidth, logicalHeight, scale } = previewViewport(device, stage, wide);
  const pickDevice = (picked: PreviewDevice) => {
    const next = { ...devices, [wide ? 'wide' : 'narrow']: picked };
    setDevices(next);
    storePreviewDevices(next);
  };
  const close = () => navigate(editorReturnPath(editorPath) ?? closeTo);

  const searching = query.trim() !== '';
  const navShown = !setup && (wide ? !navCollapsed && !previewExpanded : !previewPane && listing && !searching);
  const panelShown = wide ? !previewExpanded : !previewPane && (!listing || searching || setup !== null);
  const showLocalHeader = dirty || local || !canSaveTheme;
  const searchInput = <SettingSearchInput query={query} onQuery={setQuery} onSubmit={() => hits[0] && pick(hits[0])} />;

  const iconButton = (label: string, icon: IconDefinition, onClick: () => void, disabled = false) => (
    <Tooltip label={label}>
      <ActionIcon variant='subtle' color='gray' size='lg' aria-label={label} disabled={disabled} onClick={onClick}>
        <FontAwesomeIcon icon={icon} />
      </ActionIcon>
    </Tooltip>
  );

  const saveBlocked = !canSaveTheme
    ? t('editor.noPermission', {})
    : load === 'pending'
      ? t('editor.loading', {})
      : load === 'failed'
        ? t('editor.loadFailed', {})
        : badUrls
          ? t('editor.fixUrls', {})
          : null;

  const notices = (
    <>
      {load === 'pending' && (
        <Group gap='xs' className='px-5 pt-3' role='status'>
          <Loader size='xs' />
          <Text size='xs' c='dimmed'>
            {t('editor.loading', {})}
          </Text>
        </Group>
      )}
      {load === 'failed' && (
        <div className='px-5 pt-3'>
          <Alert color='red' title={t('editor.loadFailed', {})}>
            <Stack gap='xs' align='flex-start'>
              <Text size='xs'>{t('editor.loadFailedDescription', {})}</Text>
              <Button size='xs' variant='light' color='red' onClick={() => fetchTheme(false)}>
                {t('editor.retry', {})}
              </Button>
            </Stack>
          </Alert>
        </div>
      )}
      {!canSaveTheme && (
        <div className='px-5 pt-3'>
          <Text size='xs' c='dimmed'>
            {t('editor.noPermission', {})}
          </Text>
        </div>
      )}
      <ScheduleNotice />
    </>
  );

  // portaled to body beside Mantine's modals and menus, with the panel behind inert (useInertPanel)
  return createPortal(
    <div
      ref={dialogRef}
      role='dialog'
      aria-modal='true'
      aria-labelledby={titleId}
      tabIndex={-1}
      className='fixed inset-0 z-[120] flex flex-col bg-(--mantine-color-body) outline-none'
    >
      <header
        className={`flex h-14 shrink-0 items-center bg-(--nebula-card) border-b border-(--mantine-color-default-border) ${wide ? 'gap-2 px-3' : 'gap-1 px-1.5'}`}
      >
        {iconButton(t('editor.close', {}), faArrowLeft, close)}
        {wide &&
          !previewExpanded &&
          !setup &&
          iconButton(t(navCollapsed ? 'editor.expandNav' : 'editor.collapseNav', {}), faBars, () =>
            setNavCollapsed((v) => !v),
          )}
        <div className='min-w-0 mr-auto'>
          <Text id={titleId} size='sm' fw={600} truncate>
            {t('nav.editor', {})}
          </Text>
          <Text size='xs' c={dirty ? 'yellow' : 'dimmed'} role='status' truncate>
            {load === 'pending'
              ? t('editor.loading', {})
              : dirty
                ? t('editor.status.unsaved', {})
                : t('editor.status.saved', {})}
          </Text>
        </div>
        <Group gap={2} wrap='nowrap'>
          {iconButton(t('editor.undo', {}), faArrowRotateLeft, history.undo, !history.canUndo)}
          {iconButton(t('editor.redo', {}), faArrowRotateRight, history.redo, !history.canRedo)}
          {wide && iconButton(t('library.history', {}), faClockRotateLeft, () => setHistoryOpen(true))}
          <Menu position='bottom-end'>
            <Menu.Target>
              <ActionIcon variant='subtle' color='gray' size='lg' aria-label={t('editor.more', {})}>
                <FontAwesomeIcon icon={faEllipsisVertical} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              {/* phones keep secondary actions here; wide screens also tuck Preview in browser here while clean */}
              {(!wide || !showLocalHeader) && (
                <>
                  {!wide && (
                    <Menu.Item
                      leftSection={<FontAwesomeIcon icon={faClockRotateLeft} />}
                      onClick={() => setHistoryOpen(true)}
                    >
                      {t('library.history', {})}
                    </Menu.Item>
                  )}
                  <Menu.Item
                    leftSection={<FontAwesomeIcon icon={faDisplay} />}
                    disabled={badUrls}
                    onClick={doApplyLocal}
                  >
                    {t('localTheme.apply', {})}
                  </Menu.Item>
                  {!wide && local && (
                    <Menu.Item color='yellow' leftSection={<FontAwesomeIcon icon={faStop} />} onClick={doStopLocal}>
                      {t('localTheme.stopDescription', {})}
                    </Menu.Item>
                  )}
                  {!wide && dirty && (
                    <Menu.Item leftSection={<FontAwesomeIcon icon={faXmark} />} onClick={() => setDraft(saved)}>
                      {t('editor.discard', {})}
                    </Menu.Item>
                  )}
                  <Menu.Divider />
                </>
              )}
              <Menu.Item leftSection={<FontAwesomeIcon icon={faUpload} />} onClick={() => importRef.current?.click()}>
                {t('editor.import', {})}
              </Menu.Item>
              <Menu.Item leftSection={<FontAwesomeIcon icon={faDownload} />} onClick={doExport}>
                {t('editor.export', {})}
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                leftSection={<FontAwesomeIcon icon={faShareNodes} />}
                disabled={!shareCode}
                onClick={() => copyShare(false)}
              >
                {t('share.copyCode', {})}
              </Menu.Item>
              <Menu.Item
                leftSection={<FontAwesomeIcon icon={faLink} />}
                disabled={!shareCode}
                onClick={() => copyShare(true)}
              >
                {t('share.copyLink', {})}
              </Menu.Item>
              <Menu.Item leftSection={<FontAwesomeIcon icon={faPaste} />} onClick={() => setShareText('')}>
                {t('share.paste', {})}
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item leftSection={<FontAwesomeIcon icon={faListCheck} />} onClick={openSetup}>
                {t('setup.menu', {})}
              </Menu.Item>
              <Menu.Item
                leftSection={<FontAwesomeIcon icon={faBullhorn} />}
                onClick={() => {
                  markWhatsNewSeen();
                  setWhatsNewOpen(true);
                }}
              >
                {t('whatsNew.menu', {})}
              </Menu.Item>
              <Menu.Item
                leftSection={<FontAwesomeIcon icon={faDiscord} />}
                onClick={() => window.open(SUPPORT_URL, '_blank', 'noopener,noreferrer')}
              >
                {t('editor.support', {})}
              </Menu.Item>
              <Menu.Divider />
              <Menu.Item
                color='red'
                leftSection={<FontAwesomeIcon icon={faTrashArrowUp} />}
                onClick={() => setConfirmReset(true)}
              >
                {t('editor.reset', {})}
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
        <input
          ref={importRef}
          type='file'
          accept='.json,application/json'
          className='hidden'
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) doImport(file);
          }}
        />
        {wide && showLocalHeader && (
          <>
            <div className='mx-1 h-6 w-px bg-(--mantine-color-default-border)' />
            {local && (
              <Tooltip label={t('localTheme.editorActive', {})} multiline w={280}>
                <Button
                  variant='light'
                  color='yellow'
                  leftSection={<FontAwesomeIcon icon={faDisplay} />}
                  onClick={doStopLocal}
                >
                  {t('localTheme.stop', {})}
                </Button>
              </Tooltip>
            )}
            <Tooltip label={badUrls ? t('editor.fixUrls', {}) : t('localTheme.applyDescription', {})} multiline w={280}>
              <Button
                variant={canSaveTheme ? 'default' : 'filled'}
                leftSection={local ? undefined : <FontAwesomeIcon icon={faDisplay} />}
                disabled={badUrls}
                onClick={doApplyLocal}
              >
                {t('localTheme.apply', {})}
              </Button>
            </Tooltip>
            {dirty && (
              <Button variant='subtle' color='gray' onClick={() => setDraft(saved)}>
                {t('editor.discard', {})}
              </Button>
            )}
          </>
        )}
        <Tooltip label={saveBlocked} disabled={!saveBlocked || (canSaveTheme && !dirty)} multiline w={280}>
          <div>
            <Button disabled={!canSave} loading={saving} onClick={() => doSave()}>
              {t('editor.save', {})}
            </Button>
          </div>
        </Tooltip>
      </header>

      {!wide && (
        <div className='shrink-0 p-2 border-b border-(--mantine-color-default-border) bg-(--nebula-card)'>
          <SegmentedControl
            fullWidth
            aria-label={t('editor.panes.label', {})}
            data={[
              { value: 'settings', label: t('editor.panes.settings', {}) },
              { value: 'preview', label: t('editor.panes.preview', {}) },
            ]}
            value={previewPane ? 'preview' : 'settings'}
            onChange={(value) => setPreviewPane(value === 'preview')}
          />
          {/* phones keep the search above the list and its results, so it stays put while the results replace it */}
          {!previewPane && !setup && (listing || searching) && <div className='pt-2'>{searchInput}</div>}
        </div>
      )}

      <div className='flex flex-1 min-h-0'>
        <EditorNav
          navRef={navRef}
          section={searching ? null : section}
          changed={changedIds}
          fill={!wide}
          hidden={!navShown}
          onSection={(id) => {
            setQuery('');
            openSection(id);
            setFocusTarget({ to: 'title' });
          }}
          search={wide ? searchInput : null}
        />

        <aside
          hidden={!panelShown}
          className={`flex flex-col bg-(--nebula-card) ${wide ? 'shrink-0 min-w-80 max-w-[calc(100vw-36rem)] border-e border-(--mantine-color-default-border)' : 'flex-1 min-w-0'}`}
          style={wide ? { width: panelWidth } : undefined}
        >
          {setup ? (
            // a loaded theme is a new draft to start from
            <SetupGuide
              key={load === 'pending' ? 'loading' : 'loaded'}
              step={setup}
              onStep={(step) => {
                showLogin(false);
                setSetup(step);
              }}
              theme={draft}
              set={set}
              narrow={!wide}
              changes={changes}
              dirty={dirty}
              canSave={canSave}
              saving={saving}
              saveBlocked={saveBlocked}
              onSave={() => doSave()}
              loginShown={isAuthPreview(page)}
              onShowLogin={showLogin}
              onClose={closeSetup}
            >
              {notices}
            </SetupGuide>
          ) : (
            <>
              <div
                className={`flex items-start gap-2 border-b border-(--mantine-color-default-border) ${wide ? 'px-5 pt-4 pb-3' : 'px-3 pt-3 pb-3'}`}
              >
                {!wide && !searching && (
                  <ActionIcon
                    variant='subtle'
                    color='gray'
                    size='lg'
                    className='shrink-0'
                    aria-label={t('editor.allSections', {})}
                    onClick={() => {
                      setListing(true);
                      setFocusTarget({ to: 'nav' });
                    }}
                  >
                    <FontAwesomeIcon icon={faArrowLeft} />
                  </ActionIcon>
                )}
                {searching ? (
                  <div className='min-w-0'>
                    <Title order={4}>{t('editor.search.title', {})}</Title>
                    <Text size='xs' c='dimmed'>
                      {t('editor.search.resultsFor', { query: query.trim() })}
                    </Text>
                  </div>
                ) : (
                  <div className='min-w-0'>
                    {/* focused when the section opens from the menu, so keyboard and screen reader users land on it */}
                    <Title order={4} ref={sectionTitleRef} tabIndex={-1} className='outline-none'>
                      {t(`editor.section.${section}`, {})}
                    </Title>
                    <Text size='xs' c='dimmed'>
                      {t(`editor.section.${section}Description`, {})}
                    </Text>
                  </div>
                )}
                {!searching && changedIds.includes(section) && (
                  <Tooltip label={t('editor.changes.revertSection', { section: t(`editor.section.${section}`, {}) })}>
                    <Button
                      size='xs'
                      variant='subtle'
                      color='gray'
                      className='ms-auto shrink-0'
                      leftSection={<FontAwesomeIcon icon={faArrowRotateLeft} />}
                      aria-label={t('editor.changes.revertSection', { section: t(`editor.section.${section}`, {}) })}
                      onClick={() => {
                        revert(section);
                        // the button goes with the change, so the focus moves to the section's title
                        setFocusTarget({ to: 'title' });
                      }}
                    >
                      {t('editor.changes.revert', {})}
                    </Button>
                  </Tooltip>
                )}
              </div>

              {notices}

              <div ref={contentRef} className={`flex-1 min-h-0 overflow-y-auto ${wide ? 'px-5' : 'px-3'} py-4`}>
                {query.trim() ? (
                  <SettingResults query={query} hits={hits} icons={SECTION_ICONS} onPick={pick} />
                ) : (
                  <Sections section={section} theme={draft} valid={valid} set={set} />
                )}
              </div>
            </>
          )}
          <HistoryModal opened={historyOpen} onClose={() => setHistoryOpen(false)} onLoad={setDraft} />
          <ShareCodeModal
            opened={shareText !== null}
            initial={shareText ?? ''}
            onClose={() => setShareText(null)}
            onApply={applyShared}
          />
        </aside>

        {wide && !previewExpanded && (
          <PanelResizer width={panelWidth} onWidth={setPanelWidth} onDragging={setResizing} />
        )}

        <main hidden={!wide && !previewPane} className='flex flex-col flex-1 min-w-0'>
          <Group gap='xs' className={`border-b border-(--mantine-color-default-border) ${wide ? 'p-3' : 'p-2'}`}>
            <SegmentedControl
              size={wide ? 'sm' : 'xs'}
              aria-label={t('editor.previewDevice', {})}
              data={(['desktop', 'tablet', 'mobile'] as PreviewDevice[]).map((d) => ({
                value: d,
                label: t(`editor.device.${d}`, {}),
              }))}
              value={device}
              onChange={(value) => pickDevice(value as PreviewDevice)}
            />
            {isEmailPreview ? (
              <Select
                aria-label={t('editor.email.previewTemplate', {})}
                data={EMAIL_TEMPLATES.map((id) => ({
                  value: id,
                  label: t(`editor.email.templates.${id}`, {}),
                }))}
                value={emailTemplate}
                onChange={(value) => value && setEmailTemplate(value as EmailTemplateId)}
                size={wide ? 'sm' : 'xs'}
                w={wide ? 190 : undefined}
                className={wide ? undefined : 'flex-1 min-w-36'}
              />
            ) : (
              <SegmentedControl
                size={wide ? 'sm' : 'xs'}
                aria-label={t('editor.previewScheme', {})}
                data={(['dark', 'light'] as PreviewScheme[]).map((s) => ({
                  value: s,
                  label: t(`editor.scheme.${s}`, {}),
                }))}
                value={scheme}
                onChange={(value) => setScheme(value as PreviewScheme)}
              />
            )}
            <Select
              aria-label={t('editor.previewPage', {})}
              data={pages}
              value={page}
              onChange={(value) => {
                if (!value) return;
                userNavigated.current = true;
                setPage(value);
              }}
              size={wide ? 'sm' : 'xs'}
              w={wide ? 150 : undefined}
              className={wide ? undefined : 'flex-1 min-w-36'}
            />
            {!isEmailPreview && (
              // the frame is the real panel signed in as the admin; its power buttons and commands ask first (LiveGuard)
              <Tooltip label={t('editor.live.chipDescription', {})} multiline w={280}>
                <Badge variant='dot' color='red' size='xs' className='shrink-0'>
                  {t('editor.live.chip', {})}
                </Badge>
              </Tooltip>
            )}
            {scale < 0.995 && (
              <Tooltip
                label={t('editor.previewZoom', {
                  percent: Math.round(scale * 100),
                  width: Math.round(logicalWidth),
                })}
              >
                <Badge variant='light' color='gray' size='sm' className='shrink-0 tabular-nums'>
                  {Math.round(scale * 100)}%
                </Badge>
              </Tooltip>
            )}
            <Tooltip label={t('editor.changes.compare', {})}>
              {/* held with the pointer (captured, so a release anywhere counts), a finger, Space or Enter */}
              <ActionIcon
                variant={comparing ? 'filled' : 'subtle'}
                color='gray'
                size='lg'
                aria-label={t('editor.changes.compare', {})}
                aria-pressed={comparing}
                disabled={!dirty}
                className='touch-none select-none [-webkit-touch-callout:none]'
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  compare(true);
                }}
                onPointerUp={() => compare(false)}
                onPointerCancel={() => compare(false)}
                onLostPointerCapture={() => compare(false)}
                onKeyDown={(e) => {
                  if (e.key !== ' ' && e.key !== 'Enter') return;
                  e.preventDefault();
                  compare(true);
                }}
                onKeyUp={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') compare(false);
                }}
                onBlur={() => compare(false)}
                onContextMenu={(e) => e.preventDefault()}
              >
                <FontAwesomeIcon icon={faCodeCompare} />
              </ActionIcon>
            </Tooltip>
            {wide &&
              iconButton(
                t(previewExpanded ? 'editor.restorePreview' : 'editor.expandPreview', {}),
                previewExpanded ? faCompress : faExpand,
                () => setPreviewExpanded((v) => !v),
              )}
            {!isEmailPreview &&
              iconButton(t('editor.refresh', {}), faRotateRight, () => frame.current?.contentWindow?.location.reload())}
            {!isEmailPreview &&
              iconButton(t('editor.openTab', {}), faArrowUpRightFromSquare, () =>
                window.open(page, '_blank', 'noopener,noreferrer'),
              )}
          </Group>

          <div
            ref={stageRef}
            className='relative flex-1 min-h-0 flex justify-center overflow-hidden'
            style={{ padding: stagePadding }}
          >
            {comparing && (
              <Badge
                variant='filled'
                color='yellow'
                className='pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 shadow-md'
              >
                {t('editor.changes.comparing', {})}
              </Badge>
            )}
            <div
              className='shrink-0 overflow-hidden rounded-lg border border-(--mantine-color-default-border) shadow-xl'
              style={{ width: logicalWidth * scale, height: logicalHeight * scale }}
            >
              {isEmailPreview ? (
                <iframe
                  key='email-preview'
                  title={t('editor.email.previewFrame', {})}
                  srcDoc={emailHtml}
                  sandbox=''
                  className={`border-0 origin-top-left ${resizing ? 'pointer-events-none' : ''}`}
                  style={{ width: logicalWidth, height: logicalHeight, transform: `scale(${scale})` }}
                />
              ) : (
                <iframe
                  key='panel-preview'
                  ref={frame}
                  title={t('editor.previewFrame', {})}
                  src={page}
                  className={`border-0 origin-top-left ${resizing ? 'pointer-events-none' : ''}`}
                  style={{ width: logicalWidth, height: logicalHeight, transform: `scale(${scale})` }}
                />
              )}
            </div>
          </div>
        </main>
      </div>

      <ConfirmationModal
        opened={blocker.state === 'blocked'}
        onClose={blocker.reset}
        onConfirmed={blocker.proceed}
        title={t('editor.leaveTitle', {})}
        confirm={t('editor.leave', {})}
      >
        {t('editor.leaveConfirm', {})}
      </ConfirmationModal>
      <ConfirmationModal
        opened={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirmed={() => {
          setDraft(DEFAULT_THEME);
          setConfirmReset(false);
        }}
        title={t('editor.resetTitle', {})}
        confirm={t('editor.reset', {})}
      >
        {t('editor.resetConfirm', {})}
      </ConfirmationModal>
      <WhatsNewModal opened={whatsNewOpen} onClose={() => setWhatsNewOpen(false)} onPick={openTarget} />
      <SaveReview
        opened={reviewing}
        changes={changes}
        canSave={canSave}
        saving={saving}
        onRevert={revert}
        onConfirm={() => doSave(true)}
        onClose={() => setReviewing(false)}
      />
      <Modal opened={!!conflict} onClose={() => setConflict(null)} title={t('editor.conflictTitle', {})}>
        <Text size='sm'>{t('editor.conflictDescription', {})}</Text>
        <ModalFooter>
          <Button
            color='red'
            loading={saving}
            disabled={!canSaveTheme}
            onClick={() => {
              if (conflict) store(conflict, draft);
            }}
          >
            {t('editor.conflictOverwrite', {})}
          </Button>
          <Button
            variant='default'
            disabled={saving}
            onClick={() => {
              setConflict(null);
              fetchTheme(true);
            }}
          >
            {t('editor.conflictReload', {})}
          </Button>
        </ModalFooter>
      </Modal>
    </div>,
    document.body,
  );
}
