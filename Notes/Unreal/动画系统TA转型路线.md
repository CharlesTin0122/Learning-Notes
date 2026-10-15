# 动画系统 TA 转型路线：从 DCC 侧补到 UE 运行时段

> **口径声明**：市场与岗位证据抓取于 2026-10，均为厂商招聘 JD 原文（转载聚合站）与官方/一手报道，来源见第十章。本篇是**决策 + 周排期执行清单**，技术细节分散在同目录既有笔记里（状态机基础见 [UE4无缝动画系统 ALS-V4 分析](UE4%E6%97%A0%E7%BC%9D%E5%8A%A8%E7%94%BB%E7%B3%BB%E7%BB%9F%20ALS-V4%20%E5%88%86%E6%9E%90.md)、[深入浅出高级运动系统](%E6%B7%B1%E5%85%A5%E6%B5%85%E5%87%BA%E9%AB%98%E7%BA%A7%E8%BF%90%E5%8A%A8%E7%B3%BB%E7%BB%9F/0.0-%E9%AB%98%E7%BA%A7%E8%BF%90%E5%8A%A8%E7%B3%BB%E7%BB%9F%E8%A7%A3%E6%9E%84.md)；Control Rig 见 [Control Rig](Control%20Rig/1.00-Control%20Rig.md)；MetaHuman/DNA 见 [OpenRigLogic 是什么](MetaHuman/5.0-OpenRigLogic%20%E6%98%AF%E4%BB%80%E4%B9%88.md)；布料/次级动画见 [Chaos Cloth](%E5%B8%83%E6%96%99/2.0-Chaos%20Cloth.md)、[UE5 次级动画处理](Physics/0.0-UE5%E6%AC%A1%E7%BA%A7%E5%8A%A8%E7%94%BB%E5%A4%84%E7%90%86.md)）。本篇只负责"要不要补、补哪些、按什么顺序"，不重复上面几篇的技术内容；第五章是**横轴**（资产 → 运行时段），第六章起是**纵轴**（DCC 形变深度）与它在引擎里的落地。

## 一、结论：要不要补运行时段，看目标线路

| 目标线路 | 结论 | 理由 |
| --- | --- | --- |
| UE 端游 / 主机 / 开放世界（ACT、3A 单机、写实开放世界） | **必须补，且现在补** | 动画 TA 岗的硬门槛就是 AnimBP / 状态机 / Control Rig，是入场券而非加分项 |
| 二次元 / 手游（Unity 为主） | P2：先做完阶段一的认知层即可 | 免费游玩大盘仍是 Unity 38% vs UE 31%，但国内新立项的写实 UE 项目已把 Motion Matching 写进招募海报 |
| 纯 DCC 绑定深耕（不进引擎） | 可以做，但要接受天花板与替代风险 | 越靠近运行时与手感价格越高；执行层工作正被外包与 AI 稀释 |

一句话：**不是转行，是补齐运行时段（AnimBP + 状态机 + MM/数据库 + 3C 对接），同时保留 DCC 侧的深度。** 稀缺性在"DCC 深度 × 运行时架构"的接缝处——腾讯的动画 TA 岗原文要求同一个人既"精通 Maya/Max 角色绑定全流程"又"深入理解 UE5 动画系统架构（Control Rig、AnimGraph、Physics Asset）"。

## 二、市场证据（2026-10 口径）

| 指标 | 数值 | 来源 |
| --- | --- | --- |
| 2026 上半年国内游戏市场实际销售收入 | 1884.5 亿元，同比 +12.17% | [1] |
| 其中客户端游戏 | **+27.92%**（增速最高的分项） | [1] |
| 自研游戏海外收入 | 123.72 亿美元，同比 +30.22% | [1] |
| 引擎采用率（GDC《2026 游戏产业状况》） | UE 42% vs Unity 30% | [2] |
| 分层：买断制 / AA 级工作室 | UE 45% vs Unity 28%；AA 工作室里 UE 占 59% | [2] |
| 分层：免费游玩 | Unity 38% vs UE 31%（手游线仍是 Unity 天下） | [2] |
| 人才结构（前程无忧《2026 网络游戏人才洞察》） | 大湾区+长三角占近六成岗位，广州/上海/深圳为热招前三；技术美术薪酬稳健，**基础执行岗价值被稀释** | [3] |
| 薪资（挂牌口径，非实发） | 3D 角色技术美术 25–50K；PGC-TA 负责人 50–65K；上海某 3A 项目角色绑定师 15–18K/月 | [4][5] |

两条读法：①引擎采用率必须看商业模式分层，否则会把买断制的结论套到 F2P 手游线上；②薪资是平台挂牌价，单条岗位不代表职级市场价。

## 三、JD 证据表（最硬的一层）

