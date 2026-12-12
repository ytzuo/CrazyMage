import { POWERS } from '../trial/rules.ts';
import { ARENA_MAP_SPECS, DEFAULT_MAP, type ArenaMapId } from '../arena/maps.ts';
import { formatTime, MODE_NAMES, waveLimit, type GameMode, type SchoolRecord } from '../modes.ts';
import { SCHOOL_SKILLS } from '../spells/skillDefinitions.ts';
import type { BuildState, EffectiveBuild } from '../upgrades/build.ts';
import { stacks } from '../upgrades/build.ts';
import { SCHOOL_INFO, SPELL_MAX_LEVEL, ULTIMATE_UPGRADES, UPGRADES, type School } from '../upgrades/definitions.ts';
import { UPGRADE_PRESENTATION } from '../../ui/UpgradePresentation.ts';

export type DamageChannel = 'basic' | 'derived' | 'skill' | 'ultimate';

export interface RunStatsSnapshot {
  readonly totalDamage: number;
  readonly damage: Readonly<Record<DamageChannel, number>>;
  readonly kills: number;
  readonly bossKills: number;
  readonly eliteKills: number;
  readonly damageTaken: number;
  readonly shieldAbsorbed: number;
  readonly basicCasts: number;
  readonly skillCasts: number;
  readonly ultimateCasts: number;
}

/** O(1) combat statistics tracker; zero allocations on hot combat paths. */
export class RunStats {
  private basic = 0;
  private derived = 0;
  private skill = 0;
  private ultimate = 0;
  private kills = 0;
  private bossKills = 0;
  private eliteKills = 0;
  private damageTaken = 0;
  private shieldAbsorbed = 0;
  private basicCasts = 0;
  private skillCasts = 0;
  private ultimateCasts = 0;
  private cached: RunStatsSnapshot | null = null;

  recordDamage(amount: number, channel: DamageChannel): void {
    if (!Number.isFinite(amount) || amount <= 0) return;
    if (channel === 'basic') this.basic += amount;
    else if (channel === 'derived') this.derived += amount;
    else if (channel === 'skill') this.skill += amount;
    else this.ultimate += amount;
    this.cached = null;
  }

  recordKill(boss: boolean, elite = false): void {
    this.kills++;
    if (boss) this.bossKills++;
    if (elite) this.eliteKills++;
    this.cached = null;
  }

  recordTaken(healthLost: number, shieldLost: number): void {
    const hp = Number.isFinite(healthLost) && healthLost > 0 ? healthLost : 0;
    const sh = Number.isFinite(shieldLost) && shieldLost > 0 ? shieldLost : 0;
    if (hp === 0 && sh === 0) return;
    this.damageTaken += hp;
    this.shieldAbsorbed += sh;
    this.cached = null;
  }

  recordCast(kind: 'basic' | 'skill' | 'ultimate'): void {
    if (kind === 'basic') this.basicCasts++;
    else if (kind === 'skill') this.skillCasts++;
    else this.ultimateCasts++;
    this.cached = null;
  }

  reset(): void {
    this.basic = this.derived = this.skill = this.ultimate = 0;
    this.kills = this.bossKills = this.eliteKills = 0;
    this.damageTaken = this.shieldAbsorbed = 0;
    this.basicCasts = this.skillCasts = this.ultimateCasts = 0;
    this.cached = null;
  }

  get snapshot(): RunStatsSnapshot {
    if (!this.cached) {
      const totalDamage = this.basic + this.derived + this.skill + this.ultimate;
      this.cached = Object.freeze({
        totalDamage,
        damage: Object.freeze({
          basic: this.basic,
          derived: this.derived,
          skill: this.skill,
          ultimate: this.ultimate,
        }),
        kills: this.kills,
        bossKills: this.bossKills,
        eliteKills: this.eliteKills,
        damageTaken: this.damageTaken,
        shieldAbsorbed: this.shieldAbsorbed,
        basicCasts: this.basicCasts,
        skillCasts: this.skillCasts,
        ultimateCasts: this.ultimateCasts,
      });
    }
    return this.cached;
  }
}

export interface BuildArchetype {
  readonly title: string;
  readonly subtitle: string;
  readonly tags: readonly string[];
}

export interface DamageChannelSummary {
  readonly channel: DamageChannel;
  readonly label: string;
  readonly amount: number;
  readonly share: number;
}

