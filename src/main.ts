import { ARENA_MAP_SPECS } from './game/arena/maps';
import { actOf, DECLINE, PATHS, pathAt, trialCard, TRIAL_WAVES } from './game/trial/rules';
import { waveLimit, MODE_NAMES, saveRecord, readRecords } from './game/modes';
import Phaser from 'phaser';
import './style.css';
import { ARENA, PLAYER, type MovementState } from './game/config';
import { MovementInput } from './game/input/MovementInput';
import { ArenaScene } from './game/scenes/ArenaScene';
import { observePerformance } from './game/diagnostics/performance';
import { BuildPanel, spellSummary } from './ui/BuildPanel';
import { SchoolPicker } from './ui/SchoolPicker';
import './ui/trial.css';
import { RunSummaryPanel } from './ui/RunSummaryPanel';
import { summarizeRun } from './game/progression/RunStats';
import { SCHOOL_SKILLS } from './game/spells/SchoolSkill';
import { describeUltimate } from './game/ultimates/definitions';
import { BattleNotice } from './ui/BattleNotice';
import { SCHOOL_INFO, definition } from './game/upgrades/definitions';
import type { BuildSnapshot } from './game/upgrades/BuildStore';
import { setupAppShell, bindBrowserFullscreen } from './platform/shell';
import { GuideOverlay } from './ui/GuideOverlay';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="arena launching" aria-label="魔法试验场操控原型">
    <div id="game" role="application" tabindex="0" aria-label="WASD 移动，方向键施法，Q 释放大招；左下角摇杆可移动"></div>
    <div id="damage-vignette" class="damage-vignette" aria-hidden="true"></div>
    <nav class="arena-tools" aria-label="试验场控制">
      <button id="fullscreen" type="button" class="icon-button" aria-label="进入全屏" hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path class="expand" d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>
          <path class="shrink" d="M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5"/>
        </svg>
      </button>
      <button id="sound" class="icon-button" title="关闭声音" aria-label="关闭声音" aria-pressed="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M11 4 6 8H3v8h3l5 4Z"/>
          <path class="sound-on" d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>
          <path class="sound-off" d="m16 9 6 6m0-6-6 6"/>
        </svg>
      </button>
      <button id="build" class="icon-button" title="查看构筑 (U)" aria-label="查看构筑">✦</button>
      <button id="reset" class="icon-button" title="重新开始" aria-label="重新开始">↺</button>
      <button id="pause" class="pause-button">Ⅱ <span>暂停</span></button>
    </nav>
    <aside class="health-hud" aria-label="角色生命值">
      <div class="health-heading"><span>生命</span><span id="health-value">${PLAYER.health} / ${PLAYER.health}</span></div>
      <div id="health-bar" class="health-track" role="progressbar" aria-label="生命值" aria-valuemin="0" aria-valuemax="${PLAYER.health}" aria-valuenow="${PLAYER.health}"><div id="health-trail" aria-hidden="true"></div><div id="health-fill"></div></div>
      <div id="shield-value" class="shield-value" hidden></div>
      <div class="upgrade-heading"><span id="spell-level">火球 Lv.1</span><span id="wave-remaining">本波剩余 6</span></div>
      <div id="arena-buff" class="arena-buff" hidden><span id="arena-buff-sym" aria-hidden="true"></span><strong id="arena-buff-name"></strong><small id="arena-buff-time"></small><span class="arena-buff-track" aria-hidden="true"><span id="arena-buff-fill"></span></span></div>
    </aside>
    <aside class="wave-status" aria-label="波次与本局时长"><span id="wave-number">第 1 波</span><div class="wave-timer"><span id="wave-prefix">下一波</span> <b id="wave-countdown">30s</b></div><div class="run-timer">本局时长 <time id="run-time">00:00</time></div></aside>
    <aside id="boss-hud" class="boss-hud" aria-label="Boss 生命值" hidden>
      <div class="boss-portrait" aria-hidden="true"><img id="boss-avatar" alt="" width="48" height="48" /></div>
      <div class="boss-hud-body">
        <div class="boss-hud-head">
          <strong id="boss-name"></strong>
          <span id="boss-badge" class="boss-badge" hidden></span>
          <span id="boss-hp-value" class="boss-hp-value"></span>
        </div>
        <div id="boss-bar" class="boss-track" role="progressbar" aria-label="Boss 生命值" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
          <div id="boss-trail" aria-hidden="true"></div>
          <div id="boss-fill"></div>
          <i class="boss-half-mark" aria-hidden="true"></i>
        </div>
      </div>
    </aside>
    <div class="joystick-wrap"><div id="joystick" aria-label="虚拟摇杆：按住并拖动以移动角色"><span class="joystick-cross"></span><div id="joystick-knob"></div></div></div>
    <aside class="minimap" aria-label="竞技场小地图">
      <svg viewBox="0 0 ${ARENA.width} ${ARENA.height}" role="img" aria-label="亮点表示角色位置，红点表示怪物位置">
        <rect class="minimap-boundary" x="${ARENA.inset}" y="${ARENA.inset}" width="${ARENA.width - ARENA.inset * 2}" height="${ARENA.height - ARENA.inset * 2}" rx="36" />
        <circle class="minimap-center" cx="${ARENA.width / 2}" cy="${ARENA.height / 2}" r="180" />
        <g id="minimap-devices" aria-hidden="true"></g>
        <g id="minimap-altar" aria-hidden="true"></g>
        <g id="minimap-enemies" aria-hidden="true"></g>
        <g id="minimap-player" transform="translate(${ARENA.width / 2} ${ARENA.height / 2})">
          <circle class="minimap-player-halo" r="105" />
          <circle class="minimap-player-dot" r="48" />
        </g>
      </svg>
    </aside>
    <button id="skill" class="ultimate-button skill-button" type="button" disabled hidden>
      <span class="ready-aura" aria-hidden="true"><i></i><i></i></span>
      <span class="ultimate-key" aria-hidden="true">E</span><span class="ultimate-content"><strong id="skill-name"></strong><span id="skill-kind" class="skill-kind"></span><small id="skill-charge"></small><span class="ultimate-track" aria-hidden="true"><span id="skill-fill"></span></span></span>
    </button>
    <button id="ultimate" class="ultimate-button" type="button" disabled hidden>
      <span class="ready-aura" aria-hidden="true"><i></i><i></i></span>
      <span class="ultimate-key" aria-hidden="true">Q</span><span class="ultimate-content"><strong id="ultimate-name"></strong><span id="ultimate-kind" class="skill-kind"></span><small id="ultimate-charge">0 / 15 击杀</small><span class="ultimate-track" aria-hidden="true"><span id="ultimate-fill"></span></span></span>
    </button>
    <div id="battle-notice" class="battle-notice" role="status" aria-live="polite" hidden></div>
    <div id="start-countdown" class="start-countdown" role="status" aria-live="polite" hidden><span id="start-countdown-num"></span></div>
    <div id="school-overlay" class="launch-page" role="dialog" aria-modal="true" aria-label="启动页面" hidden></div>
    <div id="guide-overlay" class="guide-overlay" hidden></div>
    <div id="build-overlay" class="build-overlay" role="dialog" aria-modal="true" aria-label="法术构筑与升级" hidden></div>
    <div id="summary-overlay" class="summary-overlay" role="dialog" aria-modal="true" aria-labelledby="summary-title" hidden></div>
    <div id="pause-overlay" class="pause-overlay" role="dialog" aria-modal="true" aria-labelledby="pause-title" hidden>
      <div class="pause-card">
        <h2 id="pause-title">已暂停</h2>
        <p id="death-duration" hidden></p>
        <div id="pause-audio" class="pause-audio" role="group" aria-label="音量设置">
          <label class="volume-row" for="bgm-volume">
            <span>背景音乐</span>
            <input id="bgm-volume" type="range" min="0" max="100" step="1" value="100" aria-label="背景音乐音量" />
            <output id="bgm-volume-value" for="bgm-volume">100%</output>
          </label>
          <label class="volume-row" for="sfx-volume">
            <span>战斗音效</span>
            <input id="sfx-volume" type="range" min="0" max="100" step="1" value="100" aria-label="战斗音效音量" />
            <output id="sfx-volume-value" for="sfx-volume">100%</output>
          </label>
        </div>
        <button id="resume">继续 <span>→</span></button>
        <button id="back-launch" class="back-launch">返回主菜单</button>
      </div>
    </div>
  </main>
