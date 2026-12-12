import type { BossKind } from './bossHud.ts';

export interface EntranceTarget {
  readonly id: number;
  readonly kind: BossKind;
  readonly x: number;
  readonly y: number;
  /** Optional clamped camera focus coordinate so wall-edge spawns still ease smoothly. */
  readonly focusX?: number;
  readonly focusY?: number;
}

export interface EntranceBossPose {
  readonly id: number;
  readonly kind: BossKind;
  /** -1 = waiting for spotlight, -1..0 = camera panning toward it, 0..1 = performing entrance, 1 = finished. */
  readonly progress: number;
  readonly waiting: boolean;
}

export interface EntranceFrame {
  readonly cameraX: number;
  readonly cameraY: number;
  readonly zoomFactor: number;
  readonly bosses: readonly EntranceBossPose[];
  readonly peakEvents: readonly EntranceTarget[];
  readonly completed: boolean;
}

export const BOSS_ENTRANCE = {
  singlePanMs: 380,
  singleActMs: 1070,
  dualPanMs: 340,
  dualActMs: 800,
  dualHopMs: 320,
  returnMs: 400,
  reducedMotionMs: 320,
  focusZoom: 1.12,
  peakProgress: {
    boss: 0.25,
    weaver: 0.68,
    astrolabe: 0.74,
    foundry: 0.74,
  } as Readonly<Record<BossKind, number>>,
} as const;

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

type Phase = 'idle' | 'pan' | 'act' | 'return' | 'reduced';

interface TrackedTarget extends EntranceTarget {
  peakFired: boolean;
  done: boolean;
}

/** Pure active-time cutscene director for single-Boss (~1.85s) and dual-Boss (~2.66s) entrances.
 * Freezes combat via scene gating; carries zero Phaser dependencies for deterministic unit testing.
 */
export class BossEntranceDirector {
  private targets: TrackedTarget[] = [];
  private phase: Phase = 'idle';
  private index = 0;
  private elapsed = 0;
  private duration = 1;
  private fromX = 0;
  private fromY = 0;
  private returnX = 0;
  private returnY = 0;
  private actMs: number = BOSS_ENTRANCE.singleActMs;
  private zoom = 1;

  get active(): boolean {
    return this.phase !== 'idle';
  }

  get totalDurationMs(): number {
    if (this.phase === 'reduced') return BOSS_ENTRANCE.reducedMotionMs;
    const count = this.targets.length;
    if (count === 0) return 0;
    if (count === 1) return BOSS_ENTRANCE.singlePanMs + BOSS_ENTRANCE.singleActMs + BOSS_ENTRANCE.returnMs;
    return (
      BOSS_ENTRANCE.dualPanMs +
      count * BOSS_ENTRANCE.dualActMs +
      (count - 1) * BOSS_ENTRANCE.dualHopMs +
      BOSS_ENTRANCE.returnMs
    );
  }

  start(
    targets: readonly EntranceTarget[],
    cameraX: number,
    cameraY: number,
    playerX: number,
    playerY: number,
    reducedMotion = false,
  ): boolean {
    if (!targets.length) return false;
    this.targets = targets.map(t => ({ ...t, peakFired: false, done: false }));
    this.index = 0;
    this.elapsed = 0;
    this.fromX = cameraX;
    this.fromY = cameraY;
    this.returnX = playerX;
    this.returnY = playerY;
    this.zoom = 1;

    if (reducedMotion) {
      this.phase = 'reduced';
      this.duration = BOSS_ENTRANCE.reducedMotionMs;
      return true;
    }

    const dual = this.targets.length > 1;
    this.actMs = dual ? BOSS_ENTRANCE.dualActMs : BOSS_ENTRANCE.singleActMs;
    this.phase = 'pan';
    this.duration = dual ? BOSS_ENTRANCE.dualPanMs : BOSS_ENTRANCE.singlePanMs;
    return true;
  }

