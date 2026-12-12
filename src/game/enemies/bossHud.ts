import { FOUNDRY_ART } from '../art/FoundryTextures.ts';
import { isBoss, type BossKind, type EnemyKind } from './roster.ts';
export type { BossKind } from './roster.ts';

export interface BossHudCandidate {
  readonly id: number;
  readonly kind: EnemyKind;
  readonly current: number;
  readonly maximum: number;
  readonly dead: boolean;
}

export interface BossHudSnapshot {
  readonly id: number;
  readonly kind: BossKind;
  readonly name: string;
  readonly current: number;
  readonly maximum: number;
  readonly ratio: number;
  readonly enraged: boolean;
  readonly count: number;
}

export const BOSS_TITLES: Readonly<Record<BossKind, Readonly<{ normal: string; enraged: string }>>> = {
  boss: { normal: '魔核守卫', enraged: '破甲守卫' },
  weaver: { normal: '裂隙织主', enraged: '断界织主' },
  astrolabe: { normal: '星轨仪枢', enraged: '蚀轨仪枢' },
  foundry: { normal: '鸣铸炉主', enraged: '鸣铸炉主' },
};

export const BOSS_PORTRAIT_KEYS: Readonly<Record<BossKind, Readonly<{ normal: string; enraged: string }>>> = {
  boss: { normal: 'enemy-boss-detail', enraged: 'enemy-boss-enraged-detail' },
  weaver: { normal: 'enemy-weaver-detail', enraged: 'enemy-weaver-enraged-detail' },
  astrolabe: { normal: 'enemy-astrolabe-detail', enraged: 'enemy-astrolabe-enraged-detail' },
  foundry: FOUNDRY_ART,
};

export function createBossHudSnapshot(
  id: number,
  kind: BossKind,
  currentHp: number,
  maximumHp: number,
  count: number,
): BossHudSnapshot {
  const maximum = Math.max(1, maximumHp);
  const current = Math.max(0, Math.min(maximum, currentHp));
  const ratio = current / maximum;
  const enraged = ratio <= 0.5;
  return {
    id,
    kind,
    name: enraged ? BOSS_TITLES[kind].enraged : BOSS_TITLES[kind].normal,
    current,
    maximum,
    ratio,
    enraged,
    count: Math.max(1, count),
  };
}

/** Select the primary live Boss (earliest spawned by ID) for the dedicated HUD health bar. */
export function selectBossHud(candidates: readonly BossHudCandidate[]): BossHudSnapshot | null {
  let primary: BossHudCandidate | null = null;
  let count = 0;
  for (let i = 0; i < candidates.length; i++) {
    const item = candidates[i];
    if (item.dead || !isBoss(item.kind)) continue;
    count++;
    if (!primary || item.id < primary.id) primary = item;
  }
  if (!primary) return null;
  return createBossHudSnapshot(primary.id, primary.kind as BossKind, primary.current, primary.maximum, count);
}
