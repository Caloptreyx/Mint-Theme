import { useComputedColorScheme } from '@mantine/core';
import {
  createContext,
  type ReactElement,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { holdSiteTheme, useNebulaTheme } from '../../lib/apply.ts';
import { useGlobalStore } from '../../lib/core.ts';

const AUTH_CLASS = 'nebula-auth';
/**
 * Global routes rendering core's auth pages, so signed in admins can preview them (auth routes redirect them).
 * The editor's page picker lists them under `editor.pages.<key>`.
 */
export const AUTH_PREVIEWS = {
  login: '/mint/login-preview',
  register: '/mint/register-preview',
  forgotPassword: '/mint/forgot-password-preview',
} as const;
export type AuthPreview = keyof typeof AUTH_PREVIEWS;

export const isAuthPreview = (path: string) => Object.values<string>(AUTH_PREVIEWS).includes(path);

/**
 * Around a previewed auth page: inert until it has rendered, so its autofocused first field doesn't pull the keyboard
 * out of the editor into the preview frame.
 */
export function AuthPreviewScope({ children }: { children?: ReactNode }) {
  const [inert, setInert] = useState(true);
  useEffect(() => setInert(false), []);

  return (
    <div inert={inert} className='contents'>
      {children}
    </div>
  );
}

let mounted = 0;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/**
 * Rendered at the top of every auth page through `pages.auth.prependComponent`. While one is mounted
 * html carries `nebula-auth`, which scopes the login background in buildCss, and AuthLogo takes over.
 * Auth pages are the site's face, so a user's own theme choice gives way to the site theme there.
 * A layout effect so all of it lands before the first paint instead of flashing the normal look.
 */
export function AuthScope() {
  useLayoutEffect(() => {
    mounted++;
    document.documentElement.classList.add(AUTH_CLASS);
    const release = holdSiteTheme();
    for (const listener of listeners) listener();

    return () => {
      mounted--;
      if (!mounted) document.documentElement.classList.remove(AUTH_CLASS);
      release();
      for (const listener of listeners) listener();
    };
  }, []);

  return null;
}

/** True around the logo AuthLayout draws in its top bar; core's copy above the form gives way to it. */
export const HeaderLogo = createContext(false);

/**
 * Wraps every AppIcon; swaps in the theme's login logo only while an auth page is mounted, its light mode one
 * (`loginLogoLight`) while the scheme is light. Without a login logo core's AppIcon shows, which already follows the
 * panel's own light mode icon and banner.
 */
export function AuthLogo({ fallback, className }: { fallback: ReactElement; className?: string }) {
  const onAuthPage = useSyncExternalStore(subscribe, () => mounted > 0);
  const { loginLogo, loginLogoLight, authLogoPosition } = useNebulaTheme();
  const inHeader = useContext(HeaderLogo);
  const appName = useGlobalStore((state) => state.settings.app.name);
  const isLight = useComputedColorScheme('dark') === 'light';

  if (!onAuthPage) return fallback;
  if (authLogoPosition === 'header' && !inHeader) return null;
  const logo = (isLight && loginLogoLight) || loginLogo;
  if (!logo) return fallback;

  return (
    <div className={`flex justify-center select-none ${className ?? ''}`}>
      <img src={logo} alt={appName} className='block h-auto max-h-24 w-auto max-w-full object-contain' />
    </div>
  );
}
