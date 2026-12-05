import type { EnemyKind } from '../game/enemies/roster.ts';
import { VARIANTS, type EnemyVariant } from '../game/enemies/variants.ts';
import { ELITE_CONFIG, type EliteAffix } from '../game/enemies/eliteRules.ts';

export type DemoMode = 'movement' | 'attack' | 'mechanic';
export type EntryGroup = 'normal' | 'elite' | 'boss';

export interface Form {
  label: string;
  name: string;
  variant: EnemyVariant;
  elite?: EliteAffix;
  hullKind?: EnemyKind;
  accentHex?: string;
  half?: boolean;
  attack: string[];
  mechanics: string[];
  action?: string;
}

export interface Entry {
  kind: EnemyKind;
  group: EntryGroup;
  name: string;
  role: string;
  firstWave: number;
  forms: Form[];
  moves?: { id: string; label: string; description: string; halfDescription?: string }[];
}

const form = (
  name: string,
  attack: string[],
  mechanics: string[],
  variant: EnemyVariant = 'normal',
  action?: string,
): Form => ({
  label: variant === 'normal' ? '普通形态' : '特殊形态',
  name,
  attack,
  mechanics,
  variant,
  action,
});

const eliteForm = (
  label: string,
  name: string,
  elite: EliteAffix,
  hullKind: EnemyKind,
  accentHex: string,
  attack: string[],
  mechanics: string[],
  action?: string,
): Form => ({
  label,
  name,
  variant: 'normal',
  elite,
  hullKind,
  accentHex,
  attack,
  mechanics,
  action,
});

