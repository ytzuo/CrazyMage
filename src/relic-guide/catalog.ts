import { RELICS } from '../game/trial/rules.ts';
import { relicIcon, type RelicId } from '../ui/RelicArt.ts';

export const FILTERS = ['全部', '冷却', '充能', '生存', '伤害'] as const;
export type Filter = typeof FILTERS[number];
const categories: Record<RelicId, Exclude<Filter, '全部'>> = {
  hourglass: '冷却', dynamo: '冷却', moon: '冷却', storm: '冷却', spark: '冷却',
  conduit: '充能', thorn: '充能',
  chalice: '生存', shell: '生存', tide: '生存',
  anchor: '伤害', fever: '伤害',
};

export const catalog = (Object.keys(RELICS) as RelicId[]).map(id => ({
  id, category: categories[id], ...RELICS[id],
}));

export function matches(entry: typeof catalog[number], filter: Filter, query: string): boolean {
  return (filter === '全部' || entry.category === filter)
    && [entry.name, entry.category, entry.effect].join(' ').toLowerCase().includes(query.trim().toLowerCase());
}

export function relicCard({ id, name, effect, category }: typeof catalog[number]): string {
  return `<li data-category="${category}">
    ${relicIcon(id)}
    <div><small>${category}</small><h2>${name}</h2></div>
    <p>${effect}</p>
  </li>`;
}
