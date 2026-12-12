import Phaser from 'phaser';
import { CATALOG, demoModes, type DemoMode } from './catalog';
import { enemySpec, type EnemyKind } from '../game/enemies/roster';
import { PLAYER } from '../game/config';
import { FOUNDRY, type FoundryMove } from '../game/enemies/FoundryRules';
import type { PreviewScene } from './PreviewScene';
const modes:DemoMode[]=['movement','attack','mechanic'];
const stats=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b);return {mean:values.reduce((a,b)=>a+b,0)/values.length,p95:sorted[Math.floor(sorted.length*.95)],over25:values.filter(x=>x>25).length};};
/** Dynamically imported in development only; no diagnostic UI ships in the book. */
export function installVerification(scene:PreviewScene,host:HTMLElement,restore:()=>void):void {
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='开发验证';
  const result=document.createElement('pre');result.id='verification-result';
  const checkButton=document.createElement('button');checkButton.id='verify-book';checkButton.textContent='检查全部形态';
  const sampleButton=document.createElement('button');sampleButton.id='sample-book';sampleButton.textContent='三轮动作采样';
  const stressButton=document.createElement('button');stressButton.id='stress-book';stressButton.textContent='三分钟巡检';
  details.append(summary,checkButton,sampleButton,stressButton,result);host.append(details);
  let running=false;
  const write=(data:unknown)=>result.textContent=JSON.stringify(data,null,2);
  const begin=()=>{if(running||!scene.booted)return false;running=true;checkButton.disabled=sampleButton.disabled=stressButton.disabled=true;return true;};
  const end=(data:unknown)=>{running=false;scene.validating=false;write(data);checkButton.disabled=sampleButton.disabled=stressButton.disabled=false;scene.pause();restore();};
  const bounded=()=>{const d=scene.diagnostics();return d.actors<=4&&d.shots<=32&&d.guardianZones<=24&&d.lines<=12&&d.orbs<=18&&d.ghosts<=6&&d.anchors<=24&&d.astroBeams<=24&&d.elites<=4&&d.moltenTrails<=16&&d.frostFields<=3&&(d.foundry?.anvils??0)<=2&&(d.foundry?.groundZones??0)<=FOUNDRY.enragedSlagCount;};
  checkButton.onclick=()=>{
    if(!begin())return;scene.pause();scene.validating=true;scene.clearForCheck();const baseline=scene.diagnostics(),reports:string[]=[];
    try {
      for(const entry of CATALOG)for(const form of entry.forms)for(const demo of demoModes(entry,form)) {
        for(const move of demo==='movement'?['']:(entry.moves?.map(m=>m.id)??[''])) {
          scene.configure({entry,form,demo,move,wave:entry.firstWave,growth:'race'});
          const spec=enemySpec(entry.kind,entry.firstWave);if(!Number.isFinite(spec.health)||spec.health<=0)throw Error('Invalid stats');
          for(let i=0;i<240;i++){
            scene.advance(50);if(!bounded())throw Error('Object budget exceeded');
            const d=scene.diagnostics();if(demo!=='movement'&&entry.moves&&d.bossStarted&&d.bossMove!==move)throw Error('Selected boss move changed');
          }
          reports.push(form.name+'/'+demo+(move?'/'+move:''));
          scene.clearForCheck();const after=scene.diagnostics();
          if(after.roots!==baseline.roots||after.rigs!==0||after.shots!==0||after.lines!==0||after.orbs!==0||after.anchors!==0||after.astroBeams!==0||after.elites!==0||after.moltenTrails!==0||after.frostFields!==0||after.textures!==baseline.textures)throw Error('Replay leaked resources / textures');
        }
      }
      const foundry = CATALOG.find(entry => entry.kind === 'foundry')!;
      for (let i = 0; i < 10; i++) {
        scene.configure({ entry: foundry, form: foundry.forms[i % 2], demo: 'movement', move: '', wave: foundry.firstWave, growth: 'race' });
        const before = scene.diagnostics();
        scene.advance(50);
        const moving = scene.diagnostics();
        if (moving.rigs !== 1 || moving.phase?.x === before.phase?.x) throw Error('Foundry rig did not move');
        scene.freeze();
        const frozen = scene.diagnostics();
        scene.advance(50);
        if (scene.diagnostics().phase?.x !== frozen.phase?.x) throw Error('Foundry rig moved while frozen');
        scene.clearForCheck();
        const after = scene.diagnostics();
        if (after.roots !== baseline.roots || after.rigs !== 0 || after.textures !== baseline.textures) throw Error('Foundry replay leaked resources');
      }
      const playFoundry = (move: FoundryMove, half = true) => scene.configure({
        entry: foundry, form: foundry.forms[half ? 1 : 0], demo: 'attack', move, wave: foundry.firstWave, growth: 'race',
      });
      const advanceFoundry = (phase: string) => {
        for (let i = 0; i < 240; i++) {
          scene.advance(50);
          if (scene.diagnostics().foundry?.phase === phase) return;
        }
        throw Error('Foundry did not reach ' + phase);
      };
      playFoundry('flow');
      advanceFoundry('drop');
      if (scene.diagnostics().movementBlockers.length !== 0) throw Error('Anvils blocked movement during their warning');
      advanceFoundry('aim');
      const landedAnvils = scene.diagnostics().movementBlockers;
      if (landedAnvils.length !== 2) throw Error('Landed anvils did not block movement');
      scene.mechanicAction();
      const targetAtAnvil = scene.diagnostics().targetPosition;
      if (!landedAnvils.some(anvil => Math.abs(Math.hypot(targetAtAnvil.x - anvil.x, targetAtAnvil.y - anvil.y)
        - anvil.radius - PLAYER.radius) <= 0.01)) {
        throw Error('Player did not stop at the anvil');
      }
      advanceFoundry('idle');
      if (scene.diagnostics().movementBlockers.length !== 0) throw Error('Finished anvil attack left movement blockers behind');
      playFoundry('flow');
      advanceFoundry('repeat');
      advanceFoundry('warning');
      const second = scene.diagnostics().foundry;
      if (second?.shot !== 2 || second.wait !== 1100) throw Error('Second flow skipped its warning');
      scene.freeze();
      if (scene.diagnostics().movementBlockers.length !== 0 || scene.diagnostics().foundry?.anvils !== 0 || scene.diagnostics().foundry?.phase !== 'idle') throw Error('Freezing a flow left props behind');
      playFoundry('stomp');
      advanceFoundry('stomp');
      const stompHealth = scene.diagnostics().targetHealth;
      advanceFoundry('stomp-burst');
      if (scene.diagnostics().targetHealth >= stompHealth) throw Error('Stomp did not hit a nearby target');
      for (const half of [false, true]) {
        playFoundry('wave', half);
        advanceFoundry('wave-warning');
        const waveHealth = scene.diagnostics().targetHealth;
        advanceFoundry('wave-active');
        if (scene.diagnostics().targetHealth !== waveHealth) throw Error('Wave hit during its warning');
        if (scene.diagnostics().foundry?.shot !== 1) throw Error('Wave cast did not begin with a single front');
        scene.advance(FOUNDRY.waveFollowDelay - 1);
        if (scene.diagnostics().foundry?.shot !== 1) throw Error('Second wave launched before the interval');
        scene.advance(1);
        const secondWave = scene.diagnostics().foundry;
        if (secondWave?.shot !== 2 || secondWave.groundZones !== 2) throw Error('Both wave fronts were not visible together');
        let waveHit = false;
        for (let i = 0; i < 20 && !waveHit; i++) {
          scene.advance(50);
          waveHit = scene.diagnostics().targetHealth < waveHealth;
        }
        if (!waveHit) throw Error('Moving wave missed the target inside its path');
        advanceFoundry('idle');
        if (scene.diagnostics().foundry?.groundZones !== 0) throw Error('Completed fire waves left a front behind');
      }
      playFoundry('wave');
      advanceFoundry('wave-active');
      scene.freeze();
      if (scene.diagnostics().foundry?.groundZones !== 0) throw Error('Freezing a wave left its hazard behind');
      for (let i = 0; i < 12; i++) scene.advance(50);
      if (scene.diagnostics().foundry?.groundZones !== 0) throw Error('An interrupted cast launched a late second wave');
      for (const half of [false, true]) {
        playFoundry('slag', half);
        advanceFoundry('slag');
        const health = scene.diagnostics().targetHealth;
        const expected = half ? FOUNDRY.enragedSlagCount : FOUNDRY.slagCount;
        let landed = false, locked = 0, slagHit = false;
        for (let i = 0; i < 80; i++) {
          scene.advance(50);
          const state = scene.diagnostics();
          const fields = state.foundry!;
          locked = Math.max(locked, fields.slagLocked);
          landed ||= fields.slagActive > 0;
          slagHit ||= state.targetHealth < health;
          if (fields.phase === 'idle') break;
        }
        if (locked !== expected || !landed || !slagHit) throw Error('Slag count or ground hit did not match its phase');
        if (scene.diagnostics().foundry?.groundZones !== 0) throw Error('Expired slag left zones behind');
      }
      playFoundry('slag');
      advanceFoundry('slag');
      scene.advance(FOUNDRY.slagWarning);
      scene.freeze();
      if (scene.diagnostics().foundry?.groundZones !== 0) throw Error('Freezing slag left zones behind');
      scene.clearForCheck();
      if (scene.diagnostics().roots !== baseline.roots) throw Error('Foundry attacks leaked display objects');
      for(let i=0;i<10;i++){
        const weaverEntry = CATALOG.find(e => e.kind === 'weaver')!;
        scene.configure({entry:weaverEntry,form:weaverEntry.forms[1],demo:'attack',move:'orbs',wave:20,growth:'race'});
        scene.advance(50);scene.freeze();scene.clearForCheck();
        if(scene.diagnostics().roots!==baseline.roots)throw Error('Frozen reset leaked');
      }
      const runMechanic=(kind:EnemyKind,formIndex:number,ms:number)=>{
        const entry=CATALOG.find(item=>item.kind===kind)!;scene.configure({entry,form:entry.forms[formIndex],demo:'mechanic',move:'',wave:entry.firstWave,growth:'race'});
        for(let t=0;t<ms;t+=50)scene.advance(50);return scene.diagnostics();
      };
      let state=runMechanic('chaser',1,1800);if(state.actors!==2||state.phase?.health!==0)throw Error('Splitter demonstration failed');
      state=runMechanic('brute',1,1250);if(state.phase?.health!==enemySpec('brute',4).health)throw Error('First shield block demonstration failed');
      for(let t=0;t<600;t+=50)scene.advance(50);
      if(scene.diagnostics().phase!.health>=enemySpec('brute',4).health)throw Error('Second shield hit demonstration failed');
      state=runMechanic('bomber',0,1500);if(state.actors!==1||state.phase?.health!==0)throw Error('Friendly bomb demonstration failed');
      state=runMechanic('priest',0,1800);if(state.protection.shields!==2||state.allies[0].health>=state.allies[0].maximum)throw Error('Priest shield demonstration failed');
      state=runMechanic('priest',1,3000);if(state.protection.wards!==1||state.allies[0].x!==1330)throw Error('Ward exit demonstration failed');
      scene.freeze();if(scene.diagnostics().protection.wards!==0)throw Error('Ward freeze demonstration failed');
      scene.clearForCheck();if(scene.diagnostics().roots!==baseline.roots)throw Error('Mechanism checks leaked');
      end({passed:true,forms:CATALOG.reduce((n,e)=>n+e.forms.length,0),scenarios:reports.length,baselineRoots:baseline.roots,textures:baseline.textures,reports});
    }catch(error){end({passed:false,error:String(error),reports});}
  };
  sampleButton.onclick=()=>{
    if(!begin())return;const original={...scene.selection};scene.validating=true;scene.resume();
    let trial=0,frames=0,start=0,last=0,cpu:number[]=[],intervals:number[]=[],rows:unknown[]=[];
    const sampleModes = original.entry.kind === 'foundry' ? demoModes(original.entry, original.form) : modes;
    const setup=()=>{scene.configure({...original,demo:sampleModes[trial%sampleModes.length]});frames=0;last=0;cpu=[];intervals=[];};
    const before=()=>start=performance.now();
    const after=()=>{
      const now=performance.now();cpu.push(now-start);if(last)intervals.push(now-last);last=now;
      if(++frames<120)return;rows.push({trial:Math.floor(trial/sampleModes.length)+1,mode:sampleModes[trial%sampleModes.length],cpu:stats(cpu),frame:stats(intervals)});
      if(++trial<3*sampleModes.length)setup();else{scene.events.off(Phaser.Scenes.Events.PRE_UPDATE,before);scene.game.events.off(Phaser.Core.Events.POST_RENDER,after);
        end({passed:true,viewport:[scene.scale.width,scene.scale.height],dpr:devicePixelRatio,userAgent:navigator.userAgent,rows,note:'Warm Vite dev book, one real actor, 120 rendered frames per trial. CPU PRE_UPDATE to POST_RENDER excludes GPU. New standalone page; no comparable before-page baseline. First-cast warning may extend beyond the short sample.'});}
    };
    setup();scene.events.on(Phaser.Scenes.Events.PRE_UPDATE,before);scene.game.events.on(Phaser.Core.Events.POST_RENDER,after);
  };
  stressButton.onclick=()=>{
    if(!begin())return;scene.validating=true;scene.speed=1;scene.resume();
    const selected = scene.selection.entry;
    const focusedFoundry = selected.kind === 'foundry';
    const cases = (focusedFoundry ? [selected] : CATALOG).flatMap(entry => entry.forms.map(form => ({ entry, form })));
    let index=0,total=0,part=0,frames=0,last=0,maxActors=0,maxRoots=0,maxShots=0,maxLines=0,maxOrbs=0;
    let maxAnvils = 0, maxGroundZones = 0;
    const foundryMoves = new Set<string>();
    const intervals:number[]=[];
    const setup=()=>{
      const c = cases[index % cases.length], available = demoModes(c.entry, c.form);
      const demo = focusedFoundry ? 'attack' : available[(index + Math.floor(index / cases.length)) % available.length];
      const move = c.entry.kind === 'foundry' ? c.entry.moves?.[Math.floor(index / cases.length) % c.entry.moves.length].id ?? ''
        : c.entry.kind === 'weaver' ? 'orbs' : c.entry.kind === 'boss' ? 'charge' : c.entry.kind === 'astrolabe' ? 'prism' : '';
      scene.configure({ ...c, demo, move, wave: c.entry.firstWave, growth: 'race' });
    };
    const record=(_time:number,delta:number)=>{
      const step=Math.min(delta,50);total+=step;part+=step;frames++;const d=scene.diagnostics();
      maxAnvils = Math.max(maxAnvils, d.foundry?.anvils ?? 0);
      maxGroundZones = Math.max(maxGroundZones, d.foundry?.groundZones ?? 0);
      const foundry = d.foundry;
      if (foundry?.last && (foundry.phase === 'burst' || foundry.phase === 'stomp-burst' || foundry.phase === 'wave-active' || foundry.slagActive > 0)) {
        foundryMoves.add(foundry.last);
      }
      maxActors=Math.max(maxActors,d.actors);maxRoots=Math.max(maxRoots,d.roots);maxShots=Math.max(maxShots,d.shots);maxLines=Math.max(maxLines,d.lines);maxOrbs=Math.max(maxOrbs,d.orbs);
      const now=performance.now();if(last)intervals.push(now-last);last=now;
      if(!bounded()){scene.events.off(Phaser.Scenes.Events.UPDATE,record);end({passed:false,error:'Object budget exceeded',d});return;}
      if(part>=6000){part=0;index++;setup();}
      if(frames%120===0)write({running:true,seconds:Math.floor(total/1000),encounters:index+1,maxActors,maxRoots,maxShots,maxLines,maxOrbs});
      if(total>=180000){scene.events.off(Phaser.Scenes.Events.UPDATE,record);scene.clearForCheck();const final=scene.diagnostics();
        end({passed:final.actors===0&&final.rigs===0&&final.roots===3&&(!focusedFoundry||(maxAnvils===2&&foundryMoves.size===selected.moves?.length)),
          seconds:total/1000,frames,encounters:index+1,maxActors,maxRoots,maxShots,maxLines,maxOrbs,maxAnvils,maxGroundZones,foundryMoves:[...foundryMoves],afterReset:final,frame:stats(intervals),
          scope:focusedFoundry ? 'Foundry Lord, both forms and attacks, switches every six active seconds.'
            : 'Real-time book animation across catalog forms and their available demonstration modes.'});}
    };
    setup();scene.events.on(Phaser.Scenes.Events.UPDATE,record);
  };
}
