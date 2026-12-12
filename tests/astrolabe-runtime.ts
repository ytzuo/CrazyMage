import { bossRestMs } from '../src/game/enemies/difficulty';
import Phaser from 'phaser';
import { Player } from '../src/game/entities/Player';
import { EnemySystem, type Enemy } from '../src/game/enemies/EnemySystem';
import { bossKinds, enemySpec, isBoss, type EnemyKind } from '../src/game/enemies/roster';
import type { BossCombat } from '../src/game/enemies/BossCombat';
import { ASTROLABE, type AstrolabeMove } from '../src/game/enemies/AstrolabeRules';

type Access = {
  createEnemy(x: number, y: number, wave: number, spec: ReturnType<typeof enemySpec>, variant: 'normal', warning: number): void;
  bosses: BossCombat;
};
const combatOf = (s: EnemySystem) => (s as unknown as Access).bosses;
const spawn = (s: EnemySystem, kind: EnemyKind, x: number, y: number, wave = 15): Enemy => {
  (s as unknown as Access).createEnemy(x, y, wave, enemySpec(kind, wave), 'normal', 0);
  if (s.enemies.length === 1) s.waves.register(wave, 1); else s.waves.add(wave, 1);
  const e = s.enemies.at(-1)!;
  e.view.setAlpha(1);
  e.warning.setVisible(false);
  return e;
};
const out = document.getElementById('result')!;
const report = (d: unknown) => { out.textContent = JSON.stringify(d, null, 2); };

class AstrolabeTestScene extends Phaser.Scene {
  player!: Player;
  system!: EnemySystem;
  mode: 'idle' | 'preview' = 'preview';
  target = { x: 1460, y: 900 };
  paused = false;

  constructor() { super('astrolabe-test'); }

