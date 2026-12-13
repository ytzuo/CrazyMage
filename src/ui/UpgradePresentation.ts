import { UPGRADES, ULTIMATE_UPGRADES } from '../game/upgrades/definitions.ts';
import type { GameMode } from '../game/modes';

const SYMBOLS: Readonly<Record<string, string>> = {
  'water.damage': '≋', 'water.double': '≈', 'water.width': '〰', 'water.flow': '⇢', 'water.pierce': '➶', 'water.splash': '❈',
  'water.rain': '☂', 'water.basin': '◎', 'water.undertow': '◌', 'water.surge': '⋔', 'water.pressure': '⇶', 'water.tide': '◈',
  'skill.water.power': '≋', 'skill.water.reach': '⇢', 'skill.water.tempo': '◷',
  'ultimate.water.power': '≋', 'ultimate.water.reach': '◎', 'ultimate.water.mastery': '☂',
  'fire.damage': '✹', 'fire.multi': '⋔', 'fire.pierce': '➶', 'fire.explosion': '✺', 'fire.burn': '♨', 'fire.rebound': '↶',
  'skill.fire.power': '✹', 'skill.fire.reach': '⇢', 'skill.fire.tempo': '◷',
  'ultimate.fire.power': '✹', 'ultimate.fire.reach': '◎', 'ultimate.fire.mastery': '✺',
  'ice.damage': '❄', 'ice.radius': '◎', 'ice.cold': '❅', 'ice.echo': '◉', 'ice.ground': '♜', 'ice.shards': '❈',
  'skill.ice.power': '❄', 'skill.ice.reach': '⇢', 'skill.ice.tempo': '◷',
  'ultimate.ice.power': '❄', 'ultimate.ice.reach': '◎', 'ultimate.ice.mastery': '❅',
  'lightning.damage': 'ϟ', 'lightning.chain': '⌁', 'lightning.range': '↗', 'lightning.conduction': '✧', 'lightning.fork': '⋔', 'lightning.charge': '✺',
  'skill.lightning.power': 'ϟ', 'skill.lightning.reach': '⇢', 'skill.lightning.tempo': '◷',
  'ultimate.lightning.power': 'ϟ', 'ultimate.lightning.reach': '◎', 'ultimate.lightning.mastery': '⌁',
};

/** Short selection copy; combat parameters remain in the shared build compiler. */
export const UPGRADE_PRESENTATION: Record<string, { symbol: string; summary: string }> = {
  ...Object.fromEntries(
    [...UPGRADES, ...ULTIMATE_UPGRADES]
      .filter(c => c.effect.kind !== 'passive')
      .map(c => [c.id, { symbol: SYMBOLS[c.id] ?? '✦', summary: c.description }]),
  ),
  'passive.speed': { symbol:'➳', summary:'移动更快，轻松拉开距离。' },
  'passive.health': { symbol:'♥', summary:'提高生命上限，并恢复生命。' },
  'passive.shield': { symbol:'◇', summary:'护盾吸收伤害，脱战后自动恢复。' },
  'passive.cooldown': { symbol:'◷', summary:'缩短施法间隔，更频繁地释放法术。' },
};

const ENDLESS_SUMMARIES: Readonly<Record<string, string>> = {
  'lightning.chain': '主链连接更多敌人，最多 18 个；数量封顶后继续增伤。',
  'fire.multi': '增加扇形火球，最多 9 枚；数量封顶后继续增伤。单枚威力只降低一次。',
  'fire.pierce': '每枚火球贯穿更多敌人，最多 36 个；数量封顶后继续增伤，不增加飞行距离。',
  'fire.explosion': '首次命中爆炸，后续穿透不再引爆。范围与威力持续强化，范围封顶后仍增伤；同次施法对每个敌人只溅射一次。',
};

/** Choice cards and owned cards share the same mode-specific explanation. */
export function upgradeSummary(id: string, mode: GameMode): string {
  return (mode === 'endless' ? ENDLESS_SUMMARIES[id] : undefined)
    ?? UPGRADE_PRESENTATION[id]?.summary ?? '增强战斗能力。';
}