| 岗位 | 公司 · 城市 | 要求原文摘录 | 信号 |
| --- | --- | --- | --- |
| 在研 UE5 项目-动画 TA | 腾讯 · 上海 | "主导复杂动画蓝图与状态机的架构设计，精准拆解 ACT 动画系统并映射至引擎"；"深入理解 UE5 动画系统架构（Control Rig、AnimGraph、Physics Asset），能独立处理状态机逻辑与底层数据交互"；"精通 Maya/3ds Max 角色绑定全流程"；"熟悉布料模拟、刚体碰撞"；加分项点名"精通 Motion Matching" | 岗位就在上海；要的正好是"你缺的那层 + 你已有的那层" |
| Project T-游戏动画（UE5 单机方向） | 腾讯 · 深圳 | 一人覆盖绑定（Rigging）+ 关键帧 + 动捕精修 +"动画与场景物理效果（碰撞、布料模拟）结合"+"能编写蓝图/脚本实现动画逻辑" | 3A 单机岗把 DCC 侧与引擎侧合并给一个人 |
| 技术动画（3C） | 网易 · 广州 | "使用 UE 蓝图构建可玩原型并调优手感"；"接入调试动画蓝图、Root Motion、IK 与重定向"；"推进动作 AI 流程管线开发" | 3C 手感调优是独立方向，且有带教职级 |
| 写实开放世界新作招募海报 | 深蓝互动 | 技术关键词直接挂 **MetaHuman + Motion Matching** | MM 已进入国内中厂新立项，不再是 3A 专属 |

## 四、能力缺口对照表

| 已有 | UE 里的对应模块 | 缺口 |
| --- | --- | --- |
| Maya/Mobu 写实绑定、面部/表情、MetaHuman DNA(RigLogic) | IK Retargeter、Control Rig、RigLogic 运行时 | 引擎侧重定向与骨架规范（命名/朝向/比例）要打通 |
| 动捕数据清理与精修（Mobu） | Pose Search 数据库烘焙、轨迹/曲线预处理、足部锁 | 需要理解 Cost 函数与特征提取 |
| Chaos Cloth、物理/次级动画 | Physics Asset、Anim Dynamics、布料与动画的交互 | 基础已有，缺"在动画系统里怎么调" |
| Python / DCC 脚本功底 | UE Python 编辑器工具、资产校验、批处理 | 迁移成本最低的一项 |
| —— | **AnimBP 架构、状态机分层、Montage/Slot、Root Motion、3C 手感** | **唯一真正的硬缺口** |

## 五、分周执行清单

**节奏约定**（开工前读一遍）：

- 每周 8–12 小时：工作日 2–3 晚 × 1.5h + 周末 4–6h；每周留一条"卡点记录"写在当周条目下。
- 每周末对照第八章「判据汇总」勾选；没勾上的下周补，**不往后滚**。
- 环境：本机已有 UE 5.7 / 5.8，示例工程统一用官方 GASP（Game Animation Sample）。引擎换代提醒：5.8 是 UE5 计划中的最后一个大版本，UE6 在研——新栈的红利期就是现在这 1–2 年。

### 阶段一：打通管线（W1–W3｜2026-10-12 ~ 11-01）

- [ ] **W1（10-12 ~ 10-18）** 建 UE 5.7 + GASP 工程，跑通官方示例；用 Rewind Debugger 看清 MM 每帧选帧过程；把默认 MM AnimBP 的节点结构抄成笔记
- [ ] **W2（10-19 ~ 10-25）** 把自己的 MetaHuman / 写实角色接进 UE；IK Retargeter 重定向到 GASP 骨架；解决朝向、比例、命名问题，产出《重定向检查清单》
- [ ] **W3（10-26 ~ 11-01）** Control Rig 基础（FK / IK / Spline）+ 让 RigLogic(DNA) 在引擎内驱动自己的角色；目标：自研角色跑起 MM locomotion
- 可交付物：一段 10s 录屏（自研角色跑 MM locomotion）
- 判据：A1、A2

### 阶段二：AnimBP 与状态机骨架（W4–W9｜11-02 ~ 12-13）

- [ ] **W4（11-02 ~ 11-08）** 从零重搭最小状态机：Idle / Walk / Run + BlendSpace + 过渡规则（对照 [UE4无缝动画系统 ALS-V4 分析](UE4%E6%97%A0%E7%BC%9D%E5%8A%A8%E7%94%BB%E7%B3%BB%E7%BB%9F%20ALS-V4%20%E5%88%86%E6%9E%90.md) 与 [高级运动系统](%E6%B7%B1%E5%85%A5%E6%B5%85%E5%87%BA%E9%AB%98%E7%BA%A7%E8%BF%90%E5%8A%A8%E7%B3%BB%E7%BB%9F/0.0-%E9%AB%98%E7%BA%A7%E8%BF%90%E5%8A%A8%E7%B3%BB%E7%BB%9F%E8%A7%A3%E6%9E%84.md)）
- [ ] **W5（11-09 ~ 11-15）** 分层与复用：Layered Blend per Bone、Linked Anim Layers、Anim Layer Interface、Sync Group
- [ ] **W6（11-16 ~ 11-22）** Montage / Slot、Notify / Curve、Sync Marker；用曲线驱动足部锁与位移
- [ ] **W7（11-23 ~ 11-29）** Root Motion vs 胶囊位移、Motion Warping、转向与位移对齐
- [ ] **W8（11-30 ~ 12-06）** AnimBP ↔ Gameplay 数据交互与网络同步注意点（参照 Lyra 的做法）
- [ ] **W9（12-07 ~ 12-13）** 整合实战：移动 + 急停 + 转向 + 攀爬/交互，**全部用状态机实现，不引入 MM**
- 可交付物：状态机版可玩移动 demo + AnimBP 结构图
- 判据：B1–B5

