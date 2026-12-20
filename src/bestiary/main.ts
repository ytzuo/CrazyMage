import { guideInk } from '../ui/GuideTheme';
import './style.css';
import Phaser from 'phaser';
import { CATALOG, demoModes, formHullKind, hasSpecialMechanic, type DemoMode, type EntryGroup } from './catalog';
import { enemySpec } from '../game/enemies/roster';
import { ELITE_CONFIG, eliteSpec } from '../game/enemies/eliteRules';
import type { GameMode } from '../game/modes';
import { PreviewScene, type PreviewSelection } from './PreviewScene';
import { setupAppShell } from '../platform/shell';
import { requestCloseEmbeddedGuide, setupGuidePage } from '../platform/guideBridge';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const GROUP_LABELS: Readonly<Record<EntryGroup, string>> = {
  normal: '试验场小怪',
  elite: '地图与通用精英',
  boss: '周期 BOSS',
};

let entryIndex = 0, formIndex = 0, demo: DemoMode = 'attack', move = 'sweep', wave = 1, growth: GameMode = 'race';
let portraits = new Map<string, string>(), lastPhase = '';

const selection = (): PreviewSelection => ({
  entry: CATALOG[entryIndex],
  form: CATALOG[entryIndex].forms[formIndex],
  demo,
  move,
  wave,
  growth,
});

const scene = new PreviewScene($('stage'), images => {
  portraits = images;
  $('loading').remove();
  renderList();
  renderEntry();
}, phase => {
  if (phase !== lastPhase) { $('live-phase').textContent = phase; lastPhase = phase; }
  $('play').textContent = scene.manualPause ? '▶ 继续' : 'Ⅱ 暂停';
  $('play').setAttribute('aria-label', scene.manualPause ? '继续演示' : '暂停演示');
  for (const id of ['hit', 'freeze', 'mechanic-action']) $<HTMLButtonElement>(id).disabled = !scene.hasActor;
  if (import.meta.env.DEV) $('stage').dataset.snapshot = JSON.stringify(scene.diagnostics());
});

scene.selection = selection();
const game = new Phaser.Game({ type: Phaser.AUTO, parent: 'stage', width: 900, height: 420, backgroundColor: guideInk, scene, audio: { noAudio: true }, disablePreFX: true, disablePostFX: true, render: { antialias: true } });

function renderList(): void {
  const query = $<HTMLInputElement>('search').value.trim().toLocaleLowerCase();
  const list = $('enemy-list');
  list.replaceChildren();
  let count = 0;
  let lastGroup: EntryGroup | null = null;
  CATALOG.forEach((entry, i) => {
    const searchable = [entry.name, entry.role, ...entry.forms.flatMap(f => [f.label, f.name, ...f.mechanics, ...f.attack])].join(' ');
    if (query && !searchable.toLocaleLowerCase().includes(query)) return;
    if (entry.group !== lastGroup) {
      lastGroup = entry.group;
      const label = document.createElement('div');
      label.className = 'list-label';
      label.textContent = GROUP_LABELS[entry.group];
      list.append(label);
    }
    const button = document.createElement('button');
    button.className = `enemy-link${entry.group === 'elite' ? ' is-elite' : ''}`;
    button.dataset.kind = entry.kind;
    button.dataset.group = entry.group;
    button.setAttribute('aria-current', String(i === entryIndex));
    const picture = document.createElement('img');
    picture.alt = '';
    picture.src = portraits.get(entry.name + ':' + entry.forms[0].name) ?? '';
    const text = document.createElement('span'), name = document.createElement('strong'), role = document.createElement('small');
    name.textContent = entry.name;
    role.textContent = entry.role;
    text.append(name, role);
    const arrow = document.createElement('span');
    arrow.className = 'chevron';
    arrow.textContent = '›';
    arrow.setAttribute('aria-hidden', 'true');
    button.append(picture, text, arrow);
    button.onclick = () => {
      entryIndex = i;
      formIndex = 0;
      wave = entry.firstWave;
      move = entry.moves?.[0].id ?? '';
      renderList();
      renderEntry();
    };
    list.append(button);
    count++;
  });
  $('empty').hidden = count !== 0;
}

