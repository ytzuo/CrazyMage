import { TRIAL_WAVES } from '../game/trial/rules';
import { ARENA_MAPS, ARENA_MAP_SPECS, DEFAULT_MAP, isArenaMap, type ArenaMapId } from '../game/arena/maps';
import { MODE_NAMES, isGameMode, readRecords, formatTime, type GameMode } from '../game/modes';
import type { SchoolArtwork, CharacterGender } from '../game/art/CharacterTextures';
import { SCHOOLS, SCHOOL_INFO, isSchool, type School } from '../game/upgrades/definitions';
import './launcher.css';

export type LaunchReaction = 'cast' | 'float' | 'twirl' | 'salute' | 'startle' | 'overcharge';
type IdleQuirk = 'glance' | 'inspect' | 'charge';

const REACTIONS: readonly LaunchReaction[] = ['cast', 'float', 'twirl', 'salute', 'startle', 'overcharge'];
const REACTION_MS: Record<LaunchReaction, number> = {
  cast: 980,
  float: 1220,
  twirl: 960,
  salute: 920,
  startle: 840,
  overcharge: 1320,
};
const IDLE_QUIRKS: readonly IdleQuirk[] = ['glance', 'inspect', 'charge'];
const IDLE_QUIRK_MS: Record<IdleQuirk, number> = { glance: 1450, inspect: 1550, charge: 1650 };