### 阶段三：Motion Matching 落地（W10–W13｜12-14 ~ 2027-01-10）

- [ ] **W10（12-14 ~ 12-20）** Pose Search Schema / Database / Chooser / Normalization Set 的概念与建库流程，做出第一个自有动画数据库
- [ ] **W11（12-21 ~ 12-27）** 轨迹特征与 Cost 调参；覆盖度不足时的兜底（procedural fixup、足部 IK）；调试流程（Rewind Debugger + Pose Search 调试视图）
- [ ] **W12（12-28 ~ 01-03）** MM 与状态机混合：MM 管 locomotion，状态机管交互/受击/战斗；交互流程由**被交互物**驱动状态切换
- [ ] **W13（01-04 ~ 01-10）** 数据工程：动捕清理 → 曲线/标签 → 烘焙可复现数据库；把 Mobu 侧清理流程写成管线文档
- 可交付物：MM + 状态机混合 demo +《动捕→MM 数据库管线段》
- 判据：C1–C4

### 阶段四：差异化与产出（W14–W15 起持续｜2027-01-11 ~）

- [ ] **W14（01-11 ~ 01-17）** UE Python 工具：骨架命名 / 曲线 / Notify / 材质槽的批量校验与导入（复用 Maya 脚本功底）
- [ ] **W15（01-18 ~ 01-24）** 组合能力：MM + Chaos Cloth + AnimDynamics 次级动画 + Sequencer 过场，做一段 30s 展示
- [ ] **持续** 作品集视频（1–2 分钟）+ 技术笔记 1 篇（入库 `Notes/Unreal/`）+ 简历更新
- 判据：D1–D3

## 六、绑定纵轴执行清单：FACS 表情绑定 / 肌肉修型 / 肌肉模拟

第五章补的是**横轴**（资产 → 运行时段），本章是**纵轴**（DCC 形变深度），两轴可并行不冲突。市场最贵的位置正好是交叉点——上海那条 8 年经验的 JD 就是：绑定 + 物理 + 布料 + 动画四模块 × ControlRig 底层 × FACS × 形体肌肉 × UE/U3D 对接 × 外包验收[18]。

**优先级与依据**

| 方向 | 优先级 | 依据 |
| --- | --- | --- |
| FACS 表情绑定 | **P0，最先做** | 上海 8 年经验角色/动画 TA 岗原文要"微表情 FACS 理论 + 卡通表现方法 + 表情修正"[18]；《逆战：未来》资深绑定师要求"BlendShape 表情制作流程有深入研究"[19]；深圳写实绑定 25–45K 要"面部绑定、表情骨骼、眼球、嘴型、毛发"[20] |
| 肌肉修型（挤压 / 拉伸 / 关节体积 / pose-space correctives） | **P0–P1，与 FACS 同期** | 同一条 JD 里的"形体肌肉"[18]；影视侧绑定 JD 直接写"角色表面有机变形控制骨骼和肌肉系统"[21] |
| 肌肉模拟（Adonis / Chaos Flesh + ML Deformer） | **P1 认知层，P2 深做** | 天花板最高、落地最窄；运行时端两条路线最终是同一个 ML Deformer（见第七章） |

**纵轴 JD 证据**

| 岗位 | 城市 | 原文摘录 |
| --- | --- | --- |
| 技术美术-角色/动画（8 年） | 上海 | "熟练运用 Maya、Max、Mb、UE 的绑定+物理+布料+动画模块，精通 ControlRig 变形动画实现的底层原理…**需掌握微表情 FACS 理论和卡通表现方法，并擅长表情修正与形体肌肉**"；另需外包监修经验[18] |
| 《逆战：未来》资深绑定师 | 深圳 | 蒙皮含"基础表情和身体模型蒙皮"；"对**面部表情绑定**、脸部捏脸骨骼分布、**BlendShape 表情制作流程**有深入研究"；换装骨骼绑定 + UE 毛发布料解算[19] |
| UE 微恐轻动作-资深 TA（绑定方向） | 深圳 | "搭建并优化角色 **Rig 系统、动画控制器及角色变形效果**"；Maya/Max 双端管线；绑定工具与自动化[22] |
| 写实角色绑定师（猎头） | 深圳 | **25–45K**；"**关节拉伸修正**"，保证形变无穿模扭曲；"面部绑定、表情骨骼、眼球、嘴型、毛发附属骨骼"[20] |
| 面部表情绑定 / 动画师 | 南京 / 成都 | 15–30K / 11–17K——中小团队里表情绑定也单独成岗[23] |
| 追光动画 · 绑定师 | 北京 | "包括**角色表面有机变形控制骨骼和肌肉系统**"；精通变形器；对生物结构解剖有较深研究[21] |
| Senior Facial Character TD（合同） | 洛杉矶 | "authoring effective FACS shapes **from scratch**（human **and non-human**）"；"**sculpting FACS shapes using deformers and/or sculpting tools**"；"Processes and cleans 3D or 4D scan data from FACS sessions"；$80/小时[24][25] |

**FACS 能力分层（该练什么、不该死磕什么）**

