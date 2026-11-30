import test from 'node:test';
import assert from 'node:assert/strict';
import { BOSS_ENTRANCE, BossEntranceDirector } from '../src/game/enemies/BossEntrance.ts';

test('single Boss entrance runs pan -> act -> return (~1.85s) and fires one peak event per Boss kind', () => {
  for (const kind of ['boss', 'weaver', 'astrolabe']) {
    const director = new BossEntranceDirector();
    assert.equal(director.active, false);
    const started = director.start(
      [{ id: 7, kind, x: 1820, y: 640, focusX: 1360, focusY: 640 }],
      960,
      640,
      960,
      640,
      false,
    );
    assert.equal(started, true);
    assert.equal(director.active, true);
    assert.equal(director.totalDurationMs, 1850);

    let elapsed = 0;
    let peakCount = 0;
    let peakAtMs = -1;
    let maxZoom = 1;
    let lastFrame = null;

    while (director.active) {
      const frame = director.step(10);
      assert.ok(frame);
      elapsed += 10;
      lastFrame = frame;
      maxZoom = Math.max(maxZoom, frame.zoomFactor);
      if (frame.peakEvents.length > 0) {
        assert.equal(frame.peakEvents.length, 1);
        assert.equal(frame.peakEvents[0].id, 7);
        // Peak events keep real world coordinates even when camera focus is clamped.
        assert.equal(frame.peakEvents[0].x, 1820);
        assert.equal(frame.peakEvents[0].y, 640);
        peakCount++;
        peakAtMs = elapsed;
      }
      assert.ok(elapsed <= 2000, 'cutscene did not finish in bounded time');
    }

    assert.equal(elapsed, 1850);
    assert.equal(peakCount, 1);
    const expectedPeak = BOSS_ENTRANCE.singlePanMs + Math.ceil(BOSS_ENTRANCE.singleActMs * BOSS_ENTRANCE.peakProgress[kind] / 10) * 10;
    assert.ok(Math.abs(peakAtMs - expectedPeak) <= 10, `expected ${kind} peak near ${expectedPeak}ms, got ${peakAtMs}ms`);
    assert.ok(Math.abs(maxZoom - BOSS_ENTRANCE.focusZoom) < 1e-6);
    assert.equal(lastFrame.completed, true);
    assert.ok(Math.abs(lastFrame.cameraX - 960) < 1e-6);
    assert.ok(Math.abs(lastFrame.cameraY - 640) < 1e-6);
    assert.ok(Math.abs(lastFrame.zoomFactor - 1) < 1e-6);
    assert.equal(director.active, false);
    assert.equal(director.step(16), null);
  }
});

test('wave 20 dual Boss entrance uses sequential spotlight hop (~2.66s) across opposite edges', () => {
  const director = new BossEntranceDirector();
  const started = director.start(
    [
      { id: 11, kind: 'boss', x: 180, y: 200 },
      { id: 12, kind: 'astrolabe', x: 1740, y: 1080 },
    ],
    960,
    640,
    960,
    640,
    false,
  );
  assert.equal(started, true);
  assert.equal(director.totalDurationMs, 2660);

  let elapsed = 0;
  const peaks = [];
  let sawSecondWaitingDuringFirstAct = false;
  let sawMidHopBetweenBosses = false;
  let sawFirstDoneDuringSecondAct = false;
  let lastFrame = null;

  while (director.active) {
    const frame = director.step(10);
    assert.ok(frame);
    elapsed += 10;
    lastFrame = frame;
    for (const peak of frame.peakEvents) peaks.push({ id: peak.id, kind: peak.kind, at: elapsed });

    const [b1, b2] = frame.bosses;
    if (elapsed === 500) {
      assert.ok(b1.progress > 0 && b1.progress < 1);
      assert.equal(b2.waiting, true);
      assert.equal(b2.progress, -1);
      assert.equal(frame.cameraX, 180);
      assert.equal(frame.cameraY, 200);
      sawSecondWaitingDuringFirstAct = true;
    }
    // Mid-hop: 340 (pan1) + 800 (act1) + 160 (half of 320ms hop) = 1300ms
    if (elapsed === 1300) {
      assert.equal(b1.progress, 1);
      assert.equal(b2.waiting, false);
      assert.ok(b2.progress > -1 && b2.progress < 0);
      assert.ok(frame.cameraX > 180 && frame.cameraX < 1740);
      assert.ok(frame.cameraY > 200 && frame.cameraY < 1080);
      assert.ok(Math.abs(frame.zoomFactor - BOSS_ENTRANCE.focusZoom) < 1e-6);
      sawMidHopBetweenBosses = true;
    }
    // During Boss 2 act: 340 + 800 + 320 + 200 = 1660ms
    if (elapsed === 1660) {
      assert.equal(b1.progress, 1);
      assert.equal(b1.waiting, false);
      assert.ok(b2.progress > 0 && b2.progress < 1);
      assert.equal(frame.cameraX, 1740);
      assert.equal(frame.cameraY, 1080);
      sawFirstDoneDuringSecondAct = true;
    }
  }

  assert.equal(elapsed, 2660);
  assert.equal(sawSecondWaitingDuringFirstAct, true);
  assert.equal(sawMidHopBetweenBosses, true);
  assert.equal(sawFirstDoneDuringSecondAct, true);
  assert.equal(peaks.length, 2);
  assert.equal(peaks[0].id, 11);
  assert.equal(peaks[1].id, 12);
  assert.ok(peaks[1].at > peaks[0].at);
  assert.equal(lastFrame.completed, true);
  assert.ok(Math.abs(lastFrame.cameraX - 960) < 1e-6);
  assert.ok(Math.abs(lastFrame.cameraY - 640) < 1e-6);
  assert.ok(Math.abs(lastFrame.zoomFactor - 1) < 1e-6);
});

test('reduced-motion skips camera pan and zoom, settles quickly, and reset aborts cleanly', () => {
  const director = new BossEntranceDirector();
  assert.equal(director.start([], 0, 0, 0, 0), false);
  assert.equal(director.active, false);

  assert.equal(
    director.start(
      [
        { id: 1, kind: 'weaver', x: 200, y: 200 },
        { id: 2, kind: 'boss', x: 1700, y: 1100 },
      ],
      900,
      600,
      920,
      610,
      true,
    ),
    true,
  );
  assert.equal(director.totalDurationMs, BOSS_ENTRANCE.reducedMotionMs);

  const first = director.step(100);
  assert.ok(first);
  assert.equal(first.completed, false);
  assert.equal(first.zoomFactor, 1);
  assert.equal(first.cameraX, 920);
  assert.equal(first.cameraY, 610);
  assert.equal(first.peakEvents.length, 2);
  assert.deepEqual(first.bosses.map(b => b.progress), [1, 1]);

  const second = director.step(220);
  assert.ok(second);
  assert.equal(second.completed, true);
  assert.equal(second.peakEvents.length, 0);
  assert.equal(director.active, false);

  // Abort mid-cutscene
  director.start([{ id: 3, kind: 'boss', x: 1800, y: 640 }], 960, 640, 960, 640, false);
  assert.ok(director.step(100));
  director.reset();
  assert.equal(director.active, false);
  assert.equal(director.step(100), null);
});