  step(deltaMs: number): EntranceFrame | null {
    if (this.phase === 'idle') return null;
    const step = Math.max(0, deltaMs);
    this.elapsed += step;
    const peakEvents: EntranceTarget[] = [];

    if (this.phase === 'reduced') {
      for (const t of this.targets) {
        if (!t.peakFired) {
          t.peakFired = true;
          peakEvents.push(t);
        }
        t.done = true;
      }
      const completed = this.elapsed >= this.duration;
      const bosses = this.targets.map(t => ({ id: t.id, kind: t.kind, progress: 1, waiting: false }));
      if (completed) this.reset();
      return {
        cameraX: this.returnX,
        cameraY: this.returnY,
        zoomFactor: 1,
        bosses,
        peakEvents,
        completed,
      };
    }

    let camX = this.returnX;
    let camY = this.returnY;
    let zoomFactor = 1;
    let completed = false;

    if (this.phase === 'pan') {
      const target = this.targets[this.index];
      const tx = target.focusX ?? target.x;
      const ty = target.focusY ?? target.y;
      const p = Math.min(1, this.elapsed / this.duration);
      const eased = this.index === 0 ? easeOutCubic(p) : easeInOutCubic(p);
      camX = this.fromX + (tx - this.fromX) * eased;
      camY = this.fromY + (ty - this.fromY) * eased;
      zoomFactor = this.index === 0 ? 1 + (BOSS_ENTRANCE.focusZoom - 1) * eased : BOSS_ENTRANCE.focusZoom;
      this.zoom = zoomFactor;
      if (p >= 1) {
        this.phase = 'act';
        this.elapsed = 0;
        this.duration = this.actMs;
      }
    } else if (this.phase === 'act') {
      const target = this.targets[this.index];
      const tx = target.focusX ?? target.x;
      const ty = target.focusY ?? target.y;
      const p = Math.min(1, this.elapsed / this.duration);
      camX = tx;
      camY = ty;
      zoomFactor = BOSS_ENTRANCE.focusZoom;
      this.zoom = zoomFactor;
      if (!target.peakFired && p >= BOSS_ENTRANCE.peakProgress[target.kind]) {
        target.peakFired = true;
        peakEvents.push(target);
      }
      if (p >= 1) {
        target.done = true;
        this.fromX = tx;
        this.fromY = ty;
        this.elapsed = 0;
        if (this.index + 1 < this.targets.length) {
          this.index++;
          this.phase = 'pan';
          this.duration = BOSS_ENTRANCE.dualHopMs;
        } else {
          this.phase = 'return';
          this.duration = BOSS_ENTRANCE.returnMs;
        }
      }
    } else if (this.phase === 'return') {
      const p = Math.min(1, this.elapsed / this.duration);
      const eased = easeInOutCubic(p);
      camX = this.fromX + (this.returnX - this.fromX) * eased;
      camY = this.fromY + (this.returnY - this.fromY) * eased;
      zoomFactor = this.zoom + (1 - this.zoom) * eased;
      if (p >= 1) completed = true;
    }

    const bosses: EntranceBossPose[] = this.targets.map((t, i) => {
      if (t.done) return { id: t.id, kind: t.kind, progress: 1, waiting: false };
      if (i > this.index) return { id: t.id, kind: t.kind, progress: -1, waiting: true };
      if (this.phase === 'pan') {
        const panProgress = Math.min(1, this.elapsed / this.duration);
        return { id: t.id, kind: t.kind, progress: -1 + panProgress, waiting: false };
      }
      if (this.phase === 'act') {
        return { id: t.id, kind: t.kind, progress: Math.min(1, this.elapsed / this.duration), waiting: false };
      }
      return { id: t.id, kind: t.kind, progress: 1, waiting: false };
    });

    if (completed) this.reset();
    return { cameraX: camX, cameraY: camY, zoomFactor, bosses, peakEvents, completed };
  }

  reset(): void {
    this.targets.length = 0;
    this.phase = 'idle';
    this.index = 0;
    this.elapsed = 0;
    this.duration = 1;
    this.zoom = 1;
  }
}