| 层级 | 内容 | 投入 |
| --- | --- | --- |
| 必学（判断力） | AU 语义与面部解剖、口型协同、互斥与组合冲突、表情可读性、"一眼认出主 AU" | 高——长期资产（ILM / Netflix / Blizzard / Meta / Larian / Epic 的人也在专门上这类课[26]） |
| 必练但少而精（手艺） | 8–12 个 hero AU 做到极致（眼周 AU1/2/4/6/7、嘴部 AU12/20/25/26、鼻唇 AU9/10、眉）；极限 pose；组合修正消鬼脸；牙/舌/眼球/眼睑交互；局部 corrective | 中——目标是"质量样本 + 修正能力"，不是数量 |
| 必须补齐（管线） | 4D / 扫描采集与清理、拓扑一致与 Wrap 传递、校准档位选择（MH1→MH4D[27]）、Neural Morph 训练、驱动对接（ARKit 52[28] / 音频驱动[29][30]）、低配降档方案 | 高——这是雕工被自动化之后留下的收入来源 |
| 可以降权 | 把全部 AU 精雕一遍当练习目标；纯扫描 1:1 转 shape 的体力环节（OmniFaceRig 这类工作正在自动化它[31][32]） | 低 |

**3 个月一轮（与第五章并行，不换主线）**

- [ ] **第 1 月｜FACS**：① 用 MetaHuman 参考 rig 反推 AU ↔ 骨骼/控制 ↔ blendshape 映射表；② 只雕 8–12 个 hero AU + 一组组合修正；③ 建立 AU 级验收清单；④ 用 ARKit / 音频驱动做端到端验证 → 判据 E1–E3
- [ ] **第 2 月｜形体肌肉修型**：挤压/拉伸/关节体积（肩、肘、髋、膝）、肌肉滑动与皮肤拉伸；双骨骼 / 张量 + corrective shapes；沉淀"哪些 pose 必修、修到什么程度"清单 → 判据 E4
- [ ] **第 3 月｜ML 形变链路**：见第七章（先用官方 Sample 自带源资产跑通，再换自己的角色）→ 判据 E5–E6
- 作品集打法：**同一个写实角色**同时展示 MM locomotion（横轴）+ FACS 表情与口型 + 肌肉/关节修型（纵轴）+ 布料/次级动画，四格合起来才叫"写实角色技术美术"

## 七、ML Deformer：两条数据源路线（含官方 Sample 复刻）

**核心判断**：两条路线的**运行时是同一个东西**——ML Deformer + Neural Morph Model（这两个插件在 UE 5.5–5.8 均为 Production[34]）。差别只在**训练真值从哪来**：DCC 内 Adonis 的解剖解算，还是引擎内 Chaos Flesh 的体积解算。

| 维度 | A：Adonis（Maya/Houdini）→ Alembic → UE | B：引擎内 Chaos Flesh → ML Deformer |
| --- | --- | --- |
| 训练真值 | 解剖分层解算（肌肉/脂肪/皮肤各一层、自碰撞、面部 SimShape）；Ziva 停售后的行业替代，影视在用[35] | 四面体体积解算：肌腹收缩、体积保持、刚体交互[36] |
| 官方支持 | Epic 官方就提供 Maya 端数据生成插件（随机姿态 → FBX + Alembic 供 UE 训练）[37]；官方 Sample 的真值本身就是离线肌肉/脂肪/布料模拟[50] | 官方 Quickstart 直接串联 Chaos Flesh + ML Deformer Framework + Neural Morph 三插件[38] |
| 插件稳定性 | 训练/运行时侧为 Production；风险在**数据链**（帧同步、顶点对应、轨道命名）[46] | Chaos Flesh 位于 `Engine\Plugins\Experimental`[39]；Chaos Flesh Generator 5.5–5.8 一直是 Experimental，文档提示谨慎用于发布[40] |
| 授权成本 | AdonisFX Indie £25/月、Pro £110/月；AdonisML 起 £3,000/年[35] | 0（引擎自带） |
| 运行时可控性 | 纯姿势映射（以关节变换作为推理输入）[41] | 肌肉激活走**动画曲线**，可驱动、可混合[36] |
| 惯性 / 次级运动 | 都没有：pose-based ML 天生无惯性（SideFX 明说须准静态，没有 jiggle/overshoot[42]）；Adonis 靠 SmartTissue 在 DCC 端补[35] | 同；可叠运行时低模解算当近景真值[36] |

**官方 Sample（Emil）是怎么做的**

| 步骤 | 事实 |
| --- | --- |
| ① 角色本体 | 高保真数字人 Emil；肌骨系统 = **MRI 扫描 + 3D 骨架扫描 + 手工肌肉**；面/身材质 = 3D 扫描 + 一次参考拍摄[50] |
| ② 离线真值 | 在 **Houdini** 里解算肌肉/脂肪/皮肤（含布料），**约 7000 帧**；5.3 起把训练用的 Houdini 场景放进 `Content/ArtSource.zip`（实测 Houdini 19.5.534）[43][44] |
| ③ 训练样本对 | 随机姿态 → 每个姿态对应的解算结果 → 导出 FBX（骨架动画）+ Alembic（几何缓存）；Epic 给的随机姿态工具就是 Maya ML Deformer 数据生成插件[37] |
| ④ 引擎内训练 | ML Deformer 资产挂 骨架网格体 + 动画序列 + 几何缓存 → 训练 Neural Morph（Python/torch，输出 `.nmn` 网络文件）[45] |
| ⑤ 运行时与验证 | 播放中按住 **M** 临时关掉 ML 形变做对比；**上下方向键**切换 布料 / 皮肤 / 肌肉 三层；N 键切 clay shader；带性能 HUD；用 `CR_Emil` ControlRig 驱动摆姿势[50] |

