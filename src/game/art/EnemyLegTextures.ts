import type Phaser from 'phaser';
import type { EnemyKind } from '../enemies/roster';
import type { EnemyVariant } from '../enemies/variants';
import {
  ENEMY_ARMS,
  ENEMY_ART_RES,
  ENEMY_LEGS,
  LEG_OVERLAP,
  enemyArmLayout,
  enemyFocusLayout,
  enemyLegLayout,
  type EnemyArmLayout,
  type EnemyFocusLayout,
} from '../enemies/enemyAnimation';
import {
  paintCoreEnemyBodyCanvas,
  paintCoreEnemyFocusCanvas,
  paintMeleeArmCanvas,
  paintTripleArtilleryBodyCanvas,
  paintVariantDetails,
} from './EnemyModelDetails';
import { paintPriestFocusCanvas, paintSpecialEnemyBodyCanvas } from './SpecialEnemyTextures';

export {
  ENEMY_ARMS,
  ENEMY_ART_RES,
  ENEMY_LEGS,
  LEG_OVERLAP,
  enemyArmLayout,
  enemyFocusLayout,
  enemyLegLayout,
  type EnemyArmLayout,
  type EnemyFocusLayout,
};

/** Derive shared limb, melee arm & caster focus layers once at 2× resolution, retaining full textures for static previews. */
export function prepareEnemyLegTextures(scene: Phaser.Scene): void {
  const S = ENEMY_ART_RES;
  const full = 128 * S;

  // 1. Melee legged enemies (chaser/splitter, swift/dasher, brute/guardian, whirlwind/gale, burrower/spine): armless torso + 2 legs + 2 articulated arms
  const meleeForms: ['chaser' | 'swift' | 'brute' | 'whirlwind' | 'burrower', EnemyVariant][] = [
    ['chaser', 'normal'], ['chaser', 'splitter'],
    ['swift', 'normal'], ['swift', 'dasher'],
    ['brute', 'normal'], ['brute', 'guardian'],
    ['whirlwind', 'normal'], ['whirlwind', 'gale'],
    ['burrower', 'normal'], ['burrower', 'spine'],
  ];
  for (const [kind, variant] of meleeForms) {
    const key = `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
    if (scene.textures.exists(`${key}-torso`)) continue;
    const layout = enemyLegLayout(kind)!;

    // Paint armless body + legs onto torso canvas, then slice legs out cleanly (zero arm/shield overlap!)
    const torso = scene.textures.createCanvas(`${key}-torso`, full, full)!;
    torso.context.save();
    torso.context.scale(S, S);
    paintCoreEnemyBodyCanvas(torso.context, kind, false);
    if (variant !== 'normal') paintVariantDetails(torso.context, variant, false);
    torso.context.restore();
    const armlessSource = torso.getSourceImage() as HTMLCanvasElement;

    for (const [side, x] of [['left', layout.left], ['right', layout.right]] as const) {
      const foot = scene.textures.createCanvas(`${key}-${side}`, layout.width * S, (128 - layout.y + LEG_OVERLAP) * S)!;
      const pivot = (side === 'left' ? layout.pivotLeft : layout.pivotRight) - x;
      foot.context.fillStyle = kind === 'chaser' ? '#96354e' : kind === 'swift' ? '#467a47' : kind === 'whirlwind' ? '#464d5e' : kind === 'burrower' ? '#784422' : '#332c2b';
      foot.context.fillRect((pivot - 5) * S, 0, 10 * S, (LEG_OVERLAP + 2) * S);
      foot.context.fillStyle = kind === 'chaser' ? '#eb8192' : kind === 'swift' ? '#a6e36d' : kind === 'whirlwind' ? '#8590a3' : kind === 'burrower' ? '#e0a25e' : '#a88354';
      foot.context.fillRect((pivot - 3) * S, 1 * S, 3 * S, LEG_OVERLAP * S);
      foot.context.drawImage(
        armlessSource,
        x * S, layout.y * S, layout.width * S, (128 - layout.y) * S,
        0, LEG_OVERLAP * S, layout.width * S, (128 - layout.y) * S,
      );
      foot.refresh();
      torso.context.clearRect(x * S, layout.y * S, layout.width * S, (128 - layout.y) * S);
    }
    torso.refresh();

    for (const side of ['left', 'right'] as const) {
      const arm = scene.textures.createCanvas(`${key}-arm-${side}`, full, full)!;
      arm.context.save();
      arm.context.scale(S, S);
      paintMeleeArmCanvas(arm.context, kind, variant, side);
      arm.context.restore();
      arm.refresh();
    }
  }

  // 2. Bomber / Chain Bomber: torso + 2 boiler legs
  for (const variant of ['normal', 'chain'] as const) {
    const key = `enemy-bomber-detail${variant === 'normal' ? '' : `-${variant}`}`;
    if (scene.textures.exists(`${key}-torso`)) continue;
    const layout = enemyLegLayout('bomber')!;
    const source = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
    const torso = scene.textures.createCanvas(`${key}-torso`, full, full)!;
    torso.context.drawImage(source, 0, 0);
    for (const [side, x] of [['left', layout.left], ['right', layout.right]] as const) {
      const foot = scene.textures.createCanvas(`${key}-${side}`, layout.width * S, (128 - layout.y + LEG_OVERLAP) * S)!;
      const pivot = (side === 'left' ? layout.pivotLeft : layout.pivotRight) - x;
      foot.context.fillStyle = '#6b4d3e';
      foot.context.fillRect((pivot - 5) * S, 0, 10 * S, (LEG_OVERLAP + 2) * S);
      foot.context.fillStyle = '#c2936b';
      foot.context.fillRect((pivot - 3) * S, 1 * S, 3 * S, LEG_OVERLAP * S);
      foot.context.drawImage(
        source,
        x * S, layout.y * S, layout.width * S, (128 - layout.y) * S,
        0, LEG_OVERLAP * S, layout.width * S, (128 - layout.y) * S,
      );
      foot.refresh();
      torso.context.clearRect(x * S, layout.y * S, layout.width * S, (128 - layout.y) * S);
    }
    torso.refresh();
  }

  // 3. Articulated caster / floating focus torso + independent staff/orb/arch/hook focus layers
  const casterForms: ['ranged' | 'artillery' | 'priest' | 'hook', EnemyVariant][] = [
    ['ranged', 'normal'], ['ranged', 'volley'],
    ['artillery', 'normal'], ['artillery', 'triple'],
    ['priest', 'normal'], ['priest', 'ward'],
    ['hook', 'normal'], ['hook', 'tether'],
  ];
  for (const [kind, variant] of casterForms) {
    const key = `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
    if (scene.textures.exists(`${key}-torso`)) continue;

    const torso = scene.textures.createCanvas(`${key}-torso`, full, full)!;
    torso.context.save();
    torso.context.scale(S, S);
    if (kind === 'ranged' || kind === 'hook') {
      paintCoreEnemyBodyCanvas(torso.context, kind, false);
      if (variant !== 'normal') paintVariantDetails(torso.context, variant, false);
    } else if (kind === 'artillery') {
      if (variant === 'triple') paintTripleArtilleryBodyCanvas(torso.context, false);
      else paintCoreEnemyBodyCanvas(torso.context, 'artillery', false);
    } else {
      paintSpecialEnemyBodyCanvas(torso.context, 'priest', variant === 'ward' ? 'ward' : 'normal', false);
    }
    torso.context.restore();
    torso.refresh();

    const focus = scene.textures.createCanvas(`${key}-focus`, full, full)!;
    focus.context.save();
    focus.context.scale(S, S);
    if (kind === 'ranged' || kind === 'artillery' || kind === 'hook') {
      paintCoreEnemyFocusCanvas(focus.context, kind, variant);
    } else {
      paintPriestFocusCanvas(focus.context, variant === 'ward' ? 'ward' : 'normal');
    }
    focus.context.restore();
    focus.refresh();
  }
}