`;

const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const arenaEl = document.querySelector<HTMLElement>('.arena')!;
const gameEl = element('game');
const startCountdownEl = element('start-countdown');
const startCountdownNumEl = element('start-countdown-num');
const skillBtn = element<HTMLButtonElement>('skill');
const skillNameEl = element('skill-name');
const skillKindEl = element('skill-kind');
const skillChargeEl = element('skill-charge');
const skillFillEl = element('skill-fill');
const ultimateBtn = element<HTMLButtonElement>('ultimate');
const ultimateNameEl = element('ultimate-name');
const ultimateKindEl = element('ultimate-kind');
const ultimateChargeEl = element('ultimate-charge');
const ultimateFillEl = element('ultimate-fill');
const waveStatusEl = document.querySelector<HTMLElement>('.wave-status')!;
const buildBtn = element<HTMLButtonElement>('build');
const pauseBtn = element<HTMLButtonElement>('pause');
const runTimeEl = element('run-time');
const waveNumberEl = element('wave-number');
const wavePrefixEl = element('wave-prefix');
const waveCountdownEl = element('wave-countdown');
const damageVignetteEl = element('damage-vignette');
const healthHudEl = document.querySelector<HTMLElement>('.health-hud')!;
const healthValueEl = element('health-value');
const healthFillEl = element('health-fill');
const healthTrailEl = element('health-trail');
const healthBarEl = element('health-bar');
const shieldValueEl = element('shield-value');
const bossHudEl = element('boss-hud');
const bossNameEl = element('boss-name');
const bossHpValueEl = element('boss-hp-value');
const bossFillEl = element('boss-fill');
const bossTrailEl = element('boss-trail');
const bossBarEl = element('boss-bar');
const bossBadgeEl = element('boss-badge');
const bossAvatarEl = element<HTMLImageElement>('boss-avatar');
const spellLevelEl = element('spell-level');
const waveRemainingEl = element('wave-remaining');
const pauseOverlayEl = element('pause-overlay');
const pauseTitleEl = element('pause-title');
const deathDurationEl = element('death-duration');
const resumeBtn = element<HTMLButtonElement>('resume');
const buildOverlayEl = element('build-overlay');
const arenaBuffEl = element('arena-buff');
const arenaBuffSymEl = element('arena-buff-sym');
const arenaBuffNameEl = element('arena-buff-name');
const arenaBuffTimeEl = element('arena-buff-time');
const arenaBuffFillEl = element('arena-buff-fill');
const movement = new MovementInput(element('joystick'), element('joystick-knob'));
const listeners = new AbortController();
const listenerOptions = { signal: listeners.signal };
let paused = false;
let dead = false;
let recordKey = '';
let recordRunId = -1;
let runNewRecord = false;
let lastHealth = '';
let inspecting = false;
let latestBuild: BuildSnapshot | null = null;
let lastProgression = '';
let appliedPause = false;
let game: Phaser.Game;
let panel: BuildPanel;
let picker: SchoolPicker;
let summaryPanel: RunSummaryPanel;
let selectingSchool = true;
let lastCombat = '';
let lastUltimate = '';
let lastSkill = '';
let lastCountdown = '';
let ultimateEnergy = 0;
let ultimateCasts = 0;
let skillCasts = 0;
let skillReadyBefore = true;
let ultimateRun = -1;
let lastWave = ''; 
let lastWaveNumber = 0;
let lastWaveSeconds = -1;
let lastRunSeconds = -1;
let lastBoss = '';
let lastBossId = -1;
let lastBossPortrait = '';
let lastHealthVal: number = PLAYER.health;
let lastShieldVal = 0;
let hitFlip = false;
let shieldFlip = false;
let waveFlip = false;
let skillReadyFlip = false;
let ultimateReadyFlip = false;
const minimapPlayer = document.querySelector<SVGGElement>('#minimap-player')!;
const minimapEnemies = document.querySelector<SVGGElement>('#minimap-enemies')!;
const minimapDevices = document.querySelector<SVGGElement>('#minimap-devices')!;
const minimapAltar = document.querySelector<SVGGElement>('#minimap-altar')!;
const minimapEl = document.querySelector<HTMLElement>('.minimap')!;
const enemyMarkers = new Map<number, SVGElement>();
const markerTransforms = new Map<number, string>();
const activeEnemyIds = new Set<number>();
let lastMinimapMap = '';
let lastDeviceState = '';
let lastAltarState = '';
let lastBuffState = '';
let lastBuffId = '';
let lastBuffRunId = -1;
let lastRerolls = 0;
let lastRerollRunId = -1;
let lastWaveCleared = false;
let lastToolsDisabled = false;
let lastLowHealth = false;
let lastMinimapSyncAt = -Infinity;
const notice = new BattleNotice(element('battle-notice'));
let lastEnemyCount = 0;
let minimapPosition = minimapPlayer.getAttribute('transform');
const scene = new ArenaScene(movement, (state: MovementState) => {
  const wasSelecting = selectingSchool;
  selectingSchool = state.selectingSchool;
  picker?.update(selectingSchool);
  const school = state.progression.build.school;
  const countdownKey = `${state.countdown}/${state.paused}/${selectingSchool}/${state.dead}/${state.won}/${school}`;
  if (countdownKey !== lastCountdown) {
    const visible = state.countdown > 0 && !state.paused && !selectingSchool && !state.dead && !state.won;
    startCountdownEl.hidden = !visible;
    startCountdownEl.dataset.school = school;
    if (visible) {
      startCountdownNumEl.textContent = String(state.countdown);
      startCountdownNumEl.classList.toggle('pop-a', state.countdown % 2 === 1);
      startCountdownNumEl.classList.toggle('pop-b', state.countdown % 2 === 0);
    }
    lastCountdown = countdownKey;
  }
  const skillKey = `${school}/${state.skillEnergy}/${Math.ceil(state.skillRemaining/1000)}/${state.paused}/${selectingSchool}/${state.countdown > 0}/${state.waveClearPending}/${state.dead}/${state.won}/${state.progression.choice?.id}`;
  if (skillKey !== lastSkill) {
    const spec = SCHOOL_SKILLS[school], ready = state.skillRemaining === 0;
    skillBtn.hidden = selectingSchool;
    skillBtn.disabled = !ready || state.paused || selectingSchool || state.countdown > 0 || state.waveClearPending || state.dead || state.won || !!state.progression.choice;
    skillBtn.dataset.schoolTone = school;
    skillBtn.classList.toggle('ready', ready);
    skillBtn.title = spec.description;
    skillBtn.setAttribute('aria-label', `${spec.name}，${ready ? '已就绪，按 E 或点击释放' : `充能 ${state.skillEnergy}%`}`);
    skillNameEl.textContent = spec.name;
    skillKindEl.textContent = '➶';
    skillKindEl.title = '指向型';
    skillKindEl.setAttribute('aria-label', skillKindEl.title);
    skillChargeEl.textContent = ready ? '已就绪 · 100%' : `${state.skillEnergy}% · ${Math.ceil(state.skillRemaining/1000)}s`;
    skillFillEl.style.transform = `scaleX(${state.skillEnergy/100})`;
    lastSkill = skillKey;
  }
  const ultimateKey = `${school}/${state.progression.build.revision}/${state.ultimateKills}/${state.ultimateKillsRequired}/${state.paused}/${selectingSchool}/${state.countdown > 0}/${state.waveClearPending}/${state.dead}/${state.won}/${state.progression.choice?.id}`;
  if (ultimateKey !== lastUltimate) {
    const spec = state.progression.effective.ultimate;
    const ready = state.ultimateKills === state.ultimateKillsRequired;
    ultimateBtn.hidden = selectingSchool;
    ultimateBtn.disabled = !ready || state.paused || selectingSchool || state.countdown > 0 || state.waveClearPending || state.dead || state.won || !!state.progression.choice;
    ultimateBtn.dataset.schoolTone = school;
    ultimateBtn.classList.toggle('ready', ready);
    const chargeRule = school === 'fire' ? '普通法术和火墙爆炸击杀可充能，火墙直接击杀不回充' : '普通法术击杀可充能，大招击杀不回充';
    ultimateBtn.title = `${describeUltimate(spec)}。${state.ultimateKillsRequired} 次击杀充满；${chargeRule}；击杀 Boss 立即充满。范围内无目标时不消耗。`;
    ultimateBtn.setAttribute('aria-label', `${spec.name}，${state.ultimateKills} / ${state.ultimateKillsRequired} 击杀${ready ? '，已就绪，按 Q 或点击释放' : ''}`);
    ultimateNameEl.textContent = spec.name;
    ultimateKindEl.textContent = school === 'fire' || school === 'water' ? '➶' : '◎';
    ultimateKindEl.title = school === 'fire' || school === 'water' ? '指向型' : '身边 AOE';
    ultimateKindEl.setAttribute('aria-label', ultimateKindEl.title);
    ultimateChargeEl.textContent = `${state.ultimateKills} / ${state.ultimateKillsRequired} 击杀${ready ? ' · 已就绪' : ''}`;
    ultimateFillEl.style.transform = `scaleX(${state.ultimateEnergy / 100})`;
    lastUltimate = ultimateKey;
  }
  const sameRun = ultimateRun === state.progression.build.runId && !selectingSchool;
  const skillReadyNow = state.skillRemaining === 0;
  if (sameRun) {
    if (state.skillCasts > skillCasts) {
      const odd = state.skillCasts % 2 === 1;
      skillBtn.classList.toggle('cast-a', odd);
      skillBtn.classList.toggle('cast-b', !odd);
    }
    if (skillReadyNow && !skillReadyBefore) {
      skillReadyFlip = !skillReadyFlip;
      skillBtn.classList.toggle('ready-pop-a', skillReadyFlip);
      skillBtn.classList.toggle('ready-pop-b', !skillReadyFlip);
    }
    if (state.ultimateCasts > ultimateCasts) {
      const odd = state.ultimateCasts % 2 === 1;
      ultimateBtn.classList.toggle('cast-a', odd);
      ultimateBtn.classList.toggle('cast-b', !odd);
      notice.show(state.progression.effective.ultimate.name, '释放大招', school);
    } else if (state.ultimateEnergy === 100 && ultimateEnergy < 100) {
      ultimateReadyFlip = !ultimateReadyFlip;
      ultimateBtn.classList.toggle('ready-pop-a', ultimateReadyFlip);
      ultimateBtn.classList.toggle('ready-pop-b', !ultimateReadyFlip);
      notice.show('大招已就绪', state.progression.effective.ultimate.name, school);
    }
  } else {
    skillBtn.classList.remove('cast-a', 'cast-b', 'ready-pop-a', 'ready-pop-b');
    ultimateBtn.classList.remove('cast-a', 'cast-b', 'ready-pop-a', 'ready-pop-b');
  }
  ultimateRun = state.progression.build.runId;
  ultimateEnergy = state.ultimateEnergy; ultimateCasts = state.ultimateCasts;
  skillCasts = state.skillCasts; skillReadyBefore = skillReadyNow;
  if(selectingSchool) notice.clear();
  const prevEnemyCount = lastEnemyCount;
  if(!selectingSchool && lastEnemyCount > 0 && state.enemies === 0 && !state.dead && !state.won && !state.waveClearPending && !state.progression.choice) notice.show('场上已清空', '下一波即将到来');
  lastEnemyCount = state.enemies;
  const clearedNow = !selectingSchool && state.enemies === 0;
  if (clearedNow !== lastWaveCleared) {
    waveStatusEl.classList.toggle('cleared', clearedNow);
    lastWaveCleared = clearedNow;
  }
  const toolsDisabled = selectingSchool || state.dead || state.won;
  if (toolsDisabled !== lastToolsDisabled) {
    buildBtn.disabled = toolsDisabled;
    pauseBtn.disabled = toolsDisabled;
    lastToolsDisabled = toolsDisabled;
  }
  if(wasSelecting !== selectingSchool) queueMicrotask(syncPause);
  const runSeconds = Math.floor(state.elapsedTime / 1000);
  if (runSeconds !== lastRunSeconds) {
    runTimeEl.textContent = `${String(Math.floor(runSeconds / 60)).padStart(2, '0')}:${String(runSeconds % 60).padStart(2, '0')}`;
    lastRunSeconds = runSeconds;
  }
  const seconds = Math.ceil(state.nextWaveIn / 1000);
  if (`${state.mode}/${state.wave}` !== lastWave) {
    waveNumberEl.textContent = state.mode === 'trial'
      ? `第 ${actOf(state.wave)} 幕 · ${state.wave} / ${TRIAL_WAVES} 波`
      : `${MODE_NAMES[state.mode]} · ${state.wave}${state.mode==='race'?` / ${waveLimit(state.mode)}`:''} 波`;
    if (sameRun && state.wave > lastWaveNumber && state.wave > 1) {
      waveFlip = !waveFlip;
      waveStatusEl.classList.toggle('wave-pop-a', waveFlip);
      waveStatusEl.classList.toggle('wave-pop-b', !waveFlip);
    } else if (!sameRun) {
      waveStatusEl.classList.remove('wave-pop-a', 'wave-pop-b');
    }
    lastWaveNumber = state.wave;
    lastWave = `${state.mode}/${state.wave}`;
    if (state.mode === 'trial') {
      const path = pathAt(state.progression.build.route, state.wave);
      const name = path ? PATHS[path].name : state.wave === TRIAL_WAVES ? '终幕 · 双首领' : state.wave % 5 === 0 ? '首领试炼' : '失控试炼';
      wavePrefixEl.hidden = true;
      waveCountdownEl.className = '';
      waveCountdownEl.textContent = name;
      lastWaveSeconds = -1;
    }
  }
  if (state.mode !== 'trial' && seconds !== lastWaveSeconds) {
    wavePrefixEl.hidden = false;
    waveCountdownEl.textContent = state.wave===waveLimit(state.mode) ? '最终波' : `${seconds}s`;
    waveCountdownEl.classList.toggle('soon', seconds <= 5);
    waveCountdownEl.classList.toggle('countdown-a', seconds <= 3 && seconds % 2 === 0);
    waveCountdownEl.classList.toggle('countdown-b', seconds <= 3 && seconds % 2 !== 0);
    lastWaveSeconds = seconds;
  }
  const lowHealthNow = !selectingSchool && !state.dead && !state.won && state.health <= state.maxHealth * 0.3;
  if (lowHealthNow !== lastLowHealth) {
    damageVignetteEl.classList.toggle('low-health', lowHealthNow);
    lastLowHealth = lowHealthNow;
  }
  if (selectingSchool || state.dead || state.won) {
    damageVignetteEl.classList.remove('hit-a', 'hit-b', 'shield-a', 'shield-b');
    healthHudEl.classList.remove('hurt-a', 'hurt-b');
  }
  const healthKey = `${state.health}/${state.maxHealth}/${state.shield}`;
  if (healthKey !== lastHealth) {
    const ratio = state.maxHealth > 0 ? Math.max(0, Math.min(1, state.health / state.maxHealth)) : 0;
    const scale = `scaleX(${ratio})`;
    healthValueEl.textContent = `${Number(state.health.toFixed(1))} / ${state.maxHealth}`;
    healthFillEl.style.transform = scale;
    healthTrailEl.style.transform = scale;
    healthBarEl.setAttribute('aria-valuenow', String(state.health));
    healthBarEl.setAttribute('aria-valuemax', String(state.maxHealth));
    healthBarEl.classList.toggle('low', state.health <= state.maxHealth * 0.3);
    healthBarEl.classList.toggle('has-shield', state.shield > 0);
    shieldValueEl.hidden = state.progression.effective.player.shield === 0;
    shieldValueEl.textContent = `护盾 ${state.shield} / ${state.progression.effective.player.shield}`;
    if (sameRun) {
      if (state.health < lastHealthVal) {
        hitFlip = !hitFlip;
        damageVignetteEl.classList.toggle('hit-a', hitFlip);
        damageVignetteEl.classList.toggle('hit-b', !hitFlip);
        healthHudEl.classList.toggle('hurt-a', hitFlip);
        healthHudEl.classList.toggle('hurt-b', !hitFlip);
      } else if (state.shield < lastShieldVal) {
        shieldFlip = !shieldFlip;
        damageVignetteEl.classList.toggle('shield-a', shieldFlip);
        damageVignetteEl.classList.toggle('shield-b', !shieldFlip);
      }
    }
    lastHealthVal = state.health;
    lastShieldVal = state.shield;
    lastHealth = healthKey;
  }
  const activeBoss = !selectingSchool && !state.dead && !state.won ? state.boss : null;
  const bossKey = activeBoss
    ? `${activeBoss.id}/${activeBoss.kind}/${Math.ceil(activeBoss.current)}/${activeBoss.maximum}/${activeBoss.enraged}/${activeBoss.count}`
    : 'none';
  if (bossKey !== lastBoss) {
    bossHudEl.hidden = !activeBoss;
    if (activeBoss) {
      bossHudEl.dataset.bossKind = activeBoss.kind;
      bossHudEl.classList.toggle('enraged', activeBoss.enraged);
      const currentInt = Math.ceil(activeBoss.current);
      const maxInt = Math.round(activeBoss.maximum);
      bossNameEl.textContent = activeBoss.name;
      bossHpValueEl.textContent = `${currentInt.toLocaleString('en-US')} / ${maxInt.toLocaleString('en-US')}`;
      const bossScale = `scaleX(${activeBoss.ratio})`;
      bossFillEl.style.transform = bossScale;
      if (activeBoss.id !== lastBossId) {
        bossTrailEl.style.transition = 'none';
        bossTrailEl.style.transform = bossScale;
        void bossTrailEl.offsetWidth;
        bossTrailEl.style.transition = '';
        lastBossId = activeBoss.id;
      } else {
        bossTrailEl.style.transform = bossScale;
      }
      bossBarEl.setAttribute('aria-label', `${activeBoss.name}生命值`);
      bossBarEl.setAttribute('aria-valuemax', String(maxInt));
      bossBarEl.setAttribute('aria-valuenow', String(currentInt));
      const badgeText = activeBoss.count > 1 ? `+${activeBoss.count - 1}` : activeBoss.enraged ? '半血狂暴' : '';
      bossBadgeEl.hidden = !badgeText;
      bossBadgeEl.textContent = badgeText;
      const portraitKey = `${activeBoss.kind}:${activeBoss.enraged ? 'enraged' : 'normal'}`;
      if (portraitKey !== lastBossPortrait) {
        const src = scene.bossArtwork()?.[activeBoss.kind]?.[activeBoss.enraged ? 'enraged' : 'normal'] ?? '';
        if (src && bossAvatarEl.src !== src) bossAvatarEl.src = src;
        lastBossPortrait = portraitKey;
      }
    } else {
      lastBossId = -1;
    }
    lastBoss = bossKey;
  }
  const previousChoice = latestBuild?.choice?.id;
  latestBuild = state.progression;
  const progressKey = `${state.progression.build.runId}/${state.progression.build.revision}/${state.waveRemaining}`;
  if (progressKey !== lastProgression) {
    const { build } = state.progression;
    spellLevelEl.textContent = selectingSchool ? '选择流派' : `${SCHOOL_INFO[build.school].spell} Lv.${build.spellLevel}`;
    waveRemainingEl.textContent = state.enemies === 0 && !selectingSchool ? '场上已清空' : `本波剩余 ${state.waveRemaining}`;
    spellLevelEl.title = spellSummary(state.progression.effective);
    lastProgression = progressKey;
  }
  panel?.update(state.progression, inspecting);
  if (previousChoice !== state.progression.choice?.id) queueMicrotask(syncPause);
  if (import.meta.env.DEV) {
    const summary = JSON.stringify({ ultimateEnergy: state.ultimateEnergy, ultimateCasts: state.ultimateCasts, ultimateEffects: state.ultimateEffects, school: state.progression.build.school, selectingSchool, health: state.health, enemies: state.enemies, kills: state.kills, casts: state.casts, dead: state.dead, objects: state.objects, projectiles: state.projectiles, impacts: state.impacts, waveRemaining: state.waveRemaining, wave: state.wave, nextWaveIn: state.nextWaveIn, elapsedTime: state.elapsedTime, runId: state.progression.build.runId, revision: state.progression.build.revision, completedWaves: state.progression.completedWaves, choice: state.progression.choice?.id ?? null });
    if (summary !== lastCombat) { gameEl.dataset.combat = summary; lastCombat = summary; }
  }
  if (state.progression.build.runId !== recordRunId) {
    recordRunId = state.progression.build.runId;
    runNewRecord = false;
  }
  const scoreKey=`${state.progression.build.runId}/${state.mode}/${state.map}/${state.clearedWaves}/${state.won}`;
  if(!selectingSchool && scoreKey!==recordKey) {
    recordKey=scoreKey;
    if(state.mode!=='race' && saveRecord(state.mode,state.progression.build.school,state.clearedWaves,state.map)) runNewRecord = true;
    else if(state.mode==='race' && state.won && saveRecord('race',state.progression.build.school,state.elapsedTime,state.map)) runNewRecord = true;
  }
  if (dead !== (state.dead || state.won)) {
    dead = state.dead || state.won;
    pauseBtn.disabled = dead || selectingSchool;
    if (dead) {
      inspecting = false;
      panel?.update(state.progression, false);
      pauseOverlayEl.hidden = true;
      const summary = summarizeRun({
        mode: state.mode,
        map: state.map,
        won: state.won,
        gender: state.gender,
        build: state.progression.build,
        effective: state.progression.effective,
        stats: state.stats,
        elapsedTime: state.elapsedTime,
        clearedWaves: state.clearedWaves,
        reachedWave: state.wave,
        record: readRecords(state.map)[school],
        isNewRecord: runNewRecord,
      });
      const artwork = scene.schoolArtwork(state.gender)?.[school] ?? null;
      summaryPanel?.show(`${state.progression.build.runId}/${state.won ? 'win' : 'dead'}`, summary, artwork);
    } else {
      summaryPanel?.hide();
      pauseTitleEl.textContent = '已暂停';
      deathDurationEl.hidden = true;
      resumeBtn.innerHTML = '继续 <span>→</span>';
      pauseOverlayEl.hidden = !paused;
    }
    queueMicrotask(syncPause);
  }
  // Sync arena map theme, device markers, active rune altar ring, and temporary buff pill.
  if (state.map !== lastMinimapMap) {
    lastMinimapMap = state.map;
    minimapEl.dataset.map = state.map;
    lastDeviceState = '';
  }
  const devices = state.interactables.devices;
  const deviceKey = devices.map(d => d.level).join('');
  if (deviceKey !== lastDeviceState) {
    lastDeviceState = deviceKey;
    minimapDevices.innerHTML = devices.map(d => {
      const shape = d.glyph === 'pearl' ? 'M-48 0A48 48 0 1 0 48 0A48 48 0 1 0 -48 0'
        : d.glyph === 'moon' ? 'M18 -56A55 55 0 1 0 48 30A51 51 0 0 1 18 -56Z'
        : d.glyph === 'star' ? 'M0 -64L19 -18L60 0L19 18L0 64L-19 18L-60 0L-19 -18Z'
        : d.glyph === 'lever' ? 'M-48 -30H48V30H-48Z' : 'M9 -64L-44 10H-7L-22 62L48 -15H9L27 -64Z';
      return `<path class="minimap-device level-${d.level}" transform="translate(${d.x} ${d.y})" d="${shape}"/>`;
    }).join('');
  }
  const altar = state.interactables.altar;
  const altarStateKey = altar ? `${altar.x},${altar.y},${altar.hex}` : '';
  if (altarStateKey !== lastAltarState) {
    lastAltarState = altarStateKey;
    minimapAltar.innerHTML = altar
      ? `<circle class="minimap-altar-ring" cx="${altar.x}" cy="${altar.y}" r="88" stroke="${altar.hex}" /><circle class="minimap-altar-core" cx="${altar.x}" cy="${altar.y}" r="30" fill="${altar.hex}" />`
      : '';
  }
  const buff = state.interactables.buff;
  if (state.progression.build.runId !== lastBuffRunId || selectingSchool) {
    lastBuffRunId = state.progression.build.runId;
    lastBuffId = buff?.id ?? '';
  } else if (buff && buff.id !== lastBuffId) {
    lastBuffId = buff.id;
    notice.show(buff.name, '符文祭坛', buff.id === 'overcharge' ? 'fire' : buff.id === 'aegis' ? 'ice' : 'lightning');
  } else if (!buff) {
    lastBuffId = '';
  }
  const buffSec = buff ? Math.ceil(buff.remainingMs / 1000) : 0;
  const buffKey = buff && !selectingSchool ? `${buff.id}/${buffSec}/${Math.round((buff.remainingMs / buff.durationMs) * 20)}` : '';
  if (buffKey !== lastBuffState) {
    lastBuffState = buffKey;
    if (buff && !selectingSchool) {
      arenaBuffEl.hidden = false;
      arenaBuffEl.style.setProperty('--buff-color', buff.hex);
      arenaBuffSymEl.textContent = buff.symbol;
      arenaBuffNameEl.textContent = buff.name;
      arenaBuffTimeEl.textContent = `${buffSec}s`;
      arenaBuffFillEl.style.transform = `scaleX(${Math.max(0, Math.min(1, buff.remainingMs / buff.durationMs))})`;
    } else {
      arenaBuffEl.hidden = true;
    }
  }

  if (state.progression.build.runId !== lastRerollRunId || selectingSchool) {
    lastRerollRunId = state.progression.build.runId;
    lastRerolls = state.progression.rerolls;
  } else if (state.progression.rerolls > lastRerolls) {
    notice.show('精英击败', `获得选卡刷新 (${state.progression.rerolls})`, school);
    lastRerolls = state.progression.rerolls;
  } else {
    lastRerolls = state.progression.rerolls;
  }

  // Throttle minimap SVG updates so rapid basic-attack publishes don't churn 72 SVG nodes.
  const now = performance.now();
  const forceMinimap = selectingSchool !== wasSelecting || state.enemies !== prevEnemyCount || state.enemies === 0 || state.dead || state.won || state.paused;
  if (!forceMinimap && now - lastMinimapSyncAt < 75) return;
  lastMinimapSyncAt = now;

  // Reuse the scene's throttled HUD updates; only move the marker when needed.
  const x = Math.round(Math.max(0, Math.min(ARENA.width, state.x)) / 10) * 10;
  const y = Math.round(Math.max(0, Math.min(ARENA.height, state.y)) / 10) * 10;
  const position = `translate(${x} ${y})`;
  if (position !== minimapPosition) {
    minimapPlayer.setAttribute('transform', position);
    minimapPosition = position;
  }
  // Reuse markers by enemy ID and cached transforms; avoid per-publish Set allocs and DOM reads.
  activeEnemyIds.clear();
  for (let i = 0; i < state.enemyPositions.length; i++) {
    const enemy = state.enemyPositions[i];
    activeEnemyIds.add(enemy.id);
    let marker = enemyMarkers.get(enemy.id);
    if (!marker) {
      marker = document.createElementNS('http://www.w3.org/2000/svg', enemy.boss || enemy.elite ? 'path' : 'circle');
      marker.setAttribute('class', enemy.boss ? 'minimap-boss-skull' : enemy.elite ? 'minimap-elite-diamond' : 'minimap-enemy-dot');
      if (enemy.boss) {
        marker.setAttribute('fill-rule', 'evenodd');
        marker.setAttribute('d', 'M-66 0C-80-88 80-88 66 0L48 24V60H28V42H10V60H-10V42H-28V60H-48V24Z M-48-24V0H-18V-24Z M18-24V0H48V-24Z M0 2L-12 24H12Z');
      } else if (enemy.elite) {
        marker.setAttribute('d', 'M0 -54L46 0L0 54L-46 0Z');
      } else marker.setAttribute('r', '30');
      enemyMarkers.set(enemy.id, marker);
      minimapEnemies.append(marker);
    }
    const enemyPosition = `translate(${Math.round(enemy.x / 10) * 10} ${Math.round(enemy.y / 10) * 10})`;
    if (markerTransforms.get(enemy.id) !== enemyPosition) {
      marker.setAttribute('transform', enemyPosition);
      markerTransforms.set(enemy.id, enemyPosition);
    }
  }
  for (const [id, marker] of enemyMarkers) {
    if (!activeEnemyIds.has(id)) {
      marker.remove();
      enemyMarkers.delete(id);
      markerTransforms.delete(id);
    }
  }
});

panel = new BuildPanel(element('build-overlay'), (batch, id) => {
  const incoming = latestBuild?.choice?.incoming;
  if (scene.chooseUpgrade(batch, id)) {
    if (latestBuild?.choice?.incoming) {
      syncPause();
      return;
    }
    const card = trialCard(id === DECLINE ? id : incoming ?? id);
    const label = card && 'prize' in card ? '已选择路线' : id === DECLINE ? '已拒绝契约' : '强化完成';
    notice.show(label, card?.name ?? definition(id)!.name, latestBuild!.build.school);
    syncPause();
  }
}, inspectBuild, batch => scene.rerollUpgrade(batch));

picker = new SchoolPicker(
  element('school-overlay'),
  (school,mode,gender,map) => { if(scene.chooseSchool(school,mode,gender,map)) { paused = false; inspecting = false; notice.show(`${ARENA_MAP_SPECS[map].name}`, `${SCHOOL_INFO[school].name} · ${SCHOOL_INFO[school].spell}`, school); syncPause(); } },
  gender => scene.schoolArtwork(gender),
  (school, reaction) => {
    scene.audio?.unlock();
    if (reaction === 'cast') scene.audio?.cast(school);
    else if (reaction === 'overcharge') scene.audio?.play(`${school}_skill`, { combat: false, priority: 2, volume: 0.72 });
    else if (reaction === 'float') scene.audio?.play('skill_ready', { combat: false, priority: 2, volume: 0.65 });
    else scene.audio?.play('ui_select', { combat: false, priority: 2, volume: 0.65 });
  },
);
summaryPanel = new RunSummaryPanel(element('summary-overlay'), {
  onReplaySame: replaySame,
  onBackLaunch: restart,
});
const guideOverlay = new GuideOverlay(element('guide-overlay'), {
  onUnlockAudio: () => scene.audio?.unlock(),
  onVisibilityChange: (open) => {
    element('school-overlay').classList.toggle('preview-sleep', open || document.hidden);
  },
});
element('school-overlay').addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('.launch-guides a[href]') : null;
  const href = link?.getAttribute('href');
  if (!href) return;
  event.preventDefault();
  scene.audio?.unlock();
  guideOverlay.open(href, link?.textContent?.trim() || '图鉴');
}, listenerOptions);

game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  audio: { noAudio: true }, // The bounded SFX mixer owns the Web Audio context.
  disablePreFX: true,
  disablePostFX: true,
  backgroundColor: '#17251f',
  antialias: true,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  scene: [scene],
  render: { roundPixels: true },
  callbacks: {
    postBoot: (instance) => {
      instance.canvas.setAttribute('aria-label', '魔法试验场');
      queueMicrotask(() => {
        syncPause();
        syncSoundButton();
        if (import.meta.env.DEV) instance.canvas.dataset.loopRunning = String(instance.loop.running);
      });
    },
  },
});
if (import.meta.env.DEV) observePerformance(game, 'cached-textures');

function syncVolumeControl(inputId: string, outputId: string, volume: number): void {
  const percent = Math.round(volume * 100);
  const input = element<HTMLInputElement>(inputId);
  input.value = String(percent);
  input.style.setProperty('--vol', `${percent}%`);
  element(outputId).textContent = `${percent}%`;
}

function syncSoundButton(): void {
  const muted = scene.audio?.isMuted ?? false;
  element('sound').setAttribute('aria-pressed', String(muted));
  element('sound').setAttribute('aria-label', muted ? '开启声音' : '关闭声音');
  element('sound').title = muted ? '开启声音' : '关闭声音';
  element('pause-audio').classList.toggle('is-muted', muted);
  syncVolumeControl('bgm-volume', 'bgm-volume-value', scene.audio?.bgmVolume ?? 1);
  syncVolumeControl('sfx-volume', 'sfx-volume-value', scene.audio?.sfxVolume ?? 1);
}

function syncViewportSize(): void {
  if (!game) return;
  const host = element('game');
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (width <= 0 || height <= 0) return;
  if (width !== game.scale.width || height !== game.scale.height || width !== game.canvas?.width || height !== game.canvas?.height) {
    game.scale.setParentSize(width, height);
  }
}

function syncPause(): void {
  if (!game) return;
  const choosing = !!latestBuild?.choice;
  const next = dead || selectingSchool || paused || inspecting || choosing;
  arenaEl.classList.toggle('combat-paused', next);
  if (next !== appliedPause) {
    appliedPause = next;
    scene.setPaused(next);
    if (next) { game.pause(); game.loop.sleep(); }
    else { syncViewportSize(); game.resume(); game.loop.wake(); }
  }
  if (import.meta.env.DEV && game.canvas) game.canvas.dataset.loopRunning = String(game.loop.running);
  pauseOverlayEl.hidden = dead || !paused || selectingSchool || inspecting || choosing;
  pauseBtn.innerHTML = paused ? '▶ <span>继续</span>' : 'Ⅱ <span>暂停</span>';
  pauseBtn.setAttribute('aria-pressed', String(paused));
  if (dead) buildOverlayEl.hidden = true;
  else summaryPanel?.hide();
  if (!next) gameEl.focus({ preventScroll: true });
}
function setPaused(next: boolean): void {
  if (dead) return;
  paused = next;
  syncPause();
  if (next && !inspecting && !latestBuild?.choice) element('resume').focus({ preventScroll: true });
}
function inspectBuild(): void {
  if (dead || selectingSchool || !latestBuild) return;
  inspecting = !inspecting;
  syncPause();
  panel.update(latestBuild, inspecting);
  if (!inspecting && paused && !latestBuild.choice) element('resume').focus({ preventScroll: true });
}
element('skill').addEventListener('click', () => { if(scene.castSkill()) syncPause(); }, listenerOptions);
element('ultimate').addEventListener('click', () => { if(scene.castUltimate()) syncPause(); }, listenerOptions);
element('build').addEventListener('click', inspectBuild, listenerOptions);
element('pause').addEventListener('click', () => setPaused(!paused), listenerOptions);
function restart(): void {
  inspecting = paused = false;
  scene.resetPosition();
  syncPause();
}
function replaySame(): void {
  inspecting = paused = false;
  if (scene.restartSame()) {
    const school = latestBuild?.build.school ?? 'fire';
    notice.show(`${SCHOOL_INFO[school].name}流派`, `${SCHOOL_INFO[school].spell}已就绪`, school);
    syncPause();
  }
}
element('resume').addEventListener('click', () => dead ? restart() : setPaused(false), listenerOptions);
element('reset').addEventListener('click', restart, listenerOptions);
bindBrowserFullscreen(element<HTMLButtonElement>('fullscreen'), listeners.signal);
element('sound').addEventListener('click', () => { scene.audio?.toggleMute(); syncSoundButton(); }, listenerOptions);
element<HTMLInputElement>('bgm-volume').addEventListener('input', event => {
  const value = Number((event.currentTarget as HTMLInputElement).value) / 100;
  const applied = scene.audio?.setBgmVolume(value) ?? value;
  syncVolumeControl('bgm-volume', 'bgm-volume-value', applied);
}, listenerOptions);
element<HTMLInputElement>('sfx-volume').addEventListener('input', event => {
  const value = Number((event.currentTarget as HTMLInputElement).value) / 100;
  const applied = scene.audio?.setSfxVolume(value) ?? value;
  syncVolumeControl('sfx-volume', 'sfx-volume-value', applied);
}, listenerOptions);
element<HTMLInputElement>('sfx-volume').addEventListener('change', () => {
  scene.audio?.play('ui_select', { combat: false, volume: 0.35, priority: 2, gap: 0.08 });
}, listenerOptions);
document.addEventListener('click', event => {
  const target = event.target instanceof Element ? event.target.closest('button') : null;
  if (target && !target.disabled && target.id !== 'sound' && target.id !== 'skill' && target.id !== 'ultimate' && !target.closest('[data-upgrade]')) scene.audio?.play('ui_select', {combat:false, volume:0.3, priority:2, gap:0.1});
}, listenerOptions);
element('back-launch').addEventListener('click', restart, listenerOptions);
window.addEventListener('keydown', (event) => {
  if (selectingSchool) return;
  if (!['Escape', 'Space', 'KeyU'].includes(event.code) || event.repeat) return;
  if (event.target instanceof HTMLElement) {
    const isRange = event.target instanceof HTMLInputElement && event.target.type === 'range';
    if ((!isRange && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) || event.target.isContentEditable) return;
    if (isRange && event.code !== 'Escape') return;
    if (event.code === 'Space' && ['BUTTON', 'A'].includes(event.target.tagName)) return;
  }
  event.preventDefault();
  if (event.code === 'KeyU' || (event.code === 'Escape' && inspecting)) inspectBuild();
  else if (!latestBuild?.choice) setPaused(!paused);
}, listenerOptions);
window.addEventListener('blur', () => { if (!selectingSchool && !guideOverlay.isOpen) setPaused(true); }, listenerOptions);
document.addEventListener('visibilitychange', () => { if (document.hidden && !selectingSchool && !guideOverlay.isOpen) setPaused(true); }, listenerOptions);
const resizeObserver = new ResizeObserver(syncViewportSize);
resizeObserver.observe(element('game'));

const disposeShell = setupAppShell({
  onBack: () => {
    if (guideOverlay.isOpen) { guideOverlay.close(); return true; }
    if (inspecting) { inspectBuild(); return true; }
    if (latestBuild?.choice) return true;
    if (dead) { restart(); return true; }
    if (!selectingSchool) { setPaused(!paused); return true; }
    return false;
  },
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    guideOverlay.destroy();
    disposeShell();
    listeners.abort();
    resizeObserver.disconnect();
    movement.destroy();
    panel.destroy();
    picker.destroy();
    summaryPanel.destroy();
    notice.destroy();
    enemyMarkers.clear();
    markerTransforms.clear();
    activeEnemyIds.clear();
    // Phaser defers game destruction until a frame; paused games may be asleep.
    scene.audio?.destroy();
    game.destroy(true);
  });
}

// Arena dimensions are deliberately larger than the viewport.
element('game').dataset.worldSize = `${ARENA.width}x${ARENA.height}`;