**三个值得抄的细节**：① **Bone Mask**（5.3 起，配合 Neural Morph Model 时 GPU/内存约省 40%[44]）；② 同一骨架可以叠**多个 ML Deformer**（巫师4 演示同时叠了长度驱动 + 曲线驱动两层[45]）；③ 样本的 rig 是**不对称**的（关节位置不镜像），官方说这是为了得到更真实的形变[50]。

**已知坑**：5.6 / 5.7 打开即坏 → 根骨骼旋转归零 + 重新训练[43]；训练报 `No module named 'torch'`[45]；FBX 动画与 Alembic 帧不同步（动画被强制 step 插值）[46]；会影响未参与训练的组件（MetaHuman 头部训练波及牙/眼/睫毛）[47]；不考虑关节位移带来的形变[48]。

**A/B 一周对照实验（用数字决定，不听安利）**——同一个角色、同一段 30s 动作（肩肘屈伸 + 躯干扭转），两条路线各跑一遍：

| 记录项 | A（Adonis → Alembic → UE） | B（Chaos Flesh → UE） |
| --- | --- | --- |
| 真值生成耗时 / 缓存体积 | | |
| 训练耗时与收敛（loss / 目视误差） | | |
| 打包后目标平台推理耗时（ms） | | |
| 内存（morph 数 × latent 维） | | |
| 外推失败模式（训练集外的极限 pose） | | |

参考量级：Neural Morph 单个 morph target ≈ 0.1ms（PS5 实测）[49]；巫师4 Kelpie 0.3ms[36]。**只在编辑器里测不算数**，必须在打包后的目标平台验证。

**共用实操要点**：几何缓存与骨架网格体**顶点数与拓扑必须一致**（可以只训练部分区域，例如只训身体不训头）[33]；模型优先选 **Neural Morph**[45]；关键姿势精度不够就叠 Detail Pose Model；输入特征先用"Add all animated bones"，需要肌肉激活就加曲线特征[36]；角色分级设置（主角色 latent 256–512、NPC 64–128）[49]；**惯性不要指望 ML 层**，靠运行时解算 / AnimDynamics / 布料叠加[36][42]。

## 八、判据汇总（"我学到位了吗"的可验证答案）

| 编号 | 判据 | 周 / 月 |
| --- | --- | --- |
| A1 | 自研角色重定向到 GASP 骨架后，四方向奔跑录屏逐帧看，无滑步、无穿地 | W2 |
| A2 | 能用 Control Rig 手工修掉一段 locomotion 的脚部穿插，并说明数据流（层级 → Rig Unit → 输出） | W3 |
| B1 | 不看教程，从零搭出"3 状态 + 2 过渡 + 1 蒙太奇"的移动逻辑 | W4 |
| B2 | 上半身动作与下半身移动独立分层，权重可运行时切换且无姿势跳变 | W5–W6 |
| B3 | 连续急停/转向 40 次，无抖动、无滑步（留录屏） | W7 |
| B4 | Root Motion / Motion Warping 驱动的攀爬或开门可用 | W7–W9 |
| B5 | 能画出 AnimBP 每帧求值顺序，并指出性能瓶颈在哪一步 | W8 |
| C1 | 500+ 动画入库，能逐项解释 Cost 各项含义与其权重影响 | W10 |
| C2 | 人为抽掉一段动画后能定位并修复（补数据或 procedural fixup） | W11 |
| C3 | MM 与状态机互切时无姿势跳变（Rewind Debugger 验证） | W12 |
| C4 | 从 Mobu 导出 → 曲线/标签 → 烘焙数据库，全流程可脚本复现 | W13 |
| D1 | 一条命令完成骨架/曲线/Notify 校验 | W14 |
| D2 | 布料 + 次级动画开启后的帧率降幅可量化，且能说明取舍 | W15 |
| D3 | 作品集视频与技术笔记各 1 份 | 持续 |
| E1 | 不看图鉴就能指出自己角色上 10 个主 AU 的位置与牵动肌肉，并说清互斥组合 | 第 1 月 |
| E2 | 独立交付 8–12 个 hero AU 的 shapes，且 ARKit / 音频驱动下无鬼脸、眼周与法令纹不塌 | 第 1 月 |
| E3 | 有一份可复用的《AU 级验收清单》（互斥组合、必修修正、通过标准） | 第 1 月 |
| E4 | 极限 pose 下肩/肘/髋/膝无 Candy Wrapper 与穿插，修正 shapes 可交付并有清单 | 第 2 月 |
| E5 | 用官方 Sample 的源资产跑通一遍 ML Deformer 训练，能解释骨骼输入 / 几何缓存 / Bone Mask 各起什么作用 | 第 3 月 |
| E6 | 填完第七章的 A/B 对照表五项数据，并据此给出自己项目的选型结论 | 第 3 月 |