  create(): void {
    this.cameras.main.setBackgroundColor('#17251f').setZoom(0.8).centerOn(1200, 900);
    this.player = new Player(this);
    this.system = new EnemySystem(this);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.mode === 'preview') this.target = { x: p.worldX, y: p.worldY }; });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (this.mode === 'preview' && p.isDown) this.target = { x: p.worldX, y: p.worldY }; });
    this.preview();
  }

  preview(): void {
    this.mode = 'preview';
    this.system.reset();
    this.player.reset();
    this.player.health.maximum = this.player.health.current = 1e6;
    this.target = { x: 1460, y: 900 };
    this.player.view.setPosition(this.target.x, this.target.y);
    const e = spawn(this.system, 'astrolabe', 1120, 900);
    e.cooldown = 700;
    report({ mode: 'preview', hint: '拖动角色体验律环潮汐、星轨扫射与棱镜折阵，点击按钮可击碎在场棱镜锚点' });
  }

  toggleEnrage(): void {
    const e = this.system.enemies.find(x => x.spec.kind === 'astrolabe');
    if (!e) return;
    e.health.current = e.health.current < e.health.maximum / 2 ? e.health.maximum : e.health.maximum * 0.4;
    e.bar.scaleX = e.health.current / e.health.maximum;
    combatOf(this.system).pose(e);
  }

  shatterAllAnchors(): void {
    const e = this.system.enemies.find(x => x.spec.kind === 'astrolabe');
    if (!e) return;
    const state = combatOf(this.system).astrolabes.inspect(e.id);
    if (!state || !state.anchors.length) {
      report({ shattered: 0, note: '当前无在场棱镜锚点（等待棱镜折阵落地阶段）' });
      return;
    }
    let broken = 0;
    for (const a of [...state.anchors]) {
      const res = this.system.hitAnchor(a.id, a.maxHp * 2);
      if (res?.shattered) broken++;
    }
    report({ shattered: broken, phaseAfter: combatOf(this.system).astrolabes.inspect(e.id)?.phase });
  }

  update(_time: number, delta: number): void {
    if (this.mode !== 'preview') return;
    const step = Math.min(delta, 50);
    this.player.health.heal(1e6);
    this.player.view.setPosition(this.target.x, this.target.y);
    this.system.update(step, this.player);
  }

  runChecks(): void {
    this.mode = 'idle';
    const kills: boolean[] = [];
    const clears: number[] = [];
    const player = new Player(this);
    const system = new EnemySystem(this, (w, boss) => { if (boss) clears.push(w); }, (_s, boss) => kills.push(boss));
    const combat = combatOf(system);
    const astro = combat.astrolabes;
    const baseline = this.children.list.length;
    const issues: string[] = [];
    const check = (ok: boolean, msg: string) => { if (!ok) issues.push(msg); };
    const tick = (ms: number, step = 50) => {
      for (let left = ms; left > 0; left -= step) {
        const d = Math.min(step, left);
        player.update({ x: 0, y: 0 }, d);
        system.update(d, player);
      }
    };
    const reset = (half = false) => {
      system.reset();
      player.reset();
      player.health.maximum = player.health.current = 1e6;
      player.view.setPosition(1450, 900);
      const e = spawn(system, 'astrolabe', 1150, 900);
      if (half) e.health.current = e.health.maximum * 0.4;
      return e;
    };
    const setLast = (e: Enemy, last: AstrolabeMove | null) => {
      (astro as unknown as { fights: Map<number, { last: AstrolabeMove | null }> }).fights.get(e.id)!.last = last;
    };

    try {
      // 1. Schedule & identity
      check([5, 10, 15, 20, 25, 30].every(wave => bossKinds(wave, () => 0.625).includes('astrolabe')), 'astrolabe is available on every Boss wave');
      check(isBoss('astrolabe'), 'astrolabe isBoss');

      // 2. Ring Tide normal (2 stages: outer annulus -> inner core -> vent + wave-scaled rest)
      let e = reset(false);
      e.cooldown = 0;
      tick(50);
      check(astro.inspect(e.id)?.phase === 'ring' && astro.inspect(e.id)?.stage === 0, 'ring stage 0 start');
      // Stand inside inner safe circle (r=80 < 170) during outer annulus explosion
      player.view.setPosition(e.view.x + 80, e.view.y);
      const hpSafe = player.health.current;
      tick(ASTROLABE.ringOuterWarning);
      check(player.health.current === hpSafe, 'ring outer annulus should not hit inner safe pocket');
      check(astro.inspect(e.id)?.stage === 1, 'ring advances to stage 1 inner core');
      // Step outside inner core (r=260 > 195+18)
      player.view.setPosition(e.view.x + 260, e.view.y);
      tick(ASTROLABE.ringInnerWarning);
      check(player.health.current === hpSafe, 'ring inner core dodge failed');
      check(astro.inspect(e.id)?.phase === 'vent' && e.cooldown === bossRestMs(e), 'ring enters vent with wave-scaled rest');

      // 3. Ring Tide enraged adds 3rd outer annulus stage
      e = reset(true);
      e.cooldown = 0;
      tick(50);
      tick(ASTROLABE.ringOuterWarning);
      tick(ASTROLABE.ringInnerWarning);
      check(astro.inspect(e.id)?.phase === 'ring' && astro.inspect(e.id)?.stage === 2, 'enraged ring stage 2 missing');
      tick(ASTROLABE.ringThirdWarning);
      check(astro.inspect(e.id)?.phase === 'vent' && e.cooldown === bossRestMs(e), 'enraged ring vent/rest failed');

      // 4. Orbital Sweep warning -> active rotation -> slow reduces angular speed
      e = reset(true);
      setLast(e, 'ring');
      e.cooldown = 0;
      tick(50);
      check(astro.inspect(e.id)?.phase === 'sweep-warning' && astro.inspect(e.id)?.beams === 3, 'enraged sweep should have 3 beams');
      const startAngle = astro.inspect(e.id)!.sweepAngle;
      tick(ASTROLABE.sweepWarning);
      check(astro.inspect(e.id)?.phase === 'sweep', 'sweep failed to become active');
      tick(500);
      const normalDelta = Math.abs(astro.inspect(e.id)!.sweepAngle - startAngle);
      system.slow(e, 0.5, 2000);
      const angleBeforeSlow = astro.inspect(e.id)!.sweepAngle;
      tick(500);
      const slowDelta = Math.abs(astro.inspect(e.id)!.sweepAngle - angleBeforeSlow);
      check(slowDelta < normalDelta * 0.7, 'ice slow did not reduce sweep angular speed');
      tick(ASTROLABE.sweepDuration);
      check(astro.inspect(e.id)?.phase === 'vent' || astro.inspect(e.id)?.phase === 'idle', 'sweep failed to finish');

      // 5. Prism Matrix (Option B): breakable anchors cancel beams & full break ends move early without inflating kills/waves
      e = reset(false);
      setLast(e, 'sweep');
      e.cooldown = 0;
      tick(50);
      check(astro.inspect(e.id)?.phase === 'prism-drop', 'prism drop start');
      // Move away from drop circles
      player.view.setPosition(1150, 1200);
      tick(ASTROLABE.anchorDropWarning);
      const aimState = astro.inspect(e.id)!;
      check(aimState.phase === 'prism-aim' && aimState.anchors.length === 3 && system.anchorCount === 3, 'prism anchors spawn');
      const killsBefore = system.kills;
      const waveRemBefore = system.waves.remaining(15);
      // Shatter all 3 anchors before refraction beams fire
      for (const a of [...aimState.anchors]) {
        const res = system.hitAnchor(a.id, a.maxHp * 2);
        check(!!res?.shattered, 'anchor failed to shatter');
      }
      check(system.anchorCount === 0, 'shattered anchors not removed');
      check(astro.inspect(e.id)?.phase === 'vent' && e.cooldown === bossRestMs(e), 'shattering all anchors should end move early into vent');
      check(system.kills === killsBefore && system.waves.remaining(15) === waveRemBefore, 'anchor break must not inflate kills or wave ledger');

      // 6. Freeze cancels active Prism Matrix & anchors cleanly
      e = reset(true);
      setLast(e, 'sweep');
      e.cooldown = 0;
      tick(50);
      tick(ASTROLABE.anchorDropWarning);
      check(system.anchorCount === 4, 'enraged prism should spawn 4 anchors');
      system.freeze(e, 1500, false);
      check(system.anchorCount === 0 && astro.activeCount === 0 && astro.inspect(e.id)?.phase === 'idle', 'freeze leaked prism anchors');

      // 7. Global 6-fight cap + 10x reset leak check
      for (let run = 0; run < 10; run++) {
        system.reset();
        player.reset();
        player.view.setPosition(1200, 900);
        for (let i = 0; i < 8; i++) {
          const b = spawn(system, 'astrolabe', 850 + i * 50, 900);
          b.health.current = b.health.maximum * 0.4;
          setLast(b, 'sweep');
          b.cooldown = 0;
        }
        tick(50);
        check(astro.activeCount === ASTROLABE.maximumFights, 'global 6-fight cap failed');
        tick(ASTROLABE.anchorDropWarning);
        check(system.anchorCount <= ASTROLABE.maximumAnchors, 'global 24-anchor cap exceeded');
        system.reset();
        check(this.children.list.length === baseline && astro.activeCount === 0 && astro.anchorCount === 0 && combat.rigCount === 0, 'reset leaked display objects');
      }

      // 8. Boss defeat cleans rig & credits boss kill
      e = reset(false);
      kills.length = 0;
      clears.length = 0;
      system.hit(e, e.health.maximum * 2, { x: 1, y: 0 }, 'spell');
      check(combat.rigCount === 0 && kills.filter(Boolean).length === 1 && clears.length === 0, 'boss defeat cleanup');
    } finally {
      system.reset();
      player.view.destroy();
    }
    report({ passed: issues.length === 0, issues, baselineObjects: baseline, afterObjects: this.children.list.length });
  }
}

const scene = new AstrolabeTestScene();
const game = new Phaser.Game({ type: Phaser.AUTO, parent: 'test-game', width: 960, height: 600, backgroundColor: '#17251f', scene });
document.getElementById('preview')!.onclick = () => scene.preview();
document.getElementById('enrage')!.onclick = () => scene.toggleEnrage();
document.getElementById('shatter')!.onclick = () => scene.shatterAllAnchors();
document.getElementById('check')!.onclick = () => scene.runChecks();
document.getElementById('pause')!.onclick = () => {
  scene.paused = !scene.paused;
  if (scene.paused) { game.pause(); game.loop.sleep(); } else { game.resume(); game.loop.wake(); }
};
