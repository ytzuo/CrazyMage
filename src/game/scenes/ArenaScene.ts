import { preloadInkbook, installInkbook, ensureInkbookArt } from '../../../assets/inkbook/install';
import { prepareBossVfxTextures } from '../art/BossVfxTextures';
import { prepareEliteTextures } from '../art/EliteTextures';
import { prepareFoundryAttackTextures } from '../art/FoundryAttackTextures';
import { ArenaInteractables } from '../arena/ArenaInteractables';
import { arenaFloorKey, arenaParapetHKey, arenaParapetVKey, arenaSigilKey, prepareArenaMapTextures } from '../arena/ArenaTextures';
import { prepareSharedPrimitives, SHARED_PIXEL_KEY } from '../art/SharedPrimitives';
import { exportSpriteDataUrl } from '../art/SpriteAtlas';
import { ARENA_MAP_SPECS, DEFAULT_MAP, isArenaMap, type ArenaMapId } from '../arena/maps';
import { GameAudio, DEVICE_CUE, attachAudio, detachAudio } from '../audio/GameAudio';
import { soundUrls, themeUrl, battleMusicUrl, bossMusicUrl } from '../audio/assets';
import { ELITE_CONFIG, isEliteTrophyWave } from '../enemies/eliteRules';
import { isBoss } from '../enemies/roster';
import { BOSS_PORTRAIT_KEYS, createBossHudSnapshot, type BossHudSnapshot, type BossKind } from '../enemies/bossHud';
import { BOSS_DEFEAT, BossDefeatFinaleCamera } from '../enemies/BossDefeat';
import { BOSS_ENTRANCE, BossEntranceDirector, type EntranceTarget } from '../enemies/BossEntrance';
import { DECLINE, pathAt, trialCooldownRate, TrialProgress } from '../trial/rules';
import { waveLimit, type GameMode } from '../modes';
import Phaser from 'phaser';
import { ARENA, FIREBALL, PLAYER, START_COUNTDOWN_MS, stepStartCountdown, stepWaveClearDelay, waveClearDelayMs, type Direction, type MovementState } from '../config';
import { Player } from '../entities/Player';
import type { MovementInput } from '../input/MovementInput';
import { SpellRunner } from '../spells/SpellRunner';
import { SCHOOLS, isSchool, type School } from '../upgrades/definitions';
import { EnemySystem, type Enemy } from '../enemies/EnemySystem';
import { AimIndicator } from '../ui/AimIndicator';
import { SchoolSkill } from '../spells/SchoolSkill';
import { UltimateSpell } from '../ultimates/UltimateSpell';
import { mageBodyTexture, mageStaffTexture, type SchoolArtwork, type CharacterGender } from '../art/CharacterSpecs';
import { RunStats } from '../progression/RunStats';
import { BuildStore } from '../upgrades/BuildStore';

export type BossArtwork = Readonly<Record<BossKind, Readonly<{ normal: string; enraged: string }>>>;

export class ArenaScene extends Phaser.Scene {
  audio!: GameAudio;
  private previewArt: Partial<Record<CharacterGender, SchoolArtwork>> = {};
  private bossArt: BossArtwork | null = null;
  private player!: Player;
  private spell!: SpellRunner;
  private ultimate!: UltimateSpell;
  private skill!: SchoolSkill;
  private aimIndicator!: AimIndicator;
  private selectingSchool = true;
  private countdownMs = 0;
  private paused = false;
  private won = false;
  private mode: GameMode = 'race';
  private mapId: ArenaMapId = DEFAULT_MAP;
  private gender: CharacterGender = 'male';
  private floorTiles: Phaser.GameObjects.Image[] = [];
  private sigilImage: Phaser.GameObjects.Image | null = null;
  private outerShades: Phaser.GameObjects.Image[] = [];
  private parapetHTiles: Phaser.GameObjects.Image[] = [];
  private parapetVTiles: Phaser.GameObjects.Image[] = [];
  private borderLines: Phaser.GameObjects.Image[] = [];
  private interactables!: ArenaInteractables;
  private hudElapsed = 0;
  private enemies!: EnemySystem;
  private builds = new BuildStore();
  private stats = new RunStats();
  private entrance = new BossEntranceDirector();
  private entranceBossIds: number[] = [];
  private entranceFocus = { x: ARENA.width / 2, y: ARENA.height / 2, zoomFactor: 1 };
  private defeatCamera = new BossDefeatFinaleCamera();
  private defeatCameraUsed = false;
  private defeatFocus = { x: ARENA.width / 2, y: ARENA.height / 2, zoomFactor: 1 };
  private pendingWaveClears: { wave: number; bossDefeated: boolean }[] = [];
  private waveClearDelayMs = 0;
  private foundryWarmedStage = 0;
  private enemyPositions: { id: number; x: number; y: number; boss: boolean; elite: boolean }[] = [];
  private enemyPositionPool: { id: number; x: number; y: number; boss: boolean; elite: boolean }[] = [];

  private trialProgress = new TrialProgress();

  constructor(private movement: MovementInput, private onState: (state: MovementState) => void) {
    super('arena');
  }

  preload(): void { preloadInkbook(this); }

