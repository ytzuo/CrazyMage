import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_DEFEAT, BossDefeatFinaleCamera, BossDefeatTimeline } from '../src/game/enemies/BossDefeat.ts';

test('BossDefeatTimeline triggers two spark bursts, one detonation peak, and finishes at 1100ms', () => {
  const timeline = new BossDefeatTimeline(false);
  assert.equal(timeline.active, true);
  assert.equal(timeline.durationMs, BOSS_DEFEAT.durationMs);

  // Zero or negative delta does not advance progress.
  const idle = timeline.step(0);
  assert.equal(idle.progress, 0);
  assert.equal(idle.sparks, 0);
  assert.equal(idle.detonated, false);
  assert.equal(idle.completed, false);

  let elapsed = 0;
  let totalSparks = 0;
  let detonations = 0;
  let detonateAt = -1;
  const sparkTimes = [];

  while (timeline.active) {
    const tick = timeline.step(10);
    elapsed += 10;
    if (tick.sparks > 0) {
      totalSparks += tick.sparks;
      sparkTimes.push(elapsed);
    }
    if (tick.detonated) {
      detonations++;
      detonateAt = elapsed;
    }
    assert.ok(elapsed <= 1200, 'timeline exceeded bounded duration');
  }

  assert.equal(elapsed, 1100);
  assert.equal(totalSparks, 2);
  assert.equal(detonations, 1);
  assert.ok(Math.abs(sparkTimes[0] - Math.ceil(1100 * 0.22 / 10) * 10) <= 10);
  assert.ok(Math.abs(sparkTimes[1] - Math.ceil(1100 * 0.48 / 10) * 10) <= 10);
  assert.ok(Math.abs(detonateAt - Math.ceil(1100 * 0.72 / 10) * 10) <= 10);
  assert.equal(timeline.active, false);

  const after = timeline.step(50);
  assert.equal(after.completed, true);
  assert.equal(after.sparks, 0);
  assert.equal(after.detonated, false);
});

test('BossDefeatTimeline reduced-motion settles in 320ms with a single immediate detonation', () => {
  const timeline = new BossDefeatTimeline(true);
  assert.equal(timeline.durationMs, BOSS_DEFEAT.reducedMotionMs);

  const first = timeline.step(100);
  assert.equal(first.detonated, true);
  assert.equal(first.sparks, 0);
  assert.equal(first.completed, false);

  const second = timeline.step(220);
  assert.equal(second.detonated, false);
  assert.equal(second.sparks, 0);
  assert.equal(second.completed, true);
  assert.equal(timeline.active, false);
});

test('BossDefeatFinaleCamera focuses Boss through detonation, returns to player, and respects reduced-motion', () => {
  const cam = new BossDefeatFinaleCamera();
  assert.equal(cam.active, false);
  assert.equal(cam.step(16), null);

  cam.start(960, 640, 1400, 420, 960, 640, false);
  assert.equal(cam.active, true);

  let elapsed = 0;
  let heldAtFocus = false;
  let lastFrame = null;

  while (cam.active) {
    const frame = cam.step(10);
    assert.ok(frame);
    elapsed += 10;
    lastFrame = frame;
    if (elapsed === 600) {
      assert.equal(frame.cameraX, 1400);
      assert.equal(frame.cameraY, 420);
      assert.ok(Math.abs(frame.zoomFactor - BOSS_DEFEAT.finaleZoom) < 1e-6);
      heldAtFocus = true;
    }
  }

  assert.equal(elapsed, 1100);
  assert.equal(heldAtFocus, true);
  assert.equal(lastFrame.completed, true);
  assert.ok(Math.abs(lastFrame.cameraX - 960) < 1e-6);
  assert.ok(Math.abs(lastFrame.cameraY - 640) < 1e-6);
  assert.ok(Math.abs(lastFrame.zoomFactor - 1) < 1e-6);

  // Reduced motion keeps camera static on player at 1x zoom
  cam.start(900, 600, 1500, 300, 920, 610, true);
  const rm1 = cam.step(120);
  assert.ok(rm1);
  assert.equal(rm1.cameraX, 920);
  assert.equal(rm1.cameraY, 610);
  assert.equal(rm1.zoomFactor, 1);
  assert.equal(rm1.completed, false);
  const rm2 = cam.step(200);
  assert.ok(rm2);
  assert.equal(rm2.completed, true);
  assert.equal(cam.active, false);

  // Reset mid-finale aborts cleanly
  cam.start(960, 640, 1400, 420, 960, 640, false);
  assert.ok(cam.step(100));
  cam.reset();
  assert.equal(cam.active, false);
  assert.equal(cam.step(16), null);
});
