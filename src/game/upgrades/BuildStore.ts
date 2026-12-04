import type { GameMode } from '../modes.ts';
import { ELITE_CONFIG } from '../enemies/eliteRules.ts';
import { applyUpgrade, canAcquire, compileBuild, initialBuild, stacks, type BuildState, type EffectiveBuild } from './build.ts';
import { UPGRADES, ULTIMATE_UPGRADES, definition, type School } from './definitions.ts';
export interface HistoryEntry { readonly sequence: number; readonly id: string; readonly wave: number; readonly elapsed: number; readonly level: number }
export interface ChoiceBatch { readonly id: string; readonly wave: number; readonly kind: 'normal' | 'elite' | 'ultimate'; readonly options: readonly string[] }
export interface BuildSnapshot { readonly build: BuildState; readonly effective: EffectiveBuild; readonly history: readonly HistoryEntry[]; readonly choice: ChoiceBatch | null; readonly completedWaves: number; readonly pendingRewards: number; readonly rerolls: number; readonly exhausted: boolean }
/** Owns atomic choices; previews consume neither wave rewards nor randomness. */
export class BuildStore {
  private runId = 0;
  private batchId = 0;
  private build = initialBuild(0);
  private effective = compileBuild(this.build);
  private history: readonly HistoryEntry[] = Object.freeze([]);
  private choice: ChoiceBatch | null = null;
  private rewardedWaves = new Set<number>();
  private completedBefore = 0;
  private clearedCount = 0;
  private rerolls = 0;
  private eliteKillProgress = 0;
  private rewards: { wave: number; kind: 'normal' | 'elite' | 'ultimate' }[] = [];
  private random: () => number;
  constructor(random: () => number = Math.random) { this.random = random; }
  get effectiveBuild(): EffectiveBuild { return this.effective; }
  get pendingChoice(): ChoiceBatch | null { return this.choice; }
  get rerollCount(): number { return this.rerolls; }
  hasAvailableReward(bossDefeated = false): boolean {
    return !this.snapshot.exhausted || (bossDefeated && ULTIMATE_UPGRADES.some(card => canAcquire(this.build, card)));
  }
  get snapshot(): BuildSnapshot { return { build: this.build, effective: this.effective, history: this.history, choice: this.choice, completedWaves: this.clearedCount, pendingRewards: this.rewards.length, rerolls: this.rerolls, exhausted: !UPGRADES.some(card => canAcquire(this.build, card)) }; }
  reset(school: School = 'fire', mode: GameMode = 'race'): void {
    this.build = initialBuild(++this.runId, school, mode); this.effective = compileBuild(this.build);
    this.history = Object.freeze([]); this.choice = null; this.rewards = []; this.rewardedWaves.clear(); this.completedBefore=this.clearedCount=0; this.batchId = 0;
    this.rerolls = 0; this.eliteKillProgress = 0;
  }
  /** Track elite kills toward bounded Reroll charges (+1 reroll every 2 elite kills, cap 3). */
  grantEliteKill(): boolean {
    this.eliteKillProgress++;
    if (this.eliteKillProgress < ELITE_CONFIG.killsPerReroll) return false;
    this.eliteKillProgress = 0;
    if (this.rerolls >= ELITE_CONFIG.maxRerolls) return false;
    this.rerolls++;
    return true;
  }
  completeWave(wave: number, bossDefeated = false, eliteTrophy = false): void {
    if (!Number.isInteger(wave) || wave <= this.completedBefore || this.rewardedWaves.has(wave)) return;
    this.rewardedWaves.add(wave); this.clearedCount++;
    while(this.rewardedWaves.delete(this.completedBefore+1)) this.completedBefore++;
    const normalAvailable = !this.snapshot.exhausted;
    const ultimateAvailable = bossDefeated && ULTIMATE_UPGRADES.some(card => canAcquire(this.build, card));
    if (!normalAvailable && !ultimateAvailable) return;
    if (normalAvailable) this.rewards.push({ wave, kind: eliteTrophy && !bossDefeated ? 'elite' : 'normal' });
    if (ultimateAvailable) this.rewards.push({ wave, kind: 'ultimate' });
    this.offer();
  }
  preview(id: string): EffectiveBuild {
    if (!this.choice?.options.includes(id)) throw new Error('Not in current choice');
    return compileBuild(applyUpgrade(this.build, id));
  }
  reroll(batchId: string): boolean {
    if (!this.choice || this.choice.id !== batchId || this.rerolls <= 0) return false;
    const current = this.choice;
    const targetCount = current.kind === 'elite' ? 4 : 3;
    const fullPool = (current.kind === 'ultimate' ? ULTIMATE_UPGRADES : UPGRADES).filter(card => canAcquire(this.build, card));
    if (fullPool.length <= current.options.length) return false;
    const prevSet = new Set(current.options);
    const freshPool = fullPool.filter(card => !prevSet.has(card.id));
    const options = this.drawOptions(freshPool.length >= targetCount ? freshPool : fullPool, targetCount, current.kind !== 'ultimate');
    if (!options.length) return false;
    this.rerolls--;
    this.choice = Object.freeze({ id: `${this.build.runId}:${++this.batchId}`, wave: current.wave, kind: current.kind, options: Object.freeze(options) });
    return true;
  }
  choose(batchId: string, id: string, elapsed: number): boolean {
    if (!this.choice || this.choice.id !== batchId || !this.choice.options.includes(id)) return false;
    const card = definition(id);
    if (!card || !canAcquire(this.build, card)) return false;
    const next = applyUpgrade(this.build, id);
    const effective = compileBuild(next);
    const history = Object.freeze([...this.history.slice(-199), Object.freeze({ sequence: this.build.revision + 1, id, wave: this.choice.wave, elapsed, level: card.effect.kind !== 'passive' && card.effect.kind !== 'ultimate' && card.effect.kind !== 'skill' ? next.spellLevel : stacks(next, card) })]);
    this.rewards.shift();
    this.build = next; this.effective = effective; this.history = history; this.choice = null;
    this.offer();
    return true;
  }
  private drawOptions(sourcePool: readonly typeof UPGRADES[number][], count: number, guaranteeSpell: boolean): string[] {
    const pool = [...sourcePool];
    const options: string[] = [];
    const draw = (onlySpell = false): boolean => {
      const eligible = pool.filter(card => !onlySpell || (card.effect.kind !== 'passive' && card.effect.kind !== 'skill'));
      if (!eligible.length) return false;
      const weights = eligible.map(card => card.effect.kind !== 'passive' ? 3 + Number(card.id === 'fire.pierce' && !!this.build.modules.multi) : stacks(this.build, card) ? 2 : 1);
      let roll = Math.max(0, Math.min(0.999999, this.random())) * weights.reduce((sum, n) => sum + n, 0);
      let index = 0;
      for (; index < weights.length - 1 && roll >= weights[index]; index++) roll -= weights[index];
      const card = eligible[index]; options.push(card.id); pool.splice(pool.indexOf(card), 1); return true;
    };
    if (guaranteeSpell) draw(true);
    while (options.length < count && draw()) { /* weighted draw without replacement */ }
    return options;
  }
  private offer(): void {
    if (this.choice || !this.rewards.length) return;
    // Exhausted pools discard only their own reward, preserving later boss rewards.
    let pool = (this.rewards[0].kind === 'ultimate' ? ULTIMATE_UPGRADES : UPGRADES).filter(card => canAcquire(this.build, card));
    while (!pool.length) {
      this.rewards.shift();
      if (!this.rewards.length) return;
      pool = (this.rewards[0].kind === 'ultimate' ? ULTIMATE_UPGRADES : UPGRADES).filter(card => canAcquire(this.build, card));
    }
    const targetCount = this.rewards[0].kind === 'elite' ? 4 : 3;
    const options = this.drawOptions(pool, targetCount, this.rewards[0].kind !== 'ultimate');
    this.choice = Object.freeze({ id: `${this.build.runId}:${++this.batchId}`, ...this.rewards[0], options: Object.freeze(options) });
  }
}
