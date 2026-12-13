#!/usr/bin/env node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = resolve(root, 'assets');
const inkbookDir = resolve(assetsDir, 'inkbook');
mkdirSync(assetsDir, { recursive: true });

const chromeCandidates = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'google-chrome',
  'chromium',
];

function findChrome() {
  for (const bin of chromeCandidates) {
    try {
      execFileSync(bin, ['--version'], { stdio: 'ignore' });
      return bin;
    } catch { /* Try next candidate. */ }
  }
  return null;
}

const chrome = findChrome();
if (!chrome) {
  throw new Error('Headless Chrome/Chromium is required to extract Inkbook frames and render app-icon.png');
}

const atlasMeta = JSON.parse(readFileSync(resolve(inkbookDir, 'inkbook.json'), 'utf8'));
const bodyFrame = atlasMeta.frames['mage-body-fire-female-detail'].frame;
const staffFrame = atlasMeta.frames['mage-staff-detail'].frame;
const atlasPath = resolve(inkbookDir, 'inkbook.png');

// Extract the exact female fire mage body & staff frames from the tracked inkbook atlas.
const workDir = mkdtempSync(join(tmpdir(), 'mage-icon-'));
let bodyUri = '';
let staffUri = '';
try {
  const extractorHtml = join(workDir, 'extract.html');
  writeFileSync(extractorHtml, `<!doctype html><html><body><pre id="out"></pre><script>
const img = new Image();
img.onload = () => {
  const crop = (f) => {
    const c = document.createElement('canvas');
    c.width = f.w; c.height = f.h;
    c.getContext('2d').drawImage(img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
    return c.toDataURL('image/png');
  };
  document.getElementById('out').textContent = JSON.stringify({
    body: crop(${JSON.stringify(bodyFrame)}),
    staff: crop(${JSON.stringify(staffFrame)}),
  });
};
img.src = ${JSON.stringify(`file://${atlasPath}`)};
</script></body></html>`, 'utf8');

  const dom = execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--allow-file-access-from-files',
    '--virtual-time-budget=3000',
    '--dump-dom',
    `file://${extractorHtml}`,
  ], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });

  const match = dom.match(/<pre id="out">(\{[\s\S]*?\})<\/pre>/);
  if (!match) throw new Error('Failed to crop Inkbook frames from inkbook.png');
  const parsed = JSON.parse(match[1]);
  bodyUri = parsed.body;
  staffUri = parsed.staff;
} finally {
  rmSync(workDir, { recursive: true, force: true });
}

// Match launcher proportions (body 192x288, staff at left:86 top:118 size 96x168) scaled up for a bold 1024x1024 icon.
const scale = 3.2;
const bodyX = 200;
const bodyY = 108;
const staffX = bodyX + 86 * scale;
const staffY = bodyY + 118 * scale;

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="bg-core" cx="50%" cy="44%" r="54%">
      <stop offset="0%" stop-color="#351b18"/>
      <stop offset="58%" stop-color="#1e1315"/>
      <stop offset="100%" stop-color="#110c0e"/>
    </radialGradient>
    <radialGradient id="fire-aura" cx="54%" cy="50%" r="48%">
      <stop offset="0%" stop-color="#ffb85c" stop-opacity="0.44"/>
      <stop offset="48%" stop-color="#d6653c" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="#a54b3c" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="staff-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fff8d8" stop-opacity="0.95"/>
      <stop offset="35%" stop-color="#ffba5c" stop-opacity="0.58"/>
      <stop offset="100%" stop-color="#e35a24" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rim-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffe7b8" stop-opacity="0.92"/>
      <stop offset="50%" stop-color="#d49e54" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#8c4e33" stop-opacity="0.82"/>
    </linearGradient>
    <clipPath id="medallion-clip">
      <circle cx="512" cy="512" r="452"/>
    </clipPath>
    <filter id="portrait-shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="#090506" flood-opacity="0.58"/>
    </filter>
  </defs>

  <!-- Rich dark arcane medallion & warm fire aura -->
  <circle cx="512" cy="512" r="452" fill="url(#bg-core)"/>
  <circle cx="512" cy="512" r="452" fill="url(#fire-aura)"/>

  <!-- Arcane seal behind portrait -->
  <g fill="none" stroke="url(#rim-gold)" opacity="0.76">
    <circle cx="512" cy="512" r="414" stroke-width="4.5"/>
    <circle cx="512" cy="512" r="384" stroke-width="3" stroke-dasharray="7 22"/>
    <circle cx="512" cy="512" r="326" stroke-width="2.2" opacity="0.54"/>
    <polygon points="512,158 818,689 206,689" stroke-width="2.4" opacity="0.34"/>
    <polygon points="512,866 206,335 818,335" stroke-width="2.4" opacity="0.28"/>
  </g>

  <!-- Warm drifting embers -->
  <g fill="#ffbe6b" clip-path="url(#medallion-clip)">
    <circle cx="192" cy="316" r="8.5" opacity="0.7"/>
    <circle cx="842" cy="284" r="7" opacity="0.78"/>
    <circle cx="804" cy="414" r="10.5" fill="#ff9642" opacity="0.52"/>
    <circle cx="218" cy="482" r="5.5" opacity="0.62"/>
    <circle cx="754" cy="212" r="5" fill="#ffe8a8" opacity="0.82"/>
    <circle cx="288" cy="204" r="6" fill="#ffe8a8" opacity="0.72"/>
  </g>

  <!-- Inkbook Female Fire Mage clipped cleanly to the medallion -->
  <g clip-path="url(#medallion-clip)" filter="url(#portrait-shadow)">
    <image href="${bodyUri}" x="${bodyX}" y="${bodyY}" width="${(192 * scale).toFixed(1)}" height="${(288 * scale).toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>
    <circle cx="${(staffX + 64 * scale).toFixed(1)}" cy="${(staffY + 24 * scale).toFixed(1)}" r="126" fill="url(#staff-glow)"/>
    <image href="${staffUri}" x="${staffX.toFixed(1)}" y="${staffY.toFixed(1)}" width="${(96 * scale).toFixed(1)}" height="${(168 * scale).toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>
  </g>

  <!-- Crisp outer gold rim -->
  <circle cx="512" cy="512" r="452" fill="none" stroke="url(#rim-gold)" stroke-width="10"/>
  <circle cx="512" cy="512" r="434" fill="none" stroke="#ffdfab" stroke-opacity="0.28" stroke-width="2"/>
</svg>
`;

const svgPath = resolve(assetsDir, 'icon-source.svg');
const pngPath = resolve(assetsDir, 'app-icon.png');
writeFileSync(svgPath, svg, 'utf8');

if (!process.argv.includes('--svg-only')) {
  execFileSync(chrome, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--default-background-color=00000000',
    '--force-device-scale-factor=1',
    '--window-size=1024,1024',
    `--screenshot=${pngPath}`,
    `file://${svgPath}`,
  ], { stdio: 'ignore' });
}

console.log(`Generated ${svgPath}${process.argv.includes('--svg-only') ? '' : ` and ${pngPath}`}`);
