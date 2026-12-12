import { DECLINE, PACTS, isFork, isTrialChoice, pathAt, trialOptions, type TrialChoice, type PathId, type PowerId } from '../trial/rules.ts';
import type { GameMode } from '../modes.ts';
import { ELITE_CONFIG } from '../enemies/eliteRules.ts';
import { applyUpgrade, canAcquire, compileBuild, initialBuild, stacks, type BuildState, type EffectiveBuild } from './build.ts';
import { UPGRADES, ULTIMATE_UPGRADES, definition, type School } from './definitions.ts';
export interface HistoryEntry { readonly sequence: number; readonly id: string; readonly wave: number; readonly elapsed: number; readonly level: number }
export interface ChoiceBatch { readonly incoming?: keyof typeof PACTS; readonly id: string; readonly wave: number; readonly kind: 'normal' | 'elite' | 'ultimate' | TrialChoice; readonly options: readonly string[] }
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
  private rewards: { wave: number; kind: ChoiceBatch['kind'] }[] = [];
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
    if (mode === 'trial') {
      this.rewards.push({ wave: 0, kind: 'relic' });
      this.offer();
    }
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
    const trial = this.build.mode === 'trial';
    const path = pathAt(this.build.route, wave);
    if (path === 'forge') this.rerolls = Math.min(ELITE_CONFIG.maxRerolls, this.rerolls + 2);
    const normalAvailable = !this.snapshot.exhausted;
    const ultimateAvailable = (bossDefeated || path === 'ambush') && ULTIMATE_UPGRADES.some(card => canAcquire(this.build, card));

    if (normalAvailable) this.rewards.push({ wave, kind: (eliteTrophy || path === 'forge') && !bossDefeated ? 'elite' : 'normal' });
    if (path === 'swarm') this.rewards.push({ wave, kind: 'normal' });
    if (ultimateAvailable) this.rewards.push({ wave, kind: 'ultimate' });
    if (trial) {
      if (bossDefeated || path === 'hunt') this.rewards.push({ wave, kind: 'relic' });
      if (path === 'vault') this.rewards.push({ wave, kind: 'pact' });
      if (isFork(wave)) this.rewards.push({ wave, kind: 'route' });
    }
    this.offer();
  }
  preview(id: string): EffectiveBuild {
    if (!this.choice?.options.includes(id)) throw new Error('Not in current choice');
    return compileBuild(this.selectedBuild(this.choice, id));
  }
  private selectedBuild(choice: ChoiceBatch, id: string): BuildState {
    if (!isTrialChoice(choice.kind)) return applyUpgrade(this.build, id);
    const next = { ...this.build, revision: this.build.revision + 1 };
    if (id === DECLINE) return Object.freeze(next);
    if (choice.kind === 'route') {
      return Object.freeze({ ...next, route: Object.freeze({ wave: choice.wave + 1, id: id as PathId }) });
    }
    const owned = this.build.powers ?? [];
    if (this.needsReplacement(choice, id)) return this.build;
    const powers = choice.incoming
      ? owned.map(power => power === id ? choice.incoming! : power)
      : [...owned, id as PowerId];
    return Object.freeze({ ...next, powers: Object.freeze(powers) });
  }
  private needsReplacement(choice: ChoiceBatch, id: string) {
    return choice.kind === 'pact' && !choice.incoming && id !== DECLINE && this.activePacts().length >= 2;
  }
  private activePacts() {
    return (this.build.powers ?? []).filter(id => Object.hasOwn(PACTS, id));
  }
  reroll(batchId: string): boolean {
    if (!this.choice || this.choice.id !== batchId || this.rerolls <= 0) return false;
    const current = this.choice;
    if (isTrialChoice(current.kind)) return false;
    const targetCount = this.optionCount(current.kind);
    const fullPool = (current.kind === 'ultimate' ? ULTIMATE_UPGRADES : UPGRADES).filter(card => canAcquire(this.build, card));
    if (fullPool.length <= current.options.length) return false;
    const prevSet = new Set(current.options);
    const freshPool = fullPool.filter(card => !prevSet.has(card.id));
    const options = this.build.mode === 'trial' && current.kind === 'ultimate'
      ? [...this.drawOptions(freshPool, targetCount, false),
          ...this.drawOptions(fullPool.filter(card => prevSet.has(card.id)), Math.max(0, targetCount - freshPool.length), false)]
      : this.drawOptions(freshPool.length >= targetCount ? freshPool : fullPool, targetCount, current.kind !== 'ultimate');
    if (!options.length) return false;
    this.rerolls--;
    this.choice = Object.freeze({ id: `${this.build.runId}:${++this.batchId}`, wave: current.wave, kind: current.kind, options: Object.freeze(options) });
    return true;
  }
  choose(batchId: string, id: string, elapsed: number): boolean {
    if (!this.choice || this.choice.id !== batchId || !this.choice.options.includes(id)) return false;
    const card = definition(id);
    if (!isTrialChoice(this.choice.kind) && (!card || !canAcquire(this.build, card))) return false;
    // A full pact collection requires a second choice before committing the reward.
    if (this.needsReplacement(this.choice, id)) {
      this.choice = Object.freeze({ ...this.choice, id: `${this.build.runId}:${++this.batchId}`,
        incoming: id as keyof typeof PACTS, options: Object.freeze([...this.activePacts(), DECLINE]) });
      return true;
    }
    const next = this.selectedBuild(this.choice, id);
    const effective = compileBuild(next);
    const level = !card ? 1 : card.effect.kind === next.school ? next.spellLevel : stacks(next, card);
    const entry = Object.freeze({ sequence: next.revision, id: id === DECLINE ? id : this.choice.incoming ?? id, wave: this.choice.wave, elapsed, level });
    const history = Object.freeze([...this.history.slice(-199), entry]);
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
  private optionCount(kind: ChoiceBatch['kind']): number {
    return kind === 'elite' ? 4 : kind === 'ultimate' && this.build.mode === 'trial' ? 2 : 3;
  }
  private offer(): void {
    while (!this.choice && this.rewards.length) {
      const reward = this.rewards[0];
      const { kind, wave } = reward;
      const options = isTrialChoice(kind)
        ? trialOptions(kind, wave, this.build.powers ?? [], this.random)
        : this.drawOptions((kind === 'ultimate' ? ULTIMATE_UPGRADES : UPGRADES).filter(card => canAcquire(this.build, card)),
          this.optionCount(kind), kind !== 'ultimate');
      if (!options.length) {
        this.rewards.shift();
        continue;
      }
      this.choice = Object.freeze({ id: `${this.build.runId}:${++this.batchId}`, ...reward, options: Object.freeze(options) });
    }
  }
}