function renderEntry(): void {
  const { entry, form } = selection();
  const modes = demoModes(entry, form), special = hasSpecialMechanic(entry, form), combined = !modes.includes('attack');
  if (!modes.includes(demo)) demo = modes[1] ?? modes[0];
  const chosenMove = entry.moves?.find(m => m.id === move) ?? entry.moves?.[0];
  if (chosenMove) move = chosenMove.id;

  $('entry-number').textContent = `NO. ${String(entryIndex + 1).padStart(2, '0')}`;
  $('entry-role').textContent = entry.role;
  $('enemy-name').textContent = form.name;
  document.title = `${form.name} · 敌人图鉴`;

  const forms = $('forms');
  forms.replaceChildren();
  entry.forms.forEach((f, i) => {
    const button = document.createElement('button');
    button.textContent = f.label;
    if (f.accentHex) button.style.setProperty('--form-accent', f.accentHex);
    button.setAttribute('aria-pressed', String(i === formIndex));
    button.onclick = () => { formIndex = i; renderEntry(); };
    forms.append(button);
  });

  const moveNotes = chosenMove ? [chosenMove.description, ...(form.half && chosenMove.halfDescription ? [chosenMove.halfDescription] : [])] : [];
  const attacks = chosenMove ? moveNotes : special ? form.attack : [...form.attack, ...form.mechanics];
  $('attack-section').hidden = combined;
  $('mechanic-section').hidden = !special;
  document.querySelector('.notes')!.classList.toggle('single-column', combined || !special);
  for (const [id, paragraphs] of [['attack-notes', attacks], ['mechanic-notes', combined ? [...form.attack, ...form.mechanics] : form.mechanics]] as const) {
    $(id).replaceChildren(...paragraphs.map(text => { const p = document.createElement('p'); p.textContent = text; return p; }));
  }

  const hullKind = formHullKind(entry, form);
  const rawSpec = enemySpec(hullKind, wave, growth);
  const spec = form.elite ? eliteSpec(rawSpec) : rawSpec;
  const shieldSuffix = form.elite === 'aegis' ? ` (+${Math.round(spec.health * ELITE_CONFIG.aegisShieldFraction)}盾)` : '';
  $('stat-health').textContent = `${spec.health}${shieldSuffix}`;
  $('stat-damage').textContent = spec.damage ? String(spec.damage) : '支援';
  $('stat-speed').textContent = String(Math.round(spec.speed));
  $('stat-wave').textContent = entry.group === 'boss' ? `第 ${entry.firstWave} 波起随机` : `第 ${entry.firstWave} 波`;
  $('wave-value').textContent = String(wave);
  $<HTMLInputElement>('wave').value = String(wave);

  $('boss-attacks').hidden = !entry.moves;
  $('move-buttons').replaceChildren(...(entry.moves ?? []).map(attack => {
    const button = document.createElement('button');
    button.textContent = attack.label;
    button.dataset.move = attack.id;
    button.setAttribute('aria-pressed', String(demo === 'attack' && move === attack.id));
    button.onclick = () => { move = attack.id; demo = 'attack'; renderEntry(); };
    return button;
  }));

  const canInteractWithBoss = demo === 'attack'
    && ((entry.kind === 'astrolabe' && move === 'prism') || (entry.kind === 'foundry' && move === 'flow'));
  $('mechanic-action').hidden = !form.action || (demo !== 'mechanic' && !canInteractWithBoss);
  $('mechanic-action').textContent = form.action ?? '';
  $('hit').hidden = $('freeze').hidden = demo === 'movement';
  document.querySelectorAll<HTMLButtonElement>('[data-demo]').forEach(button => {
    button.hidden = !modes.includes(button.dataset.demo as DemoMode);
    button.setAttribute('aria-pressed', String(button.dataset.demo === demo));
  });
  scene.configure(selection());
}

$<HTMLInputElement>('search').oninput = renderList;
document.querySelectorAll<HTMLButtonElement>('[data-demo]').forEach(button => {
  button.onclick = () => { demo = button.dataset.demo as DemoMode; renderEntry(); };
});
$('play').onclick = () => { if (scene.manualPause) scene.resume(); else scene.pause(); };
$('replay').onclick = () => { scene.resetEncounter(); scene.redraw(); };
$('hit').onclick = () => scene.hit();
$('freeze').onclick = () => scene.freeze();
$('mechanic-action').onclick = () => scene.mechanicAction();
$<HTMLSelectElement>('speed').onchange = () => { scene.speed = Number($<HTMLSelectElement>('speed').value); };
$<HTMLInputElement>('wave').oninput = () => { wave = Number($<HTMLInputElement>('wave').value); renderEntry(); };
$<HTMLSelectElement>('growth').onchange = () => {
  growth = $<HTMLSelectElement>('growth').value as GameMode;
  $<HTMLInputElement>('wave').max = growth === 'race' ? '20' : '100';
  wave = Math.min(wave, growth === 'race' ? 20 : 100);
  renderEntry();
};
const disposeGuide = setupGuidePage();
const disposeShell = setupAppShell({ onBack: () => { if (!requestCloseEmbeddedGuide()) window.location.href = './index.html'; return true; } });
window.addEventListener('pagehide', event => { if (event.persisted) scene.pause('后台'); else { disposeGuide(); disposeShell(); game.destroy(true); game.loop.wake(); } });
if (import.meta.hot) import.meta.hot.dispose(() => { disposeGuide(); disposeShell(); game.destroy(true); game.loop.wake(); });
renderList();
renderEntry();
if (import.meta.env.DEV) {
  void import('./verification').then(({ installVerification }) => installVerification(scene, $('dev-tools'), () => { renderEntry(); }));
}
