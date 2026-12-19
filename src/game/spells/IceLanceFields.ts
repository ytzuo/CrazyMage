import type Phaser from 'phaser';
import type { Enemy, EnemySystem } from '../enemies/EnemySystem';
import type { IceSpec } from '../upgrades/build';
const ZERO_DIR = { x: 0, y: 0 } as const;
interface Field {x:number;y:number;remaining:number;spec:IceSpec;views:Phaser.GameObjects.Image[]}
/** Shared tick; overlapping grounded lances only apply the strongest field damage. */
export class IceLanceFields {
  private fields:Field[]=[];
  private enemySnap:Enemy[]=[];
  private wait=300;
  get count():number{return this.fields.length;}
  constructor(private scene:Phaser.Scene){}
  add(x:number,y:number,spec:IceSpec):void {
    if(!spec.ground)return;
    if(this.fields.length>=12)for(const view of this.fields.shift()!.views)view.destroy();
    const views=[this.scene.add.image(x,y,'ice-domain-detail').setDepth(5).setDisplaySize(spec.ground.radius*2,spec.ground.radius*2),
      this.scene.add.image(x,y,'ice-ground-spike').setOrigin(0.5,0.9).setDepth(7).setDisplaySize(36,72)];
    this.fields.push({x,y,spec,remaining:spec.ground.duration,views});
  }
  update(delta:number,enemies:EnemySystem):boolean {
    for(let i=this.fields.length-1;i>=0;i--){
      const field=this.fields[i];field.remaining-=delta;
      if(field.remaining<=0){for(const view of field.views)view.destroy();this.fields.splice(i,1);continue;}
      for(const view of field.views)view.setAlpha(Math.min(1,field.remaining/300));
    }
    if(!this.fields.length){this.wait=300;return false;}
    this.wait-=delta;if(this.wait>0)return false;this.wait+=300;
    const cleared=enemies.waves.cleared;
    const eCount=enemies.enemies.length;
    this.enemySnap.length=eCount;
    for(let i=0;i<eCount;i++)this.enemySnap[i]=enemies.enemies[i];
    for(let i=0;i<eCount;i++){
      const enemy=this.enemySnap[i];
      if(enemy.spawning>0||enemy.burrowed||enemy.health.dead)continue;
      let strongest:Field|undefined;
      const ex=enemy.view.x,ey=enemy.view.y,er=enemy.spec.radius;
      for(let j=0;j<this.fields.length;j++){
        const field=this.fields[j];
        const dx=ex-field.x,dy=ey-field.y,r=field.spec.ground!.radius+er;
        if(dx*dx+dy*dy<=r*r && (!strongest||field.spec.ground!.damage>strongest.spec.ground!.damage))strongest=field;
      }
      if(strongest&&enemies.hit(enemy,strongest.spec.ground!.damage,ZERO_DIR,'spell',null,true))enemies.slow(enemy,strongest.spec.slow,500);
      if(enemies.waves.cleared!==cleared){this.enemySnap.length=0;this.reset();return true;}
    }
    this.enemySnap.length=0;
    if(enemies.anchorCount)for(let j=0;j<this.fields.length;j++)enemies.damageAnchorsCircle(this.fields[j].x,this.fields[j].y,this.fields[j].spec.ground!.radius,this.fields[j].spec.ground!.damage);
    return false;
  }
  reset():void{for(const field of this.fields)for(const view of field.views)view.destroy();this.fields.length=0;this.enemySnap.length=0;this.wait=300;}
}
