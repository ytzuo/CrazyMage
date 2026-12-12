import { compileTrial, type PowerId, type Route } from '../trial/rules.ts';
import type { IceEffectsSpec } from '../combat/IceEffectsSpec';
import type { BurnSpec } from '../combat/BurnSpec';
import type { GameMode } from '../modes';
import { skillSpec, type SkillSpec } from '../spells/skillDefinitions.ts';
import { ultimateSpec, type UltimateSpec } from '../ultimates/definitions.ts';
import { FIREBALL, ICE, LIGHTNING, PLAYER } from '../config.ts';
import { definition, SPELL_MAX_LEVEL, UPGRADES, ULTIMATE_UPGRADES, type SkillModule, type UltimateModule, type School, type SpellModule, type Passive, type UpgradeDefinition } from './definitions.ts';
export interface BuildState {
  readonly mode: GameMode;
  readonly powers?: readonly PowerId[];
  readonly route?: Route;
  readonly runId: number;
  readonly revision: number;
  readonly school: School;
  readonly spellLevel: number;
  readonly modules: Readonly<Partial<Record<SpellModule, number>>>;
  readonly skillModules: Readonly<Partial<Record<SkillModule, number>>>;
  readonly ultimateModules: Readonly<Partial<Record<UltimateModule, number>>>;
  readonly passives: Readonly<Partial<Record<Passive, number>>>;
}
export type { FireFieldSpec } from '../combat/BurnSpec';
export interface FireballSpec {
  readonly rebound?: Readonly<{damageMultiplier:number;lifetime:number}> | null;
  readonly burn?: BurnSpec | null;
  readonly damage: number; readonly cooldown: number; readonly count: number;
  readonly maxTargets: number; readonly speed: number; readonly lifetime: number;
  readonly explosion: Readonly<{ radius: number; multiplier: number }> | null;
}
export interface IceSpec {
  readonly reach?:number; readonly speed?:number; readonly hitRadius?:number;
  readonly ground?: Readonly<{damage:number;radius:number;duration:number}> | null;
  readonly effects?: IceEffectsSpec | null;
  readonly damage:number; readonly cooldown:number; readonly radius:number;
  readonly slow:number; readonly duration:number; readonly pulses:number; readonly echoDelay:number;
}
export interface LightningSpec {
  readonly fork?: Readonly<{multiplier:number;range:number;perHop:number;budget:number}> | null;
  readonly charge?: Readonly<{damage:number;radius:number;targets:number;threshold:number;duration:number}> | null;
  readonly damage:number; readonly cooldown:number; readonly range:number;
  readonly jumpRange:number; readonly maxTargets:number; readonly falloff:number;
}
export function waterSpec(m: BuildState['modules'], growth: number, cooldown: number) {
  const damage = 24 * growth * (1 + 0.3 * (m.damage ?? 0));
  const dbl = m.double ?? 0;
  const width = m.width ?? 0;
  const flow = m.flow ?? 0;
  const pierce = m.pierce ?? 0;
  const splash = m.splash ?? 0;
  const rain = m.rain ?? 0;
  const basin = m.basin ?? 0;
  const undertow = m.undertow ?? 0;
  const surge = m.surge ?? 0;
  const pressure = m.pressure ?? 0;
  const tide = m.tide ?? 0;
  return Object.freeze({
    damage,
    cooldown: Math.max(200, 850 * cooldown),
    waveSpeed: Math.min(900, 500 * (1 + 0.2 * flow)),
    range: Math.min(820, 440 + 100 * flow),
    startWidth: Math.min(120, 60 + 10 * width),
    maxWidth: Math.min(340, 160 + 45 * width),
    targets: Math.min(36, 6 + 3 * pierce),
    waterBonus: 0.3,
    tideScale: 0.14 * tide,
    followCount: Math.min(3, dbl),
    followScale: dbl ? 0.55 + 0.05 * Math.min(2, dbl - 1) + 0.12 * Math.max(0, dbl - 3) : 0,
    followDelay: 150,
    splashCount: splash ? Math.min(6, 2 + splash) : 0,
    splashDamage: splash ? damage * (0.35 + 0.1 * (splash - 1)) : 0,
    rainCount: rain ? Math.min(8, 2 + rain) : 0,
    rainDamage: rain ? damage * (0.4 + 0.12 * (rain - 1)) : 0,
    rainRadius: rain ? Math.min(110, 52 + 10 * (rain - 1)) : 0,
    radius: Math.min(160, 70 + 22 * basin),
    duration: 5000,
    pull: Math.min(140, 50 * undertow),
    sideWaves: surge > 0,
    sideDamage: surge ? damage * (0.45 + 0.15 * (surge - 1)) : 0,
    sideRange: surge ? Math.min(340, 210 + 40 * (surge - 1)) : 0,
    sideWidth: surge ? Math.min(130, 84 + 14 * (surge - 1)) : 0,
    push: Math.min(120, 28 + 26 * pressure),
    speed: 1.15,
    tick: 5 * growth,
  });
}
export type WaterSpec = ReturnType<typeof waterSpec>;
export interface EffectiveBuild {
  readonly water: WaterSpec;
  readonly trial?: ReturnType<typeof compileTrial>;
  readonly school: School;
  readonly skill: SkillSpec;
  readonly ultimate: UltimateSpec;
  readonly ice: IceSpec;
  readonly lightning: LightningSpec;
  readonly revision: number;
  readonly player: Readonly<{ speed: number; maximum: number; shield: number }>;
  readonly fireball: FireballSpec;
  readonly breakdown: readonly string[];
}
export const initialBuild = (runId: number, school: School = 'fire', mode: GameMode = 'race'): BuildState => Object.freeze({ mode, runId, revision: 0, school, spellLevel: 1, modules: Object.freeze({}), ultimateModules: Object.freeze({}), skillModules: Object.freeze({}), passives: Object.freeze({}) });
export function stacks(build: BuildState, card: UpgradeDefinition): number {
  if (card.effect.kind === 'skill') return card.effect.school === build.school ? build.skillModules[card.effect.module] ?? 0 : 0;
  if (card.effect.kind === 'ultimate') return card.effect.school === build.school ? build.ultimateModules[card.effect.module] ?? 0 : 0;
  if(card.effect.kind !== 'passive' && card.effect.kind !== build.school) return 0;
  return card.effect.kind !== 'passive' ? build.modules[card.effect.module] ?? 0 : build.passives[card.effect.stat] ?? 0;
}
export function canAcquire(build: BuildState, card: UpgradeDefinition): boolean {
  if (build.mode !== 'endless' && stacks(build, card) >= card.maxStacks) return false;
  if (card.effect.kind === 'ultimate' || card.effect.kind === 'skill') return card.effect.school === build.school;
  if (card.effect.kind !== 'passive') return card.effect.kind === build.school && (build.mode === 'endless' || build.spellLevel < SPELL_MAX_LEVEL);
  return build.mode === 'endless' || !!build.passives[card.effect.stat] || Object.keys(build.passives).length < 3;
}
export function applyUpgrade(build: BuildState, id: string): BuildState {
  const card = definition(id);
  if (!card || !canAcquire(build, card)) throw new Error('Upgrade is unavailable');
  const modules = { ...build.modules };
  const passives = { ...build.passives };
  const ultimateModules = { ...build.ultimateModules };
  const skillModules = { ...build.skillModules };
  if (card.effect.kind === 'skill') skillModules[card.effect.module] = stacks(build, card) + 1;
  else if (card.effect.kind === 'ultimate') ultimateModules[card.effect.module] = stacks(build, card) + 1;
  else if (card.effect.kind !== 'passive') modules[card.effect.module] = stacks(build, card) + 1;
  else passives[card.effect.stat] = stacks(build, card) + 1;
  return Object.freeze({ ...build, revision: build.revision + 1, spellLevel: build.spellLevel + Number(card.effect.kind !== 'passive' && card.effect.kind !== 'ultimate' && card.effect.kind !== 'skill'), modules: Object.freeze(modules), ultimateModules: Object.freeze(ultimateModules), skillModules: Object.freeze(skillModules), passives: Object.freeze(passives) });
}
/** Pure compilation, performed only when a choice is committed. Runtime and UI share this result. */
export function compileBuild(build: BuildState): EffectiveBuild {
  const endless = build.mode === 'endless';
  // Every endless choice adds lasting power even after coverage/object limits are reached.
  const trial = build.mode === 'trial' ? compileTrial(build.powers ?? []) : undefined;
  const growth = endless ? 1+0.02*build.revision : trial?.basicPower ?? 1;
  const m = build.school === 'fire' ? build.modules : {}, i = build.school === 'ice' ? build.modules : {}, l = build.school === 'lightning' ? build.modules : {}, p = build.passives;
  const fireDamage = growth * FIREBALL.damage * (1 + 0.3 * (m.damage ?? 0)) * (1 + (endless ? 0.15 * Math.max(0,(m.multi??0)-4) + 0.1 * Math.max(0,(m.pierce??0)-35) : 0)) * (m.multi ? 0.65 : 1);
  const deathField = m.burn ? Object.freeze({damage:fireDamage*0.18*(1+0.3*((m.burn??1)-1)),radius:Math.min(420,Math.max(90,m.explosion?Math.min(600,80*(1+0.15*((m.explosion??1)-1)))*1.25:90)*(1+0.15*((m.burn??1)-1))),duration:Math.min(6000,3000+500*((m.burn??1)-1))}) : null;
  const fireball = Object.freeze({
    rebound: m.rebound ? Object.freeze({damageMultiplier:0.8*(1+0.25*((m.rebound??1)-1)),lifetime:2200}) : null,
    burn: m.burn ? Object.freeze({field:deathField,damage:fireDamage*0.25*(1+0.35*((m.burn??1)-1)),duration:Math.min(6000,3000+500*((m.burn??1)-1)),radius:Math.min(300,140+20*((m.burn??1)-1)),targets:Math.min(8,3+(m.burn??1)-1)}) : null,
    damage: fireDamage,
    cooldown: Math.max(150, FIREBALL.cooldown * (endless ? 1/(1+0.15*(p.cooldown??0)) : 1 - 0.1 * (p.cooldown ?? 0))),
    count: Math.min(9,1 + 2 * (m.multi ?? 0)), maxTargets: Math.min(36,1 + (m.pierce ?? 0)),
    speed: FIREBALL.speed, lifetime: FIREBALL.lifetime,
    explosion: m.explosion ? Object.freeze({ radius: Math.min(600,80*(1+0.15*((m.explosion??1)-1))), multiplier: 0.35*(1+0.2*((m.explosion??1)-1)) }) : null,
  });
  const iceDamage=growth*32*(1+0.3*(i.damage??0))*(i.echo?0.75:1)*(1+0.2*Math.max(0,(i.echo??0)-3));
  const ice = Object.freeze({reach:560,speed:620,hitRadius:16,ground:i.ground?Object.freeze({damage:iceDamage*0.2*(1+0.3*((i.ground??1)-1)),radius:Math.min(320,90+15*((i.ground??1)-1))*(i.radius?1.5:1),duration:Math.min(5000,3000+400*((i.ground??1)-1))}):null,effects:Object.freeze({
    hitShards:i.radius?Object.freeze({damage:iceDamage*0.35*(1+0.3*((i.radius??1)-1)),targets:Math.min(8,3+(i.radius??1)-1),radius:Math.min(300,180+20*((i.radius??1)-1)),slow:Math.min(0.75,0.3+0.1*(i.cold??0)),duration:1500}):null,
    shards:i.shards?Object.freeze({damage:iceDamage*0.6*(1+0.3*((i.shards??1)-1)),targets:Math.min(8,3+(i.shards??1)-1),radius:Math.min(600,240*(1+0.1*((i.shards??1)-1))),slow:Math.min(0.75,0.3+0.1*(i.cold??0)),duration:Math.min(6000,1500+500*(i.cold??0))}):null,
    frost:Object.freeze({gain:1,threshold:3,duration:1000}),
  }),damage:iceDamage,cooldown:Math.max(400,ICE.cooldown*(endless?1/(1+0.15*(p.cooldown??0)):1-0.1*(p.cooldown??0))),radius:Math.min(900,160*(1+0.25*(i.radius??0))),slow:Math.min(0.75,0.3+0.1*(i.cold??0)),duration:1500+500*(i.cold??0),pulses:Math.min(4,1+(i.echo??0)),echoDelay:180});
  const lightningDamage=growth*20*(1+0.3*(l.damage??0))*(1+0.2*Math.max(0,(l.conduction??0)-1)+0.1*Math.max(0,(l.chain??0)-8));
  const lightning = Object.freeze({damage:lightningDamage,cooldown:Math.max(300,LIGHTNING.cooldown*(endless?1/(1+0.15*(p.cooldown??0)):1-0.1*(p.cooldown??0))),range:Math.min(3000,440*(1+0.25*(l.range??0))),jumpRange:Math.min(2400,180*(1+0.25*(l.range??0))),maxTargets:Math.min(18,3+2*(l.chain??0)),falloff:l.conduction?0.95:0.8,
    fork:l.fork?Object.freeze({multiplier:0.4*(1+0.25*((l.fork??1)-1)),range:Math.min(480,180*(1+0.25*(l.range??0))+20*((l.fork??1)-1)),perHop:Math.min(2,l.fork),budget:8}):null,
    charge:l.charge?Object.freeze({damage:lightningDamage*(1+0.35*((l.charge??1)-1)),radius:Math.min(420,150+25*((l.charge??1)-1)),targets:Math.min(8,4+(l.charge??1)-1),threshold:3,duration:4000}):null,
  });
  return Object.freeze({ revision: build.revision, school:build.school, fireball, ice, lightning, trial, water:waterSpec(build.school==='water'?build.modules:{},growth,endless?1/(1+.15*(p.cooldown??0)):1-.1*(p.cooldown??0)), skill:compileSkill(build,trial), ultimate: compileUltimate(build,trial?.ultimatePower ?? growth),
    player: Object.freeze({ speed: PLAYER.speed * (trial?.speed ?? 1) * (1 + (endless ? 0.8*(p.speed??0)/(10+(p.speed??0)) : 0.08*(p.speed??0))), maximum: (PLAYER.health + 20 * (p.health ?? 0)) * (trial?.health ?? 1), shield: ((trial?.shield ?? 0) + 20 * (p.shield ?? 0)) * (trial?.health ?? 1) }),
    breakdown: Object.freeze([...UPGRADES, ...ULTIMATE_UPGRADES].filter(card => stacks(build, card) > 0).map(card => `${card.name} ×${stacks(build, card)}：${card.description}`)),
  });
}

