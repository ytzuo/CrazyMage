import type { GameMode } from '../modes.ts';

export const TRIAL_WAVES = 15;
export const actOf = (wave: number) => Math.ceil(wave / 5);
export const isFork = (wave: number) => wave < TRIAL_WAVES && (wave % 5 === 1 || wave % 5 === 3);

export const PATHS = {
  hunt:    { name: '王冠猎场', symbol: '♛', effect: '额外迎战 2 名精英', prize: '遗物三选一' },
  vault:   { name: '禁书密室', symbol: '✧', effect: '普通敌人增加 25%，额外迎战 1 名精英', prize: '禁忌契约，可拒绝' },
  spring:  { name: '月光泉庭', symbol: '☾', effect: '普通敌人减少 30%', prize: '额外恢复 45 生命' },
  swarm:   { name: '裂隙潮汐', symbol: '≋', effect: '普通敌人增加 50%', prize: '额外强化一次' },
  ambush:  { name: '追猎回廊', symbol: '»', effect: '每 3 名普通敌人中，首位为迅捷怪', prize: '大招强化一次' },
  forge:   { name: '符文工坊', symbol: '◇', effect: '每 4 名普通敌人中，首位为重型怪', prize: '本波强化四选一，刷新 +2' },
} as const;
export type PathId = keyof typeof PATHS;
export interface Route { readonly wave: number; readonly id: PathId }
export function pathAt(route: Route | undefined, wave: number): PathId | undefined {
  return route?.wave === wave ? route.id : undefined;
}
export function trialEncounter(path: PathId | undefined, count: number, elites: number) {
  switch (path) {
    case 'hunt': return { count, elites: elites + 2 };
    case 'vault': return { count: Math.ceil(count * 1.25), elites: elites + 1 };
    case 'spring': return { count: Math.ceil(count * 0.7), elites };
    case 'swarm': return { count: Math.ceil(count * 1.5), elites };
    default: return { count, elites };
  }
}
export function trialEnemy(path: PathId | undefined, index: number) {
  if (path === 'ambush' && index % 3 === 0) return 'swift';
  if (path === 'forge' && index % 4 === 0) return 'brute';
}
// Use the existing paired encounter draw without changing the actual wave or difficulty.
export function bossDrawWave(mode: GameMode, wave: number) {
  return mode === 'trial' && wave === TRIAL_WAVES ? 20 : wave;
}

export const RELICS = {
  hourglass: { name: '破碎沙漏', symbol: '⌛︎', effect: '击杀精英时，E 剩余冷却缩短 50%。' },
  dynamo:    { name: '永动齿轮', symbol: '⚙︎', effect: '每次成功普攻，E 剩余冷却缩短 5%。' },
  chalice:   { name: '赤玉圣杯', symbol: '♜', effect: '每击杀 3 个敌人恢复 2 点生命。' },
  moon:      { name: '双月石', symbol: '☽', effect: '释放大招 Q 时，E 剩余冷却缩短 60%。' },
  conduit:   { name: '引星针', symbol: '✴', effect: '每次施放 E，为 Q 增加 2 点充能。' },
  shell:     { name: '琥珀之心', symbol: '◈', effect: '获得 25 点可再生护盾。' },
  thorn:     { name: '荆棘冠冕', symbol: '♚', effect: '损失生命时为 Q 增加 2 点充能，护盾全额吸收时无效。' },
  storm:     { name: '逐风羽', symbol: '➶', effect: '移动时，普攻和 E 的冷却恢复速度提高 20%。' },
  anchor:    { name: '定星锚', symbol: '✥', effect: '连续站定 0.8 秒后，命中伤害提高 30%。' },
  fever:     { name: '猩红之眼', symbol: '◉', effect: '生命低于 35% 时，命中伤害提高 60%。' },
  tide:      { name: '潮汐护符', symbol: '≋', effect: '释放 Q 时恢复 10 点生命。' },
  spark:     { name: '余烬戒指', symbol: '☼', effect: '击杀非首领敌人时，E 剩余冷却缩短 4%。' },
} as const;
export const PACTS = {
  glass:  { name: '琉璃之躯', symbol: '◇', effect: '所有攻击威力提高 65%。', cost: '生命和护盾上限减半' },
  ritual: { name: '献祭仪式', symbol: '✡', effect: 'E 威力提高 80%，冷却缩短 20%。', cost: '普攻威力降低 50%' },
  frenzy: { name: '狂热脉搏', symbol: 'ϟ', effect: '普攻与 E 冷却恢复速度提高 45%。', cost: '取消清波基础回血，其他治疗减半' },
  stone:  { name: '石化圣像', symbol: '⬡', effect: '获得 55 点可再生护盾。', cost: '移动速度降低 25%' },
  focus:  { name: '孤星誓言', symbol: '✦', effect: '普攻威力提高 60%。', cost: 'E 和 Q 威力减半' },
  eclipse:{ name: '蚀月契约', symbol: '◐', effect: 'Q 威力提高 100%。', cost: 'E 冷却时间增加 75%' },
} as const;
export const POWERS = { ...RELICS, ...PACTS };
export type PowerId = keyof typeof POWERS;
export type TrialChoice = 'route' | 'relic' | 'pact';
export const isTrialChoice = (kind: string): kind is TrialChoice => kind === 'route' || kind === 'relic' || kind === 'pact';
export const DECLINE = 'decline';
export const REFUSAL = { name: '封存禁书', symbol: '⊘', effect: '拒绝契约，E 和 Q 各恢复 50% 能量。' };

