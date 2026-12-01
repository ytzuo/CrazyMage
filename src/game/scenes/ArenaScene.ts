import { GameAudio, attachAudio, detachAudio } from '../audio/GameAudio';
import { soundUrls, themeUrl, battleMusicUrl } from '../audio/assets';
import { isBoss } from '../enemies/roster';
import { BOSS_PORTRAIT_KEYS, createBossHudSnapshot, type BossHudSnapshot, type BossKind } from '../enemies/bossHud';
import { BOSS_DEFEAT, BossDefeatFinaleCamera } from '../enemies/BossDefeat';
import { BOSS_ENTRANCE, BossEntranceDirector, type EntranceTarget } from '../enemies/BossEntrance';
import { RACE_WAVES, type GameMode } from '../modes';
import Phaser from 'phaser';
import { ARENA, FIREBALL, PLAYER, START_COUNTDOWN_MS, stepStartCountdown, type Direction, type MovementState } from '../config';
import { Player } from '../entities/Player';
import type { MovementInput } from '../input/MovementInput';
import { SpellRunner } from '../spells/SpellRunner';
import { SCHOOLS, isSchool, type School } from '../upgrades/definitions';
import { EnemySystem, type Enemy } from '../enemies/EnemySystem';
import { AimIndicator } from '../ui/AimIndicator';
import { SchoolSkill } from '../spells/SchoolSkill';
import { UltimateSpell } from '../ultimates/UltimateSpell';
import { mageBodyTexture, mageStaffTexture, type SchoolArtwork, type CharacterGender } from '../art/CharacterTextures';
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
  private gender: CharacterGender = 'male';
  private hudElapsed = 0;
  private enemies!: EnemySystem;
  private builds = new BuildStore();
  private stats = new RunStats();
  private entrance = new BossEntranceDirector();
  private entranceBossIds: number[] = [];
  private entranceFocus = { x: ARENA.width / 2, y: ARENA.height / 2, zoomFactor: 1 };
  private defeatCamera = new BossDefeatFinaleCamera();
  private defeatFocus = { x: ARENA.width / 2, y: ARENA.height / 2, zoomFactor: 1 };
  private pendingWaveClears: { wave: number; bossDefeated: boolean }[] = [];
  private enemyPositions: { id: number; x: number; y: number; boss: boolean }[] = [];
  private enemyPositionPool: { id: number; x: number; y: number; boss: boolean }[] = [];

  constructor(private movement: MovementInput, private onState: (state: MovementState) => void) {
    super('arena');
  }

  create(): void {
    this.audio = new GameAudio(soundUrls, themeUrl, battleMusicUrl);
    this.audio.setHomeMusic(true);
    attachAudio(this, this.audio);
    const disposeAudio = () => {
      detachAudio(this);
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, disposeAudio);
      this.events.off(Phaser.Scenes.Events.DESTROY, disposeAudio);
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, disposeAudio);
    this.events.once(Phaser.Scenes.Events.DESTROY, disposeAudio);
    this.drawArena();
    this.selectingSchool = true;
    this.won = false;
    this.builds.reset();
    this.stats.reset();
    this.player = new Player(this, (healthLost, shieldLost) => {
      this.stats.recordTaken(healthLost, shieldLost);
      if (healthLost > 0) this.enemies?.effects.shake(110, 0.0032);
    });
    this.spell = new SpellRunner(this, this.builds.effectiveBuild);
    this.spell.reset(this.builds.snapshot.build.runId);
    this.ultimate = new UltimateSpell(this,this.spell.accumulateLightning);
    this.skill = new SchoolSkill(this,this.spell.accumulateLightning);
    this.enemies = new EnemySystem(this, (wave, bossDefeated) => {
      if (this.pendingWaveClears.length > 0) {
        this.pendingWaveClears.push({ wave, bossDefeated });
      } else if (bossDefeated && this.enemies.bossDefeatActive && this.enemies.lastBossDefeat) {
        this.startBossDefeatFinale(wave, bossDefeated, this.enemies.lastBossDefeat);
      } else {
        this.completeWaveClear(wave, bossDefeated);
      }
    }, (source, boss) => {
      this.stats.recordKill(boss);
      const ready = this.ultimate.charge.ready;
      if (boss) this.ultimate.charge.fill();
      else this.ultimate.charge.onKill(source);
      if (!ready && this.ultimate.charge.ready) this.audio.play('skill_ready', { priority: 2, volume: 0.4 });
    }, undefined, (id, x, y, source) => this.spell.enemyDefeated(id, x, y, this.enemies, source), (amount, channel) => this.stats.recordDamage(amount, channel), bosses => this.startBossEntrance(bosses));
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
      this.pendingWaveClears.length = 0;
      this.spell.reset();
      this.ultimate.reset();
      this.skill.reset();
      this.enemies.reset();
      this.enemyPositions.length = 0;
      this.aimIndicator.destroy();
    });
    this.movement.setEnabled(false);
    this.publish();
  }

  private completeWaveClear(wave: number, bossDefeated: boolean): void {
    this.player.health.heal(PLAYER.waveHealing);
    if (this.mode === 'race' && this.enemies.waves.cleared === RACE_WAVES) {
      this.audio.play('victory', { combat: false, priority: 3 });
      this.won = true;
      this.movement.setEnabled(false);
    } else {
      this.audio.play('wave_clear', { combat: false, priority: 3 });
      this.builds.completeWave(wave, bossDefeated);
    }
  }

  private startBossDefeatFinale(wave: number, bossDefeated: boolean, target: { x: number; y: number }): void {
    this.pendingWaveClears.push({ wave, bossDefeated });
    const reducedMotion = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const baseZoom = this.baseCameraZoom();
    const focusZoom = baseZoom * (reducedMotion ? 1 : BOSS_DEFEAT.finaleZoom);
    const cam = this.cameras.main;
    const startCenter = this.clampCameraCenter(cam.midPoint.x || this.player.view.x, cam.midPoint.y || this.player.view.y, baseZoom);
    const focusCenter = this.clampCameraCenter(target.x, target.y, focusZoom);
    const returnCenter = this.clampCameraCenter(this.player.view.x, this.player.view.y, baseZoom);
    this.defeatCamera.start(startCenter.x, startCenter.y, focusCenter.x, focusCenter.y, returnCenter.x, returnCenter.y, reducedMotion);
    this.defeatFocus = { x: startCenter.x, y: startCenter.y, zoomFactor: 1 };
    this.movement.setEnabled(false);
    this.aimIndicator?.hide();
    this.cameras.main.stopFollow();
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
      if (this.pendingWaveClears.length > 0) {
        this.cameras.main.setZoom(baseZoom * this.defeatFocus.zoomFactor);
        this.cameras.main.centerOn(this.defeatFocus.x, this.defeatFocus.y);
        return;
      }
      // A viewport larger than the world still fills the screen without revealing empty space.
      this.cameras.main.setZoom(baseZoom);
      this.cameras.main.centerOn(this.player.view.x, this.player.view.y);
    }
  }

  private drawArena(): void {
    const floorKey = 'arena-floor';
    if (!this.textures.exists(floorKey)) {
      // The five-tile pattern repeats on both axes. Bake 25 bevelled flagstones once rather than
      // rebuilding and triangulating all 690 floor tiles on every render.
      const size = ARENA.tile * 5;
      const tileTex = this.textures.createCanvas(floorKey, size, size)!;
      const c = tileTex.context;
      c.fillStyle = '#121e19';
      c.fillRect(0, 0, size, size);
      const fills = ['#1b2b23', '#1e2e26', '#22332a', '#192821', '#1f3027'];
      for (let row = 0; row < 5; row++) {
        for (let column = 0; column < 5; column++) {
          const x = column * ARENA.tile;
          const y = row * ARENA.tile;
          const variant = (column * 13 + row * 7) % 5;
          const t = ARENA.tile;
          // Recessed mortar shadow + bevelled stone slab
          const grad = c.createLinearGradient(x, y, x + t, y + t);
          grad.addColorStop(0, variant === 2 ? '#26382f' : '#213229');
          grad.addColorStop(0.5, fills[variant]);
          grad.addColorStop(1, '#14211b');
          c.fillStyle = grad;
          c.beginPath();
          c.roundRect(x + 2, y + 2, t - 4, t - 4, 4);
          c.fill();

          // Subtle top-left bevel catchlight & bottom-right shadow edge
          c.strokeStyle = 'rgba(160, 194, 166, 0.08)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(x + 5, y + t - 6);
          c.lineTo(x + 5, y + 5);
          c.lineTo(x + t - 6, y + 5);
          c.stroke();

          c.strokeStyle = 'rgba(7, 14, 11, 0.42)';
          c.beginPath();
          c.moveTo(x + t - 5, y + 6);
          c.lineTo(x + t - 5, y + t - 5);
          c.lineTo(x + 6, y + t - 5);
          c.stroke();

          // Weathering details: stone fractures, subtle moss/wear spots, corner pegs
          if (variant === 2) {
            c.strokeStyle = 'rgba(10, 20, 15, 0.45)';
            c.lineWidth = 1.2;
            c.beginPath();
            c.moveTo(x + 49, y + 4);
            c.lineTo(x + 42, y + 19);
            c.lineTo(x + 48, y + 31);
            c.lineTo(x + 41, y + 43);
            c.stroke();
            c.strokeStyle = 'rgba(146, 178, 152, 0.07)';
            c.beginPath();
            c.moveTo(x + 50, y + 4);
            c.lineTo(x + 43, y + 19);
            c.stroke();
          } else if (variant === 0) {
            c.fillStyle = 'rgba(116, 152, 124, 0.045)';
            c.beginPath();
            c.ellipse(x + 24, y + 56, 13, 8, 0.3, 0, Math.PI * 2);
            c.fill();
          } else if (variant === 4) {
            c.fillStyle = 'rgba(176, 198, 164, 0.06)';
            c.fillRect(x + 12, y + 12, 2, 2);
            c.fillRect(x + t - 14, y + t - 14, 2, 2);
          }
        }
      }
      tileTex.refresh();
    }
    this.add.tileSprite(0, 0, ARENA.width, ARENA.height, floorKey).setOrigin(0);
    const centerX = ARENA.width / 2;
    const centerY = ARENA.height / 2;
    const sigilKey = 'arena-sigil';
    if (!this.textures.exists(sigilKey)) {
      const sigilTex = this.textures.createCanvas(sigilKey, 384, 384)!;
      const c = sigilTex.context;
      const cx = 192, cy = 192;
      const aura = c.createRadialGradient(cx, cy, 18, cx, cy, 184);
      aura.addColorStop(0, 'rgba(148, 196, 154, 0.08)');
      aura.addColorStop(0.65, 'rgba(126, 168, 132, 0.04)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = aura;
      c.fillRect(0, 0, 384, 384);

      // Concentric alchemical rings
      c.strokeStyle = 'rgba(172, 198, 148, 0.22)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cx, cy, 166, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = 'rgba(140, 174, 132, 0.14)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(cx, cy, 146, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([7, 9]);
      c.beginPath();
      c.arc(cx, cy, 114, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.strokeStyle = 'rgba(196, 206, 154, 0.16)';
      c.beginPath();
      c.arc(cx, cy, 56, 0, Math.PI * 2);
      c.stroke();

      // Rotated twin squares (alchemical octagram)
      for (const rot of [0, Math.PI / 4]) {
        c.save();
        c.translate(cx, cy);
        c.rotate(rot);
        c.strokeStyle = 'rgba(164, 194, 144, 0.12)';
        c.lineWidth = 1.2;
        c.strokeRect(-78, -78, 156, 156);
        c.restore();
      }

      // 8 cardinal rune diamonds & 32 outer degree ticks
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 16;
        const r1 = i % 4 === 0 ? 148 : 158;
        c.strokeStyle = i % 4 === 0 ? 'rgba(202, 214, 158, 0.24)' : 'rgba(154, 182, 142, 0.12)';
        c.lineWidth = i % 4 === 0 ? 1.6 : 1;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        c.lineTo(cx + Math.cos(a) * 165, cy + Math.sin(a) * 165);
        c.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const nx = cx + Math.cos(a) * 156;
        const ny = cy + Math.sin(a) * 156;
        c.save();
        c.translate(nx, ny);
        c.rotate(a);
        c.fillStyle = 'rgba(198, 214, 162, 0.24)';
        c.strokeStyle = 'rgba(222, 232, 184, 0.34)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(6, 0);
        c.lineTo(0, 4);
        c.lineTo(-6, 0);
        c.lineTo(0, -4);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
      sigilTex.refresh();
    }
    this.add.image(centerX, centerY, sigilKey);

    // Arena boundary stone parapet & arcane ward perimeter
    const ground = this.add.graphics();
    ground.fillStyle(0x0b1511, 0.78)
      .fillRect(0, 0, ARENA.width, ARENA.inset)
      .fillRect(0, ARENA.height - ARENA.inset, ARENA.width, ARENA.inset)
      .fillRect(0, 0, ARENA.inset, ARENA.height)
      .fillRect(ARENA.width - ARENA.inset, 0, ARENA.inset, ARENA.height);
    // Subtle stone parapet blocks along the outer edge
    ground.lineStyle(1, 0x4b6150, 0.22);
    for (let x = ARENA.inset; x < ARENA.width - ARENA.inset; x += 80) {
      ground.strokeRect(x + 2, ARENA.inset - 18, 76, 14);
      ground.strokeRect(x + 2, ARENA.height - ARENA.inset + 4, 76, 14);
    }
    for (let y = ARENA.inset; y < ARENA.height - ARENA.inset; y += 80) {
      ground.strokeRect(ARENA.inset - 18, y + 2, 14, 76);
      ground.strokeRect(ARENA.width - ARENA.inset + 4, y + 2, 14, 76);
    }
    // Double perimeter arcane boundary border
    ground.lineStyle(3, 0x8ea87c, 0.5).strokeRect(ARENA.inset, ARENA.inset, ARENA.width - ARENA.inset * 2, ARENA.height - ARENA.inset * 2);
    ground.lineStyle(1, 0xc9d6a0, 0.22).strokeRect(ARENA.inset + 6, ARENA.inset + 6, ARENA.width - (ARENA.inset + 6) * 2, ARENA.height - (ARENA.inset + 6) * 2);

    const markers = [
      { x: centerX - 350, y: centerY - 250, color: 0x8ab5a1 },
      { x: centerX + 350, y: centerY - 250, color: 0xcab184 },
      { x: centerX - 350, y: centerY + 250, color: 0x9a9dc0 },
      { x: centerX + 350, y: centerY + 250, color: 0x8ab5a1 },
      { x: 160, y: 160, color: 0xcab184 },
      { x: ARENA.width - 160, y: ARENA.height - 160, color: 0x9a9dc0 },
    ];
    for (const { x, y, color } of markers) {
      const key = `arena-crystal-${color}`;
      if (!this.textures.exists(key)) {
        const hexCol = `#${color.toString(16).padStart(6, '0')}`;
        const obelisk = this.textures.createCanvas(key, 80, 96)!;
        const c = obelisk.context;
        c.lineJoin = 'round';
        // Soft ground shadow & ambient crystal glow
        c.fillStyle = 'rgba(0, 0, 0, 0.34)';
        c.beginPath();
        c.ellipse(40, 74, 28, 11, 0, 0, Math.PI * 2);
        c.fill();
        const aura = c.createRadialGradient(40, 34, 3, 40, 34, 36);
        aura.addColorStop(0, `${hexCol}55`);
        aura.addColorStop(0.55, `${hexCol}18`);
        aura.addColorStop(1, `${hexCol}00`);
        c.fillStyle = aura;
        c.fillRect(0, 0, 80, 96);

        // Stepped stone plinth with bronze rim
        const baseG = c.createLinearGradient(16, 48, 64, 76);
        baseG.addColorStop(0, '#5a6856');
        baseG.addColorStop(0.5, '#3b483f');
        baseG.addColorStop(1, '#222c27');
        c.fillStyle = baseG;
        c.strokeStyle = '#141e19';
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(18, 52, 44, 22, 4);
        c.fill();
        c.stroke();

        c.fillStyle = '#6f7c66';
        c.beginPath();
        c.roundRect(22, 46, 36, 13, 3);
        c.fill();
        c.stroke();

        // Subtle bronze socket band & center rune
        c.strokeStyle = '#c4ab7b';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(24, 52);
        c.lineTo(56, 52);
        c.stroke();
        c.fillStyle = `${hexCol}aa`;
        c.beginPath();
        c.arc(40, 63, 3, 0, Math.PI * 2);
        c.fill();

        // Floating multi-faceted crystal spire
        c.fillStyle = hexCol;
        c.strokeStyle = '#18211e';
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(40, 10);
        c.lineTo(51, 32);
        c.lineTo(46, 45);
        c.lineTo(34, 45);
        c.lineTo(29, 32);
        c.closePath();
        c.fill();
        c.stroke();

        c.fillStyle = 'rgba(246, 252, 238, 0.55)';
        c.beginPath();
        c.moveTo(40, 11);
        c.lineTo(40, 44);
        c.lineTo(34, 44);
        c.lineTo(30, 32);
        c.closePath();
        c.fill();

        c.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(39, 15);
        c.lineTo(34, 29);
        c.stroke();
        obelisk.refresh();
      }
      this.add.image(x, y, key).setOrigin(40 / 80, 56 / 96);
    }
  }

  update(_time: number, delta: number): void {
    if (!this.player || this.paused || this.selectingSchool || this.won || this.builds.pendingChoice || this.player.health.dead) return;
    // Prevent a long suspended frame from teleporting the player on resume.
    const step = Math.min(delta, 50);
    if (this.countdownMs > 0) {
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
      const baseZoom = this.baseCameraZoom();
      const frame = this.defeatCamera.step(step);
      if (frame) {
        this.defeatFocus.x = frame.cameraX;
        this.defeatFocus.y = frame.cameraY;
        this.defeatFocus.zoomFactor = frame.zoomFactor;
        this.cameras.main.setZoom(baseZoom * frame.zoomFactor);
        this.cameras.main.centerOn(frame.cameraX, frame.cameraY);
      }
      if (!this.defeatCamera.active && !this.enemies.bossDefeatActive) {
        const clears = this.pendingWaveClears.splice(0);
        this.cameras.main.setZoom(baseZoom);
        this.cameras.main.startFollow(this.player.view, true, 0.12, 0.12);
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
    this.player.update(this.movement.read(), step, attack);
    const basicAim = attack ?? this.player.aimDirection;
    this.aimIndicator.update(this.player.view.x, this.player.view.y, this.builds.snapshot.build.school,
      basicAim);
    this.skill.update(step);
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
    this.spell.update(step, this.enemies, {x:this.player.view.x,y:this.player.view.y-12});
    if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) { this.movement.setEnabled(false); this.publish(); return; }
    this.enemies.update(step, this.player);
    if (this.entrance.active || this.pendingWaveClears.length > 0) { this.publish(); return; }
    if(this.won || this.builds.pendingChoice) {this.movement.setEnabled(false);this.publish();return;}
    if (!this.won && !this.player.health.dead) {
      if (attack && this.spell.cast(this.player.view.x, this.player.view.y, attack, this.enemies)) {
        const school = this.builds.snapshot.build.school;
        this.stats.recordCast('basic');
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
    this.pendingWaveClears.length = 0;
    this.selectingSchool = true;
    this.countdownMs = 0;
    this.audio.setHomeMusic(true);
    this.won = false;
    this.builds.reset();
    this.stats.reset();
    this.applyBuild();
    this.player.reset();
    this.spell.reset(this.builds.snapshot.build.runId);
    this.enemies.reset();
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
    this.resetPosition();
    return this.chooseSchool(school, mode, gender);
  }

  chooseSchool(school: School, mode: GameMode = 'race', gender: CharacterGender = 'male'): boolean {
    if(!this.selectingSchool || !isSchool(school) || !this.player || this.player.health.dead) return false;
    this.mode=mode; this.gender=gender; this.won=false;
    this.builds.reset(school,mode);
    this.stats.reset();
    this.enemies.mode=mode;
    this.player.setGender(gender);
    this.applyBuild();
    this.spell.reset(this.builds.snapshot.build.runId);
    this.enemies.reset(this.player);
    this.ultimate.reset(school);
    this.skill.reset(school);
    this.selectingSchool = false;
    this.countdownMs = START_COUNTDOWN_MS;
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
    const automatic = this.movement.touchDevice && !input;
    const spec = this.builds.effectiveBuild.skill;
    const reach = spec.reach + (school === 'fire' ? spec.radius : 0);
    let best = Infinity, result = fallback;
    for (const enemy of this.enemies.enemies) {
      if (enemy.spawning > 0 || enemy.health.dead) continue;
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

  castSkill(): boolean {
    if (!this.player || this.paused || this.selectingSchool || this.countdownMs > 0 || this.entrance.active || this.pendingWaveClears.length > 0 || this.won || this.player.health.dead || this.builds.pendingChoice) return false;
    const aim = this.skillAim();
    if (!this.skill.cast(this.player.view.x, this.player.view.y, aim, this.enemies)) return false;
    this.stats.recordCast('skill');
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
    this.player.cast(aim, this.builds.snapshot.build.school, 'ultimate');
    if (this.won || this.builds.pendingChoice || this.pendingWaveClears.length > 0) this.movement.setEnabled(false);
    this.publish();
    return true;
  }

  schoolArtwork(gender: CharacterGender = 'male'): SchoolArtwork | null {
    if (!this.player) return null;
    return this.previewArt[gender] ??= Object.fromEntries(SCHOOLS.map(school => [school, {
      body: this.textures.getBase64(mageBodyTexture(school,gender)),
      staff: this.textures.getBase64(mageStaffTexture(school)),
    }])) as SchoolArtwork;
  }

  bossArtwork(): BossArtwork | null {
    if (!this.enemies) return null;
    if (this.bossArt) return this.bossArt;
    const read = (key: string): string => (this.textures.exists(key) ? this.textures.getBase64(key) : '');
    this.bossArt = {
      boss: {
        normal: read(BOSS_PORTRAIT_KEYS.boss.normal),
        enraged: read(BOSS_PORTRAIT_KEYS.boss.enraged),
      },
      weaver: {
        normal: read(BOSS_PORTRAIT_KEYS.weaver.normal),
        enraged: read(BOSS_PORTRAIT_KEYS.weaver.enraged),
      },
      astrolabe: {
        normal: read(BOSS_PORTRAIT_KEYS.astrolabe.normal),
        enraged: read(BOSS_PORTRAIT_KEYS.astrolabe.enraged),
      },
    };
    return this.bossArt;
  }

  previewUpgrade(id: string) { return this.builds.preview(id); }

  chooseUpgrade(batchId: string, id: string): boolean {
    if (!this.paused || this.won || this.player.health.dead) return false;
    if (!this.builds.choose(batchId, id, this.enemies.waveClock.elapsedTime)) return false;
    this.audio.play('upgrade_accept', { combat: false, priority: 3 });
    this.applyBuild();
    this.enemies.effects.empower(this.player.view.x, this.player.view.y, this.builds.snapshot.build.school);
    this.publish();
    return true;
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
    let closest = effective.school === 'ice' ? (effective.ice.reach ?? 560) : effective.school === 'lightning' ? effective.lightning.range : FIREBALL.speed * FIREBALL.lifetime / 1000;
    let aim: Direction | null = null;
    for (const enemy of this.enemies.enemies) {
      if (enemy.spawning > 0 || enemy.health.dead) continue;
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
      if (bossFlag && !enemy.health.dead) {
        bossCount++;
        if (!primaryBoss || enemy.id < primaryBoss.id) primaryBoss = enemy;
      }
      let slot = this.enemyPositionPool[i];
      if (!slot) {
        slot = { id: enemy.id, x: enemy.view.x, y: enemy.view.y, boss: bossFlag };
        this.enemyPositionPool[i] = slot;
      } else {
        slot.id = enemy.id;
        slot.x = enemy.view.x;
        slot.y = enemy.view.y;
        slot.boss = bossFlag;
      }
      this.enemyPositions[i] = slot;
    }
    const boss: BossHudSnapshot | null = primaryBoss
      ? createBossHudSnapshot(primaryBoss.id, primaryBoss.spec.kind as BossKind, primaryBoss.health.current, primaryBoss.health.maximum, bossCount)
      : null;
    this.onState({ mode:this.mode, gender:this.gender, won:this.won, clearedWaves:this.enemies.waves.cleared, countdown, skillEnergy: this.skill.energy, skillRemaining: this.skill.remainingMs, skillCasts: this.skill.casts, ultimateEnergy: this.ultimate.charge.energy, ultimateKills:this.ultimate.charge.kills, ultimateKillsRequired:this.ultimate.charge.requiredKills, ultimateCasts: this.ultimate.casts, ultimateEffects: this.ultimate.effectCount, stats: this.stats.snapshot, selectingSchool: this.selectingSchool, x: this.player.view.x, y: this.player.view.y, moving: this.player.moving && !locked, paused: this.paused, distance: this.player.distance, attacking: !locked && this.movement.readAttack() !== null, casts: this.spell.casts, health: this.player.health.current, maxHealth: this.player.health.maximum, shield: this.player.health.shield, waveRemaining: this.enemies.waves.remaining(this.enemies.waveClock.wave), progression: this.builds.snapshot, dead: this.player.health.dead, enemies: list.length, kills: this.enemies.kills, objects: this.children.list.length, projectiles: this.spell.projectileCount, impacts: this.spell.impactCount+this.enemies.fireFieldCount, boss, enemyPositions: this.enemyPositions, wave: this.enemies.waveClock.wave, nextWaveIn: this.enemies.waveClock.remaining, elapsedTime: this.enemies.waveClock.elapsedTime });
  }
}