export interface SummaryUpgradeItem {
  readonly id: string;
  readonly name: string;
  readonly symbol: string;
  readonly stacks: number;
  readonly category: 'spell' | 'skill' | 'ultimate' | 'passive' | 'trial';
  readonly categoryLabel: string;
}

export interface RunSummaryInput {
  readonly mode: GameMode;
  readonly map?: ArenaMapId;
  readonly won: boolean;
  readonly gender: 'male' | 'female';
  readonly build: BuildState;
  readonly effective: EffectiveBuild;
  readonly stats: RunStatsSnapshot;
  readonly elapsedTime: number;
  readonly clearedWaves: number;
  readonly reachedWave: number;
  readonly record?: SchoolRecord;
  readonly isNewRecord: boolean;
}

export interface RunSummaryData {
  readonly mode: GameMode;
  readonly modeName: string;
  readonly map: ArenaMapId;
  readonly mapName: string;
  readonly mapSymbol: string;
  readonly outcome: 'victory' | 'defeat';
  readonly headline: string;
  readonly school: School;
  readonly schoolName: string;
  readonly schoolSymbol: string;
  readonly spellName: string;
  readonly gender: 'male' | 'female';
  readonly genderLabel: string;
  readonly spellLevelLabel: string;
  readonly archetype: BuildArchetype;
  readonly durationText: string;
  readonly waveLabel: string;
  readonly recordLabel: string;
  readonly isNewRecord: boolean;
  readonly totalDamage: number;
  readonly dps: number;
  readonly kills: number;
  readonly bossKills: number;
  readonly eliteKills: number;
  readonly damageTaken: number;
  readonly shieldAbsorbed: number;
  readonly basicCasts: number;
  readonly skillCasts: number;
  readonly ultimateCasts: number;
  readonly damageBreakdown: readonly DamageChannelSummary[];
  readonly attackSummary: string;
  readonly playerMetrics: readonly { readonly label: string; readonly value: string }[];
  readonly upgrades: readonly SummaryUpgradeItem[];
  readonly totalUpgradeStacks: number;
}

const DERIVED_LABELS: Readonly<Record<School, string>> = {
  fire: '爆炸与灼烧',
  ice: '冰片与冰棘',
  water: '水域与派生',
  lightning: '分叉与放电',
};

function sumValues(record: Readonly<Record<string, number | undefined>>): number {
  let total = 0;
  for (const value of Object.values(record)) total += value ?? 0;
  return total;
}