  create(): void {
    installInkbook(this);
    if (!ensureInkbookArt(this)) return;
    this.audio = new GameAudio(soundUrls, themeUrl, battleMusicUrl, bossMusicUrl, { lazySchools: true, deferContext: true });
    this.audio.setHomeMusic(true);
    attachAudio(this, this.audio);
    const disposeAudio = () => {
      detachAudio(this);
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, disposeAudio);
      this.events.off(Phaser.Scenes.Events.DESTROY, disposeAudio);
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, disposeAudio);
    this.events.once(Phaser.Scenes.Events.DESTROY, disposeAudio);
    this.drawArena(this.mapId);
    this.selectingSchool = true;
    this.won = false;
    this.builds.reset();
    this.stats.reset();
    this.player = new Player(this, (healthLost, shieldLost) => {
      this.stats.recordTaken(healthLost, shieldLost);
      if (healthLost > 0) this.addTrialCharge(this.builds.effectiveBuild.trial?.hurtCharge);
      if (healthLost > 0) this.enemies?.effects.shake(110, 0.0032);
    });
    this.spell = new SpellRunner(this, this.builds.effectiveBuild);
    this.spell.reset(this.builds.snapshot.build.runId);
    this.ultimate = new UltimateSpell(this,this.spell.accumulateLightning,this.spell);
    this.skill = new SchoolSkill(this,this.spell.accumulateLightning,this.spell);
    this.interactables = new ArenaInteractables(this, {
      onRefillSkill: () => this.skill?.refill(),
    });
    this.enemies = new EnemySystem(this, (wave, bossDefeated) => {
      const willWin = this.enemies.waves.cleared === waveLimit(this.mode);
      if (this.pendingWaveClears.length > 0) {
        this.pendingWaveClears.push({ wave, bossDefeated });
        if (bossDefeated && this.enemies.bossDefeatActive && this.enemies.lastBossDefeat && !this.defeatCamera.active) {
          this.attachBossDefeatCamera(this.enemies.lastBossDefeat);
        }
      } else if (bossDefeated && this.enemies.bossDefeatActive && this.enemies.lastBossDefeat) {
        this.startBossDefeatFinale(wave, bossDefeated, this.enemies.lastBossDefeat);
      } else if (willWin || this.builds.hasAvailableReward(bossDefeated)) {
        this.startWaveClearDelay(wave, bossDefeated);
      } else {
        this.completeWaveClear(wave, bossDefeated);
      }
    }, (source, boss, elite) => {
      this.stats.recordKill(boss, elite);
      const ready = this.ultimate.charge.ready;
      const trial = this.builds.effectiveBuild.trial;
      if (trial?.killHeal) this.player.health.heal(this.trialProgress.onKill(trial));
      if (boss) this.ultimate.charge.fill();
      else {
        this.ultimate.charge.onKill(source);
        if (trial?.killCut) this.skill.reduceCooldown(trial.killCut);
        if (elite && trial?.eliteCut) this.skill.reduceCooldown(trial.eliteCut);
        if (elite) {
          for (let k = 0; k < ELITE_CONFIG.killExtraUltimateKills; k++) this.ultimate.charge.onKill('spell');
          this.player.health.heal(ELITE_CONFIG.killHeal * (trial?.healing ?? 1));
          this.skill.reduceCooldown(ELITE_CONFIG.killSkillCooldownCut);
          this.builds.grantEliteKill();
        }
      }
      if (!ready && this.ultimate.charge.ready) this.audio.play('skill_ready', { priority: 2, volume: 0.4 });
    }, undefined, (id, x, y, source) => this.spell.enemyDefeated(id, x, y, this.enemies, source), (amount, channel) => this.stats.recordDamage(amount, channel), bosses => this.startBossEntrance(bosses));
    this.enemies.attachInteractables(this.interactables);
    this.player.movementBlockers = this.enemies.playerMovementBlockers;
    this.enemies.reset();
    this.aimIndicator = new AimIndicator(this);
    this.cameras.main.setBounds(0, 0, ARENA.width, ARENA.height);
    this.cameras.main.startFollow(this.player.view, true, 0.12, 0.12);
    this.centerCamera();
    this.scale.on('resize', this.centerCamera, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.centerCamera, this);
      this.entrance.reset();
      this.entranceBossIds.length = 0;
      this.defeatCamera.reset();
      this.defeatCameraUsed = false;
      this.pendingWaveClears.length = 0;
      this.waveClearDelayMs = 0;
      this.spell.reset();
      this.ultimate.reset();
      this.skill.reset();
      this.enemies.attachInteractables(null);
      this.enemies.reset();
      this.interactables?.destroy();
      this.enemyPositions.length = 0;
      this.aimIndicator.destroy();
    });
    this.movement.setEnabled(false);
    this.publish();
  }

  private completeWaveClear(wave: number, bossDefeated: boolean): void {
    this.spell.water?.endSurf();
    if (!this.builds.effectiveBuild.trial?.noWaveHeal) this.player.health.heal(PLAYER.waveHealing);
    if (pathAt(this.enemies.trialRoute, wave) === 'spring') this.player.health.heal(45 * (this.builds.effectiveBuild.trial?.healing ?? 1));
    if (this.enemies.waves.cleared === waveLimit(this.mode)) {
      this.audio.play('victory', { combat: false, priority: 3 });
      this.won = true;
      this.movement.setEnabled(false);
    } else {
      this.audio.play('wave_clear', { combat: false, priority: 3 });
      this.builds.completeWave(wave, bossDefeated, this.mode !== 'trial' && isEliteTrophyWave(wave, this.mode));
    }
    if (bossDefeated && !this.hasLiveBoss()) {
      this.audio.setBossMusic(false, !this.won && !this.builds.pendingChoice && !this.player.health.dead);
    }
  }

  private startWaveClearDelay(wave: number, bossDefeated: boolean): void {
    this.spell.water?.endSurf();
    this.pendingWaveClears.push({ wave, bossDefeated });
    const reducedMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.waveClearDelayMs = waveClearDelayMs(reducedMotion);
    this.movement.setEnabled(false);
    this.aimIndicator?.hide();
  }

  private attachBossDefeatCamera(target: { x: number; y: number }): void {
    const reducedMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const baseZoom = this.baseCameraZoom();
    const focusZoom = baseZoom * (reducedMotion ? 1 : BOSS_DEFEAT.finaleZoom);
    const cam = this.cameras.main;
    const startCenter = this.clampCameraCenter(cam.midPoint.x || this.player.view.x, cam.midPoint.y || this.player.view.y, baseZoom);
    const focusCenter = this.clampCameraCenter(target.x, target.y, focusZoom);
    const returnCenter = this.clampCameraCenter(this.player.view.x, this.player.view.y, baseZoom);
    this.defeatCamera.start(startCenter.x, startCenter.y, focusCenter.x, focusCenter.y, returnCenter.x, returnCenter.y, reducedMotion);
    this.defeatCameraUsed = true;
    this.defeatFocus = { x: startCenter.x, y: startCenter.y, zoomFactor: 1 };
    this.movement.setEnabled(false);
    this.aimIndicator?.hide();
    this.cameras.main.stopFollow();
  }

  private startBossDefeatFinale(wave: number, bossDefeated: boolean, target: { x: number; y: number }): void {
    this.spell.water?.endSurf();
    this.pendingWaveClears.push({ wave, bossDefeated });
    this.attachBossDefeatCamera(target);
  }

  private baseCameraZoom(): number {
    return Math.max(1, this.scale.width / ARENA.width, this.scale.height / ARENA.height);
  }

  private clampCameraCenter(x: number, y: number, zoom: number): { x: number; y: number } {
    const visibleW = this.scale.width / zoom;
    const visibleH = this.scale.height / zoom;
    const cx = visibleW >= ARENA.width ? ARENA.width / 2 : Phaser.Math.Clamp(x, visibleW / 2, ARENA.width - visibleW / 2);
    const cy = visibleH >= ARENA.height ? ARENA.height / 2 : Phaser.Math.Clamp(y, visibleH / 2, ARENA.height - visibleH / 2);
    return { x: cx, y: cy };
  }

  private startBossEntrance(bosses: Enemy[]): boolean {
    if (!bosses.length || !this.player) return false;
    const reducedMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const baseZoom = this.baseCameraZoom();
    const focusZoom = baseZoom * (reducedMotion ? 1 : BOSS_ENTRANCE.focusZoom);
    const cam = this.cameras.main;
    const startCenter = this.clampCameraCenter(cam.midPoint.x || this.player.view.x, cam.midPoint.y || this.player.view.y, baseZoom);
    const returnCenter = this.clampCameraCenter(this.player.view.x, this.player.view.y, baseZoom);
    const targets: EntranceTarget[] = bosses.map(boss => {
      const focus = this.clampCameraCenter(boss.view.x, boss.view.y, focusZoom);
      return {
        id: boss.id,
        kind: boss.spec.kind as BossKind,
        x: boss.view.x,
        y: boss.view.y,
        focusX: focus.x,
        focusY: focus.y,
      };
    });
    if (!this.entrance.start(targets, startCenter.x, startCenter.y, returnCenter.x, returnCenter.y, reducedMotion)) {
      return false;
    }
    this.entranceBossIds = bosses.map(b => b.id);
    this.audio.setBossMusic(true);
    this.entranceFocus = { x: startCenter.x, y: startCenter.y, zoomFactor: 1 };
    this.movement.setEnabled(false);
    this.aimIndicator?.hide();
    this.cameras.main.stopFollow();
    for (let i = 0; i < bosses.length; i++) {
      this.enemies.poseBossEntrance(bosses[i].id, reducedMotion ? 1 : -1, !reducedMotion && i > 0);
    }
    return true;
  }

  private centerCamera(): void {
    if (this.player) {
      const width = this.scale.width;
      const height = this.scale.height;
      if (this.cameras.main.width !== width || this.cameras.main.height !== height) {
        this.cameras.main.setViewport(0, 0, width, height);
      }
      const baseZoom = this.baseCameraZoom();
      if (this.entrance.active) {
        this.cameras.main.setZoom(baseZoom * this.entranceFocus.zoomFactor);
        this.cameras.main.centerOn(this.entranceFocus.x, this.entranceFocus.y);
        return;
      }
      if (this.defeatCameraUsed) {
        this.cameras.main.setZoom(baseZoom * this.defeatFocus.zoomFactor);
        this.cameras.main.centerOn(this.defeatFocus.x, this.defeatFocus.y);
        return;
      }
      // A viewport larger than the world still fills the screen without revealing empty space.
      this.cameras.main.setZoom(baseZoom);
      this.cameras.main.centerOn(this.player.view.x, this.player.view.y);
    }
  }

  private drawArena(mapId: ArenaMapId): void {
    prepareSharedPrimitives(this);
    prepareArenaMapTextures(this, mapId);
    const spec = ARENA_MAP_SPECS[mapId];
    const floorKey = arenaFloorKey(mapId);
    const sigilKey = arenaSigilKey(mapId);
    const parapetHKey = arenaParapetHKey(mapId);
    const parapetVKey = arenaParapetVKey(mapId);
    const centerX = ARENA.width / 2;
    const centerY = ARENA.height / 2;
    const innerW = ARENA.width - ARENA.inset * 2;
    const innerH = ARENA.height - ARENA.inset * 2;

    if (this.floorTiles.length === 0) {
      const tileSpan = ARENA.tile * 5;
      for (let y = 0; y < ARENA.height; y += tileSpan) {
        const cropH = Math.min(tileSpan, ARENA.height - y);
        for (let x = 0; x < ARENA.width; x += tileSpan) {
          const cropW = Math.min(tileSpan, ARENA.width - x);
          const img = this.add.image(x, y, floorKey).setOrigin(0).setDepth(0);
          if (cropW < tileSpan || cropH < tileSpan) img.setCrop(0, 0, cropW, cropH);
          this.floorTiles.push(img);
        }
      }
    } else {
      for (let i = 0; i < this.floorTiles.length; i++) this.floorTiles[i].setTexture(floorKey);
    }

    if (!this.sigilImage) {
      this.sigilImage = this.add.image(centerX, centerY, sigilKey).setDepth(1);
    } else {
      this.sigilImage.setTexture(sigilKey).clearTint().setAlpha(1);
    }

    this.sigilImage.setScale(.84);

    // Arena boundary stone parapet & arcane ward perimeter built from tiled Images (avoids TileSprite offscreen canvases).
    if (this.outerShades.length === 0) {
      const shadeSpecs: [number, number, number, number][] = [
        [0, 0, ARENA.width, ARENA.inset],
        [0, ARENA.height - ARENA.inset, ARENA.width, ARENA.inset],
        [0, ARENA.inset, ARENA.inset, innerH],
        [ARENA.width - ARENA.inset, ARENA.inset, ARENA.inset, innerH],
      ];
      for (const [x, y, w, h] of shadeSpecs) {
        this.outerShades.push(
          this.add.image(x, y, SHARED_PIXEL_KEY).setOrigin(0).setDisplaySize(w, h).setAlpha(0.8).setDepth(2),
        );
      }
      for (const py of [ARENA.inset - 20, ARENA.height - ARENA.inset + 2]) {
        for (let ox = 0; ox < innerW; ox += 320) {
          const cw = Math.min(320, innerW - ox);
          const img = this.add.image(ARENA.inset + ox, py, parapetHKey).setOrigin(0).setDepth(2);
          if (cw < 320) img.setCrop(0, 0, cw, 18);
          this.parapetHTiles.push(img);
        }
      }
      for (const px of [ARENA.inset - 20, ARENA.width - ARENA.inset + 2]) {
        for (let oy = 0; oy < innerH; oy += 320) {
          const ch = Math.min(320, innerH - oy);
          const img = this.add.image(px, ARENA.inset + oy, parapetVKey).setOrigin(0).setDepth(2);
          if (ch < 320) img.setCrop(0, 0, 18, ch);
          this.parapetVTiles.push(img);
        }
      }
      const borderSpecs: [number, number, number, number, number, number][] = [
        [ARENA.inset, ARENA.inset, innerW, 3, 0.56, 0],
        [ARENA.inset, ARENA.height - ARENA.inset - 3, innerW, 3, 0.56, 0],
        [ARENA.inset, ARENA.inset, 3, innerH, 0.56, 0],
        [ARENA.width - ARENA.inset - 3, ARENA.inset, 3, innerH, 0.56, 0],
        [ARENA.inset + 6, ARENA.inset + 6, innerW - 12, 1, 0.26, 1],
        [ARENA.inset + 6, ARENA.height - ARENA.inset - 7, innerW - 12, 1, 0.26, 1],
        [ARENA.inset + 6, ARENA.inset + 6, 1, innerH - 12, 0.26, 1],
        [ARENA.width - ARENA.inset - 7, ARENA.inset + 6, 1, innerH - 12, 0.26, 1],
      ];
      for (const [x, y, w, h, alpha] of borderSpecs) {
        this.borderLines.push(
          this.add.image(x, y, SHARED_PIXEL_KEY).setOrigin(0).setDisplaySize(w, h).setAlpha(alpha).setDepth(2),
        );
      }
    } else {
      for (let i = 0; i < this.parapetHTiles.length; i++) this.parapetHTiles[i].setTexture(parapetHKey);
      for (let i = 0; i < this.parapetVTiles.length; i++) this.parapetVTiles[i].setTexture(parapetVKey);
    }
    for (const shade of this.outerShades) shade.setTint(spec.outerShadeColor);
    for (let i = 0; i < this.borderLines.length; i++) {
      this.borderLines[i].setTint(i < 4 ? spec.borderColor : spec.innerBorderColor);
    }
    this.cameras?.main?.setBackgroundColor(spec.bgHex);
  }

  update(_time: number, delta: number): void {
    if (!this.player || this.paused || this.selectingSchool || this.won || this.builds.pendingChoice || this.player.health.dead) return;
    // Prevent a long suspended frame from teleporting the player on resume.
    const step = Math.min(delta, 50);
    if (this.countdownMs > 0) {
      // Spread Boss/Elite attack VFX and boss-defeat audio warmup across countdown frames so title boot stays fast and Boss spawns never hitch.
      if (this.foundryWarmedStage === 0) {
        this.foundryWarmedStage = 1;
        prepareEliteTextures(this);
        prepareBossVfxTextures(this);
        void this.audio.loadCues(['fire_ultimate', 'lightning_discharge', 'ice_shatter']);
      } else if (this.foundryWarmedStage === 1) {
        this.foundryWarmedStage = 2;
        prepareFoundryAttackTextures(this);
      }
      const tick = stepStartCountdown(this.countdownMs, step);
      this.countdownMs = tick.remainingMs;
      this.enemies.effects.update(step);
      if (tick.changed) {
        if (tick.afterSeconds > 0) {
          this.audio.play('ui_select', { combat: false, volume: 0.25, priority: 2, gap: 0.05 });
        } else {
          this.movement.setEnabled(!this.paused && !this.selectingSchool && !this.player.health.dead && !this.won);
          this.audio.play('skill_ready', { combat: false, volume: 0.35, priority: 2, gap: 0.05 });
        }
        this.publish();
      }
      return;
    }
    if (this.entrance.active) {
      this.enemies.effects.update(step);
      this.enemies.defeats.update(step);
      const frame = this.entrance.step(step);
      if (frame) {
        for (const boss of frame.bosses) {
          this.enemies.poseBossEntrance(boss.id, boss.progress, boss.waiting);
        }
        for (const peak of frame.peakEvents) {
          const color = peak.kind === 'weaver' ? 0xeb7aff : peak.kind === 'astrolabe' ? 0x53f0c0 : 0xff7b4d;
          const radius = this.enemies.find(peak.id)?.spec.radius ?? 44;
          this.enemies.effects.bossEnrage(peak.x, peak.y, color, radius);
          this.enemies.effects.shake(150, 0.004);
          this.audio.play('boss_arrival', { priority: 3, volume: 0.6, gap: 0.2 });
        }
        const baseZoom = this.baseCameraZoom();
        this.entranceFocus.x = frame.cameraX;
        this.entranceFocus.y = frame.cameraY;
        this.entranceFocus.zoomFactor = frame.zoomFactor;
        this.cameras.main.setZoom(baseZoom * frame.zoomFactor);
        this.cameras.main.centerOn(frame.cameraX, frame.cameraY);
        if (frame.completed) {
          for (const id of this.entranceBossIds) this.enemies.finishBossEntrance(id);
          this.entranceBossIds.length = 0;
          this.cameras.main.setZoom(baseZoom);
          this.cameras.main.startFollow(this.player.view, true, 0.12, 0.12);
          this.movement.setEnabled(!this.paused && !this.selectingSchool && this.countdownMs === 0 && !this.player.health.dead && !this.won && !this.builds.pendingChoice);
          this.publish();
        }
      }
      return;
    }
    if (this.pendingWaveClears.length > 0) {
      this.enemies.effects.update(step);
      this.enemies.defeats.update(step);
      this.spell.updateVisuals(step);
      this.skill.updateVisuals(step, true);
      this.ultimate.updateVisuals(step);
      if (this.waveClearDelayMs > 0) {
        this.waveClearDelayMs = stepWaveClearDelay(this.waveClearDelayMs, step);
      }
      const baseZoom = this.baseCameraZoom();
      const frame = this.defeatCamera.step(step);
      if (frame) {
        this.defeatFocus.x = frame.cameraX;
        this.defeatFocus.y = frame.cameraY;
        this.defeatFocus.zoomFactor = frame.zoomFactor;
        this.cameras.main.setZoom(baseZoom * frame.zoomFactor);
        this.cameras.main.centerOn(frame.cameraX, frame.cameraY);
      }
      if (this.waveClearDelayMs <= 0 && !this.defeatCamera.active && !this.enemies.bossDefeatActive) {
        const clears = this.pendingWaveClears.splice(0);
        if (this.defeatCameraUsed) {
          this.defeatCameraUsed = false;
          this.cameras.main.setZoom(baseZoom);
          this.cameras.main.startFollow(this.player.view, true, 0.12, 0.12);
        }
        for (const clear of clears) {
          this.completeWaveClear(clear.wave, clear.bossDefeated);
          if (this.won) break;
        }
        this.movement.setEnabled(!this.paused && !this.selectingSchool && this.countdownMs === 0 && !this.entrance.active && !this.player.health.dead && !this.won && !this.builds.pendingChoice);
        this.publish();
      }
      return;
    }
    const attack = this.movement.readAttack() ?? this.touchAim();
    const frostSlow = this.enemies.elites.playerSlowFactor(this.player.view.x, this.player.view.y, this.interactables.isOnStarflow);
    const movement=this.movement.read();
    this.interactables.healing=this.builds.effectiveBuild.trial?.healing??1;
    const surfing = !!this.spell.water?.surfing;
    this.player.speed = this.builds.effectiveBuild.player.speed * this.interactables.flowAt(this.player.view,movement) * this.interactables.speedMultiplier * frostSlow * (this.spell.water?.speed(this.player.view) ?? 1);
    this.player.update(surfing ? { x: 0, y: 0 } : movement, step, attack);
    this.enemies.playerDamageScale = this.interactables.damageMultiplier;
    let cooldownRate = this.interactables.cooldownRate;
    const trial = this.builds.effectiveBuild.trial;
    if (trial) {
      cooldownRate = trialCooldownRate(trial, this.player.moving, cooldownRate);
      this.enemies.playerDamageScale *= this.trialProgress.damageScale(trial, step, this.player.moving, this.player.health);
    }
    const basicAim = attack ?? this.player.aimDirection;
    this.aimIndicator.update(this.player.view.x, this.player.view.y, this.builds.snapshot.build.school,
      basicAim);
    this.skill.update(step, cooldownRate);
    if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) { this.movement.setEnabled(false); this.publish(); return; }
    this.ultimate.update(step,{x:this.player.view.x,y:this.player.view.y});
    if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) { this.movement.setEnabled(false); this.publish(); return; }
    if (this.movement.consumeUltimate()) {
      this.castUltimate();
      if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) return;
    }
    if (this.movement.consumeSkill()) {
      this.castSkill();
      if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) return;
    }
    this.spell.update(step, this.enemies, {x:this.player.view.x,y:this.player.view.y-12}, cooldownRate, this.player);
    if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) { this.movement.setEnabled(false); this.publish(); return; }
    let activeBossKind: BossKind | null = null;
    let activeBossEnraged = false;
    for (let i = 0; i < this.enemies.enemies.length; i++) {
      const e = this.enemies.enemies[i];
      if (!e.health.dead && isBoss(e.spec.kind)) {
        activeBossKind = e.spec.kind as BossKind;
        if (e.health.current <= e.health.maximum / 2) activeBossEnraged = true;
        break;
      }
    }
    this.audio.setBossMusic(activeBossKind !== null);
    this.interactables.update(step, this.player, this.enemies, this.enemies.waveClock.wave, this.sigilImage, activeBossKind, activeBossEnraged);
    if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) { this.movement.setEnabled(false); this.publish(); return; }
    if (this.player.health.dead) { this.movement.setEnabled(false); this.publish(); return; }
    this.enemies.update(step, this.player);
    if (this.entrance.active || this.pendingWaveClears.length > 0) { this.publish(); return; }
    if(this.won || this.builds.pendingChoice) {this.movement.setEnabled(false);this.publish();return;}
    if (!this.won && !this.player.health.dead) {
      if (attack && !this.spell.water?.surfing && this.spell.cast(this.player.view.x, this.player.view.y, attack, this.enemies)) {
        const school = this.builds.snapshot.build.school;
        this.stats.recordCast('basic');
        if (trial?.basicCut) this.skill.reduceCooldown(trial.basicCut);
        this.audio.cast(school);
        this.player.cast(attack, school, 'basic');
        this.enemies.effects.muzzle(this.player.view.x, this.player.view.y, school, attack);
        this.movement.consumeAttack();
        this.publish();
      }
    } else {
      this.movement.setEnabled(false);
      this.publish();
      return;
    }
    this.hudElapsed += delta;
    if (this.hudElapsed >= 80) {
      this.hudElapsed = 0;
      this.publish();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.audio?.setPaused(paused);
    this.movement.setEnabled(!paused && !this.selectingSchool && this.countdownMs === 0 && !this.entrance.active && this.pendingWaveClears.length === 0 && !this.player?.health.dead && !this.won);
    this.publish();
  }

  resetPosition(): void {
    this.audio?.reset();
    this.movement.reset();
    if (!this.player) return;
    this.entrance.reset();
    this.entranceBossIds.length = 0;
    this.defeatCamera.reset();
    this.defeatCameraUsed = false;
    this.pendingWaveClears.length = 0;
    this.waveClearDelayMs = 0;
    this.selectingSchool = true;
    this.countdownMs = 0;
    this.audio.setHomeMusic(true);
    this.won = false;
    this.builds.reset();
    this.stats.reset();
    this.applyBuild();
    this.player.reset();
    this.spell.reset(this.builds.snapshot.build.runId);
    this.enemies.playerDamageScale = 1;
    this.enemies.reset();
    this.interactables?.reset();
    this.ultimate.reset();
    this.skill.reset();
    this.movement.setEnabled(false);
    this.cameras.main.startFollow(this.player.view, true, 0.12, 0.12);
    this.centerCamera();
    this.publish();
  }

  restartSame(): boolean {
    if (!this.player) return false;
    const school = this.builds.snapshot.build.school;
    const mode = this.mode;
    const gender = this.gender;
    const mapId = this.mapId;
    this.resetPosition();
    return this.chooseSchool(school, mode, gender, mapId);
  }

  chooseSchool(school: School, mode: GameMode = 'race', gender: CharacterGender = 'male', mapId: ArenaMapId = DEFAULT_MAP): boolean {
    if(!this.selectingSchool || !isSchool(school) || !this.player || this.player.health.dead) return false;
    const nextMap = isArenaMap(mapId) ? mapId : DEFAULT_MAP;
    this.mode=mode; this.gender=gender; this.mapId=nextMap; this.won=false;
    this.drawArena(nextMap);
    this.interactables.setMap(nextMap);
    this.trialProgress = new TrialProgress();
    this.builds.reset(school,mode);
    this.stats.reset();
    this.enemies.mode=mode;
    this.enemies.mapId=nextMap;
    this.enemies.playerDamageScale=1;
    this.player.setGender(gender);
    this.applyBuild();
    this.spell.reset(this.builds.snapshot.build.runId);
    this.enemies.reset(this.player);
    this.ultimate.reset(school);
    this.skill.reset(school);
    this.selectingSchool = false;
    this.countdownMs = START_COUNTDOWN_MS;
    this.audio.unlock();
    void this.audio.loadSchool(school);
    void this.audio.loadCues([DEVICE_CUE[nextMap]]);
    this.audio.setBattleMusic(true);
    this.audio.play('ui_select', { combat: false, priority: 2 });
    this.enemies.effects.empower(this.player.view.x, this.player.view.y, school);
    this.movement.setEnabled(false);
    this.publish();
    return true;
  }

  private skillAim(): Direction {
    const school = this.builds.snapshot.build.school;
    const input = this.movement.readAttack();
    const fallback = input ?? this.player.aimDirection;
    if (school === 'ice') return input ?? this.touchAim() ?? fallback;
    if (school === 'water') {
      const move = this.movement.touchDevice ? this.movement.read() : null;
      return input ?? (move && (move.x !== 0 || move.y !== 0) ? move : null) ?? fallback;
    }
    const automatic = this.movement.touchDevice && !input;
    const spec = this.builds.effectiveBuild.skill;
    const reach = spec.reach + (school === 'fire' ? spec.radius : 0);
    let best = Infinity, result = fallback;
    for (const enemy of this.enemies.enemies) {
      if (enemy.spawning > 0 || enemy.burrowed || enemy.health.dead) continue;
      const dx = enemy.view.x - this.player.view.x, dy = enemy.view.y - this.player.view.y;
      const distance = Math.hypot(dx,dy);
      if (!distance || distance > reach + enemy.spec.radius) continue;
      const alignment = (dx*fallback.x + dy*fallback.y)/distance;
      if (!automatic && alignment < Math.cos(Math.PI/12)) continue;
      const score = automatic ? distance : (1-alignment)*1000 + distance*0.05;
      if (score < best) { best=score; result={x:dx/distance,y:dy/distance}; }
    }
    return result;
  }

  private addTrialCharge(amount = 0): void {
    for (let i = 0; i < amount; i++) this.ultimate.charge.onKill('spell');
  }

  castSkill(): boolean {
    if (!this.player || this.paused || this.selectingSchool || this.countdownMs > 0 || this.entrance.active || this.pendingWaveClears.length > 0 || this.won || this.player.health.dead || this.builds.pendingChoice) return false;
    const aim = this.skillAim();
    if (!this.skill.cast(this.player.view.x, this.player.view.y, aim, this.enemies, this.player)) return false;
    this.stats.recordCast('skill');
    this.addTrialCharge(this.builds.effectiveBuild.trial?.skillCharge);
    this.player.cast(aim, this.builds.snapshot.build.school, 'skill');
    if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) this.movement.setEnabled(false);
    this.publish();
    return true;
  }

  castUltimate(): boolean {
    if (!this.player || this.paused || this.selectingSchool || this.countdownMs > 0 || this.entrance.active || this.pendingWaveClears.length > 0 || this.won || this.player.health.dead || this.builds.pendingChoice) return false;
    const aim=this.movement.readAttack() ?? this.touchAim() ?? this.player.aimDirection;
    if (!this.ultimate.cast(this.player.view.x, this.player.view.y, this.enemies, aim)) return false;
    this.stats.recordCast('ultimate');
    const trial = this.builds.effectiveBuild.trial;
    if (trial?.ultimateCut) this.skill.reduceCooldown(trial.ultimateCut);
    if (trial?.ultimateHeal) this.player.health.heal(trial.ultimateHeal * trial.healing);
    this.player.cast(aim, this.builds.snapshot.build.school, 'ultimate');
    if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) this.movement.setEnabled(false);
    this.publish();
    return true;
  }

  schoolArtwork(gender: CharacterGender = 'male'): SchoolArtwork | null {
    if (!this.player) return null;
    const cached = this.previewArt[gender];
    if (cached) return cached;
    const art = {} as SchoolArtwork;
    for (const school of SCHOOLS) {
      let entry: { body: string; staff: string } | null = null;
      Object.defineProperty(art, school, {
        enumerable: true,
        get: () => entry ??= {
          body: exportSpriteDataUrl(this, mageBodyTexture(school, gender)),
          staff: exportSpriteDataUrl(this, mageStaffTexture(school)),
        },
      });
    }
    this.previewArt[gender] = art;
    return art;
  }

  bossArtwork(): BossArtwork | null {
    if (!this.enemies) return null;
    if (this.bossArt) return this.bossArt;
    const lazyPair = (normalKey: string, enragedKey: string) => {
      let normal = '', enraged = '';
      return {
        get normal() { return normal ||= exportSpriteDataUrl(scene, normalKey); },
        get enraged() { return enraged ||= exportSpriteDataUrl(scene, enragedKey); },
      };
    };
    const scene = this;
    this.bossArt = {
      boss: lazyPair(BOSS_PORTRAIT_KEYS.boss.normal, BOSS_PORTRAIT_KEYS.boss.enraged),
      weaver: lazyPair(BOSS_PORTRAIT_KEYS.weaver.normal, BOSS_PORTRAIT_KEYS.weaver.enraged),
      astrolabe: lazyPair(BOSS_PORTRAIT_KEYS.astrolabe.normal, BOSS_PORTRAIT_KEYS.astrolabe.enraged),
      foundry: lazyPair(BOSS_PORTRAIT_KEYS.foundry.normal, BOSS_PORTRAIT_KEYS.foundry.enraged),
    };
    return this.bossArt;
  }

  previewUpgrade(id: string) { return this.builds.preview(id); }

  rerollUpgrade(batchId: string): boolean {
    if (!this.paused || this.won || this.player.health.dead) return false;
    if (!this.builds.reroll(batchId)) return false;
    this.audio.play('ui_select', { combat: false, priority: 3, volume: 0.45 });
    this.publish();
    return true;
  }

  chooseUpgrade(batchId: string, id: string): boolean {
    if (!this.paused || this.won || this.player.health.dead) return false;
    const kind = this.builds.pendingChoice?.kind;
    if (!this.builds.choose(batchId, id, this.enemies.waveClock.elapsedTime)) return false;
    this.audio.play('upgrade_accept', { combat: false, priority: 3 });
    if (id === DECLINE) {
      this.skill.restoreHalfCharge();
      this.addTrialCharge(Math.floor(this.ultimate.charge.requiredKills / 2));
    } else if (this.builds.pendingChoice?.incoming) {
      this.publish();
      return true;
    } else if (kind === 'route') {
      this.enemies.trialRoute = this.builds.snapshot.build.route;
    } else {
      this.applyBuild();
    }
    this.enemies.effects.empower(this.player.view.x, this.player.view.y, this.builds.snapshot.build.school);
    this.publish();
    return true;
  }

  private hasLiveBoss(): boolean {
    for (let i = 0; i < this.enemies.enemies.length; i++) {
      const enemy = this.enemies.enemies[i];
      if (!enemy.health.dead && isBoss(enemy.spec.kind)) return true;
    }
    return false;
  }

  private applyBuild(): void {
    const effective = this.builds.effectiveBuild;
    this.player.setSchool(effective.school);
    this.player.speed = effective.player.speed;
    this.player.health.configure(effective.player.maximum, effective.player.shield);
    this.spell.configure(effective);
    this.skill.configure(effective.skill);
    this.ultimate.configure(effective.ultimate);
  }

  private touchAim(): Direction | null {
    if (!this.movement.touchDevice) return null;
    const effective = this.builds.effectiveBuild;
    let closest = effective.school === 'water' ? effective.water.range : effective.school === 'ice' ? (effective.ice.reach ?? 560) : effective.school === 'lightning' ? effective.lightning.range : FIREBALL.speed * FIREBALL.lifetime / 1000;
    let aim: Direction | null = null;
    for (const enemy of this.enemies.enemies) {
      if (enemy.spawning > 0 || enemy.burrowed || enemy.health.dead) continue;
      const x = enemy.view.x - this.player.view.x;
      const y = enemy.view.y - (this.player.view.y - (effective.school === 'fire' ? 12 : 0));
      const distance = Math.hypot(x, y);
      if(effective.school === 'ice' && distance > (effective.ice.reach ?? 560) + enemy.spec.radius) continue;
      if (distance > 0 && distance < closest) { closest = distance; aim = { x: x / distance, y: y / distance }; }
    }
    return aim;
  }

  private publish(): void {
    if (!this.player) return;
    const countdown = Math.ceil(this.countdownMs / 1000);
    const locked = this.paused || this.selectingSchool || countdown > 0 || this.entrance.active || this.pendingWaveClears.length > 0;
    if (locked || this.won || this.builds.pendingChoice || this.player.health.dead) this.aimIndicator?.hide();
    const list = this.enemies.enemies;
    this.enemyPositions.length = list.length;
    let primaryBoss: (typeof list)[number] | null = null;
    let bossCount = 0;
    for (let i = 0; i < list.length; i++) {
      const enemy = list[i];
      const bossFlag = isBoss(enemy.spec.kind);
      const eliteFlag = !bossFlag && !!enemy.elite;
      if (bossFlag && !enemy.health.dead) {
        bossCount++;
        if (!primaryBoss || enemy.id < primaryBoss.id) primaryBoss = enemy;
      }
      let slot = this.enemyPositionPool[i];
      if (!slot) {
        slot = { id: enemy.id, x: enemy.view.x, y: enemy.view.y, boss: bossFlag, elite: eliteFlag };
        this.enemyPositionPool[i] = slot;
      } else {
        slot.id = enemy.id;
        slot.x = enemy.view.x;
        slot.y = enemy.view.y;
        slot.boss = bossFlag;
        slot.elite = eliteFlag;
      }
      this.enemyPositions[i] = slot;
    }
    const boss: BossHudSnapshot | null = primaryBoss
      ? createBossHudSnapshot(primaryBoss.id, primaryBoss.spec.kind as BossKind, primaryBoss.health.current, primaryBoss.health.maximum, bossCount)
      : null;
    const interactables = this.interactables ? this.interactables.snapshot() : { devices: [], altar: null, buff: null, onStarflow: false };
    this.onState({ mode:this.mode, map:this.mapId, gender:this.gender, interactables, won:this.won, waveClearPending:this.pendingWaveClears.length>0, clearedWaves:this.enemies.waves.cleared, countdown, skillEnergy: this.skill.energy, skillRemaining: this.skill.remainingMs, skillCasts: this.skill.casts, ultimateEnergy: this.ultimate.charge.energy, ultimateKills:this.ultimate.charge.kills, ultimateKillsRequired:this.ultimate.charge.requiredKills, ultimateCasts: this.ultimate.casts, ultimateEffects: this.ultimate.effectCount, stats: this.stats.snapshot, selectingSchool: this.selectingSchool, x: this.player.view.x, y: this.player.view.y, moving: this.player.moving && !locked, paused: this.paused, distance: this.player.distance, attacking: !locked && this.movement.readAttack() !== null, casts: this.spell.casts, health: this.player.health.current, maxHealth: this.player.health.maximum, shield: this.player.health.shield, waveRemaining: this.enemies.waves.remaining(this.enemies.waveClock.wave), progression: this.builds.snapshot, dead: this.player.health.dead, enemies: list.length, kills: this.enemies.kills, objects: this.children.list.length, projectiles: this.spell.projectileCount, impacts: this.spell.impactCount+this.enemies.fireFieldCount, boss, enemyPositions: this.enemyPositions, wave: this.enemies.waveClock.wave, nextWaveIn: this.enemies.waveClock.remaining, elapsedTime: this.enemies.waveClock.elapsedTime });
  }
}