## 九、边界条件与风险

- **什么情况不做**：目标锁定二次元/手游线（Unity 为主）时，只做阶段一 + 基础 AnimBP 即可，把时间投在绑定/形变/换装与 Unity 侧动画上收益更高。
- **被替代的那一段 vs 护城河那一段**：腾讯魔方已把**实时 AI 动作过渡帧生成**落进上线产品（无标记动捕 + 6MB 量化模型，专治插值滑步与 IK 僵硬）。被拿走的是机械补帧/转场；护城河在数据库与管线设计、手感调优、系统架构——正好是阶段三、四的产出。
- **MM 不是状态机的替代品**：官方替换的只是 locomotion 状态机；交互/攀爬/受击仍由状态机 + 被交互物驱动，覆盖度不足要靠 procedural fixup 与足部 IK 兜底。所以阶段二不能跳。
- **城市成本**：上海确实有 UE 动画 TA 岗（见 JD 表），但 UE 重镇更多在深圳/杭州/广州；若为这条线考虑换城市，要把它算进总成本。
- **不要丢的三样**：DCC 绑定深度（Maya 全流程）、MetaHuman/DNA 与 RigLogic（本库 5.x 系列已把这条链路走通，是别人没有的牌）、布料/物理。丢了这三样，就从"复合稀缺"退回"普通绑定师"。
- **FACS 的正确投入姿势**：判断力必学；"雕满全部 AU"降权——初稿生成正在被扫描 + ML 自动化（OmniFaceRig 一类工作就是冲这个来的[31][32]），但驱动端（ARKit 52 / 音频驱动）永远在等一个可被驱动的高质量 rig[28][29]，位置不会消失，只是人数需求下降、门槛上移。
- **ML 形变的适用面**：实时肌肉/形变的成本决定了它主要出现在近景、过场、宣传片；Chaos Flesh 系插件仍是 Experimental[39][40]，别把项目主线押上去；A 路线质量上限更高，但授权与数据链成本也更高[35][43]。
- **时间盒**：纵轴和横轴一样要给时间盒（3 个月一轮）+ 可验证判据，否则会出现"两边都会一点、两边都不深"——而市场上这种简历最多。

## 十、参考链接

外链（抓取日期 2026-10，全部实测返回 200）：

