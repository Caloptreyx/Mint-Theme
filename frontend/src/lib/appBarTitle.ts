// What the phone's top app bar (`mobileTopBar`) names the page. No React or core imports, so tests/appBar.test.ts runs
// it; elements/sidebar/MobileTopBar.tsx draws it.

/** The title core hands its phone title band (panel 1.2.4+). */
export interface PageHeader {
  title: string;
  subtitle?: string;
}

export interface AppBarTitle {
  title: string;
  /** '' keeps its line free: a server's page gets its name a moment after the server's, and the title must not jump. */
  subtitle?: string;
  /** The bar stands in for the page's own heading, which core hides below lg while the band has it. */
  heading: boolean;
}

/**
 * The page and, on a server's pages, the server. `pageHeader` is core's: undefined where core has no title band (up to
 * 1.2.3, whose pages keep their title in the content, so the bar only names the server), null on a page that puts
 * nothing in it (Home, the console, the file editor). A server's page takes its name from `documentTitle` ("Page |
 * Server name") either way: core's Files hands the band its view ("List"), which says little beside the server's name.
 * Null: the bar shows the logo.
 */
export function appBarTitle(
  pageHeader: PageHeader | null | undefined,
  documentTitle: string,
  server: string | null,
): AppBarTitle | null {
  if (!server) return pageHeader ? { ...pageHeader, heading: true } : null;

  const context = ` | ${server}`;
  const page =
    pageHeader !== undefined && documentTitle.endsWith(context)
      ? documentTitle.slice(0, -context.length).trim()
      : pageHeader?.title;
  const heading = !!pageHeader;
  if (page && page !== server) return { title: page, subtitle: server, heading };
  return { title: server, subtitle: pageHeader === undefined ? undefined : '', heading };
}
