import { isRelic, relicIcon, summaryCollections } from './RelicArt';
import { formatNumber, type RunSummaryData } from '../game/progression/RunStats';
import { exportBuildCardPng } from './RunSummaryCardCanvas';
import './summary.css';

export interface SummaryArtwork {
  readonly body: string;
  readonly staff: string;
}

export interface RunSummaryCallbacks {
  readonly onReplaySame: () => void;
  readonly onBackLaunch: () => void;
}

/** Displays post-run combat report and collectible Build Card when a run ends. */
export class RunSummaryPanel {
  private abort = new AbortController();
  private renderKey = '';
  private currentData: RunSummaryData | null = null;
  private currentArtwork: SummaryArtwork | null = null;
  private exporting = false;

  constructor(private host: HTMLElement, private callbacks: RunSummaryCallbacks) {
    host.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button');
      if (!button || button.disabled) return;
      if (button.dataset.summaryAction === 'replay') this.callbacks.onReplaySame();
      else if (button.dataset.summaryAction === 'menu') this.callbacks.onBackLaunch();
      else if (button.dataset.summaryAction === 'export') void this.handleExport(button);
    }, { signal: this.abort.signal });

    host.addEventListener('keydown', event => {
      if (event.key !== 'Tab' || this.host.hidden) return;
      const buttons = [...host.querySelectorAll<HTMLElement>('.summary-scroll, button:not(:disabled)')];
      if (!buttons.length) { event.preventDefault(); return; }
      const current = buttons.indexOf(document.activeElement as HTMLElement);
      const next = (current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      event.preventDefault();
      buttons[next].focus();
    }, { signal: this.abort.signal });
  }

  show(key: string, data: RunSummaryData, artwork: SummaryArtwork | null): void {
    this.host.hidden = false;
    this.host.dataset.school = data.school;
    if (key === this.renderKey) return;
    this.renderKey = key;
    this.currentData = data;
    this.currentArtwork = artwork;
    this.exporting = false;

    const damageSegments = data.totalDamage > 0
      ? data.damageBreakdown
          .filter(item => item.amount > 0)
          .map(item => `<i class="ch-${item.channel}" style="width:${(item.amount / data.totalDamage) * 100}%"></i>`)
          .join('')
      : '';

    const damageLegend = data.damageBreakdown.map(item => `
      <div class="damage-row">
        <span class="damage-dot ch-${item.channel}" aria-hidden="true"></span>
        <span class="damage-name">${item.label}</span>
        <span class="damage-val">${formatNumber(item.amount)} (${item.share}%)</span>
      </div>
    `).join('');

    const portraitHtml = artwork
      ? `<img class="portrait-body" src="${artwork.body}" alt=""><img class="portrait-staff" src="${artwork.staff}" alt="">`
      : `<span class="portrait-fallback">${data.schoolSymbol}</span>`;

    const tagsHtml = data.archetype.tags.map(tag => `<span>${tag}</span>`).join('');
    const playerStatsHtml = data.playerMetrics.map(m => `<span>${m.label} <b>${m.value}</b></span>`).join('');

    const collections = summaryCollections(data).map(({ title, count, items }) => `
      <section class="showcase-upgrades">
        <div class="showcase-upgrades-title"><span>${title}</span><span>${count}</span></div>
        ${items.length ? `<div class="showcase-chips">${items.map(item => `
          <div class="showcase-chip cat-${item.category}">
            ${isRelic(item.id) ? relicIcon(item.id) : `<span class="chip-sym" aria-hidden="true">${item.symbol}</span>`}
            <span class="chip-text">
              <span class="chip-name">${item.name}</span>
              <span class="chip-cat">${item.categoryLabel}</span>
            </span>
            ${item.category === 'trial' ? '' : `<span class="chip-stacks">×${item.stacks}</span>`}
          </div>
        `).join('')}</div>` : `<p class="showcase-empty">尚未获得${title}</p>`}
      </section>`).join('');

    this.host.innerHTML = `
      <section class="summary-shell outcome-${data.outcome}">
        <div class="summary-scroll" tabindex="0" role="region" aria-label="本局战报">
          <header class="summary-header">
            <div>
              <div class="summary-kicker">
                <span>${data.modeName}</span>
                <span>·</span>
                <span>${data.mapSymbol} ${data.mapName}</span>
                <span>·</span>
                <span>${data.schoolSymbol} ${data.schoolName}流派</span>
                ${data.isNewRecord ? '<span class="summary-record-badge">★ 新纪录</span>' : ''}
              </div>
              <h2 id="summary-title">${data.headline}</h2>
            </div>
            <div class="summary-best">
              <span>${data.recordLabel.split(' ')[0]}</span>
              <strong>${data.recordLabel.split(' ').slice(1).join(' ') || '—'}</strong>
            </div>
          </header>

          <div class="summary-grid">
            <div class="summary-report">
              <div class="summary-metrics">
                <div class="summary-metric">
                  <span>活动时长</span>
                  <strong>${data.durationText}</strong>
                  <small>${data.waveLabel}</small>
                </div>
                <div class="summary-metric">
                  <span>总输出伤害</span>
                  <strong>${formatNumber(data.totalDamage)}</strong>
                  <small>秒均 ${formatNumber(data.dps)} DPS</small>
                </div>
                <div class="summary-metric">
                  <span>击杀统计</span>
                  <strong>${formatNumber(data.kills)}</strong>
                  <small>Boss ${data.bossKills} · 精英 ${data.eliteKills}</small>
                </div>
                <div class="summary-metric">
                  <span>生存承伤</span>
                  <strong>${formatNumber(data.damageTaken)}</strong>
                  <small>护盾吸收 ${formatNumber(data.shieldAbsorbed)}</small>
                </div>
              </div>

              <section class="summary-section" aria-label="伤害构成">
                <h3>伤害构成</h3>
                <div class="damage-bar" aria-hidden="true">${damageSegments}</div>
                <div class="damage-legend">${damageLegend}</div>
              </section>

              <section class="summary-section" aria-label="施法统计">
                <h3>施法统计</h3>
                <div class="summary-casts">
                  <span>${data.spellName}施放 <b>${formatNumber(data.basicCasts)}</b> 次</span>
                  <span>E 小技能 <b>${formatNumber(data.skillCasts)}</b> 次</span>
                  <span>Q 大招 <b>${formatNumber(data.ultimateCasts)}</b> 次</span>
                </div>
              </section>
            </div>

            <aside class="build-showcase" aria-label="本局流派卡">
              <div class="showcase-hero">
                <div class="showcase-portrait" aria-hidden="true">${portraitHtml}</div>
                <div class="showcase-identity">
                  <div class="showcase-school">${data.schoolSymbol} ${data.schoolName} · ${data.genderLabel} · ${data.spellName} ${data.spellLevelLabel}</div>
                  <h3>${data.archetype.title}</h3>
                  <p>${data.archetype.subtitle}</p>
                  ${tagsHtml ? `<div class="showcase-tags">${tagsHtml}</div>` : ''}
                </div>
              </div>

              <div class="showcase-specs">
                <div>${data.attackSummary}</div>
                <div class="showcase-player-stats">${playerStatsHtml}</div>
              </div>

              ${collections}
            </aside>
          </div>
        </div>
        <footer class="summary-actions">
          <button type="button" class="summary-primary" data-summary-action="replay">再来一局 ↺</button>
          <button type="button" data-summary-action="export">保存流派卡</button>
          <button type="button" class="summary-secondary" data-summary-action="menu">返回主菜单</button>
          <span class="summary-export-status" role="status" aria-live="polite"></span>
        </footer>
      </section>
    `;

    this.host.querySelector<HTMLButtonElement>('[data-summary-action="replay"]')?.focus({ preventScroll: true });
  }

  hide(): void {
    if (this.host.hidden && !this.renderKey) return;
    this.host.hidden = true;
    this.renderKey = '';
    this.currentData = null;
    this.currentArtwork = null;
    this.exporting = false;
  }

  private async handleExport(button: HTMLButtonElement): Promise<void> {
    if (this.exporting || !this.currentData) return;
    this.exporting = true;
    button.disabled = true;
    const status = this.host.querySelector<HTMLElement>('.summary-export-status');
    if (status) status.textContent = '正在生成流派卡…';
    const ok = await exportBuildCardPng(this.currentData, this.currentArtwork);
    this.exporting = false;
    button.disabled = false;
    if (status && !this.host.hidden) {
      status.textContent = ok ? '流派卡 PNG 已导出' : '当前环境不支持直接保存图片';
    }
  }

  destroy(): void {
    this.hide();
    this.abort.abort();
  }
}
