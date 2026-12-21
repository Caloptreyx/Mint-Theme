import { useNebulaTheme } from '../../lib/apply.ts';
import { useExtTranslations } from '../../translations.ts';

// the content column beside the sidebar in the dashboard, server and admin routers; auth pages have only their form
const ROOTS = '#server-root, #dashboard-root, #admin-root';
const MARK = 'data-nebula-skip-target';

/** Focuses the page's content: an element that takes no focus gets `tabindex=-1` until focus leaves it again. */
export function focusContent() {
  const target = document.querySelector<HTMLElement>(ROOTS) ?? document.querySelector<HTMLElement>('main, form');
  if (!target) return;
  if (!target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
    target.setAttribute(MARK, '');
    target.addEventListener(
      'blur',
      () => {
        target.removeAttribute('tabindex');
        target.removeAttribute(MARK);
      },
      { once: true },
    );
  }
  target.focus();
}

/**
 * `skipLink` (`global.prependComponent`, registered first, so the first tab stop of every page): 'Skip to content',
 * off screen until it has focus (app.css `.nebula-skip-link`), moves focus past the menu to the content column, so the
 * next Tab lands on the page's first control.
 */
export default function SkipLink() {
  const { t } = useExtTranslations();
  const { skipLink } = useNebulaTheme();
  if (!skipLink) return null;

  const onClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    focusContent();
  };

  return (
    <a href='#' className='nebula-skip-link' onClick={onClick}>
      {t('skipLink.label', {})}
    </a>
  );
}
