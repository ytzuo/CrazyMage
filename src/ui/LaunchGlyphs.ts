import type { ArenaMapId } from '../game/arena/maps';

export const crest = `<svg class="launch-crest" viewBox="0 0 240 36" fill="none" stroke="currentColor" aria-hidden="true">
  <path d="M0 18H90M150 18H240M60 22H87L99 10L120 31L141 10L153 22H180" opacity=".45"/>
  <path d="M120 1L125 13L138 18L125 23L120 35L115 23L102 18L115 13Z"/>
  <path fill="currentColor" d="M120 9L123 18L120 27L117 18ZM94 18L97 15L100 18L97 21ZM140 18L143 15L146 18L143 21Z"/>
</svg>`;

// Small silhouettes in the palette of each arena. They never instantiate a map or renderer.
const landmarks: Record<ArenaMapId, string> = {
  temple: `<path fill="#285d70" d="M0 26L32 14L63 24L102 9L120 17V44H0Z"/><path fill="#102b40" d="M8 40V12H25V34H92V19H110V44H8Z"/><path fill="#72e6da" d="M18 9H28V13H6V9ZM60 2L65 13H62V22Q74 20 74 10L79 6Q80 24 62 26V37H58V26Q40 24 41 6L46 10Q46 20 58 22V13H55Z"/>`,
  sanctum: `<path fill="#514580" d="M0 28L18 18L34 27L54 14L80 27L99 13L120 23V44H0Z"/>
    <path fill="#17142e" d="M0 27L19 32L16 14L23 18L26 4L29 18L36 14L32 33H88L84 14L91 18L94 4L97 18L104 14L101 32L120 27V44H0Z"/>
    <path fill="#b5a0ff" d="M18 22H34V25H18ZM86 22H102V25H86ZM42 34H78V37H42Z"/>
    <path fill="#bbebff" d="M60 2H71L61 14H72L49 34L56 19H47Z"/>`,
  foundry: `<path fill="#8b4933" d="M0 22L25 10L40 22L62 15L80 22L105 9L120 17V41H0Z"/>
    <path fill="#38201f" d="M0 16L15 25V5H24V28L41 34V18L49 10H71L79 18V34L96 28V7H105V25L120 16V44H0Z"/>
    <path fill="#ee7542" d="M48 34V21L54 15H66L72 21V34H67L82 42H68L61 34H57L48 42H34L52 34Z"/>
    <path fill="#ffda83" d="M54 33L52 25L57 28L61 18L67 28L65 33ZM15 8H24V10H15ZM96 10H105V12H96Z"/>`,
  observatory: `<path fill="#394e71" d="M0 26L18 10L35 24L52 17L75 26L95 11L120 23V45H0Z"/>
    <path fill="#152439" d="M0 17L22 28L27 17L32 30L53 35L60 21L67 35L88 30L93 17L98 28L120 17V44H0Z"/>
    <g stroke="#97b9df" fill="none"><circle cx="60" cy="18" r="14"/><ellipse cx="60" cy="18" rx="22" ry="6" transform="rotate(-26 60 18)"/></g>
    <path fill="#d5efff" d="M60 9L62 16L70 18L62 20L60 27L58 20L50 18L58 16ZM27 8L28 11L31 12L28 13L27 16L26 13L23 12L26 11Z"/>`,
};

export function arenaGlyph(id: ArenaMapId): string {
  return `<svg class="map-sym" viewBox="0 0 120 44" preserveAspectRatio="none" aria-hidden="true">${landmarks[id]}</svg>`;
}

const paths = {
  bestiary: 'M4 10L2 3L9 7H15L22 3L20 10V16L15 21H9L4 16ZM7 12L10 14M17 12L14 14M11 17H13',
  upgrades: 'M12 7Q8 4 2 5V18Q8 17 12 20Q16 17 22 18V5Q16 4 12 7V20M5 9L9 10M15 10L19 9',
  relics: 'M12 2L21 10L12 22L3 10ZM12 2L8 10L12 22L16 10ZM3 10H21',
};

export function guideGlyph(guide: keyof typeof paths): string {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="${paths[guide]}"/></svg>`;
}
