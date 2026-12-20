import { DEFAULT_MAP, isArenaMap, type ArenaMapId } from '../game/arena/maps';
import { applyBookTheme, BOOK_INKS } from './InkbookTheme';

function selectedMap(): ArenaMapId {
  try {
    const map = JSON.parse(sessionStorage.getItem('mage-launch-choices') ?? 'null')?.map;
    if (isArenaMap(map)) return map;
  } catch { /* Standalone guides also work without storage. */ }
  return DEFAULT_MAP;
}

// Guides have their own document. Read its tab preference once before Phaser starts.
const map = selectedMap();
applyBookTheme(map);
export const guideInk = BOOK_INKS[map].ink;

export function paintGuideFloor(c: CanvasRenderingContext2D): void {
  c.fillStyle = guideInk;
  c.fillRect(0, 0, 256, 256);
  c.strokeStyle = '#ffeac018';
  c.fillStyle = '#ffeac03d';
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      c.strokeRect(x + .5, y + .5, 63, 63);
      c.fillRect(x + 31, y + 31, 2, 2);
    }
  }
}