function compileSkill(build: BuildState, trial: EffectiveBuild['trial']): SkillSpec {
  if (trial) {
    const spec = skillSpec(build.school, build.skillModules);
    return Object.freeze({ ...spec, cooldown: spec.cooldown * trial.skillTime,
      damage: spec.damage * trial.skillPower, initialDamage: spec.initialDamage * trial.skillPower });
  }
  if(build.mode !== 'endless') return skillSpec(build.school,build.skillModules);
  const modules=build.skillModules, spec=skillSpec(build.school,{...modules,tempo:0});
  return Object.freeze({...spec,initialDamage:spec.initialDamage*(1+0.02*build.revision),damage:spec.damage*(1+0.02*build.revision),cooldown:Math.max(1200,spec.cooldown/(1+0.15*(modules.tempo??0))),radius:Math.min(900,spec.radius),reach:Math.min(3000,spec.reach),width:Math.min(280,spec.width)});
}

function compileUltimate(build: BuildState, growth: number): UltimateSpec {
  const spec=ultimateSpec(build.school,build.spellLevel,build.ultimateModules,build.mode==='endless');
  return Object.freeze({...spec,damage:spec.damage*growth,leapDamage:spec.leapDamage*growth,ringDamage:spec.ringDamage*growth,rainDamage:spec.rainDamage*growth});
}
