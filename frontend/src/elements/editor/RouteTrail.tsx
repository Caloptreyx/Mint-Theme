import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { noteVisit } from '../../lib/editorReturn.ts';

/** Notes every page visited, so the theme editor's close button returns to the page it was opened from. */
export default function RouteTrail() {
  const { pathname, search } = useLocation();
  useEffect(() => noteVisit(pathname + search), [pathname, search]);
  return null;
}
