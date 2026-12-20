export const crest = `<svg class="launch-crest" viewBox="0 0 240 36" fill="none" stroke="currentColor" aria-hidden="true">
  <path d="M0 18H90M150 18H240M60 22H87L99 10L120 31L141 10L153 22H180" opacity=".45"/>
  <path d="M120 1L125 13L138 18L125 23L120 35L115 23L102 18L115 13Z"/>
  <path fill="currentColor" d="M120 9L123 18L120 27L117 18ZM94 18L97 15L100 18L97 21ZM140 18L143 15L146 18L143 21Z"/>
</svg>`;

const paths = {
  bestiary: 'M4 10L2 3L9 7H15L22 3L20 10V16L15 21H9L4 16ZM7 12L10 14M17 12L14 14M11 17H13',
  upgrades: 'M12 7Q8 4 2 5V18Q8 17 12 20Q16 17 22 18V5Q16 4 12 7V20M5 9L9 10M15 10L19 9',
  relics: 'M12 2L21 10L12 22L3 10ZM12 2L8 10L12 22L16 10ZM3 10H21',
};

export function guideGlyph(guide: keyof typeof paths): string {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="${paths[guide]}"/></svg>`;
}
