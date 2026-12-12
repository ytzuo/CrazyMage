import type { ArenaMapId } from '../game/arena/maps';

export const crest = `<svg class="launch-crest" viewBox="0 0 240 36" fill="none" stroke="currentColor" aria-hidden="true">
  <path d="M0 18H90M150 18H240M60 22H87L99 10L120 31L141 10L153 22H180" opacity=".45"/>
  <path d="M120 1L125 13L138 18L125 23L120 35L115 23L102 18L115 13Z"/>
  <path fill="currentColor" d="M120 9L123 18L120 27L117 18ZM94 18L97 15L100 18L97 21ZM140 18L143 15L146 18L143 21Z"/>
</svg>`;

// Small silhouettes in the palette of each arena. They never instantiate a map or renderer.
const landmarks: Record<ArenaMapId, string> = {
  sanctum: `<path fill="#385c4e" d="M0 24L17 15L35 23L54 12L73 19L97 9L120 21V42H0Z"/>
    <path fill="#162e29" d="M0 15L22 26V11H28V29L48 33H72L92 29V11H98V26L120 15V44H0Z"/>
    <path fill="#769c77" d="M20 10H30V13H20ZM90 10H100V13H90ZM42 32H78V35H42ZM36 36H84V39H36Z"/>
    <path fill="#76dcac" d="M60 3L69 15L60 29L51 15Z"/><path fill="#ccffe0" d="M60 3V16L51 15Z"/><path fill="#34987e" d="M60 16L69 15L60 29Z"/>`,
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
