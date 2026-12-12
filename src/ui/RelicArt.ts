import type { RunSummaryData, SummaryUpgradeItem } from '../game/progression/RunStats.ts';
import { RELICS } from '../game/trial/rules.ts';

export type RelicId = keyof typeof RELICS;
export function isRelic(id: string): id is RelicId {
  return Object.hasOwn(RELICS, id);
}

// Vite fingerprints the local PNGs. Only visible relics need to be decoded.
export function relicUrl(id: RelicId): string {
  return new URL(`./relics/${id}.png`, import.meta.url).href;
}

export function relicIcon(id: RelicId): string {
  return `<img class="relic-icon" src="${relicUrl(id)}" alt="" width="192" height="192" draggable="false">`;
}

interface Collection {
  title: string;
  count: string;
  items: readonly SummaryUpgradeItem[];
}

/** Shared by the on-screen report and PNG so relics never count as upgrade stacks. */
export function summaryCollections(data: RunSummaryData): Collection[] {
  const cards = data.upgrades.filter(item => item.category !== 'trial');
  const upgrades = { title: '强化卡', count: `${data.totalUpgradeStacks} 层`, items: cards };
  if (data.mode !== 'trial') return [upgrades];
  const powers = data.upgrades.filter(item => item.category === 'trial');
  const relics = powers.filter(item => isRelic(item.id));
  const pacts = powers.filter(item => !isRelic(item.id));
  const count = `${relics.length} 件` + (pacts.length ? ` · 契约 ${pacts.length} 份` : '');
  return [{ title: '遗物', count, items: [...relics, ...pacts] }, upgrades];
}