/** Choose mode, appearance and school before explicitly starting the run. */
export class SchoolPicker {
  private visible:boolean|null=null;
  private mode:GameMode='race';
  private map:ArenaMapId=DEFAULT_MAP;
  private gender:CharacterGender='male';
  private school:School='fire';
  private reactIndex=0;
  private headTap=0;
  private staffTap=0;
  private recentClicks:number[]=[];
  private reactTimer:number|null=null;
  private idleIndex=0;
  private idleDelayTimer:number|null=null;
  private idleClearTimer:number|null=null;
  private abort=new AbortController();
  constructor(
    private host:HTMLElement,
    choose:(school:School,mode:GameMode,gender:CharacterGender,map:ArenaMapId)=>void,
    private artwork:(gender:CharacterGender)=>SchoolArtwork|null,
    private onInteract?:(school:School,reaction:LaunchReaction)=>void,
  ) {
    this.restore();
    host.innerHTML=`<section class="launch-shell">
      <header class="launch-title"><span class="launch-crest" aria-hidden="true">✧</span><h1>失控法师</h1><div class="launch-title-rule" aria-hidden="true"><i></i>◇<i></i></div></header>
      <section class="launch-portrait" aria-label="玩家形象预览">
        <div class="launch-model">
          <svg class="launch-sanctum" viewBox="0 0 640 600" fill="none" aria-hidden="true">
            <g class="sanctum-stone"><path d="M66 536V264C66 110 173 38 320 12C467 38 574 110 574 264V536M93 521V268C93 139 188 68 320 41C452 68 547 139 547 268V521M30 530H128M512 530H610M42 541H119M521 541H598"/><path d="M66 290H93M66 372H93M66 454H93M547 290H574M547 372H574M547 454H574M97 154L119 171M159 79L176 101M543 154L521 171M481 79L464 101"/></g>
            <g class="sanctum-seal"><circle cx="320" cy="281" r="190"/><circle cx="320" cy="281" r="178" stroke-dasharray="2 15"/><circle cx="320" cy="281" r="151"/><path d="M320 91L485 376H155ZM320 471L155 186H485Z"/><path d="M320 65V87M320 475V497M104 281H126M514 281H536M167 128L183 144M457 418L473 434M167 434L183 418M457 144L473 128"/></g>
            <g class="sanctum-floor"><ellipse cx="320" cy="512" rx="238" ry="49"/><ellipse cx="320" cy="512" rx="210" ry="38"/><path d="M82 512L320 474L558 512L320 550ZM320 463V561M110 494L530 531M110 531L530 494"/></g>
          </svg>
          <span class="launch-pulse-ring" aria-hidden="true"></span>
          <span class="launch-pulse-ring launch-pulse-ring-2" aria-hidden="true"></span>
          <span class="launch-orbit" aria-hidden="true"><i class="launch-wisp"></i></span>
          <span class="launch-motes" aria-hidden="true"><i class="launch-mote m1"></i><i class="launch-mote m2"></i><i class="launch-mote m3"></i><i class="launch-mote m4"></i><i class="launch-mote m5"></i></span>
          <span class="launch-sparks" aria-hidden="true"><i class="launch-spark s1"></i><i class="launch-spark s2"></i><i class="launch-spark s3"></i><i class="launch-spark s4"></i></span>
          <span class="launch-model-mage" data-mage-interact role="button" tabindex="0" aria-label="与法师互动"><img class="launch-body" alt="" width="192" height="288"><span class="launch-staff-wrap"><span class="launch-staff-aura" aria-hidden="true"></span><img class="launch-staff" alt="" width="96" height="168"></span></span>
          <span class="launch-spell-effect launch-firebolt" aria-hidden="true"></span><span class="launch-spell-effect launch-icebolt" aria-hidden="true"></span>
          <svg class="launch-spell-effect launch-bolt" viewBox="0 0 160 70" fill="none" aria-hidden="true"><path d="M0 38L32 24L26 40L73 32L65 47L113 39L104 56L157 41M73 32L83 12L80 24L108 8"/></svg>
        </div>
        <div class="launch-model-label"><span id="launch-appearance"></span><strong id="launch-school-name"></strong><span id="launch-spell"></span></div>
      </section>
      <section class="launch-settings" aria-label="本局选择">
        <div class="launch-mode-options" role="group" aria-label="游戏模式"><button data-mode="race" aria-pressed="true"><span>竞速</span><small>20 波</small></button><button data-mode="endless" aria-pressed="false"><span>无尽</span><small aria-hidden="true">∞</small></button><button data-mode="trial" aria-pressed="false"><span>失控试炼</span><small>3 幕</small></button></div>
        <div class="launch-maps" role="group" aria-label="试验场地图">${ARENA_MAPS.map(id => {
          const spec = ARENA_MAP_SPECS[id];
          return `<button class="launch-map map-${id}" data-map="${id}" aria-pressed="${id === DEFAULT_MAP}" aria-label="选择${spec.name}"><span class="map-sym" aria-hidden="true">${spec.symbol}</span><span>${spec.shortName}</span></button>`;
        }).join('')}</div>
        <div class="launch-genders" role="group" aria-label="玩家形象"><button data-gender="male" aria-pressed="true">男法师</button><span aria-hidden="true">/</span><button data-gender="female" aria-pressed="false">女法师</button></div>
        <div class="launch-schools" role="group" aria-label="法术流派">${SCHOOLS.map(school=>{
          const symbol=school==='fire'
            ? '<path d="M33 5C37 20 18 24 22 38C13 33 14 25 15 21C3 35 10 54 30 55C51 56 58 32 43 20C45 31 38 34 36 30C33 24 43 17 33 5Z"/><path class="sigil-core" d="M31 34C33 41 25 42 27 49C37 52 42 43 36 38C37 44 33 43 31 34Z"/>'
            : school==='ice'
              ? '<path d="M32 5V59M9 18L55 46M9 46L55 18M24 10L32 18L40 10M24 54L32 46L40 54M10 28L20 25L18 14M46 50L44 39L54 36M10 36L20 39L18 50M46 14L44 25L54 28"/>'
              : '<path d="M38 4L13 35H29L23 60L52 24H35Z"/><path class="sigil-core" d="M38 4L25 31H35L23 60"/>';
          return `<button class="launch-school school-${school}" data-school="${school}" aria-pressed="false" aria-label="选择${SCHOOL_INFO[school].name}流派"><span class="launch-sigil" aria-hidden="true"><svg viewBox="0 0 64 64">${symbol}</svg></span><span>${SCHOOL_INFO[school].name}</span></button>`;
        }).join('')}</div>
        <p id="launch-record" class="launch-record"></p>
        <div class="launch-start"><p id="launch-summary" class="launch-sr-only" aria-live="polite"></p><button id="start-run" disabled><span aria-hidden="true">✦</span>开始试验<span aria-hidden="true">✦</span></button></div>
        <nav class="launch-guides" aria-label="图鉴">
          <a class="launch-guide" data-bestiary href="./bestiary.html"><span aria-hidden="true">◇</span>敌人图鉴</a>
          <a class="launch-guide" data-upgrades href="./upgrades.html"><span aria-hidden="true">✧</span>强化图鉴</a>
          <a class="launch-guide" data-relics href="./relics.html"><span aria-hidden="true">◈</span>遗物图鉴</a>
        </nav>
      </section>
    </section>`;
    const syncSleep=()=>{
      const sleep=document.hidden||!document.hasFocus();
      host.classList.toggle('preview-sleep',sleep);
      if(sleep)this.stopIdleLoop();
      else if(this.visible)this.scheduleIdleQuirk();
    };
    document.addEventListener('visibilitychange',syncSleep,{signal:this.abort.signal});
    host.classList.toggle('preview-sleep',document.hidden);
    window.addEventListener('blur',()=>{host.classList.add('preview-sleep');this.stopIdleLoop();},{signal:this.abort.signal});
    window.addEventListener('focus',()=>{host.classList.toggle('preview-sleep',document.hidden);if(this.visible&&!document.hidden)this.scheduleIdleQuirk();},{signal:this.abort.signal});
    host.addEventListener('click',event=>{
      if(this.host.hidden)return;
      const target=event.target as Element;
      const mage=target.closest<HTMLElement>('[data-mage-interact]');
      if(mage){this.handleMageClick(event,mage);return;}
      const gender=target.closest<HTMLButtonElement>('[data-gender]')?.dataset.gender;
      if(gender==='male'||gender==='female'){this.gender=gender;this.refreshSelection();return;}
      const map=target.closest<HTMLButtonElement>('[data-map]')?.dataset.map;
      if(map&&isArenaMap(map)){this.map=map;this.refreshSelection();return;}
      const mode=target.closest<HTMLButtonElement>('[data-mode]')?.dataset.mode;
      if(mode&&isGameMode(mode)){this.mode=mode;this.refreshSelection();return;}
      const value=target.closest<HTMLButtonElement>('button[data-school]')?.dataset.school;
      if(value&&isSchool(value)){this.school=value;this.refreshSelection();return;}
      if(target.closest('#start-run')&&!this.host.querySelector<HTMLButtonElement>('#start-run')!.disabled)choose(this.school,this.mode,this.gender,this.map);
    },{signal:this.abort.signal});
    host.addEventListener('keydown',event=>{
      if((event.key==='Enter'||event.key===' ')&&(event.target as Element).closest('[data-mage-interact]')){
        event.preventDefault();this.triggerReaction();return;
      }
      if(event.key!=='Tab')return;
      const buttons=[...host.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]')];
      const current=buttons.indexOf(document.activeElement as HTMLElement);
      event.preventDefault();buttons[(current+(event.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
    },{signal:this.abort.signal});
  }
  update(visible:boolean):void {
    if(visible)this.refreshArtwork();
    if(this.visible===visible)return;
    this.visible=visible;this.host.hidden=!visible;
    this.host.closest('.arena')?.classList.toggle('launching',visible);
    if(!visible){this.clearReaction();this.stopIdleLoop();}
    if(visible){this.refreshSelection();this.scheduleIdleQuirk();}
    if(visible)this.host.querySelector<HTMLButtonElement>(`[data-mode="${this.mode}"]`)?.focus({preventScroll:true});
  }
  /** Resolve click zone & rapid-click combo into rich interactive reactions. */
  private handleMageClick(event:MouseEvent,mage:HTMLElement):void {
    const now=performance.now();
    this.recentClicks=this.recentClicks.filter(t=>now-t<1400);
    this.recentClicks.push(now);
    if(this.recentClicks.length>=3){
      this.recentClicks=[];
      this.triggerReaction('overcharge');
      return;
    }
    const rect=mage.getBoundingClientRect();
    if(rect.width>0&&rect.height>0){
      const rx=(event.clientX-rect.left)/rect.width;
      const ry=(event.clientY-rect.top)/rect.height;
      if(ry<0.34){
        this.triggerReaction(this.headTap++%2===0?'startle':'salute');
        return;
      }
      if(rx>0.65){
        this.triggerReaction(this.staffTap++%2===0?'cast':'overcharge');
        return;
      }
    }
    this.triggerReaction();
  }
  /** Cycle through 6 lively reactions: cast, float, twirl, salute, startle, overcharge. */
  private triggerReaction(forced?:LaunchReaction):void {
    const stage=this.host.querySelector<HTMLElement>('.launch-model');
    if(!stage)return;
    const reaction=forced??REACTIONS[this.reactIndex++%REACTIONS.length];
    this.clearReaction();
    this.stopIdleLoop();
    void stage.offsetWidth;
    stage.dataset.react=reaction;
    this.onInteract?.(this.school,reaction);
    this.reactTimer=window.setTimeout(()=>{
      this.clearReaction();
      if(this.visible&&!this.host.classList.contains('preview-sleep'))this.scheduleIdleQuirk();
    },REACTION_MS[reaction]);
  }
  private clearReaction():void {
    if(this.reactTimer!==null){window.clearTimeout(this.reactTimer);this.reactTimer=null;}
    const stage=this.host.querySelector<HTMLElement>('.launch-model');
    if(stage)delete stage.dataset.react;
  }
  /** Schedule autonomous idle flourishes (glance / inspect / charge) while menu is visible and focused. */
  private scheduleIdleQuirk():void {
    this.stopIdleLoop();
    if(!this.visible||this.host.classList.contains('preview-sleep')||this.reactTimer!==null)return;
    this.idleDelayTimer=window.setTimeout(()=>{
      this.idleDelayTimer=null;
      const stage=this.host.querySelector<HTMLElement>('.launch-model');
      if(!stage||!this.visible||this.host.classList.contains('preview-sleep')||stage.dataset.react)return;
      const quirk=IDLE_QUIRKS[this.idleIndex++%IDLE_QUIRKS.length];
      stage.dataset.idle=quirk;
      this.idleClearTimer=window.setTimeout(()=>{
        this.idleClearTimer=null;
        delete stage.dataset.idle;
        if(this.visible&&!this.host.classList.contains('preview-sleep'))this.scheduleIdleQuirk();
      },IDLE_QUIRK_MS[quirk]);
    },3900);
  }
  private stopIdleLoop():void {
    if(this.idleDelayTimer!==null){window.clearTimeout(this.idleDelayTimer);this.idleDelayTimer=null;}
    if(this.idleClearTimer!==null){window.clearTimeout(this.idleClearTimer);this.idleClearTimer=null;}
    const stage=this.host.querySelector<HTMLElement>('.launch-model');
    if(stage)delete stage.dataset.idle;
  }
  private refreshArtwork():void {
    const art=this.artwork(this.gender);
    if(!art)return;
    this.host.querySelector<HTMLButtonElement>('#start-run')!.disabled=false;
    for(const [selector,url] of [['.launch-body',art[this.school].body],['.launch-staff',art[this.school].staff]]) {
      const image=this.host.querySelector<HTMLImageElement>(selector)!;if(image.src!==url)image.src=url;
    }
  }
  private refreshSelection():void {
    for(const button of this.host.querySelectorAll<HTMLButtonElement>('[data-gender]'))button.setAttribute('aria-pressed',String(button.dataset.gender===this.gender));
    for(const button of this.host.querySelectorAll<HTMLButtonElement>('[data-map]'))button.setAttribute('aria-pressed',String(button.dataset.map===this.map));
    for(const button of this.host.querySelectorAll<HTMLButtonElement>('[data-school]'))button.setAttribute('aria-pressed',String(button.dataset.school===this.school));
    this.host.dataset.launchSchool=this.school;
    this.host.dataset.launchMap=this.map;
    this.host.querySelector('#launch-appearance')!.textContent=this.gender==='male'?'男法师':'女法师';
    this.host.querySelector('#launch-school-name')!.textContent=SCHOOL_INFO[this.school].name+'法师';
    this.host.querySelector('#launch-spell')!.textContent=SCHOOL_INFO[this.school].spell;
    this.host.querySelector('#launch-summary')!.textContent=`${MODE_NAMES[this.mode]} · ${ARENA_MAP_SPECS[this.map].name} · ${this.gender==='male'?'男法师':'女法师'} · ${SCHOOL_INFO[this.school].name}`;
    this.refreshArtwork();this.refreshRecords();this.persist();
  }
  private restore():void {
    try {const saved=JSON.parse(sessionStorage.getItem('mage-launch-choices')??'null');
      if(saved&&isGameMode(saved.mode))this.mode=saved.mode;
      if(saved&&isArenaMap(saved.map))this.map=saved.map;
      if(saved&&(saved.gender==='male'||saved.gender==='female'))this.gender=saved.gender;
      if(saved&&isSchool(saved.school))this.school=saved.school;
    }catch{/* Storage restrictions never block starting a run. */}
  }
  private persist():void {
    try{sessionStorage.setItem('mage-launch-choices',JSON.stringify({mode:this.mode,map:this.map,gender:this.gender,school:this.school}));}catch{/* Optional interface preferences only. */}
  }
  private refreshRecords():void {
    const records=readRecords(this.map);
    for(const button of this.host.querySelectorAll<HTMLButtonElement>('[data-mode]')) button.setAttribute('aria-pressed',String(button.dataset.mode===this.mode));
    this.host.setAttribute('aria-label',`启动页面，${MODE_NAMES[this.mode]}，${ARENA_MAP_SPECS[this.map].name}`);
    const record=records[this.school];
    this.host.querySelector<HTMLElement>('#launch-record')!.textContent=this.mode==='race'
      ? `${ARENA_MAP_SPECS[this.map].name} · 最快通关 ${record?.fastestMs ? formatTime(record.fastestMs) : '—'}`
      : this.mode === 'trial'
      ? `${ARENA_MAP_SPECS[this.map].name} · 试炼最佳 ${record?.trialWaves ?? 0} / ${TRIAL_WAVES} 波`
      : `${ARENA_MAP_SPECS[this.map].name} · 最高完成 ${record?.mostWaves ?? 0} 波`;
  }
  destroy():void{this.clearReaction();this.stopIdleLoop();this.abort.abort();}
}
