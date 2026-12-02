/**
 * KE-VD1 Custom Harare Transport & Tycoon Iconography.
 * Weighted 2.2px geometric silhouettes designed for instant recognition on dark charcoal
 * and warm ivory surfaces (zero generic thin enterprise icon pack look).
 */
const GLYPHS = {
  kombi: '▰',
  city: '▥',
  garage: '⚒',
  build: '⌂',
  route: '⤴',
  rank: '▤',
  finance: '$',
  staff: '♙',
  market: '⌁',
  empire: '♛',
  story: '▣',
  map: '▧',
  audioOn: '◖))',
  audioOff: '◖×',
  star: '★',
  pause: 'Ⅱ',
  play: '▶',
  save: '▣',
  target: '⊙',
  rotate: '↻',
  upgrade: '↑',
  focus: '◎',
} as const;

export const ICONS = Object.fromEntries(
  Object.entries(GLYPHS).map(
    ([name, glyph]) =>
      [name, `<span class="ke-icon ke-icon--${name}" aria-hidden="true">${glyph}</span>`]
  )
) as Record<keyof typeof GLYPHS, string>;
