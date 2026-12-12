import { isRelic, relicUrl, summaryCollections } from './RelicArt';
import { waveLimit } from '../game/modes';
import { formatNumber, type DamageChannel, type RunSummaryData } from '../game/progression/RunStats';
import type { School } from '../game/upgrades/definitions';

const SCHOOL_PALETTE: Readonly<Record<School, { accent: string; soft: string; glow: string }>> = {
  fire: { accent: '#ffbe82', soft: '#d9884c', glow: 'rgba(232, 128, 56, 0.22)' },
  ice: { accent: '#aae9ff', soft: '#6dbcd8', glow: 'rgba(116, 206, 236, 0.22)' },
  water: {accent:'#84f8e6',soft:'#7bcbe0',glow:'rgba(64,213,206,0.23)'},
  lightning: { accent: '#f4e392', soft: '#b9a6ee', glow: 'rgba(189, 165, 240, 0.22)' },
};

const CHANNEL_COLORS: Readonly<Record<DamageChannel, string>> = {
  basic: '#e8c47a',
  derived: '#e28f6b',
  skill: '#7fd6c2',
  ultimate: '#b99cf2',
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

/** Render a standalone collectible Build Card onto a temporary offscreen canvas. */
export async function renderBuildCardCanvas(
  data: RunSummaryData,
  artwork: { body: string; staff: string } | null,
): Promise<HTMLCanvasElement> {
  const width = 1080;
  const cols = 3;
  const collections = summaryCollections(data);
  const rows = (n: number) => Math.max(1, Math.ceil(n / cols));
  const height = 640 + collections.reduce((h, group) => h + 36 + rows(group.items.length) * 70, 0);
  const icons = new Map<string, HTMLImageElement>();
  await Promise.all(data.upgrades.map(async ({ id }) => {
    if (!isRelic(id)) return;
    const image = await loadImage(relicUrl(id));
    if (image) icons.set(id, image);
  }));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const palette = SCHOOL_PALETTE[data.school];
  const serif = '"Songti SC", "Noto Serif SC", Georgia, serif';
  const sans = 'Inter, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  const mono = 'ui-monospace, "SFMono-Regular", Menlo, monospace';

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#16251f');
  bg.addColorStop(0.55, '#111d19');
  bg.addColorStop(1, '#0c1412');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // School radial glow behind portrait
  const glow = ctx.createRadialGradient(170, 195, 20, 170, 195, 250);
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 520, 440);

  // Outer & inner gilded borders
  drawRoundedRect(ctx, 18, 18, width - 36, height - 36, 18);
  ctx.strokeStyle = 'rgba(196, 172, 118, 0.52)';
  ctx.lineWidth = 2;
  ctx.stroke();

  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 12);
  ctx.strokeStyle = 'rgba(196, 172, 118, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Header strip
  ctx.fillStyle = '#c5b07e';
  ctx.font = `600 16px ${sans}`;
  ctx.fillText(`✧ 失控法师 · ${data.modeName} · ${data.mapName}`, 56, 68);

  const badgeText = data.outcome === 'victory' ? `${waveLimit(data.mode)} 波通关` : '试验中止';
  ctx.font = `600 15px ${sans}`;
  const badgeW = ctx.measureText(badgeText).width + 30;
  let rightX = width - 56;
  drawRoundedRect(ctx, rightX - badgeW, 46, badgeW, 30, 15);
  ctx.fillStyle = data.outcome === 'victory' ? 'rgba(190, 214, 140, 0.18)' : 'rgba(232, 134, 112, 0.16)';
  ctx.fill();
  ctx.strokeStyle = data.outcome === 'victory' ? 'rgba(198, 224, 146, 0.65)' : 'rgba(236, 150, 128, 0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = data.outcome === 'victory' ? '#d7edb0' : '#f4b5a4';
  ctx.fillText(badgeText, rightX - badgeW + 15, 66);
  rightX -= badgeW + 12;

  if (data.isNewRecord) {
    const recText = '★ 新纪录';
    const recW = ctx.measureText(recText).width + 28;
    drawRoundedRect(ctx, rightX - recW, 46, recW, 30, 15);
    ctx.fillStyle = 'rgba(232, 194, 108, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 206, 122, 0.8)';
    ctx.stroke();
    ctx.fillStyle = '#ffe59c';
    ctx.fillText(recText, rightX - recW + 14, 66);
  }

  // Portrait circle + mage artwork
  const cx = 152;
  const cy = 196;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 88, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 22, 18, 0.72)';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.setLineDash([4, 7]);
  ctx.globalAlpha = 0.35;
  ctx.stroke();
  ctx.restore();

  if (artwork) {
    const [bodyImg, staffImg] = await Promise.all([loadImage(artwork.body), loadImage(artwork.staff)]);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 84, 0, Math.PI * 2);
    ctx.clip();
    if (bodyImg) ctx.drawImage(bodyImg, cx - 54, cy - 76, 108, 162);
    if (staffImg) ctx.drawImage(staffImg, cx - 2, cy - 12, 54, 94);
    ctx.restore();
  } else {
    ctx.fillStyle = palette.accent;
    ctx.font = `64px ${serif}`;
    ctx.textAlign = 'center';
    ctx.fillText(data.schoolSymbol, cx, cy + 22);
    ctx.textAlign = 'left';
  }

  // Archetype identity block
  const infoX = 278;
  ctx.fillStyle = palette.accent;
  ctx.font = `600 15px ${sans}`;
  ctx.fillText(`${data.schoolSymbol} ${data.schoolName}流派 · ${data.genderLabel} · ${data.spellName} ${data.spellLevelLabel}`, infoX, 134);

  ctx.fillStyle = '#f2e6c8';
  ctx.font = `700 44px ${serif}`;
  ctx.fillText(data.archetype.title, infoX, 188);

  ctx.fillStyle = '#b9c8b6';
  ctx.font = `17px ${sans}`;
  ctx.fillText(truncateText(ctx, data.archetype.subtitle, width - infoX - 60), infoX, 222);

  // Tags
  let tagX = infoX;
  ctx.font = `500 13px ${sans}`;
  for (const tag of data.archetype.tags) {
    const tw = ctx.measureText(tag).width + 24;
    drawRoundedRect(ctx, tagX, 240, tw, 28, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(198, 178, 128, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#dce6d4';
    ctx.fillText(tag, tagX + 12, 259);
    tagX += tw + 10;
  }

  // Key stats row (4 cards)
  const statY = 304;
  const statW = (width - 112 - 36) / 4;
  const statItems = [
    { label: '活动时长', value: data.durationText, sub: data.recordLabel },
    { label: '完成进度', value: data.waveLabel, sub: `Boss ${data.bossKills} · 精英 ${data.eliteKills}` },
    { label: '总输出伤害', value: formatNumber(data.totalDamage), sub: `秒伤 ${formatNumber(data.dps)} DPS` },
    { label: '总击杀数', value: formatNumber(data.kills), sub: `施法 ${data.basicCasts} · E ${data.skillCasts} · Q ${data.ultimateCasts}` },
  ];

  statItems.forEach((item, idx) => {
    const sx = 56 + idx * (statW + 12);
    drawRoundedRect(ctx, sx, statY, statW, 92, 12);
    ctx.fillStyle = 'rgba(25, 42, 34, 0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 172, 134, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#9db19b';
    ctx.font = `13px ${sans}`;
    ctx.fillText(item.label, sx + 16, statY + 26);

    ctx.fillStyle = '#eff4e7';
    ctx.font = `700 24px ${mono}`;
    ctx.fillText(truncateText(ctx, item.value, statW - 32), sx + 16, statY + 58);

    ctx.fillStyle = '#97ab97';
    ctx.font = `12px ${sans}`;
    ctx.fillText(truncateText(ctx, item.sub, statW - 32), sx + 16, statY + 80);
  });

  // Damage breakdown bar + legend
  const barY = 420;
  ctx.fillStyle = '#d4dfc8';
  ctx.font = `600 15px ${sans}`;
  ctx.fillText('伤害构成', 56, barY);

  const trackX = 56;
  const trackY = barY + 14;
  const trackW = width - 112;
  const trackH = 14;
  drawRoundedRect(ctx, trackX, trackY, trackW, trackH, 7);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();

  if (data.totalDamage > 0) {
    ctx.save();
    drawRoundedRect(ctx, trackX, trackY, trackW, trackH, 7);
    ctx.clip();
    let offsetX = trackX;
    for (const item of data.damageBreakdown) {
      if (item.amount <= 0) continue;
      const segW = Math.max(4, (item.amount / data.totalDamage) * trackW);
      ctx.fillStyle = CHANNEL_COLORS[item.channel];
      ctx.fillRect(offsetX, trackY, segW, trackH);
      offsetX += segW;
    }
    ctx.restore();
  }

  const legendY = trackY + 34;
  const legendW = trackW / 4;
  data.damageBreakdown.forEach((item, idx) => {
    const lx = trackX + idx * legendW;
    ctx.fillStyle = CHANNEL_COLORS[item.channel];
    ctx.fillRect(lx, legendY - 10, 10, 10);
    ctx.fillStyle = '#cfd9c8';
    ctx.font = `13px ${sans}`;
    ctx.fillText(truncateText(ctx, item.label, legendW - 22), lx + 16, legendY);
    ctx.fillStyle = '#9db19d';
    ctx.font = `12px ${mono}`;
    ctx.fillText(`${formatNumber(item.amount)} (${item.share}%)`, lx + 16, legendY + 19);
  });

  // Final compiled attack & survivability strip
  const specY = 508;
  drawRoundedRect(ctx, 56, specY, trackW, 46, 10);
  ctx.fillStyle = 'rgba(20, 34, 28, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(182, 166, 118, 0.25)';
  ctx.stroke();
  ctx.fillStyle = palette.accent;
  ctx.font = `600 13px ${sans}`;
  ctx.fillText('最终构筑', 74, specY + 28);
  ctx.fillStyle = '#dce6d4';
  ctx.font = `13px ${sans}`;
  const metricsInline = data.playerMetrics.map(m => `${m.label} ${m.value}`).join(' · ');
  ctx.fillText(truncateText(ctx, `${data.attackSummary}  |  ${metricsInline}`, trackW - 110), 146, specY + 28);

  const chipW = (trackW - (cols - 1) * 12) / cols;
  let titleY = 588;
  for (const { title, count, items } of collections) {
    ctx.fillStyle = '#d4dfc8';
    ctx.font = `600 15px ${sans}`;
    ctx.fillText(`${title}（${count}）`, 56, titleY);
    const upgStartY = titleY + 14;
    if (!items.length) {
      ctx.fillStyle = '#8fa390';
      ctx.font = `14px ${sans}`;
      ctx.fillText(`尚未获得${title}`, 76, upgStartY + 34);
    }
    items.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const ux = 56 + col * (chipW + 12);
      const uy = upgStartY + row * 70;
      drawRoundedRect(ctx, ux, uy, chipW, 58, 10);
      ctx.fillStyle = item.category === 'ultimate'
        ? 'rgba(54, 43, 24, 0.65)'
        : item.category === 'passive'
          ? 'rgba(30, 44, 34, 0.78)'
          : 'rgba(22, 36, 30, 0.88)';
      ctx.fill();
      ctx.strokeStyle = item.category === 'ultimate'
        ? 'rgba(232, 194, 114, 0.62)'
        : item.category === 'passive'
          ? 'rgba(176, 204, 146, 0.35)'
          : 'rgba(196, 174, 126, 0.36)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = item.category === 'ultimate' ? '#f5d996' : item.category === 'passive' ? '#c5dda8' : palette.accent;
      ctx.font = `24px Georgia, serif`;
      const icon = icons.get(item.id);
      if (icon) ctx.drawImage(icon, ux + 7, uy + 10, 38, 38);
      else ctx.fillText(item.symbol, ux + 16, uy + 37);

      ctx.fillStyle = '#eef2e6';
      ctx.font = `600 15px ${sans}`;
      ctx.fillText(truncateText(ctx, item.name, chipW - 108), ux + 50, uy + 28);

      ctx.fillStyle = '#97ac98';
      ctx.font = `11px ${sans}`;
      ctx.fillText(item.categoryLabel, ux + 50, uy + 46);

      if (item.category === 'trial') return;
      ctx.fillStyle = '#e7d5a2';
      ctx.font = `700 14px ${mono}`;
      ctx.textAlign = 'right';
      ctx.fillText(`×${item.stacks}`, ux + chipW - 14, uy + 35);
      ctx.textAlign = 'left';
    });
    titleY += 36 + rows(items.length) * 70;
  }

  // Footer
  const footerY = height - 42;
  ctx.fillStyle = '#859887';
  ctx.font = `12px ${sans}`;
  ctx.fillText(`承受伤害 ${formatNumber(data.damageTaken)} · 护盾吸收 ${formatNumber(data.shieldAbsorbed)}`, 56, footerY);
  ctx.textAlign = 'right';
  ctx.fillText('UNSTABLE MAGE', width - 56, footerY);
  ctx.textAlign = 'left';

  return canvas;
}

/** Export the rendered Build Card as a PNG file download; returns true if triggered. */
export async function exportBuildCardPng(
  data: RunSummaryData,
  artwork: { body: string; staff: string } | null,
): Promise<boolean> {
  try {
    const canvas = await renderBuildCardCanvas(data, artwork);
    const filename = `unstable-mage-${data.school}-w${data.outcome === 'victory' ? waveLimit(data.mode) : data.waveLabel.match(/\d+/)?.[0] ?? 0}.png`;
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    const link = document.createElement('a');
    link.download = filename;
    if (blob) {
      const url = URL.createObjectURL(blob);
      link.href = url;
      document.body.append(link);
      link.click();
      link.remove();
      queueMicrotask(() => URL.revokeObjectURL(url));
    } else {
      link.href = canvas.toDataURL('image/png');
      document.body.append(link);
      link.click();
      link.remove();
    }
    return true;
  } catch {
    return false;
  }
}