1. 新华社《2026 年 1-6 月中国游戏产业报告》摘要 — <https://www.news.cn/20260730/cac2b208d6874605a22605042c35b457/c.html>
2. AUTOMATON（译 GDC《2026 游戏产业状况》引擎采用率调查）— <https://automaton-china.com/all/article/headline/20260311-22735-you-xi-kai-fa-yin-qing-cai-yong-lyu-diao-cha-xu-huan-yin/>
3. 界面新闻《前程无忧〈2026 网络游戏人才洞察〉》— <https://m.jiemian.com/article/14859113.html>
4. 猎聘·技术美术 TA 招聘薪资列表（挂牌口径）— <https://www.liepin.com/career/jishumeishu>
5. Michael Page·上海 3A 项目 角色绑定师 15–18K/月 — <https://www.michaelpage.com.cn/job-detail/%E8%A7%92%E8%89%B2%E7%BB%91%E5%AE%9A%E5%B8%88-3a%E6%B8%B8%E6%88%8F%E9%A1%B9%E7%9B%AE/ref/jn-092026-7102921>
6. 腾讯招聘（转载）在研 UE5 项目-动画 TA（上海）— <https://jobs.niuqizp.com/job-vm85Ln5ZN.html>
7. 腾讯招聘（转载）Project T-游戏动画（UE5 单机方向）— <https://jobs.niuqizp.com/job-vly55tCZM.html>
8. 网易招聘（转载）技术动画（3C）— <https://watchjobs.net/zh/explore/job/c267-79096/%E6%8A%80%E6%9C%AF%E5%8A%A8%E7%94%BB-3C-%E7%BD%91%E6%98%93>
9. 深蓝互动 UE5 写实开放世界新作（MetaHuman + Motion Matching）— <https://user.guancha.cn/main/content?id=1503247>
10. Epic 官方文档《Motion Matching in Unreal Engine》— <https://dev.epicgames.com/documentation/unreal-engine/motion-matching-in-unreal-engine>
11. Epic 论坛《Unreal Engine 5.4 Released》（MM 进入生产可用）— <https://forums.unrealengine.com/t/unreal-engine-5-4-released/1817064>
12. The End of CMC：Mover / GASP / Motion Matching 在 UE5.7（含"今天就能用 MM、Mover 是新项目未来默认"的决策表）— <https://strayspark.studio/learn/courses/modern-locomotion-ue5/the-end-of-cmc>
13. 《黑神话：悟空》技术分享：Motion Matching（游戏科学 招文勇，UnrealCircle 深圳）— <https://www.sohu.com/a/457934119_204824>
14. GDC 对话腾讯魔方 AI 负责人廖诗飏：《异人之下》实时 AI 动作生成 — <https://www.163.com/dy/article/KNOUE59T052682V2.html>
15. 基于 Motion Matching 的交互动画技术工作总结（MM 与状态机的分工、交互特征提取）— <https://kenny-hoho.github.io/2024/07/14/%E5%9F%BA%E4%BA%8EMotionMatching%E7%9A%84%E4%BA%A4%E4%BA%92%E5%8A%A8%E5%8A%A8%E7%94%BB%E6%8A%80%E6%9C%AF%E5%B7%A5%E4%BD%9C%E6%80%BB%E7%BB%93/>
16. 机核：UE5.8 发布（UE5 计划中最后一个大版本，UE6 在研）— <https://www.gcores.com/articles/216281>
17. 17173：Motion Matching 之父 Simon Clavet 加入腾讯天美蒙特利尔 — <http://news.17173.com/content/09282022/110450645.shtml>
18. 腾讯招聘（转载）腾讯游戏-技术美术-角色/动画（上海，8 年经验：FACS + 表情修正 + 形体肌肉）— <https://jobs.niuqizp.com/job-vrs55zNCZ.html>
19. 腾讯招聘（转载）《逆战：未来》资深绑定师（深圳：面部表情绑定 / BlendShape / 换装 / 毛发布料）— <https://jobs.niuqizp.com/job-vyk555LMC.html>
20. 猎聘·深圳 写实角色绑定师 25–45K（关节拉伸修正、面部表情骨骼、眼球/嘴型/毛发）— <https://www.liepin.com/a/78422757.shtml>
21. 追光动画·招聘 绑定师（角色表面有机变形、控制骨骼和肌肉系统）— <http://www.zhuiguang.com/?p=557>
22. 腾讯招聘（转载）UE 微恐轻动作项目-资深技术美术（绑定方向）— <https://jobs.niuqizp.com/job-vsY55MtnZ.html>
23. 猎聘·绑定动画师招聘列表（含"3D 乙女游戏面部表情绑定/动画师"等岗位）— <https://www.liepin.com/zpbangdingdonghuashi/>
24. PlayStation Careers·Insomniac Games 招聘 Senior Facial Character TD（合同岗）— <https://careers.playstation.com/senior-facial-character-td-contract/job/6143980004>
25. 上述岗位的完整职责与要求原文（含 $80/小时）— <https://globalwork.ai/en/remote-jobs/usa/senior-facial-character-td-contract_583d07bc-2184-4c9b-83dc-74b42470febe>
26. Face the FACS·面向工作室的 FACS 与面部解剖培训（ILM / Netflix / Blizzard / Meta / Larian / Epic 使用者）— <https://melindaozel.com/zh>
27. MetaHuman 官方文档·相似度校准的表情等级 MH1 / MH12 / MH50 / MH4D — <https://dev.epicgames.com/documentation/metahuman/expressions-for-likeness-calibration?lang=zh-CN>
28. Apple 开发者文档·ARFaceAnchor.blendShapes（52 个 FACS 系混合变形权重）— <https://developer.apple.com/documentation/arkit/arfaceanchor/blendshapes>
29. NVIDIA Audio2Face-3D·把语音转成 ARKit Blendshape 面部动画 — <https://docs.nvidia.com/ace/audio2face-3d-microservice/latest/text/getting-started/overview.html>
30. 阿里云开发者社区·Unity 集成 FACEGOOD Audio2Face 语音驱动 BlendShape — <https://developer.aliyun.com/article/1007939>
31. OmniFaceRig（SIGGRAPH Asia 2026）项目页：全自动、含口腔内部的 FACS blendshape 绑定 — <https://omnifacerig.github.io>
32. OmniFaceRig 论文（开篇即称面部绑定仍是 3D 角色生产的主要瓶颈）— <https://arxiv.org/html/2606.08043v1>
33. Epic 官方文档·ML 变形器框架（训练三段输入、网格顶点数需一致）— <https://dev.epicgames.com/documentation/unreal-engine/ml-deformer-framework-in-unreal-engine>
34. Unreal Directive·ML Deformer Framework 与 Neural Morph Model 插件成熟度（UE 5.5–5.8 均 Production）— <https://unrealdirective.com/resources/engine-plugins/mldeformerframework>
35. CG Channel·Adonis 2.1 与 AdonisML（ML Deformer + SmartTissue、Ziva 替代、价格）— <https://www.cgchannel.com/2026/07/inbibo-releases-adonis-2-1-with-adonisml>
36. CGNICO·Chaos Flesh 肌肉解算模拟教程 5.6（巫师4 Kelpie 0.3ms、曲线驱动肌肉激活）— <http://dis.cgnico.com/t/topic/105>
37. EpicGames/MayaMLDeformer·Maya 端 ML Deformer 数据生成插件（随机姿态 → FBX + Alembic）— <https://github.com/EpicGames/MayaMLDeformer>
38. Epic 官方文档·Chaos Flesh Quickstart（Chaos Flesh + ML Deformer Framework + Neural Morph 三插件）— <https://dev.epicgames.com/documentation/en-us/unreal-engine/chaos-flesh-quickstart>
39. Epic 官方插件索引·Chaos Flesh（路径位于 Engine\Plugins\Experimental）— <https://dev.epicgames.com/documentation/unreal-engine/API/PluginIndex/ChaosFlesh>
40. Epic 官方插件索引·Chaos Flesh Generator（Chaos Flesh Data Generator for ML Deformer，Experimental）— <https://dev.epicgames.com/documentation/unreal-engine/API/PluginIndex/ChaosFleshGenerator>
41. Adonis 文档·AdnMLDeformer（以 Maya 关节变换作为 ML 推理输入）— <https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/deformers/ml_deformer>
42. SideFX·ML Deformer 的前提限制（结果必须准静态，无惯性 / 无 jiggle）— <https://www.sidefx.com/tutorials/ml-groom-deformer>
43. Epic 论坛·ML Deformer Sample 训练数据如何生成（Houdini 约 7000 帧、ArtSource.zip、5.6/5.7 修复法）— <https://forums.unrealengine.com/t/ue5-5-2-ml-deformer-sample-how-to-generate-training-data-houdini/1163509>
44. 80.lv·ML Deformer Sample 更新（Bone Mask 使 GPU/内存约省 40%，并附带 Houdini 训练场景）— <https://80.lv/articles/unreal-engine-5-s-ml-deformer-sample-gets-updated>
45. Epic 论坛·Chaos Flesh 肌肉解算教程 5.6 讨论帖（多个 ML Deformer 叠加答疑、torch 导入报错）— <https://forums.unrealengine.com/t/tutorial-chaos-flesh-muscle-simulation-tutorial-5-6/2605859>
46. Epic 论坛·训练时 FBX 动画与 Alembic 帧不同步 — <https://forums.unrealengine.com/t/ml-deformer-problem-with-fbx-animation-and-alembic-synchronization-for-training/863082>
47. Epic 论坛·ML Deformer 影响未参与训练的组件（MetaHuman 头部训练波及牙/眼/睫毛）— <https://forums.unrealengine.com/t/ml-deformer-affecting-components-other-than-trained-geo/2141518>
48. Epic 论坛·ML Deformer 不考虑关节位移带来的形变 — <https://forums.unrealengine.com/t/ml-deformer-does-not-consider-the-deformation-when-using-joints-translation/2655613>
49. UFSH2025 光点创艺《MetaHuman 实时面部肌肉：从扫描到机器学习》（单 morph target ≈0.1ms、latent 分级建议）— <https://wlxklyh.site/uf2025-shanghai/project-cases/metahuman-facial-muscles/>
50. Epic 官方文档·ML Deformer 示例（Emil 的 MRI + 扫描 + 手工肌肉、M 键对比、三层切换、CR_Emil）— <https://dev.epicgames.com/documentation/unreal-engine/ml-deformer-sample-in-unreal-engine?lang=zh-CN>

