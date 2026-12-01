const CARD = '.relative:has(> .mantine-Card-root:first-child)';
const DOWN = 'data-nebula-preview-down';

/**
 * Core's PreviewCard (panel 1.2.8+) lays a fuller copy over a hovered card, which app.css pins to the card's bottom
 * edge so the card's buttons stay under the pointer: the copy grows upward. On the grid's first row that covers the
 * page heading above it, so a card hovered there gets `data-nebula-preview-down` and app.css pins the copy to its top
 * edge instead. Read on every hover, so a resize that moves the card to another row is followed. A static listener:
 * PreviewCard is not on the 1.2.1 floor, where nothing matches.
 */
export function watchPreviewCards() {
  document.addEventListener(
    'pointerover',
    (event) => {
      if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
      const card = event.target.closest(CARD);
      const first = card?.parentElement?.firstElementChild;
      if (!card || !first) return;
      const down = Math.abs(card.getBoundingClientRect().top - first.getBoundingClientRect().top) < 1;
      if (card.hasAttribute(DOWN) !== down) card.toggleAttribute(DOWN, down);
    },
    { passive: true },
  );
}
