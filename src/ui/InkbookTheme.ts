import { ARENA_MAP_SPECS, type ArenaMapId } from '../game/arena/maps.ts';

// Dark print colours need more contrast on paper than the glowing arena accents.
export const BOOK_INKS: Record<ArenaMapId, { ink: string; cloth: string; stamp: string }> = {
  foundry:     { ink: '#361c18', cloth: '#71321e', stamp: '#a13413' },
  observatory: { ink: '#10243d', cloth: '#245782', stamp: '#174e83' },
  sanctum:     { ink: '#241c37', cloth: '#4c3769', stamp: '#633788' },
  temple:      { ink: '#092b36', cloth: '#115c69', stamp: '#00636a' },
};

export function applyBookTheme(map: ArenaMapId): void {
  const root = document.documentElement.style;
  const { ink, cloth, stamp } = BOOK_INKS[map];
  const spec = ARENA_MAP_SPECS[map];
  root.setProperty('--ink', ink);
  root.setProperty('--cloth', cloth);
  root.setProperty('--stamp', stamp);
  root.setProperty('--region-accent', spec.accentHex);
  root.setProperty('--map-fill', spec.minimapFill);
  root.setProperty('--map-line', spec.minimapStroke);
}