库内相关笔记：

- [学习计划](../Misc/%E5%AD%A6%E4%B9%A0%E8%AE%A1%E5%88%92.md)——任务清单总表，本篇的阶段产出可回填到它的"Unreal"与"作品集"两节
- [目标](../Misc/%E7%9B%AE%E6%A0%87.md)——技术目标清单；本篇是它的运行时段补充
- [FACS，ARKit 以及他们跟 MetaHuman 的关系](../Misc/%E9%9D%A2%E8%AF%95%E7%AC%94%E8%AE%B0/FACS%EF%BC%8CARKit%E4%BB%A5%E5%8F%8A%E4%BB%96%E4%BB%AC%E8%B7%9FMetaHuman%E7%9A%84%E5%85%B3%E7%B3%BB.md)——AU/ARKit 的概念基础；本篇第六章负责"练到什么程度、配合什么管线"
- [OpenRigLogic 是什么](MetaHuman/5.0-OpenRigLogic%20%E6%98%AF%E4%BB%80%E4%B9%88.md)、[RigLogic 架构设计](MetaHuman/5.1-RigLogic%E6%9E%B6%E6%9E%84%E8%AE%BE%E8%AE%A1-OpenRigLogic.md)、[MoBu-MetaHuman 面部驱动实战](MetaHuman/5.4-MoBu-MetaHuman%E9%9D%A2%E9%83%A8%E9%A9%B1%E5%8A%A8%E5%AE%9E%E6%88%98-OpenRigLogic.md)——MetaHuman/DNA 链路，纵轴的存量基础
- [UE4无缝动画系统 ALS-V4 分析](UE4%E6%97%A0%E7%BC%9D%E5%8A%A8%E7%94%BB%E7%B3%BB%E7%BB%9F%20ALS-V4%20%E5%88%86%E6%9E%90.md)
- [深入浅出高级运动系统](%E6%B7%B1%E5%85%A5%E6%B5%85%E5%87%BA%E9%AB%98%E7%BA%A7%E8%BF%90%E5%8A%A8%E7%B3%BB%E7%BB%9F/0.0-%E9%AB%98%E7%BA%A7%E8%BF%90%E5%8A%A8%E7%B3%BB%E7%BB%9F%E8%A7%A3%E6%9E%84.md)
- [Control Rig](Control%20Rig/1.00-Control%20Rig.md)
- [OpenRigLogic 是什么](MetaHuman/5.0-OpenRigLogic%20%E6%98%AF%E4%BB%80%E4%B9%88.md)
- [Chaos Cloth](%E5%B8%83%E6%96%99/2.0-Chaos%20Cloth.md)
