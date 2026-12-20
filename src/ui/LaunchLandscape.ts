import { ARENA_MAP_SPECS, type ArenaMapId } from '../game/arena/maps.ts';

// Deterministic flecks keep their positions when revisiting an arena.
const flecks = Array.from({length: 76}, (_, i) => {
  const x = (i * 379 + 53) % 1440;
  const y = (i * i * 17 + i * 89 + 64) % 660;
  return i % 9 === 0
    ? `<path d="M${x} ${y}l1.5 5 4 1.5-4 1.5-1.5 5-1.5-5-4-1.5 4-1.5Z"/>`
    : `<circle cx="${x}" cy="${y}" r="${i % 3 * .5 + .6}"/>`;
}).join('');

// Keep each particle in its own local coordinates so CSS never replaces its placement.
function embers(): string {
  return Array.from({ length: 16 }, (_, i) => {
    const x = [1180, 364, 736, 1280][i % 4] + (i * 17 % 41) - 20;
    const y = [688, 340, 790, 610][i % 4];
    return `<g transform="translate(${x} ${y})"><g class="sky-light" style="animation-duration:${2.6 + i % 5 * .63}s;animation-delay:-${i * 1.37}s">
      <circle r="${6 + i % 5}" fill="url(#sky-halo)"/>
      <ellipse rx="${1 + i % 3 * .55}" ry="4" fill="#ffda80"/>
    </g></g>`;
  }).join('');
}

function strike(x: number, y: number, side: number, delay: number) {
  const bolt = 'M0 0L54 -76L30 -69L85 -147L56 -139L124 -236M68 -142L115 -159L135 -198M43 -62L27 -95L-5 -108';
  return `<g transform="translate(${x} ${y}) scale(${side} 1)">
    <g class="sky-strike" style="animation-delay:-${delay}s">
      <ellipse cy="-131" rx="158" ry="180" fill="url(#sky-halo)" opacity=".42"/>
      <path d="${bolt}" stroke="#8763ff" opacity=".46" stroke-width="10" fill="none"/>
      <path d="${bolt}" stroke="#ddf4ff" stroke-width="2.6" fill="none"/>
    </g>
  </g>`;
}

const atmosphere: Record<ArenaMapId, string> = {
  temple: `${Array.from({length:14},(_,i)=>`<circle class="sea-bubble" cx="${520+i*67}" cy="${600-i%4*83}" r="${3+i%6}" fill="none" stroke="#98fff3" stroke-width="2" style="animation-delay:-${i*1.39}s"/>`).join('')}
    <g class="sea-shoal" fill="#83dbce" opacity=".5">
      ${Array.from({length:12},(_,i)=>`<path transform="translate(${i*29} ${i*41%89}) scale(${.6+i%3*.22})" d="M-13 0Q-2 -10 9 -1L16 -6V6L9 1Q-2 10 -13 0Z"/>`).join('')}
    </g>
    <g class="sea-whale"><path fill="#071e30" d="M0 234Q35 158 194 193Q390 250 480 202Q516 157 584 170L538 211Q575 218 606 266Q531 263 484 231Q357 294 236 297L320 369Q240 360 175 301Q27 296 0 234Z"/><path fill="#377083" d="M17 246Q108 297 200 276Q94 314 17 246Z"/><circle cx="60" cy="240" r="3" fill="#a0ebdf"/></g>`,
  sanctum: `${strike(584,337,1,0)}${strike(957,266,-1,4.1)}`,
  foundry: embers(),
  observatory: `<g transform="translate(678 320)" fill="none" stroke="#a2d8ff">
      <g class="sky-orbit">
        <circle r="250" opacity=".22" stroke-dasharray="94 12 2 12"/>
        <circle r="237" opacity=".32" stroke-dasharray="1 14" stroke-width="5"/>
        <circle cx="250" r="19" fill="url(#sky-halo)" stroke="none"/>
        <circle cx="250" r="4" fill="#efffff"/>
        <path d="M-250-10L-245 0L-250 10L-255 0Z" fill="#9fdfff"/>
      </g>
    </g>
    ${[1340,945].map((x,i) => `<g transform="translate(${x} ${65 + i * 72}) rotate(149)">
      <g class="sky-meteor" style="animation-delay:-${i * 4.3}s">
        <path fill="url(#sky-tail)" d="M-180 0L0-1.8V1.8Z"/>
        <circle r="13" fill="url(#sky-halo)"/><circle r="2.4" fill="#fff"/>
      </g>
    </g>`).join('')}`,
};

export function launchLandscape(map: ArenaMapId): string {
  const { accentHex } = ARENA_MAP_SPECS[map];
  return `<svg viewBox="0 0 1440 900" preserveAspectRatio="none" data-landscape="${map}" aria-hidden="true">
    <defs>
      <radialGradient id="sky-halo"><stop stop-color="${accentHex}" stop-opacity=".85"/><stop offset="1" stop-color="${accentHex}" stop-opacity="0"/></radialGradient>
      <linearGradient id="sky-tail"><stop stop-color="#87cfff" stop-opacity="0"/><stop offset="1" stop-color="#edffff"/></linearGradient>
    </defs>
    <g class="sky-stars" fill="${accentHex}" opacity=".48">${flecks}</g>
    ${atmosphere[map]}
  </svg>`;
}
