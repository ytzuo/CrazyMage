import { ARENA_MAP_SPECS, type ArenaMapId } from '../game/arena/maps.ts';

// The sprite's feet and the top of the open book share the y=400 origin.
export function launchStage(map: ArenaMapId): string {
  const { accentHex, bgHex } = ARENA_MAP_SPECS[map];
  return `<svg style="--scene-tint:${accentHex}" viewBox="0 0 600 400" fill="none" aria-hidden="true" data-scenery="${map}">

    <g fill="currentColor" opacity=".76">
      <path d="M150 180l4 7-4 7-4-7ZM409 115l3 6-3 6-3-6ZM94 121l2 4-2 4-2-4ZM460 244l3 5-3 5-3-5ZM193 66l2 4-2 4-2-4Z"/>
    </g>
    <ellipse cx="300" cy="432" rx="225" ry="34" fill="#040809" opacity=".38"/>
    <g stroke="#201927" stroke-width="5" stroke-linejoin="round">
      <path fill="${bgHex}" d="M99 414L163 374H437L501 414V435L332 449Q300 474 268 449L99 435Z"/>
      <path fill="#b88451" d="M109 412L174 370H425L491 412V430L319 443L300 452L281 443L109 430Z"/>
      <path fill="#ffe1a2" d="M112 413L166 368Q255 340 300 372Q346 340 434 368L488 413Q373 393 300 435Q220 393 112 413Z"/>
    </g>
    <path fill="#73503d" d="M171 368Q271 353 300 378L300 433Q255 373 171 368M300 378Q365 350 415 367Q331 366 300 433Z"/>
    <path fill="none" stroke="#5c382d" stroke-width="2" d="M110 420Q206 412 280 436L110 425M489 420Q394 412 320 436L489 425"/>
    <path class="stage-inlay" fill="currentColor" stroke="#201927" stroke-width="3" d="M368 413L397 409L404 466L386 454L372 470Z"/>
    <path fill="${accentHex}" d="M300 435L307 443L300 452L293 443Z"/>
    <ellipse cx="300" cy="398" rx="102" ry="17" fill="#291622" opacity=".26"/>
  </svg>`;
}
