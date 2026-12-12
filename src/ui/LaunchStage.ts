import { ARENA_MAP_SPECS, type ArenaMapId } from '../game/arena/maps.ts';

const crystal = `<path fill="#7965cf" d="M0 0L-18 -41L0 -91L17 -41Z"/>
  <path fill="#95d4ff" d="M0 0L-18 -41L0 -91L-5 -40Z"/>
  <path fill="#e2ecff" d="M0 -91L-5 -40L17 -41Z" opacity=".58"/>
  <path fill="#493794" d="M0 0L-5 -40L17 -41Z"/>`;

const furnace = `<path fill="#442627" d="M-34 0V-87L-23 -98H23L34 -87V0Z"/>
  <path fill="#2c1e21" stroke="#885035" stroke-width="3" d="M-24 -5V-73L-14 -83H14L24 -73V-5Z"/>
  <path fill="#d45c30" d="M-18 -8V-48L-9 -39L-2 -71L10 -42L18 -50V-8Z"/>
  <path fill="#ffc66e" d="M-12 -8L-6 -38L2 -26L8 -47L14 -8Z"/>
  <path stroke="#351d1c" stroke-width="5" d="M-9 -82V-5M9 -82V-5M-26 -24H26"/>
  <path fill="#764331" d="M-39 -102H39V-94H-39ZM-40 -13H40V0H-40Z"/>`;

const scenery: Record<ArenaMapId, string> = {
  temple: `<g fill="#174859" stroke="#7fcbb8" stroke-width="2">
    <path d="M35 370L80 340L165 357L130 390ZM440 354L520 334L570 369L477 389Z"/>
    <path stroke="#ff987f" stroke-width="8" fill="none" d="M100 361L93 304L78 266M93 319L120 300L132 265M90 309L58 298L51 279M509 358L518 311L500 284M518 311L543 298L549 269"/>
    <path d="M115 345Q80 290 122 241Q108 316 115 345M480 354Q439 288 473 251Q457 298 480 354"/></g>`,
  sanctum: `<g opacity=".68">
    <path fill="#302850" d="M40 357L98 340L157 357V379H40ZM440 348L500 328L553 347V370H440Z"/>
    <path stroke="#988cdd" stroke-width="2" d="M40 357L98 370L157 357M440 348L500 360L553 347"/>
    <g transform="translate(94 351) rotate(-8) scale(1.2)">${crystal}</g>
    <g transform="translate(122 355) rotate(20) scale(.67)">${crystal}</g>
    <g transform="translate(487 343) rotate(-17) scale(.55)">${crystal}</g>
    <g transform="translate(509 345) rotate(9)">${crystal}</g>
    <path stroke="#a7eaff" d="M79 248L62 224L76 228L60 196L107 236L91 231L127 282M524 258L547 224L530 232L546 192L496 246L514 239L472 295"/>
  </g>`,
  foundry: `<g opacity=".76">
    <g transform="translate(91 359)">${furnace}</g>
    <g transform="translate(509 359)">${furnace}</g>
    <path stroke="#d15a2e" stroke-width="4" d="M91 359L138 372L80 390L157 404M509 359L462 372L520 390L443 404"/>
    <path stroke="#ffc275" stroke-width="2" d="M69 236l4 -12M102 209l-2 -5M124 252l6 -8M491 230l-4 -8M530 248l4 -17M515 193l3 -4"/>
  </g>`,
  observatory: `<g stroke="#87bee2" opacity=".45" transform="rotate(-23 300 241)">
    <ellipse cx="300" cy="241" rx="267" ry="62"/>
    <ellipse cx="300" cy="241" rx="248" ry="42" stroke-dasharray="2 10"/>
    <circle cx="52" cy="218" r="10" fill="#64859f"/>
    <circle cx="527" cy="274" r="5" fill="#caf3ff"/>
  </g>
  <path fill="#9bdcff" d="M470 74a31 31 0 1 0 34 43a33 33 0 0 1 -34 -43Z"/>
  <path stroke="#94d9ff" opacity=".48" d="M61 206L119 170L124 106L174 132M440 302L512 331L544 257"/>
  <g fill="#d8f5ff">${[[61,206],[119,170],[124,106],[174,132],[440,302],[512,331],[544,257]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.6"/>`).join('')}</g>`,
};

// The sprite's feet and the top of the plinth share the y=400 origin.
export function launchStage(map: ArenaMapId): string {
  const { accentHex, bgHex } = ARENA_MAP_SPECS[map];
  return `<svg style="--scene-tint:${accentHex}" viewBox="0 0 600 400" fill="none" aria-hidden="true" data-scenery="${map}">
    ${scenery[map]}
    <g fill="currentColor" opacity=".76">
      <path d="M150 180l4 7-4 7-4-7ZM409 115l3 6-3 6-3-6ZM94 121l2 4-2 4-2-4ZM460 244l3 5-3 5-3-5ZM193 66l2 4-2 4-2-4Z"/>
    </g>
    <ellipse cx="300" cy="432" rx="225" ry="34" fill="#040809" opacity=".38"/>
    <path fill="${bgHex}" d="M118 398H482V429L417 458H183L118 429Z"/>
    <path fill="#fff" opacity=".07" d="M183 418H417V458H183Z"/>
    <path fill="#303e41" stroke="#bca574" stroke-width="2" d="M118 398L183 366H417L482 398L417 429H183Z"/>
    <path fill="${accentHex}" opacity=".13" d="M118 398L183 366H417L482 398L417 429H183Z"/>
    <path class="stage-inlay" stroke="currentColor" stroke-width="2" d="M138 398L188 373H412L462 398L412 422H188Z"/>
    <path fill="currentColor" d="M300 434L307 443L300 452L293 443Z"/>
    <ellipse cx="300" cy="398" rx="102" ry="17" fill="#040809" opacity=".38"/>
  </svg>`;
}
