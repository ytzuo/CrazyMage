# 失控法师

《失控法师》使用 TypeScript 编写，Phaser 3 负责 2D 渲染、场景和战斗循环，Vite 负责本地开发与网页构建。网页版可静态部署，Tauri 2 将同一份网页产物打包为 macOS、Windows、Linux 和 Android 应用。

![游戏内的火焰、冰霜、闪电与潮汐四流派版画法师立绘与法术展示](assets/readme/mage-schools.webp)

## 玩法与内容

在魔法试验场里边走位边施法，躲开敌人的攻击预警，清空波次后选卡强化。开局选择游戏模式、试验场地图、法师外观和流派，经过三秒倒计时进入战斗（失控试炼先选起始遗物再倒计时）。普通清波的三选一涵盖本流派的普攻、小技能和通用被动，里程碑精英波提供四选一精英战利品，清完 Boss 波另有大招强化。

| 模式 | 目标 | 本地纪录 |
| --- | --- | --- |
| 竞速 | 清完 20 波，第 5、10、15 波随机迎战一位 Boss，第 20 波迎战两位 | 各「地图 × 流派」最快通关时间 |
| 无尽 | 强化层数不限，第 20 波起每 5 波随机迎战两位不同的 Boss | 各「地图 × 流派」最多完成波数 |
| 失控试炼 | 三幕共 15 波，结合岔路、遗物与禁忌契约，第 15 波迎战双 Boss | 各「地图 × 流派」最高完成波数 |

| 流派 | 普通攻击 | E 小技能 | Q 大招 |
| --- | --- | --- | --- |
| 火焰 | 火球，可强化为多重、穿透、爆炸、灼烧火区与回旋 | 焰爆 | 焚天火墙 |
| 冰霜 | 穿透冰矛，自带寒霜冻结，可强化冰片、追袭与落地冰棘 | 冰棘扇阵 | 永冬寒域 |
| 闪电 | 连锁闪电，可强化分叉电弧、蓄雷印记与死亡放电 | 贯雷 | 雷暴追猎 |
| 潮汐 | 弧形逐浪，留水融合并卷水强化，搭配暴雨与涌潮 | 踏浪而行 | 海神降临 |

试验场包含 **熔核锻炉场**、**星霜观测台**、**雷霆祭坛**（默认）与 **沉没神殿** 四张主题地图，分别设置拉杆控制的喷火铁栅、星霜仪、引雷柱和潮汐巨蚌，另有周期符文祭坛、地图事件与地图专属精英词缀（共 11 种精英词缀）。

![四张主题试验场：熔核锻炉场、星霜观测台、雷霆祭坛与沉没神殿](assets/readme/arenas.webp)

Boss 池包括魔核守卫、裂隙织主、星轨仪枢和鸣铸炉主。主菜单提供敌人图鉴、强化图鉴与遗物图鉴，可逐招观看敌人与精英演示，比较强化前后的数值与效果，或按关键词检索试炼遗物。

![四位周期 Boss 的普通与半血形态：魔核守卫、裂隙织主、星轨仪枢与鸣铸炉主](assets/readme/bosses.webp)

### 操作

- 键盘用 **WASD** 移动，按方向键定向普攻，可以边走边攻击。触屏用左下角摇杆移动，普攻自动瞄准有效目标。
- 按 **E** 或 **Q** 释放小技能或大招，也可以点对应按钮。E 随战斗时间充能，Q 通过有效击杀充能。
- 选卡界面支持点击卡牌或按数字键 **1–4** 快捷选择，有刷新次数时可点击刷新重抽。
- 按 **U** 或点构筑按钮查看已取得的强化（试炼中同时查看遗物与契约）。按 **Esc**、**空格**或点暂停按钮可以暂停和继续，暂停菜单可分别调节音乐与音效音量。战斗中切到后台会自动暂停。
- 网页端支持按 **F11** 或右上角全屏按钮切换全屏，桌面端按 **F11** 切换全屏。

## 开发与维护

### 本地运行

需要 Node.js 20.19+（20.x）或 22.12+。安装依赖后启动开发服务，在浏览器打开终端显示的地址，默认是 `http://localhost:5173`。

```sh
npm install
npm run dev
```

使用 `npm run typecheck` 检查类型，在 Node.js 22 下使用 `npm test` 运行测试，`npm run build` 生成 `dist/`（包含游戏首页及 [敌人图鉴](bestiary.html)、[强化图鉴](upgrades.html)、[遗物图鉴](relics.html) 四个入口），`npm run preview` 本地预览构建结果。开发服务也提供 [法术运行检查](tests/runtime.html) 和 [战斗界面检查](tests/ui.html)。桌面和 Android 的开发、打包与发布流程见 [打包指南](docs/packaging.md)。

### 文档索引

| 分类 | 文档 |
| --- | --- |
| 项目约定与发布 | [项目编码约定](AGENTS.md)、[需求说明](docs/requirements.md)、[性能保障指南](docs/performance-guide.md)、[桌面与安卓打包发布](docs/packaging.md) |
| 玩法、界面与图鉴 | [游戏模式与成绩](docs/game-modes.md)、[失控试炼](docs/trial.md)、[游戏启动页](docs/launcher.md)、[敌人图鉴](docs/bestiary.md)、[强化图鉴](docs/upgrade-guide.md)、[升级选项卡布局](docs/reward-card-layout.md)、[E/Q 技能按钮布局](docs/skill-hud-layout.md) |
| 流派与技能 | [四流派设计](docs/schools-design.md)、[E 小技能](docs/school-skills.md)、[Q 大招](docs/ultimates.md)、[火焰路线](docs/fire-routes.md)、[冰霜路线](docs/ice-routes.md)、[闪电路线](docs/lightning-routes.md)、[潮汐路线](docs/water-routes.md) |
| 强化与构筑 | [攻击升级与组合设计](docs/attack-upgrade-design.md)、[升级兼容架构](docs/upgrade-architecture.md)、[四流派强化对照](docs/upgrade-comparison.md) |
| 敌人与 Boss | [小怪移动](docs/enemy-movement.md)、[怪物变种](docs/enemy-variants.md)、[咒印投手](docs/area-enemy.md)、[爆核傀儡与魔核祭司](docs/special-enemies.md)、[魔核守卫](docs/bosses.md)、[裂隙织主](docs/rift-weaver.md)、[星轨仪枢](docs/astrolabe-boss.md)、[鸣铸炉主](docs/foundry-boss.md) |
| 美术、动作与战斗反馈 | [角色与敌人贴图](docs/character-art.md)、[追击怪与分裂怪四肢](docs/chaser-art.md)、[长袍角色与双脚](docs/player-limbs.md)、[初始数值与攻击动作](docs/actions.md)、[法术攻击美术](docs/spell-art.md)、[战斗与选择反馈](docs/combat-feedback.md) |
| 音频接入与制作 | [游戏音效与音乐接入](docs/audio-integration.md)、[音频小样总览](artifacts/audio-drafts/README.md)、[主题曲段落衔接](artifacts/audio-drafts/theme-transitions.md)、[玩家受伤音效](artifacts/audio-drafts/player-hurt.md)、[原始录音来源](artifacts/audio-drafts/sources/README.md) |
