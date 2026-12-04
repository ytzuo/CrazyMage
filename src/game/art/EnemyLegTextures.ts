import type Phaser from 'phaser';
import type { EnemyKind } from '../enemies/roster';
import type { EnemyVariant } from '../enemies/variants';
import {
  ENEMY_ART_RES,
  ENEMY_LEGS,
  LEG_OVERLAP,
  enemyFocusLayout,
  enemyLegLayout,
  type EnemyFocusLayout,
} from '../enemies/enemyAnimation';
import {
  paintCoreEnemyBodyCanvas,
  paintCoreEnemyFocusCanvas,
  paintTripleArtilleryBodyCanvas,
  paintVariantDetails,
} from './EnemyModelDetails';
import { paintPriestFocusCanvas, paintSpecialEnemyBodyCanvas } from './SpecialEnemyTextures';

export { ENEMY_ART_RES, ENEMY_LEGS, LEG_OVERLAP, enemyFocusLayout, enemyLegLayout, type EnemyFocusLayout };

/** Derive shared limb & caster focus layers once at 2× resolution, retaining full textures for static previews. */
export function prepareEnemyLegTextures(scene: Phaser.Scene): void {
  const S = ENEMY_ART_RES;
  const full = 128 * S;
  const forms: [EnemyKind, EnemyVariant][] = [
    ['chaser', 'normal'], ['chaser', 'splitter'],
    ['swift', 'normal'], ['swift', 'dasher'],
    ['brute', 'normal'], ['brute', 'guardian'],
    ['bomber', 'normal'], ['bomber', 'chain'],
  ];
  for (const [kind, variant] of forms) {
    const key = `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
    if (scene.textures.exists(`${key}-torso`)) continue;
    const layout = enemyLegLayout(kind)!;
    const source = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
    const torso = scene.textures.createCanvas(`${key}-torso`, full, full)!;
    torso.context.drawImage(source, 0, 0);
    for (const [side, x] of [['left', layout.left], ['right', layout.right]] as const) {
      const foot = scene.textures.createCanvas(`${key}-${side}`, layout.width * S, (128 - layout.y + LEG_OVERLAP) * S)!;
      const pivot = (side === 'left' ? layout.pivotLeft : layout.pivotRight) - x;
      // Hidden upper shins overlap the torso, keeping joints connected through a stride.
      foot.context.fillStyle = kind === 'chaser' ? '#6f3e56' : kind === 'swift' ? '#35563b' : kind === 'brute' ? '#332c2b' : '#6b4d3e';
      foot.context.fillRect((pivot - 5) * S, 0, 10 * S, (LEG_OVERLAP + 2) * S);
      foot.context.fillStyle = kind === 'chaser' ? '#b8768c' : kind === 'swift' ? '#89ba60' : kind === 'brute' ? '#a88354' : '#c2936b';
      foot.context.fillRect((pivot - 3) * S, 1 * S, 3 * S, LEG_OVERLAP * S);
      foot.context.drawImage(
        source,
        x * S, layout.y * S, layout.width * S, (128 - layout.y) * S,
        0, LEG_OVERLAP * S, layout.width * S, (128 - layout.y) * S,
      );
      foot.refresh();
      torso.context.clearRect(x * S, layout.y * S, layout.width * S, (128 - layout.y) * S);
    }
    // The shield tip belongs to the arm, not the left foot.
    if (variant === 'guardian') {
      torso.context.save();
      torso.context.beginPath();
      torso.context.moveTo(10 * S, 61 * S);
      for (const [x, y] of [[44, 53], [52, 83], [32, 113], [9, 93]]) torso.context.lineTo(x * S, y * S);
      torso.context.closePath();
      torso.context.clip();
      torso.context.drawImage(source, 0, 0);
      torso.context.restore();
      const left = scene.textures.get(`${key}-left`) as Phaser.Textures.CanvasTexture;
      left.context.save();
      left.context.globalCompositeOperation = 'destination-out';
      left.context.beginPath();
      for (const [i, [x, y]] of [[10, 61], [44, 53], [52, 83], [32, 113], [9, 93]].entries()) {
        if (i === 0) left.context.moveTo((x - layout.left) * S, (y - layout.y + LEG_OVERLAP) * S);
        else left.context.lineTo((x - layout.left) * S, (y - layout.y + LEG_OVERLAP) * S);
      }
      left.context.closePath();
      left.context.fill();
      left.context.restore();
      left.refresh();
    }
    torso.refresh();
  }

  // Articulated caster torso + independent floating staff/orb/arch focus layers (at most 1 extra image per caster).
  const casterForms: ['ranged' | 'artillery' | 'priest', EnemyVariant][] = [
    ['ranged', 'normal'], ['ranged', 'volley'],
    ['artillery', 'normal'], ['artillery', 'triple'],
    ['priest', 'normal'], ['priest', 'ward'],
  ];
  for (const [kind, variant] of casterForms) {
    const key = `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
    if (scene.textures.exists(`${key}-torso`)) continue;

    const torso = scene.textures.createCanvas(`${key}-torso`, full, full)!;
    torso.context.save();
    torso.context.scale(S, S);
    if (kind === 'ranged') {
      paintCoreEnemyBodyCanvas(torso.context, 'ranged', false);
      if (variant === 'volley') paintVariantDetails(torso.context, 'volley', false);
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
    if (kind === 'ranged' || kind === 'artillery') {
      paintCoreEnemyFocusCanvas(focus.context, kind, variant);
    } else {
      paintPriestFocusCanvas(focus.context, variant === 'ward' ? 'ward' : 'normal');
    }
    focus.context.restore();
    focus.refresh();
  }
}
