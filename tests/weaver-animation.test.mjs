import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA } from '../src/game/config.ts';
import { WEAVER, weaverCollapsePoint, weaverMove, weaverOrbAngles, weaverOrbReturnPoint } from '../src/game/enemies/WeaverRules.ts';
import { computeWeaverPose } from '../src/game/enemies/weaverAnimation.ts';

function pose(overrides = {}) {
  return computeWeaverPose(
    {
      phase: 'idle',
      charge: 0,
      actionProgress: 0,
      linesActive: false,
      orbStage: 'out',
      enraged: false,
      ...overrides,
    },
    600,
    0,
    1.05,
  );
}

test('Rift Weaver reveals 4 arms normally and 6 arms below half health with distinct per-row poses', () => {
  const normal = pose({ enraged: false });
  const enraged = pose({ enraged: true });
  assert.equal(normal.arms.filter(a => a.visible).length, 4);
  assert.equal(enraged.arms.filter(a => a.visible).length, 6);
  // Top, middle, and lower arm rows hold distinct elevations
  assert.ok(enraged.arms[0].rotation !== enraged.arms[2].rotation);
  assert.ok(enraged.arms[2].rotation !== enraged.arms[4].rotation);
});

test('Rift Weaver teleport, cut lines, and boomerang orbs produce distinct multi-arm choreography', () => {
  const tp = pose({ phase: 'teleport', charge: 0.9, enraged: true });
  const lineWarn = pose({ phase: 'lines', charge: 0.9, linesActive: false, enraged: true });
  const lineCut = pose({ phase: 'lines', actionProgress: 0.35, linesActive: true, enraged: true });
  const orbWarn = pose({ phase: 'orb-warning', charge: 0.9, enraged: true });
  const orbOut = pose({ phase: 'orbs', orbStage: 'out', actionProgress: 0.5, enraged: true });
  const orbReturn = pose({ phase: 'orbs', orbStage: 'return', actionProgress: 0.85, enraged: true });

  // Teleport compresses torso horizontally, lifts top arms high, crosses mid arms inward, splays lower arms down
  assert.ok(tp.torsoScaleX < 0.75 && tp.torsoScaleY > 1.1, 'teleport folds torso into a narrow rift slit');
  assert.ok(Math.abs(tp.arms[2].x) < Math.abs(orbOut.arms[2].x), 'mid arms pull tightly inward during teleport');
  assert.ok(tp.arms[0].rotation > 0.9 && tp.arms[4].rotation < -0.7, 'top arms raise while lower arms anchor downward');

  // Cut lines uses asymmetric diagonal cross-tension on warning, then snaps to opposite diagonal on active slice
  assert.ok(lineWarn.arms[0].rotation > 0.9 && lineWarn.arms[1].rotation > 0.2, 'top-left rises while top-right anchors low on warning');
  assert.ok(lineCut.arms[0].rotation < -0.3 && lineCut.arms[1].rotation < -0.7, 'active slice snaps diagonals across opposite directions');
  assert.notEqual(Math.sign(lineWarn.torsoRotation), Math.sign(lineCut.torsoRotation), 'torso tilts opposite between draw and shear');

  // Orbs cup inward during conjure, thrust wide on launch, and visibly reel back inward on return
  assert.ok(orbWarn.arms[2].scaleX < orbOut.arms[2].scaleX, 'mid arms foreshorten inward on orb conjure then thrust wide on release');
  assert.ok(orbReturn.arms[2].scaleX < orbOut.arms[2].scaleX, 'mid arms reel inward during orb return');
  assert.ok(orbOut.arms[0].rotation !== -orbOut.arms[1].rotation, 'top left and right arms wave with staggered timing on release');
});

test('Rift Weaver cycles four moves including Rift Collapse and clamps collapse wells inside arena walls', () => {
  assert.equal(weaverMove(null), 'teleport');
  assert.equal(weaverMove('teleport'), 'lines');
  assert.equal(weaverMove('lines'), 'orbs');
  assert.equal(weaverMove('orbs'), 'collapse');
  assert.equal(weaverMove('collapse'), 'teleport');

  const margin = ARENA.inset + WEAVER.collapseRadius;
  const clampedLow = weaverCollapsePoint(0, -100);
  const clampedHigh = weaverCollapsePoint(ARENA.width + 500, ARENA.height + 500);
  assert.equal(clampedLow.x, margin);
  assert.equal(clampedLow.y, margin);
  assert.equal(clampedHigh.x, ARENA.width - margin);
  assert.equal(clampedHigh.y, ARENA.height - margin);
});

test('Rift Collapse choreographs alternating top arm snaps, mid arm squeeze, and upward enraged lower arms', () => {
  const early = pose({ phase: 'collapse', charge: 0.1, actionProgress: 0.125, enraged: true });
  const late = pose({ phase: 'collapse', charge: 0.92, actionProgress: 0.375, enraged: true });

  // Alternating top arms snap downward one side at a time
  assert.ok(early.arms[0].rotation < 0 && early.arms[1].rotation < -0.5, 'left top arm snaps downward while right holds high');
  assert.ok(late.arms[0].rotation > 0.5 && late.arms[1].rotation > 0, 'right top arm snaps downward while left rises high');

  // Mid arms visibly squeeze inward as charge builds
  assert.ok(late.arms[2].scaleX < early.arms[2].scaleX, 'mid arms foreshorten inward as gravity squeeze peaks');
  assert.ok(Math.abs(late.arms[2].x) < Math.abs(early.arms[2].x), 'mid arms pull horizontally inward on collapse');

  // Enraged lower arms lift upward outward as void horns
  assert.ok(late.arms[4].rotation > early.arms[4].rotation, 'lower left arm lifts upward as collapse charges');
});

test('strengthened Mana Core Recall launches 5 normal / 7 enraged orbs and curves back cleanly to origin', () => {
  const normal = weaverOrbAngles(false);
  const enraged = weaverOrbAngles(true);
  assert.equal(normal.length, WEAVER.orbsNormal);
  assert.equal(enraged.length, WEAVER.orbsEnraged);
  assert.equal(normal[2], 0);
  assert.equal(enraged[3], 0);
  assert.ok(enraged[enraged.length - 1] > normal[normal.length - 1], 'enraged fan spreads wider than normal');

  const start = weaverOrbReturnPoint(1000, 900, 1500, 900, 0, 1);
  const midPos = weaverOrbReturnPoint(1000, 900, 1500, 900, 0.5, 1);
  const midNeg = weaverOrbReturnPoint(1000, 900, 1500, 900, 0.5, -1);
  const end = weaverOrbReturnPoint(1000, 900, 1500, 900, 1, 1);

  assert.ok(Math.hypot(start.x - 1500, start.y - 900) < 1e-6, 'return starts at apex');
  assert.ok(Math.hypot(end.x - 1000, end.y - 900) < 1e-6, 'return converges exactly to origin');
  assert.ok(midPos.y > 930 && midNeg.y < 870, 'curved magnetic pull sweeps sideways opposite for ±1 curveDir');
  assert.ok(midPos.x > 1250, 'magnetic ease-in accelerates in the second half of return');
});
