import test from 'node:test';
import assert from 'node:assert/strict';
import { Health } from '../src/game/combat/Health.ts';
import { segmentCircleHit } from '../src/game/combat/collision.ts';
import { WaveClock } from '../src/game/enemies/WaveClock.ts';
import { START_COUNTDOWN_MS, WAVE_CLEAR_DELAY, stepStartCountdown, stepWaveClearDelay, waveClearDelayMs } from '../src/game/config.ts';

test('waves arrive at 30 seconds, reset next countdown, and restart at wave one', () => {
  const clock = new WaveClock(30000);
  assert.equal(clock.wave, 1);
  assert.equal(clock.remaining, 30000);
  assert.equal(clock.update(29999), 0);
  assert.equal(clock.remaining, 1);
  assert.equal(clock.elapsedTime, 29999);
  assert.equal(clock.update(2), 1);
  assert.equal(clock.wave, 2);
  assert.equal(clock.remaining, 30000);
  assert.equal(clock.elapsedTime, 30001);
  assert.equal(clock.update(60000), 1);
  assert.equal(clock.wave, 3);
  assert.equal(clock.remaining, 30000);
  clock.reset();
  assert.equal(clock.wave, 1);
  assert.equal(clock.remaining, 30000);
  assert.equal(clock.elapsedTime, 0);
});

test('arena clear schedules next wave in three seconds without changing duration or current wave', () => {
  const clock = new WaveClock(30000);
  clock.update(12000);
  clock.scheduleNext(3000);
  assert.equal(clock.remaining, 3000);
  assert.equal(clock.elapsedTime, 12000);
  assert.equal(clock.wave, 1);
  assert.equal(clock.update(2999), 0);
  assert.equal(clock.update(1), 1);
  assert.equal(clock.wave, 2);
  assert.equal(clock.elapsedTime, 15000);
  assert.equal(clock.remaining, 30000);
  clock.update(29000);
  clock.scheduleNext(3000);
  assert.equal(clock.remaining, 3000); // Reset even when less than three seconds remained.
  assert.equal(clock.elapsedTime, 44000);
  clock.scheduleNext(3000); // Repeated scheduling does not advance active time.
  assert.equal(clock.elapsedTime, 44000);
  assert.equal(clock.update(3005), 1);
  assert.equal(clock.remaining, 30000);
  clock.reset();
  assert.equal(clock.remaining, 30000);
  assert.equal(clock.elapsedTime, 0);
  assert.equal(clock.wave, 1);
});

test('simultaneous contacts cause one hit during protection, then expire in game time', () => {
  const health = new Health(100);
  assert.equal(health.hurt(10, 900), true);
  for (let i = 0; i < 36; i++) assert.equal(health.hurt(10, 900), false);
  assert.equal(health.current, 90);
  health.update(899);
  assert.equal(health.hurt(10), false);
  health.update(1);
  assert.equal(health.hurt(10), true);
  assert.equal(health.current, 80);
});

test('death clamps health, refuses further hits, and reset restores health and protection', () => {
  const health = new Health(40);
  health.hurt(20);
  assert.equal(health.current, 20);
  health.hurt(50, 900);
  assert.equal(health.current, 0);
  assert.equal(health.dead, true);
  assert.equal(health.hurt(20), false);
  health.reset();
  assert.equal(health.current, 40);
  assert.equal(health.dead, false);
  assert.equal(health.hurt(20), true);
});

test('fast fireball hits a circle even when both endpoints are outside it', () => {
  assert.equal(segmentCircleHit(0, 0, 100, 0, 50, 0, 10), 0.4);
  assert.equal(segmentCircleHit(0, 0, 100, 0, 50, 20, 10), null);
  assert.equal(segmentCircleHit(0, 0, 100, 0, -50, 0, 10), null);
  assert.equal(segmentCircleHit(0, 0, 100, 0, 150, 0, 10), null);
});

test('overlapping spawn and tangent contact are hits; stationary miss is safe', () => {
  assert.equal(segmentCircleHit(50, 0, 50, 0, 50, 0, 10), 0);
  assert.equal(segmentCircleHit(0, 0, 0, 0, 50, 0, 10), null);
  assert.equal(segmentCircleHit(0, 0, 100, 0, 50, 10, 10), 0.5);
  const near = segmentCircleHit(0, 0, 100, 0, 30, 0, 10);
  const far = segmentCircleHit(0, 0, 100, 0, 70, 0, 10);
  assert.ok(near < far);
});

test('start countdown ticks 3 -> 2 -> 1 -> 0 in bounded active-time steps', () => {
  let remaining = START_COUNTDOWN_MS;
  assert.equal(remaining, 3000);
  const steps = [];
  const first = stepStartCountdown(remaining, 2000);
  assert.equal(first.remainingMs, 2950);
  assert.equal(first.afterSeconds, 3);
  assert.equal(first.changed, false);
  remaining = first.remainingMs;
  while (remaining > 0) {
    const tick = stepStartCountdown(remaining, 50);
    remaining = tick.remainingMs;
    if (tick.changed) steps.push(tick.afterSeconds);
  }
  assert.deepEqual(steps, [2, 1, 0]);
  assert.equal(remaining, 0);
});

test('wave clear settle delay respects reduced-motion and advances in bounded active-time steps', () => {
  assert.equal(waveClearDelayMs(false), WAVE_CLEAR_DELAY.durationMs);
  assert.equal(waveClearDelayMs(true), WAVE_CLEAR_DELAY.reducedMotionMs);
  assert.ok(WAVE_CLEAR_DELAY.durationMs > WAVE_CLEAR_DELAY.reducedMotionMs);
  let remaining = waveClearDelayMs(false);
  remaining = stepWaveClearDelay(remaining, 500);
  assert.equal(remaining, WAVE_CLEAR_DELAY.durationMs - 50);
  assert.equal(stepWaveClearDelay(remaining, -20), remaining);
  let ticks = 1;
  while (remaining > 0) {
    remaining = stepWaveClearDelay(remaining, 50);
    ticks++;
  }
  assert.equal(remaining, 0);
  assert.equal(ticks, Math.ceil(WAVE_CLEAR_DELAY.durationMs / 50));
});