export const CATALOG: Entry[] = [
  {
    kind: 'chaser', group: 'normal', name: '追击怪', role: '近战 · 追击', firstWave: 1, forms: [
      form('追击怪',
        ['进入 50 的攻击距离后，橙色圆环预警 0.3 秒，再进行近战挥击。', '受击会打断蓄力；移动步频随实际位移和减速变化。'],
        ['沿直线追击，没有突进或远程能力。', '同类越多，越容易限制退路；基础冷却 1.2 秒。']),
      form('分裂怪',
        ['保留追击怪的近战预警和挥击。', '死亡后出现两只更小的追击怪，短暂出生预警后继续追击。'],
        ['碎片体型 65%、生命 45%、攻击 60%、速度 115%；出生预警 0.35 秒。', '碎片不会再次分裂；它们都计入原波次，全部击杀才算清波。'], 'splitter', '击杀母体 · 看分裂'),
    ],
  },
  {
    kind: 'swift', group: 'normal', name: '迅捷怪', role: '近战 · 快速', firstWave: 2, forms: [
      form('迅捷怪',
        ['移速 160，近身 40 范围内预警 0.35 秒后攻击。', '停步、蓄力和受击时收住腿部动作，基础冷却 1 秒。'],
        ['普通形态没有冲刺，靠持续快速追击形成压力。']),
      form('突刺怪',
        ['260 距离内显示 0.55 秒直线预警；随后突刺 0.3 秒。', '突刺速度 780，方向在蓄力时锁定，一次突刺最多造成一次接触伤害。'],
        ['不追踪已经移动的目标；减速降低突刺位移。', '受击或冻结能取消蓄力与突刺，基础冷却 1.8 秒。'], 'dasher'),
    ],
  },
  {
    kind: 'ranged', group: 'normal', name: '远程小怪', role: '远程 · 弹丸', firstWave: 3, forms: [
      form('远程小怪',
        ['520 距离内瞄准 0.7 秒，再发射一枚晶核；基础冷却 2 秒。', '太近会后退，太远会靠近，弹丸不会追踪。'],
        ['弹丸速度 210，最长飞行 3.2 秒。', '蓄力可被命中打断；已经发出的弹丸继续飞行。']),
      form('连射怪',
        ['0.7 秒蓄力后连续三发，每发间隔 0.18 秒。', '三发都沿最初瞄准方向飞行，连射期间保持瞄准线。'],
        ['受击或冻结会取消尚未发出的晶核。', '发射后的弹丸不随目标改变方向。'], 'volley'),
    ],
  },
  {
    kind: 'brute', group: 'normal', name: '重型怪', role: '近战 · 重击', firstWave: 4, forms: [
      form('重型怪',
        ['74 范围内蓄力 0.85 秒后重击；基础冷却 1.8 秒。', '迈步伴随较轻的承重起伏，蓄力时双脚收稳。'],
        ['基础生命 120、攻击 24，移动慢，击退较小。', '攻击仍检查出手时的距离，离开范围可躲掉。']),
      form('盾甲怪',
        ['保留重型怪的预警与重击。', '格挡成功时蓝色闪光与护盾环出现，不损失生命。'],
        [`普通直接命中有 ${Math.round(VARIANTS.blockChance * 100)}% 概率格挡；成功后 0.4 秒内不能再次格挡。`, '格挡不击退、不打断；持续伤害不触发此格挡，冻结期间不能格挡。'], 'guardian', '连续命中 · 看格挡'),
    ],
  },
  {
    kind: 'artillery', group: 'normal', name: '咒印投手', role: '远程 · 范围', firstWave: 4, forms: [
      form('咒印投手',
        ['620 距离内锁定目标脚下，半径 70 的落点预警 1.1 秒后爆发。', '保持中距离，基础冷却 3.2 秒。'],
        ['落点锁定后不追踪目标，没有飞行弹丸。', '命中、冻结或击杀施法者会取消它的待发区域。']),
      form('三重咒印',
        ['每隔 0.45 秒锁定一个新落点，共三个。', '每个落点各自完整预警 1.1 秒，再按顺序爆发。'],
        ['后续咒印读取锁定时的目标位置；已锁定的点保持不动。', '命中或冻结会取消整组待发咒印。'], 'triple'),
    ],
  },
  {
    kind: 'whirlwind', group: 'normal', name: '旋风刃魔', role: '近战 · 旋风斩', firstWave: 5, forms: [
      form('旋风刃魔',
        ['进入 92 距离后蜷身蓄力 0.62 秒（橙环标示半径 84 范围），随后展开双刃高速旋转 1.1 秒。', '旋转期间以 72% 移速缓步追击，每 0.26 秒对范围内造成一次斩击；基础冷却 2.4 秒。'],
        ['蓄力阶段受击会被打断；一旦开始旋转，普通命中不再打断且击退抗性提升（0.55×）。', '减速会同步放慢旋转追击与转速；冻结可立即中止旋风斩。']),
      form('狂岚刃魔',
        ['旋风斩半径扩大至 102、持续时间延长至 1.35 秒，双刃卷起青蓝刃岚。', '旋转期间保持 88% 移速持续压近，每 0.26 秒造成一次范围斩击。'],
        ['蓄力阶段仍可被命中打断，旋转中不可被普通受击打断。', '拉开身位脱离刃岚外圈，或用冻结直接破除旋转。'], 'gale'),
    ],
  },
  {
    kind: 'bomber', group: 'normal', name: '爆核傀儡', role: '近战 · 自爆', firstWave: 6, forms: [
      form('爆核傀儡',
        ['150 距离内开始 1.2 秒倒数，随后在自身位置引爆半径 110 的区域。', '开始倒数后不走路；普通受击不取消倒数，击退会移动爆心。'],
        ['蓄力中被击杀，转为只伤敌人的友军爆炸，伤害为自身攻击的 3 倍。', '冻结暂停倒数；自毁不计玩家击杀或 Q 充能。'], 'normal', '蓄力击杀 · 友军爆炸'),
      form('连爆傀儡',
        ['保留 1.2 秒第一爆；随后再预警 1.05 秒，触发第二次环形爆炸。', '第二圈内半径 80、外半径 180，落点固定。'],
        ['中心为空，第二圈只伤害环带内的目标。', '蓄力时被击杀仍只触发友军爆炸，不追加危险第二圈。'], 'chain', '蓄力击杀 · 友军爆炸'),
    ],
  },
  {
    kind: 'priest', group: 'normal', name: '魔核祭司', role: '支援 · 保护', firstWave: 8, forms: [
      form('魔核祭司',
        ['目标在 520 内、身边 140 内有可保护同伴时，蓄力 1 秒施放。', '保持中距离，每次保护最多三只小怪，冷却 4.2 秒。'],
        ['护盾最多吸收同伴最大生命的 25%，第一次有效命中后破碎，最长 4 秒。', '超出护盾的伤害继续扣血；祭司死亡或冻结撤掉自己提供的护盾。'], 'normal', '击中同伴 · 看护盾'),
      form('结界祭司',
        ['蓄力 1 秒后在自身位置展开半径 140 的结界，维持时停步。', '结界固定在施法位置，最长持续 4 秒。'],
        ['结界内其他普通怪物减伤 30%；祭司、Boss 不受保护，重叠不叠加。', '冻结或击杀祭司立即解除结界。'], 'ward', '移出同伴 · 看结界'),
    ],
  },
  {
    kind: 'chaser', group: 'elite', name: '通用精英', role: '精英 · 三图共享词缀', firstWave: 2, forms: [
      eliteForm('疾行光环', '精英 · 疾行光环', 'haste', 'chaser', '#ffb85c',
        ['脚下持续展开半径 210 的金橙光环，范围内非 Boss 友军移速 +30%、攻击冷却 -20%。', '同类疾行光环不叠加；精英被冻结或击杀后增益立即中断。'],
        ['精英体型 ×1.24、生命 ×1.9、击退抗性 0.45×、受冻时长 0.6×。', `击杀回血 ${ELITE_CONFIG.killHeal}、缩减 E 冷却 30%、大招额外 +${ELITE_CONFIG.killExtraUltimateKills} 充能；每击杀 ${ELITE_CONFIG.killsPerReroll} 只获 1 次选卡刷新。`],
        '冻结精英 · 中断光环'),
      eliteForm('晶盾护壁', '精英 · 晶盾护壁', 'aegis', 'brute', '#7ee6ff',
        ['天生附带最大生命 40% 的独立能量护盾与六角晶罩，先于生命吸收所有伤害。', '连续 6 秒未受击后护盾立即完全重构，头顶青色盾条实时反馈剩余盾量。'],
        ['持续压火或挂灼烧可阻止护盾重构；破盾后直接扣除本体生命。', '三张试验场通用抽取（权重 35%）；小地图以琥珀金菱形标示。'],
        '连续打击 · 看破盾重构'),
      eliteForm('裂变核心', '精英 · 裂变核心', 'fission', 'chaser', '#74e8be',
        ['身周环绕两枚青绿孢核；死亡时原地分裂出两只弱化子体继续追击。', '同时在死亡点留下 1.0 秒预警、半径 150 的延迟冲击波，预警结束对范围内玩家造成伤害。'],
        ['裂变子体计入原波次且不会再次分裂，受 72 总容量约束。', '击杀瞬间拉开身位躲开延迟冲击波，再清理子体。'],
        '击杀母体 · 看裂变爆波'),
    ],
  },
  {
    kind: 'brute', group: 'elite', name: '炼金坛精英', role: '精英 · 翡翠炼金坛专属', firstWave: 2, forms: [
      eliteForm('活脉回生', '精英 · 活脉回生', 'vital', 'brute', '#6ef09c',
        ['每 3.5 秒释放一次半径 210 的翠绿炼金脉冲，为范围内受伤的非 Boss 友军恢复 12% 最大生命。', '不会治疗自身；被冻结期间停止脉冲计时。'],
        ['翡翠炼金坛专属高权重词缀（与炼金共鸣合计占 65%）。', '优先点杀或诱导至奥能水晶旁集中引爆，阻止持续回血。'],
        '压低同伴血量 · 看治疗'),
      eliteForm('炼金共鸣', '精英 · 炼金共鸣', 'resonant', 'artillery', '#f4cd68',
        ['每 4.5 秒蓄力 1.1 秒释放外环震荡（内半径 105 安全、外半径 220 造成伤害）。', '预警期间可贴近内圈或撤至 220 外安全输出。'],
        ['击杀时原地绽放半径 165 的奥能脉冲，立即清除范围内所有敌方弹丸。', '在弹幕密集波次中击杀它可当成移动清弹节点使用。'],
        '击杀精英 · 看清弹脉冲'),
    ],
  },
  {
    kind: 'chaser', group: 'elite', name: '锻炉场精英', role: '精英 · 熔核锻炉场专属', firstWave: 2, forms: [
      eliteForm('熔痕行者', '精英 · 熔痕行者', 'molten', 'chaser', '#ff7242',
        ['移动时每 0.7 秒在脚下留下半径 46、持续 3.2 秒的炽热熔痕（全场上限 16 块）。', '玩家踩入熔痕每 0.45 秒受 6 点火焰伤害；死亡后 0.65 秒原地爆开半径 96 的熔池。'],
        ['熔核锻炉场专属词缀，与场地固定地热喷口形成动静双封路。', '避免沿其走过的路径直线追尾，绕侧输出并远离死亡爆点。'],
        '击杀精英 · 看延迟熔池'),
      eliteForm('锻火狂涌', '精英 · 锻火狂涌', 'furnace', 'swift', '#ff4d4d',
        ['生命降至 50% 以下触发过热状态：移速 +35%、攻击冷却 -25%，周身泛起炽红脉动。', '过热期间自身承受伤害同步提高 25%（易伤）；死亡时向四角迸射 4 枚火花弹丸。'],
        ['熔核锻炉场专属词缀；半血后高危但也更脆，适合留 E 技能或熔核水晶一波带走。', '死亡火星复用敌方弹丸预算，保持横向走位即可躲开。'],
        '压至半血 · 看过热狂涌'),
    ],
  },
  {
    kind: 'ranged', group: 'elite', name: '观测台精英', role: '精英 · 星霜观测台专属', firstWave: 2, forms: [
      eliteForm('寒霜律场', '精英 · 寒霜律场', 'frostbound', 'ranged', '#7ad2ff',
        ['每 5 秒蓄力 1.0 秒在当前位置展开半径 180、持续 3.5 秒的六芒霜寒律场（全场上限 3 个）。', '玩家踏入律场移速降低 28%，冻结精英可打断蓄力。'],
        ['星霜观测台专属词缀；踏上场地星流加速带时可完全抵消律场减速。', '绕星流带风筝或打断蓄力可保持高机动。'],
        '冻结打断 · 看霜场控制'),
      eliteForm('星穹折跃', '精英 · 星穹折跃', 'astral', 'swift', '#c2a6ff',
        ['受击且折跃冷却就绪（每 5.5 秒一次）时，在安全侧向落点显现 0.45 秒星芒预警后瞬移 180。', '落地瞬间朝玩家方向回敬一枚星弹；不会瞬移贴脸（与玩家至少保持 160 距离）。'],
        ['星霜观测台专属词缀；冻结可立即取消蓄力中的折跃并锁死走位。', '结合霜棱晶柱冻结可一波稳杀。'],
        '触发受击 · 看星穹折跃'),
    ],
  },
  {
    kind: 'boss', group: 'boss', name: '魔核守卫', role: 'Boss · 重装近战', firstWave: 5, moves: [
      { id: 'sweep', label: '重拳横扫', description: '预警 1.1 秒后挥出半径 180、120° 的扇形重拳；绕到侧后方躲避。', halfDescription: '第一拳后追加一次转过 60° 的横扫，继续看第二段预警。' },
      { id: 'stomp', label: '魔核重踏', description: '原地蓄力 1.3 秒后重踏，再向外延伸三条裂纹；裂纹各预警 1 秒后爆发。' },
      { id: 'charge', label: '锁向冲撞', description: '用 1.3 秒预警锁定直线方向，随后最多冲出 520；横向离开冲撞路线。', halfDescription: '冲撞结束后追加一次重踏，整套结束才进入休息与露核。' },
      { id: 'rupture', label: '地脉连爆', description: '三个固定落点由近到远依次爆发，首段预警 1.4 秒、后续间隔 0.45 秒。', halfDescription: '落点增加为四个；沿侧向移动，避开整条连爆路线。' },
    ], forms: [
      form('魔核守卫',
        ['横扫：1.1 秒预警，半径 180、120° 扇形；重踏：1.3 秒预警后再亮三条裂纹，各预警 1 秒。', '冲撞：1.3 秒锁向预警后冲出，最长 520；连爆：三个固定落点由近到远，首段 1.4 秒，间隔 0.45 秒。'],
        ['每套攻击后休息至少 5 秒，前 1.8 秒原地打开胸甲；露核时所受伤害 ×1.3。', '第 5、15、25……波出现；普通命中不取消招式，冻结可以取消。']),
      {
        ...form('破甲守卫',
          ['横扫追加一次转过 60° 的横扫；冲撞后追加一次重踏。', '地脉连爆从三个落点变为四个，后续招式保留完整预警。'],
          ['生命低于一半时显露破甲外观。', '攻击后仍休息 5 秒，露核窗口延长为 2.2 秒，所受伤害仍 ×1.3。']),
        label: '半血 · 破甲', half: true,
      },
    ],
  },
  {
    kind: 'weaver', group: 'boss', name: '裂隙织主', role: 'Boss · 换位封路', firstWave: 10, moves: [
      { id: 'teleport', label: '裂隙换位', description: '落点轮廓预警 0.8 秒后瞬移，落地停顿 0.8 秒；瞬移本身没有接触伤害。', halfDescription: '原位置留下残影，补一条预警 1 秒、生效 1.4 秒的切线；主身停顿延长到 1.2 秒，残影结束后才开始休息。' },
      { id: 'lines', label: '织界切线', description: '两条切线同时预警 1 秒，再成为持续 1.4 秒的伤害带；预警时穿过，生效后避开。' },
      { id: 'orbs', label: '魔核回收', description: '扇形锁定 5 枚大型魔核（预警 0.95 秒），1.35 秒高速飞出至 500，末端停顿 0.6 秒并爆开半径 58 共振波，再沿弧线加速回抽（0.95 秒）并于归位瞬间引爆身周半径 145 冲击波。', halfDescription: '魔核增至 7 枚更宽扇形，归位冲击波半径扩大至 180；去程、末端爆裂、弧线返程与归位冲击均需躲避。' },
      { id: 'collapse', label: '虚空坍缩', description: '依次锁定 3 处目标位置（间隔 0.36 秒），每处柔和预警 1.05 秒后坍缩爆发（半径 88）；持续走位错开落点。', halfDescription: '坍缩增至 4 处，并在最后一次坍缩落点追加一条预警 1 秒、生效 1.4 秒的虚空切线。' },
    ], forms: [
      form('裂隙织主',
        ['换位：落点轮廓预警 0.8 秒后瞬移，落地停顿 0.8 秒；双切线：1 秒预警，伤害带生效 1.4 秒。', '魔核回收：5 枚宽扇形魔核高速飞出并在末端共振爆裂，再沿弧线加速回抽、归位引爆半径 145 冲击波；虚空坍缩：依次锁定 3 处半径 88 裂隙。'],
        ['换位 → 双切线 → 魔核回收 → 虚空坍缩循环，每套结束后休息 5 秒。', '第 10、20、30……波出现；生命约同波守卫的 75%，始终可受伤，瞬移不造成接触伤害。']),
      {
        ...form('断界织主',
          ['半血以下显示六臂。瞬移原点留下残影并追加一条切线；主身落地停顿延长到 1.2 秒。', '魔核回收增至 7 枚且归位冲击半径扩至 180；虚空坍缩增至 4 处并在最终落点追加一条切线。'],
          ['等残影或追加切线结束，才开始整套攻击后的 5 秒休息。', '主身始终可受伤，其他招式预警不缩短；冻结取消当前招式、坍缩与残影。']),
        label: '半血 · 断界', half: true,
      },
    ],
  },
  {
    kind: 'astrolabe', group: 'boss', name: '星轨仪枢', role: 'Boss · 几何控场', firstWave: 15, moves: [
      { id: 'ring', label: '律环潮汐', description: '先在半径 170–420 外环预警 1.15 秒后爆发（内圈安全），再于内核半径 195 预警 1.1 秒后爆发。', halfDescription: '内核爆发后追加一段外环（175–440，预警 1.1 秒），形成进 → 出 → 进三拍节奏。' },
      { id: 'sweep', label: '星轨扫射', description: '避开玩家方向锁定 2 条对向射线，静态预警 1.2 秒后匀速旋转扫过 90°（2.4 秒）；可顺向绕行边走边打。', halfDescription: '射线增至 3 条（间隔 120°），保留完整 1.2 秒静态预警与 2.4 秒扫射；减速可放慢转速。' },
      { id: 'prism', label: '棱镜折阵', description: '在目标周围投放 3 枚棱镜锚点（1.1 秒落点预警），落地后各锁向目标预警 1.35 秒齐射折射光束；可主动击碎锚点消除对应射线。', halfDescription: '棱镜锚点增至 4 枚；落地后若在折射前击碎全部锚点，立即中断招式并提前进入散热停顿。' },
      { id: 'cross', label: '星象十字', description: '先锁定正交 4 束星轨射线（预警 1.15 秒后齐射），再偏转 45° 锁定斜交 4 束（预警 1.05 秒）；先站安全扇区再跨步切入已清扫区域。', halfDescription: '两段十字后追加第三段 6 束等角星芒齐射（间隔 60°，预警 1.05 秒），形成 + → × → ✳ 三拍节奏。' },
    ], forms: [
      form('星轨仪枢',
        ['律环潮汐：外环（内圈安全）与内核交替爆发；星轨扫射：双翼射线静态预警后匀速扫过 90°。', '棱镜折阵：投放 3 枚可击碎棱镜锚点折射光束；星象十字：先正交 4 束再斜交 4 束两段齐射。'],
        ['第 15、30、45……波出现，与守卫、织主按每五波三轮循环；基础生命 780、始终可受伤。', '每套完整招式结束后休息 5 秒（前 1.4 秒停步散热）；击碎锚点不计入波次剩余和大招充能，冻结取消招式与在场锚点。'], 'normal', '击碎锚点 · 消射线'),
      {
        ...form('蚀轨仪枢',
          ['半血以下外环裂开错位，律环潮汐追加第三段外环；星轨扫射增至 3 条等角光束。', '棱镜折阵锚点增至 4 枚；星象十字追加第三段 6 束等角星芒齐射，各段预警时长不缩短。'],
          ['每套招式后同样休息 5 秒，停步散热窗口延长至 1.8 秒。', '普通命中不打断蓄力，冻结保留 Boss 35% 时长并清除所有光束与锚点。'], 'normal', '击碎锚点 · 消射线'),
        label: '半血 · 蚀轨', half: true,
      },
    ],
  },
];

export function formHullKind(entry: Entry, item: Form): EnemyKind {
  return item.hullKind ?? entry.kind;
}

/** Only offer distinct demonstrations; attack-like abilities share the mechanism view. */
export function demoModes(entry: Entry, item: Form): DemoMode[] {
  if (item.elite) return ['movement', 'mechanic'];
  if (entry.kind === 'priest' || ['dasher', 'volley', 'triple', 'gale'].includes(item.variant)) return ['movement', 'mechanic'];
  if (entry.kind === 'bomber' || ['splitter', 'guardian'].includes(item.variant)) return ['movement', 'attack', 'mechanic'];
  return ['movement', 'attack'];
}

export function hasSpecialMechanic(entry: Entry, item: Form): boolean {
  return !!item.elite || !!entry.moves || entry.kind === 'bomber' || entry.kind === 'priest' || item.variant !== 'normal';
}
