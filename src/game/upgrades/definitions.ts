export type School = 'fire' | 'ice' | 'lightning' | 'water';
export const SCHOOLS: readonly School[] = ['fire', 'ice', 'lightning', 'water'];
export const SCHOOL_INFO = {
  water: {name:'潮汐',spell:'逐浪',symbol:'≋',description:'释放不断展开的弧形水浪，消散留下积水并经水域强化；搭配踏浪位移与巨鲸大招。'},
  fire: {name:'火焰', spell:'火球', symbol:'✹', description:'定向火球，组合多发、穿透、爆炸、灼烧、火区与回旋。'},
  ice: {name:'冰霜', spell:'冰矛', symbol:'❄', description:'远程冰矛自带穿透与寒霜积累，组合追袭、驻留冰棘和碎冰。'},
  lightning: {name:'闪电', spell:'连锁闪电', symbol:'ϟ', description:'定向电击在怪群中跳跃，组合分叉、蓄雷与稳定传导。'},
} as const;
export const isSchool = (value:string): value is School => SCHOOLS.includes(value as School);
export type FireModule = 'damage' | 'multi' | 'pierce' | 'explosion' | 'burn' | 'rebound';
export type IceModule = 'damage' | 'radius' | 'cold' | 'echo' | 'shards' | 'ground';
export type LightningModule = 'damage' | 'chain' | 'range' | 'conduction' | 'fork' | 'charge';
export type WaterModule = 'damage' | 'double' | 'width' | 'flow' | 'pierce' | 'splash' | 'rain' | 'basin' | 'undertow' | 'surge' | 'pressure' | 'tide';
export type SpellModule = WaterModule | FireModule | IceModule | LightningModule;
export type Passive = 'speed' | 'health' | 'shield' | 'cooldown';
export type SkillModule = 'power' | 'reach' | 'tempo';
export type UltimateModule = 'power' | 'reach' | 'mastery';
export type UpgradeEffect = {kind:"water";module:WaterModule} | { kind:'skill'; school:School; module:SkillModule } | { kind: 'ultimate'; school: School; module: UltimateModule } | { kind: 'fire'; module: FireModule } | { kind: 'ice'; module: IceModule } | { kind: 'lightning'; module: LightningModule } | { kind: 'passive'; stat: Passive };
export const SPELL_MAX_LEVEL = 8;
export interface UpgradeDefinition { id: string; name: string; description: string; maxStacks: number; effect: UpgradeEffect }
export const UPGRADES: readonly UpgradeDefinition[] = [
  {id:'water.damage',name:'怒涛',description:'水浪伤害提高 30%。',maxStacks:3,effect:{kind:'water',module:'damage'}},
  {id:'water.double',name:'双重浪涌',description:'第一波水浪后追加一道较弱水浪。',maxStacks:2,effect:{kind:'water',module:'double'}},
  {id:'water.width',name:'排山倒海',description:'提高水浪最大宽度。',maxStacks:2,effect:{kind:'water',module:'width'}},
  {id:'water.flow',name:'奔流不息',description:'提高水浪推进速度和距离。',maxStacks:2,effect:{kind:'water',module:'flow'}},
  {id:'water.pierce',name:'横贯江海',description:'水浪可以穿透更多敌人。',maxStacks:2,effect:{kind:'water',module:'pierce'}},
  {id:'water.splash',name:'飞溅',description:'命中时向周围溅射水弹。',maxStacks:2,effect:{kind:'water',module:'splash'}},
  {id:'water.rain',name:'暴雨',description:'水浪经过路径随机降下水滴攻击。',maxStacks:2,effect:{kind:'water',module:'rain'}},
  {id:'water.basin',name:'水漫金山',description:'增加积水面积。',maxStacks:2,effect:{kind:'water',module:'basin'}},
  {id:'water.undertow',name:'暗流',description:'积水持续牵引附近的非首领敌人。',maxStacks:2,effect:{kind:'water',module:'undertow'}},
  {id:'water.surge',name:'涌潮',description:'水浪经过积水时，从积水两侧生成侧向小浪。',maxStacks:2,effect:{kind:'water',module:'surge'}},
  {id:'water.pressure',name:'水压',description:'提高水浪的推动能力。',maxStacks:2,effect:{kind:'water',module:'pressure'}},
  {id:'water.tide',name:'潮汐之力',description:'水域面积越大，卷入后的强化越高。',maxStacks:2,effect:{kind:'water',module:'tide'}},
  {id:'skill.water.power',name:'惊涛',description:'增加冲浪及终点爆发伤害。',maxStacks:3,effect:{kind:'skill',school:'water',module:'power'}},
  {id:'skill.water.reach',name:'乘风破浪',description:'增加冲浪宽度和位移距离。',maxStacks:3,effect:{kind:'skill',school:'water',module:'reach'}},
  {id:'skill.water.tempo',name:'潮汐循环',description:'缩短踏浪而行冷却时间。',maxStacks:3,effect:{kind:'skill',school:'water',module:'tempo'}},
  {id:'skill.fire.power',name:'烈焰凝聚',description:'提升焰爆的威力。',maxStacks:3,effect:{kind:'skill',school:'fire',module:'power'}},
  {id:'skill.fire.reach',name:'焰浪扩张',description:'扩大焰爆的覆盖范围。',maxStacks:3,effect:{kind:'skill',school:'fire',module:'reach'}},
  {id:'skill.fire.tempo',name:'余火复燃',description:'让焰爆更快充能。',maxStacks:3,effect:{kind:'skill',school:'fire',module:'tempo'}},
  {id:'skill.ice.power',name:'寒霜重压',description:'提升冰棘扇阵的威力。',maxStacks:3,effect:{kind:'skill',school:'ice',module:'power'}},
  {id:'skill.ice.reach',name:'寒潮扩散',description:'扩大冰棘扇阵的覆盖范围。',maxStacks:3,effect:{kind:'skill',school:'ice',module:'reach'}},
  {id:'skill.ice.tempo',name:'冰息循环',description:'让冰棘扇阵更快充能。',maxStacks:3,effect:{kind:'skill',school:'ice',module:'tempo'}},
  {id:'skill.lightning.power',name:'雷光增幅',description:'提升贯雷的威力。',maxStacks:3,effect:{kind:'skill',school:'lightning',module:'power'}},
  {id:'skill.lightning.reach',name:'贯雷延伸',description:'扩大贯雷的覆盖范围。',maxStacks:3,effect:{kind:'skill',school:'lightning',module:'reach'}},
  {id:'skill.lightning.tempo',name:'电能循环',description:'让贯雷更快充能。',maxStacks:3,effect:{kind:'skill',school:'lightning',module:'tempo'}},
  { id: 'fire.damage', name: '灼热增幅', description: '按基础伤害增加 30%，保留其他火球能力。', maxStacks: 2, effect: { kind: 'fire', module: 'damage' } },
  { id: 'fire.multi', name: '多重火球', description: '增加 2 枚扇形弹丸，最多 9 枚；每枚使用强化后伤害的 65%。', maxStacks: 4, effect: { kind: 'fire', module: 'multi' } },
  { id: 'fire.pierce', name: '穿透火球', description: '每枚火球可额外命中 1 个不同目标。', maxStacks: 2, effect: { kind: 'fire', module: 'pierce' } },
  {id:'fire.rebound',name:'回旋焰弹',description:'火球达到命中或飞行上限后折返；回程继承去程贯穿能力，不触发爆炸或灼烧。',maxStacks:2,effect:{kind:'fire',module:'rebound'}},
  {id:'fire.burn',name:'灼烧蔓延',description:'火球命中点燃敌人，死亡传播火种并留下持续伤害火区。',maxStacks:2,effect:{kind:'fire',module:'burn'}},
  { id: 'fire.explosion', name: '冲击爆炸', description: '每枚首次命中产生范围溅射，之后仍可继续穿透；同次施法每个目标最多受到一次溅射。', maxStacks: 1, effect: { kind: 'fire', module: 'explosion' } },
  {id:'ice.ground',name:'落地冰棘',description:'冰矛到达射程末端后驻留地面，持续伤害并减速附近敌人。',maxStacks:2,effect:{kind:'ice',module:'ground'}},
  {id:'ice.shards',name:'碎冰迸射',description:'寒霜中的敌人死亡时迸出冰片，打击并减速附近敌人。',maxStacks:2,effect:{kind:'ice',module:'shards'}},
  { id: 'ice.damage', name: '凛冬冲击', description: '提高冰矛伤害，同时增强已获得的落地冰棘和碎冰伤害。', maxStacks: 2, effect: { kind: 'ice', module: 'damage' } },
  { id: 'ice.radius', name: '冰片迸发', description: '冰矛命中迸出冰片，并使落地冰棘半径增大 50%；继续强化冰片。', maxStacks: 2, effect: { kind: 'ice', module: 'radius' } },
  { id: 'ice.cold', name: '深度寒霜', description: '减速增加 10 个百分点，持续时间增加 0.5 秒；重复命中刷新，不无限叠加。', maxStacks: 2, effect: { kind: 'ice', module: 'cold' } },
  { id: 'ice.echo', name: '冰矛追袭', description: '从角色当前位置追加较短射程冰矛，一次最多四根，移动可铺开落点；每根威力降低。', maxStacks: 3, effect: { kind: 'ice', module: 'echo' } },
  {id:'lightning.fork',name:'分叉电弧',description:'连锁命中时分出较弱电弧，打击主链以外的敌人；继续强化分叉覆盖与威力。',maxStacks:2,effect:{kind:'lightning',module:'fork'}},
  {id:'lightning.charge',name:'蓄雷印记',description:'普攻、贯雷和雷暴追猎命中积累雷印，蓄满放电；敌人死亡也放电，剩余电荷越多，伤害与范围越大。',maxStacks:2,effect:{kind:'lightning',module:'charge'}},
  { id: 'lightning.damage', name: '电能增幅', description: '按基础值增加闪电伤害 30%，所有跳跃保留伤害增幅。', maxStacks: 2, effect: { kind: 'lightning', module: 'damage' } },
  { id: 'lightning.chain', name: '更多跳跃', description: '额外连锁 2 个不同目标，同次施法不重复命中。', maxStacks: 2, effect: { kind: 'lightning', module: 'chain' } },
  { id: 'lightning.range', name: '延伸电弧', description: '按基础值增加首击和连锁距离 25%。', maxStacks: 2, effect: { kind: 'lightning', module: 'range' } },
  { id: 'lightning.conduction', name: '稳定传导', description: '每跳保留的伤害由 80% 提高到 95%，兼容增伤、跳跃与距离强化。', maxStacks: 1, effect: { kind: 'lightning', module: 'conduction' } },
  { id: 'passive.speed', name: '轻盈步伐', description: '基础移动速度 +8%。', maxStacks: 3, effect: { kind: 'passive', stat: 'speed' } },
  { id: 'passive.health', name: '生命扩容', description: '最大生命 +20，同时恢复 20 点生命。', maxStacks: 3, effect: { kind: 'passive', stat: 'health' } },
  { id: 'passive.shield', name: '魔法护盾', description: '护盾容量 +20，10 秒未受伤后恢复；先吸收伤害。', maxStacks: 3, effect: { kind: 'passive', stat: 'shield' } },
  { id: 'passive.cooldown', name: '施法加速', description: '按基础值降低施法冷却 10%，保留当前冷却进度。', maxStacks: 3, effect: { kind: 'passive', stat: 'cooldown' } },
];
/** Boss rewards have their own pool and never consume a normal spell level or passive slot. */
export const ULTIMATE_UPGRADES: readonly UpgradeDefinition[] = [
  {id:'ultimate.water.power',name:'远古巨兽',description:'提高巨鲸及鲸落伤害。',maxStacks:3,effect:{kind:'ultimate',school:'water',module:'power'}},
  {id:'ultimate.water.reach',name:'无垠之海',description:'增大巨鲸体型和鲸落范围。',maxStacks:3,effect:{kind:'ultimate',school:'water',module:'reach'}},
  {id:'ultimate.water.mastery',name:'倾盆暴雨',description:'延长暴雨时间，增加水弹数量。',maxStacks:3,effect:{kind:'ultimate',school:'water',module:'mastery'}},
  { id:'ultimate.fire.power', name:'烈焰洪流', description:'火墙的冲击更强。', maxStacks:3, effect:{kind:'ultimate',school:'fire',module:'power'} },
  { id:'ultimate.fire.reach', name:'燎原之势', description:'火墙向更远处推进。', maxStacks:3, effect:{kind:'ultimate',school:'fire',module:'reach'} },
  { id:'ultimate.fire.mastery', name:'余烬续燃', description:'追加一轮向前推进的火墙。', maxStacks:3, effect:{kind:'ultimate',school:'fire',module:'mastery'} },
  { id:'ultimate.ice.power', name:'极寒冲击', description:'永冬寒域的持续伤害更强。', maxStacks:3, effect:{kind:'ultimate',school:'ice',module:'power'} },
  { id:'ultimate.ice.reach', name:'凛冬疆域', description:'永冬寒域覆盖更广的敌群。', maxStacks:3, effect:{kind:'ultimate',school:'ice',module:'reach'} },
  { id:'ultimate.ice.mastery', name:'永冻冰棺', description:'永冬寒域维持更久，更快积累冻结。', maxStacks:3, effect:{kind:'ultimate',school:'ice',module:'mastery'} },
  { id:'ultimate.lightning.power', name:'天罚重击', description:'每次落雷的威力更强。', maxStacks:3, effect:{kind:'ultimate',school:'lightning',module:'power'} },
  { id:'ultimate.lightning.reach', name:'雷云扩张', description:'雷暴锁定更远处的敌人。', maxStacks:3, effect:{kind:'ultimate',school:'lightning',module:'reach'} },
  { id:'ultimate.lightning.mastery', name:'雷鸣不息', description:'追加一轮追猎落雷。', maxStacks:3, effect:{kind:'ultimate',school:'lightning',module:'mastery'} },
];
export const definition = (id: string): UpgradeDefinition | undefined => [...UPGRADES, ...ULTIMATE_UPGRADES].find(item => item.id === id);
