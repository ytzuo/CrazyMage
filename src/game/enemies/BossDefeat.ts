export const BOSS_DEFEAT = {
  durationMs: 1100,
  reducedMotionMs: 320,
  sparkProgress: [0.22, 0.48] as readonly number[],
  detonateProgress: 0.72,
  finaleZoom: 1.08,
  maxConcurrent: 4,
} as const;

export interface BossDefeatStep {
  readonly progress: number;
  readonly sparks: number;
  readonly detonated: boolean;
  readonly completed: boolean;
}

export interface FinaleCameraFrame {
  readonly cameraX: number;
  readonly cameraY: number;
  readonly zoomFactor: number;
  readonly completed: boolean;
}

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Pure active-time timeline for a single Boss defeat animation (zero Phaser dependencies). */
export class BossDefeatTimeline {
  private elapsed = 0;
  private sparkIndex = 0;
  private detonatedFlag = false;
  private done = false;
  readonly durationMs: number;
  readonly reducedMotion: boolean;

  constructor(reducedMotion = false) {
    this.reducedMotion = reducedMotion;
    this.durationMs = reducedMotion ? BOSS_DEFEAT.reducedMotionMs : BOSS_DEFEAT.durationMs;
  }

  get active(): boolean {
    return !this.done;
  }

  step(deltaMs: number): BossDefeatStep {
    if (this.done) {
      return { progress: 1, sparks: 0, detonated: false, completed: true };
    }
    this.elapsed += Math.max(0, deltaMs);
    const progress = Math.min(1, this.elapsed / this.durationMs);
    let sparks = 0;
    let detonated = false;

    if (this.reducedMotion) {
      if (!this.detonatedFlag) {
        this.detonatedFlag = true;
        detonated = true;
      }
      this.sparkIndex = BOSS_DEFEAT.sparkProgress.length;
    } else {
      while (this.sparkIndex < BOSS_DEFEAT.sparkProgress.length && progress >= BOSS_DEFEAT.sparkProgress[this.sparkIndex]) {
        this.sparkIndex++;
        sparks++;
      }
      if (!this.detonatedFlag && progress >= BOSS_DEFEAT.detonateProgress) {
        this.detonatedFlag = true;
        detonated = true;
      }
    }

    const completed = progress >= 1;
    if (completed) this.done = true;
    return { progress, sparks, detonated, completed };
  }
}

/** Gentle camera pull-in and return when a Boss defeat clears its wave. */
export class BossDefeatFinaleCamera {
  private running = false;
  private elapsed = 0;
  private duration: number = BOSS_DEFEAT.durationMs;
  private reducedMotion = false;
  private startX = 0;
  private startY = 0;
  private focusX = 0;
  private focusY = 0;
  private returnX = 0;
  private returnY = 0;

  get active(): boolean {
    return this.running;
  }

  start(
    startX: number,
    startY: number,
    focusX: number,
    focusY: number,
    returnX: number,
    returnY: number,
    reducedMotion = false,
  ): void {
    this.running = true;
    this.elapsed = 0;
    this.reducedMotion = reducedMotion;
    this.duration = reducedMotion ? BOSS_DEFEAT.reducedMotionMs : BOSS_DEFEAT.durationMs;
    this.startX = startX;
    this.startY = startY;
    this.focusX = focusX;
    this.focusY = focusY;
    this.returnX = returnX;
    this.returnY = returnY;
  }

  step(deltaMs: number): FinaleCameraFrame | null {
    if (!this.running) return null;
    this.elapsed += Math.max(0, deltaMs);
    const p = Math.min(1, this.elapsed / this.duration);
    const completed = p >= 1;

    if (this.reducedMotion) {
      if (completed) this.reset();
      return { cameraX: this.returnX, cameraY: this.returnY, zoomFactor: 1, completed };
    }

    let cameraX = this.focusX;
    let cameraY = this.focusY;
    let zoomFactor: number = BOSS_DEFEAT.finaleZoom;

    if (p < 0.32) {
      const e = easeOutCubic(p / 0.32);
      cameraX = this.startX + (this.focusX - this.startX) * e;
      cameraY = this.startY + (this.focusY - this.startY) * e;
      zoomFactor = 1 + (BOSS_DEFEAT.finaleZoom - 1) * e;
    } else if (p > 0.82) {
      const e = easeInOutCubic((p - 0.82) / 0.18);
      cameraX = this.focusX + (this.returnX - this.focusX) * e;
      cameraY = this.focusY + (this.returnY - this.focusY) * e;
      zoomFactor = BOSS_DEFEAT.finaleZoom + (1 - BOSS_DEFEAT.finaleZoom) * e;
    }

    if (completed) this.reset();
    return { cameraX, cameraY, zoomFactor, completed };
  }

  reset(): void {
    this.running = false;
    this.elapsed = 0;
  }
}
