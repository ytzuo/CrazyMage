import Phaser from 'phaser';
import { ARENA, PLAYER, type Direction } from '../config';
import { segmentCircleHit } from '../combat/collision';
import type { Player } from '../entities/Player';
import { ENEMY_SHOTS } from './roster';
import { prepareEnemyAttackTextures } from '../art/EnemyAttackTextures';
interface Shot { view: Phaser.GameObjects.Image; direction: Direction; damage: number; age: number }
/** Fixed aim; bounded projectiles are released on hit, expiry, boundary or reset. */
export class EnemyShots {
  private shots: Shot[] = [];
  get count(): number { return this.shots.length; }
  constructor(private scene: Phaser.Scene) {
    prepareEnemyAttackTextures(scene);
  }
  fire(x:number,y:number,direction:Direction,damage:number): boolean {
    if(this.shots.length>=ENEMY_SHOTS.maximum) return false;
    const view=this.scene.add.image(x,y,'enemy-shot-detail').setDepth(11).setRotation(Math.atan2(direction.y,direction.x));
    this.shots.push({view,direction:{...direction},damage,age:0});return true;
  }
  update(delta:number,player:Player): void {
    for(let i=this.shots.length-1;i>=0;i--) {
      const shot=this.shots[i], x=shot.view.x,y=shot.view.y;
      const step=ENEMY_SHOTS.speed*Math.min(delta,ENEMY_SHOTS.lifetime-shot.age)/1000;
      const nextX=x+shot.direction.x*step,nextY=y+shot.direction.y*step;
      shot.age+=delta;shot.view.setPosition(nextX,nextY);
      const hit=segmentCircleHit(x,y,nextX,nextY,player.view.x,player.view.y,PLAYER.radius+ENEMY_SHOTS.radius)!==null;
      if(hit) player.hurt(shot.damage,x,y);
      if(hit||shot.age>=ENEMY_SHOTS.lifetime||nextX<ARENA.inset||nextX>ARENA.width-ARENA.inset||nextY<ARENA.inset||nextY>ARENA.height-ARENA.inset) {
        shot.view.destroy();this.shots.splice(i,1);
      }
    }
  }
  clearWithin(x: number, y: number, radius: number): number {
    const r2 = radius * radius;
    let cleared = 0;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      const dx = shot.view.x - x, dy = shot.view.y - y;
      if (dx * dx + dy * dy <= r2) {
        shot.view.destroy();
        this.shots.splice(i, 1);
        cleared++;
      }
    }
    return cleared;
  }
  reset(): void { for(const shot of this.shots) shot.view.destroy();this.shots.length=0; }
}