/** Derive a concise Chinese archetype title and build highlight tags from the acquired modules. */
export function buildArchetype(build: BuildState, outcome: 'victory' | 'defeat'): BuildArchetype {
  const m = build.modules;
  const skillTotal = sumValues(build.skillModules);
  const ultimateTotal = sumValues(build.ultimateModules);
  const p = build.passives;
  const totalUpgrades = build.revision;

  let title: string;
  let subtitle: string;

  if (build.school === 'water') {
    if ((m.tide ?? 0) > 0 && ((m.basin ?? 0) > 0 || (m.surge ?? 0) > 0)) {
      title = '深海潮主'; subtitle = '以广袤水域与涌潮潮汐之力支配战场';
    } else if ((m.double ?? 0) > 0 && ((m.width ?? 0) > 0 || (m.flow ?? 0) > 0)) {
      title = '排山破浪'; subtitle = '连绵巨浪排山倒海席卷敌阵';
    } else if ((m.rain ?? 0) > 0 || (m.splash ?? 0) > 0) {
      title = '暴雨行者'; subtitle = '飞溅水弹与沿途暴雨密集覆盖怪群';
    } else if ((m.undertow ?? 0) > 0 || (m.pressure ?? 0) > 0) {
      title = '暗流压境'; subtitle = '强力水压与暗流牵引掌控敌群站位';
    } else if (ultimateTotal >= 2) {
      title = '海神使者'; subtitle = '召唤远古巨鲸与倾盆暴雨主宰战局';
    } else if (skillTotal >= 2) {
      title = '踏浪游侠'; subtitle = '高频踏浪冲锋穿梭敌阵并引爆水域';
    } else if (totalUpgrades >= 2) {
      title = '潮汐法师'; subtitle = '稳健强化逐浪、水域与踏浪连携';
    } else {
      title = '潮汐学徒'; subtitle = '初入魔法试验场的潮汐学徒';
    }
  } else if (build.school === 'fire') {
    if ((m.multi ?? 0) > 0 && (m.explosion ?? 0) > 0) {
      title = '炽焰弹幕'; subtitle = '扇形齐射与首击爆燃压制全场';
    } else if ((m.burn ?? 0) > 0 && ((m.explosion ?? 0) > 0 || (m.multi ?? 0) > 0)) {
      title = '余烬焦土'; subtitle = '火海蔓延与余烬火区持续灼烤';
    } else if ((m.rebound ?? 0) > 0 && ((m.pierce ?? 0) > 0 || (m.multi ?? 0) > 0)) {
      title = '回旋烈阳'; subtitle = '往返贯穿织就双重火力网';
    } else if ((m.burn ?? 0) > 0) {
      title = '燃魂炎术'; subtitle = '持续点燃与死亡传播控制战局';
    } else if ((m.rebound ?? 0) > 0) {
      title = '回旋火羽'; subtitle = '折返焰弹往复收割残敌';
    } else if ((m.pierce ?? 0) > 0) {
      title = '贯焰之矢'; subtitle = '高穿透直线火球洞穿怪阵';
    } else if ((m.explosion ?? 0) > 0) {
      title = '爆燃术士'; subtitle = '范围冲击溅射瓦解密集敌群';
    } else if (ultimateTotal >= 2) {
      title = '焚天秘术'; subtitle = '以多轮焚天火墙主导战场';
    } else if (skillTotal >= 2) {
      title = '焰爆专精'; subtitle = '高频焰爆近中程强力清场';
    } else if (totalUpgrades >= 2) {
      title = '赤焰法师'; subtitle = '稳健强化基础火焰法术';
    } else {
      title = '火焰学徒'; subtitle = '初入魔法试验场的火焰学徒';
    }
  } else if (build.school === 'ice') {
    if ((m.echo ?? 0) > 0 && (m.ground ?? 0) > 0) {
      title = '冰棘阵列'; subtitle = '追袭冰矛与末端冰棘封锁走位';
    } else if ((m.radius ?? 0) > 0 && (m.shards ?? 0) > 0) {
      title = '碎晶风暴'; subtitle = '命中与死亡双重冰片连锁迸射';
    } else if ((m.cold ?? 0) > 0 && ((m.ground ?? 0) > 0 || ultimateTotal >= 1)) {
      title = '永冬行者'; subtitle = '深度寒霜与寒域冻结掌控节奏';
    } else if ((m.echo ?? 0) > 0) {
      title = '连矛霜影'; subtitle = '多段追袭冰矛沿途铺开火力';
    } else if ((m.ground ?? 0) > 0) {
      title = '寒棘阵师'; subtitle = '落地冰棘持续减速消耗怪群';
    } else if ((m.shards ?? 0) > 0 || (m.radius ?? 0) > 0) {
      title = '裂冰射手'; subtitle = '冰晶迸射瓦解密集阵型';
    } else if (ultimateTotal >= 2) {
      title = '极寒领主'; subtitle = '以永冬寒域持续冰封敌阵';
    } else if (skillTotal >= 2) {
      title = '霜扇专精'; subtitle = '高频冰棘扇阵压制前排';
    } else if (totalUpgrades >= 2) {
      title = '霜晶法师'; subtitle = '稳健强化冰霜穿透与控场';
    } else {
      title = '冰霜学徒'; subtitle = '初入魔法试验场的冰霜学徒';
    }
  } else {
    if ((m.fork ?? 0) > 0 && (m.chain ?? 0) > 0) {
      title = '织雷风暴'; subtitle = '多跳主链与分叉电弧编织雷网';
    } else if ((m.charge ?? 0) > 0 && ((m.fork ?? 0) > 0 || (m.chain ?? 0) > 0)) {
      title = '雷印过载'; subtitle = '高频连锁反复引爆蓄雷放电';
    } else if ((m.charge ?? 0) > 0) {
      title = '蓄雷裁决'; subtitle = '三击充能与死亡放电席卷四周';
    } else if ((m.range ?? 0) > 0 && (m.conduction ?? 0) > 0) {
      title = '长弧高压'; subtitle = '远距高保真传导远程清群';
    } else if ((m.fork ?? 0) > 0) {
      title = '裂弧雷师'; subtitle = '分叉电弧大幅扩大清场覆盖';
    } else if ((m.chain ?? 0) > 0) {
      title = '跳链雷徒'; subtitle = '连续多目标跳跃清剿怪群';
    } else if (ultimateTotal >= 2) {
      title = '天罚雷主'; subtitle = '以多轮雷暴追猎主宰战局';
    } else if (skillTotal >= 2) {
      title = '贯雷专精'; subtitle = '高频贯雷直线穿刺破阵';
    } else if (totalUpgrades >= 2) {
      title = '紫雷法师'; subtitle = '稳健强化连锁闪电输出';
    } else {
      title = '闪电学徒'; subtitle = '初入魔法试验场的闪电学徒';
    }
  }

  const tags: string[] = [];
  if (outcome === 'victory') tags.push(`${waveLimit(build.mode)}波通关`);
  else if (build.mode === 'endless') tags.push('无尽深潜');

  const topSpellModules = UPGRADES
    .filter(card => card.effect.kind === build.school && stacks(build, card) > 0)
    .sort((a, b) => stacks(build, b) - stacks(build, a));
  for (const card of topSpellModules.slice(0, 2)) {
    tags.push(card.name);
  }
  if (tags.length < 3) {
    if ((p.cooldown ?? 0) >= 2) tags.push('极速施法');
    else if ((p.shield ?? 0) >= 2) tags.push('厚盾守护');
    else if ((p.speed ?? 0) >= 2) tags.push('高速走位');
    else if (ultimateTotal >= 2) tags.push('大招驱动');
    else if (skillTotal >= 2) tags.push('小技能驱动');
  }

  return Object.freeze({ title, subtitle, tags: Object.freeze(tags.slice(0, 3)) });
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function formatCompactDecimal(value: number): string {
  return Number(value.toFixed(1)).toString();
}

function compileAttackSummary(effective: EffectiveBuild): string {
  if (effective.school === 'water') {
    const w = effective.water;
    return `逐浪 ${formatCompactDecimal(w.damage)} 伤 · 宽 ${w.startWidth}–${w.maxWidth} · 距 ${w.range} · 穿透 ${w.targets}`;
  }
  if (effective.school === 'ice') {
    const i = effective.ice;
    return `${i.pulses} 枚冰矛 · 单枚 ${formatCompactDecimal(i.damage)} 伤 · 间隔 ${Math.round(i.cooldown)} ms · 减速 ${Math.round(i.slow * 100)}%`;
  }
  if (effective.school === 'lightning') {
    const l = effective.lightning;
    return `首击 ${formatCompactDecimal(l.damage)} 伤 · ${l.maxTargets} 目标 · 间隔 ${Math.round(l.cooldown)} ms · 保留 ${Math.round(l.falloff * 100)}%`;
  }
  const f = effective.fireball;
  return `${f.count} 枚火球 · 单枚 ${formatCompactDecimal(f.damage)} 伤 · 穿透 ${f.maxTargets} · 间隔 ${Math.round(f.cooldown)} ms`;
}

/** Build the complete view-model for the Run Summary & Build Card from compiled runtime state. */
export function summarizeRun(input: RunSummaryInput): RunSummaryData {
  const { mode, won, gender, build, effective, stats, elapsedTime, clearedWaves, reachedWave, record, isNewRecord } = input;
  const map = input.map ?? DEFAULT_MAP;
  const mapSpec = ARENA_MAP_SPECS[map];
  const school = build.school;
  const info = SCHOOL_INFO[school];
  const skill = SCHOOL_SKILLS[school];
  const ultimate = effective.ultimate;
  const outcome: 'victory' | 'defeat' = won ? 'victory' : 'defeat';

  const totalDamage = Math.round(stats.totalDamage);
  const seconds = elapsedTime > 0 ? elapsedTime / 1000 : 0;
  const dps = seconds > 0 ? Math.round(stats.totalDamage / seconds) : 0;

  const rawChannels: readonly { channel: DamageChannel; label: string; value: number }[] = [
    { channel: 'basic', label: `${info.spell}直击`, value: stats.damage.basic },
    { channel: 'derived', label: DERIVED_LABELS[school], value: stats.damage.derived },
    { channel: 'skill', label: `${skill.name} · E`, value: stats.damage.skill },
    { channel: 'ultimate', label: `${ultimate.name} · Q`, value: stats.damage.ultimate },
  ];

  const damageBreakdown: DamageChannelSummary[] = rawChannels.map(item => ({
    channel: item.channel,
    label: item.label,
    amount: Math.round(item.value),
    share: stats.totalDamage > 0 ? Math.round((item.value / stats.totalDamage) * 1000) / 10 : 0,
  }));

  const categoryOrder: Record<SummaryUpgradeItem['category'], number> = {
    trial: -1,
    spell: 0,
    skill: 1,
    ultimate: 2,
    passive: 3,
  };

  const upgrades: SummaryUpgradeItem[] = [];
  let totalUpgradeStacks = 0;
  for (const card of [...UPGRADES, ...ULTIMATE_UPGRADES]) {
    const count = stacks(build, card);
    if (count <= 0) continue;
    totalUpgradeStacks += count;
    const category: SummaryUpgradeItem['category'] =
      card.effect.kind === 'passive' ? 'passive'
      : card.effect.kind === 'skill' ? 'skill'
      : card.effect.kind === 'ultimate' ? 'ultimate'
      : 'spell';
    const categoryLabel =
      category === 'skill' ? `${skill.name} · E`
      : category === 'ultimate' ? `${ultimate.name} · Q`
      : category === 'passive' ? '被动'
      : '普攻强化';
    upgrades.push(Object.freeze({
      id: card.id,
      name: card.name,
      symbol: UPGRADE_PRESENTATION[card.id]?.symbol ?? '✦',
      stacks: count,
      category,
      categoryLabel,
    }));
  }
  for (const id of effective.trial?.owned ?? []) {
    const power = POWERS[id];
    upgrades.push(Object.freeze({ id, name: power.name, symbol: power.symbol, stacks: 1,
      category: 'trial', categoryLabel: 'cost' in power ? '禁忌契约' : '试炼遗物' }));
  }
  upgrades.sort((a, b) => categoryOrder[a.category] - categoryOrder[b.category] || b.stacks - a.stacks);

  const waveLabel = mode !== 'endless'
    ? `${clearedWaves} / ${waveLimit(mode)} 波`
    : `完成 ${clearedWaves} 波（止步第 ${Math.max(1, reachedWave)} 波）`;

  const recordLabel = mode === 'race'
    ? `最快通关 ${record?.fastestMs ? formatTime(record.fastestMs) : '—'}`
    : mode === 'trial' ? `试炼最佳 ${record?.trialWaves ?? 0} 波`
    : `历史最高 ${record?.mostWaves ?? 0} 波`;

  const playerMetrics = Object.freeze([
    Object.freeze({ label: '生命上限', value: `${Math.round(effective.player.maximum)}` }),
    Object.freeze({ label: '护盾上限', value: effective.player.shield > 0 ? `${Math.round(effective.player.shield)}` : '无' }),
    Object.freeze({ label: '移动速度', value: `${Math.round(effective.player.speed)}` }),
  ]);

  return Object.freeze({
    mode,
    modeName: MODE_NAMES[mode],
    map,
    mapName: mapSpec.name,
    mapSymbol: mapSpec.symbol,
    outcome,
    headline: won ? (mode === 'trial' ? '失控试炼通关' : '20 波挑战完成') : '你倒下了',
    school,
    schoolName: info.name,
    schoolSymbol: info.symbol,
    spellName: info.spell,
    gender,
    genderLabel: gender === 'male' ? '男法师' : '女法师',
    spellLevelLabel: `Lv.${build.spellLevel}${mode === 'endless' ? ' / ∞' : ` / ${SPELL_MAX_LEVEL}`}`,
    archetype: buildArchetype(build, outcome),
    durationText: formatTime(elapsedTime),
    waveLabel,
    recordLabel,
    isNewRecord,
    totalDamage,
    dps,
    kills: stats.kills,
    bossKills: stats.bossKills,
    eliteKills: stats.eliteKills,
    damageTaken: Math.round(stats.damageTaken),
    shieldAbsorbed: Math.round(stats.shieldAbsorbed),
    basicCasts: stats.basicCasts,
    skillCasts: stats.skillCasts,
    ultimateCasts: stats.ultimateCasts,
    damageBreakdown: Object.freeze(damageBreakdown),
    attackSummary: compileAttackSummary(effective),
    playerMetrics,
    upgrades: Object.freeze(upgrades),
    totalUpgradeStacks,
  });
}
