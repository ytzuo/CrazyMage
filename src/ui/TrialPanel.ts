import { actOf, DECLINE, POWERS, trialCard, TRIAL_WAVES, type PowerId } from '../game/trial/rules.ts';
import type { ChoiceBatch } from '../game/upgrades/BuildStore.ts';

function seal(symbol: string) {
  return `<span class="trial-seal" aria-hidden="true">
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor">
      <circle cx="50" cy="50" r="43" stroke-dasharray="1 4.63"/>
      <circle cx="50" cy="50" r="37" opacity=".5"/>
      <path d="M50 2 92 50 50 98 8 50Z M2 50 50 8 98 50 50 92Z" opacity=".6"/>
      <path d="m50 0 4 7-4 7-4-7zm0 86 4 7-4 7-4-7z" fill="currentColor"/>
    </svg><b>${symbol}</b></span>`;
}

export function trialPanel(choice: ChoiceBatch): string {
  const wave = choice.kind === 'route' ? choice.wave + 1 : Math.max(1, choice.wave);
  const title = choice.kind === 'route' ? '选择下一处试炼' : choice.kind === 'pact' ? '禁书的代价'
    : choice.wave === 0 ? '选择初始遗物' : '选择一件遗物';
  const steps = Array.from({ length: TRIAL_WAVES }, (_, i) =>
    `<i class="${i + 1 < wave ? 'past' : i + 1 === wave ? 'current' : ''}">${(i + 1) % 5 === 0 ? '♛' : '◆'}</i>`).join('');
  const cards = choice.options.map(id => {
    const card = trialCard(id)!;
    const danger = 'cost' in card;
    const path = 'prize' in card;
    const label = path ? '分支试炼' : danger ? '禁忌契约' : id === DECLINE ? '放弃契约' : '遗物';
    const note = path ? card.prize : danger ? card.cost : id === DECLINE ? '不受副作用' : '本局持续生效';
    const tone = danger || id === 'vault' ? 'danger' : id === DECLINE || id === 'spring' ? 'safe' : path ? 'path' : 'gold';
    return `<button data-upgrade="${id}" data-batch="${choice.id}" class="trial-option ${tone}">
      <span class="trial-category">${label}</span>${seal(card.symbol)}
      <strong>${card.name}</strong><span class="trial-effect">${card.effect}</span>
      <span class="trial-note">${path ? '✦ ' : danger ? '代价 · ' : ''}${note}</span>
    </button>`;
  }).join('');
  return `<section class="build-card trial-panel">
    <header><div><small>失控试炼 · 第 ${actOf(wave)} 幕 · 第 ${wave} 波</small><h2>${title}</h2></div>
    <button data-inspect>查看构筑</button></header>
    <div class="trial-track" aria-hidden="true">${steps}</div>
    <div class="trial-options">${cards}</div></section>`;
}

export function ownedPowers(powers: readonly PowerId[] = []): string {
  return powers.map(id => {
    const card = POWERS[id];
    const pact = 'cost' in card;
    return `<article class="owned-card owned-ultimate"><span class="owned-kind">${pact ? '禁忌契约' : '试炼遗物'}</span>
      <span class="owned-symbol" aria-hidden="true">${card.symbol}</span><h4>${card.name}</h4>
      <p>${card.effect}${pact ? `<br><span class="trial-cost">代价 · ${card.cost}</span>` : ''}</p></article>`;
  }).join('');
}