export function trialCard(id: string) {
  if (id === DECLINE) return REFUSAL;
  if (Object.hasOwn(PATHS, id)) return PATHS[id as PathId];
  if (Object.hasOwn(POWERS, id)) return POWERS[id as PowerId];
}

export function trialOptions(kind: TrialChoice, wave: number, owned: readonly PowerId[], random: () => number): string[] {
  const pick = (items: string[]) => items.splice(Math.min(items.length - 1, Math.floor(random() * items.length)), 1)[0];
  if (kind === 'route') {
    const risk = wave % 5 === 1 ? 'hunt' : 'vault';
    const other = pick(['spring', 'swarm', 'ambush', 'forge']);
    return random() < 0.5 ? [risk, other] : [other, risk];
  }
  const pool = Object.keys(kind === 'relic' ? RELICS : PACTS).filter(id => !owned.includes(id as PowerId));
  const cards = [];
  while (pool.length && cards.length < (kind === 'pact' ? 2 : 3)) cards.push(pick(pool));
  if (kind === 'pact') cards.push(DECLINE);
  return cards;
}

export function compileTrial(owned: readonly PowerId[]) {
  const has = (id: PowerId) => owned.includes(id);
  const all = has('glass') ? 1.65 : 1;
  const skill = all * (has('focus') ? 0.5 : 1);
  return Object.freeze({
    owned, basicPower: all * (has('ritual') ? 0.5 : 1) * (has('focus') ? 1.6 : 1),
    skillPower: skill * (has('ritual') ? 1.8 : 1), ultimatePower: skill * (has('eclipse') ? 2 : 1),
    skillTime: (has('ritual') ? 0.8 : 1) * (has('eclipse') ? 1.75 : 1),
    health: has('glass') ? 0.5 : 1, speed: has('stone') ? 0.75 : 1,
    shield: (has('shell') ? 25 : 0) + (has('stone') ? 55 : 0),
    cooldownRate: has('frenzy') ? 1.45 : 1, healing: has('frenzy') ? 0.5 : 1, noWaveHeal: has('frenzy'),
    moveRate: has('storm') ? 1.2 : 1, stationary: has('anchor') ? 1.3 : 1, lowHealth: has('fever') ? 1.6 : 1,
    eliteCut: has('hourglass') ? 0.5 : 0, basicCut: has('dynamo') ? 0.05 : 0, killCut: has('spark') ? 0.04 : 0,
    killHeal: has('chalice') ? 2 : 0, skillCharge: has('conduit') ? 2 : 0, hurtCharge: has('thorn') ? 2 : 0,
    ultimateCut: has('moon') ? 0.6 : 0, ultimateHeal: has('tide') ? 10 : 0,
  });
}

/** Altar, pact and movement bonuses share a single base rate. */
export function trialCooldownRate(trial: { cooldownRate: number; moveRate: number }, moving: boolean, altarRate: number): number {
  return altarRate + (trial.cooldownRate - 1) + (moving ? trial.moveRate - 1 : 0);
}

type TrialStats = ReturnType<typeof compileTrial>;

/** Run-local counters survive wave transitions and rebuilds, never a restart. */
export class TrialProgress {
  private stationaryMs = 0;
  private chaliceKills = 0;

  onKill(trial: TrialStats): number {
    if (!trial.killHeal || ++this.chaliceKills < 3) return 0;
    this.chaliceKills = 0;
    return trial.killHeal * trial.healing;
  }

  damageScale(trial: TrialStats, step: number, moving: boolean, health: { current: number; maximum: number }): number {
    this.stationaryMs = moving || trial.stationary === 1 ? 0 : Math.min(800, this.stationaryMs + step);
    const anchor = this.stationaryMs >= 800 ? trial.stationary : 1;
    return health.current * 100 < health.maximum * 35 ? anchor * trial.lowHealth : anchor;
  }
}
