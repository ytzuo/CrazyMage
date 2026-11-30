import Phaser from 'phaser';
import type { Direction } from '../config';
import type { School } from '../upgrades/definitions';
import { SCHOOL_COLOR } from '../effects/CombatEffects';

/** One cached arrow at the player's feet; no range or landing-point preview. */
export class AimIndicator {
  private arrow:Phaser.GameObjects.Image;
  constructor(scene:Phaser.Scene){
    if(!scene.textures.exists('player-aim-arrow')){
      const tex=scene.textures.createCanvas('player-aim-arrow',40,32)!;
      const c=tex.context;
      c.lineJoin='round';c.lineCap='round';
      // Soft halo behind chevron dart (white base so school tint colors it cleanly)
      const g=c.createRadialGradient(22,16,2,22,16,16);
      g.addColorStop(0,'rgba(255,255,255,0.42)');
      g.addColorStop(1,'rgba(255,255,255,0)');
      c.fillStyle=g;c.fillRect(0,0,40,32);
      // Outer crisp dark outline + faceted arcane chevron dart
      c.fillStyle='#ffffff';c.strokeStyle='#111c19';c.lineWidth=3.2;
      c.beginPath();c.moveTo(8,5);c.lineTo(32,16);c.lineTo(8,27);c.lineTo(15,16);c.closePath();
      c.stroke();c.fill();
      // Inner recessed tail notch
      c.fillStyle='rgba(20,30,28,0.35)';
      c.beginPath();c.moveTo(11,10);c.lineTo(22,16);c.lineTo(11,22);c.lineTo(15,16);c.closePath();c.fill();
      tex.refresh();
    }
    this.arrow=scene.add.image(0,0,'player-aim-arrow').setDepth(11).setDisplaySize(26,22).setVisible(false);
  }
  update(x:number,y:number,school:School,aim:Direction):void {
    this.arrow.setVisible(true).setTint(SCHOOL_COLOR[school]).setPosition(x+aim.x*80,y-8+aim.y*80).setRotation(Math.atan2(aim.y,aim.x));
  }
  hide():void{this.arrow.setVisible(false);}
  destroy():void{this.arrow.destroy();}
}
