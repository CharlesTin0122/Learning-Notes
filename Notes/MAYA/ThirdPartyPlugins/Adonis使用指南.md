> 本篇基于 Inbibo Adonis 官方文档 **v2.1.0**（2026-07-01 发布，对应 Release Notes 里的 Version 2.1.0）逐页核对，涉及价格/许可/FAQ 的段落额外核对了官方 `pricing` 页与 Inbibo 社区论坛帖子，所有引用链接见文末并逐条实测过状态码。
> **未在本机实测**：本篇未安装 Adonis 插件跑通任何一步（无 Maya 授权环境验证），全部内容为文档翻译整理，UI 截图位置以 `Figure N` 标注保留在原文中，本篇不复现。
> Adonis 的技术背景（为什么会出现、替代谁）见 [常用插件和工具](常用插件和工具.md)；与 UE5 ML Deformer 的结合细节以 [1.0-MLDeformer使用指南](../../Unreal/MLDeformer/1.0-MLDeformer使用指南.md) 的源码级参数为准，本篇只讲两套系统如何对接。

# Adonis 使用指南

## 一、Adonis 解决什么问题

Ziva VFX（Unity 收购的 Maya 软组织模拟插件）2024 年 4 月被 Unity 终止销售和支持，市场上留出了一个"角色肌肉/脂肪/皮肤分层仿真"的空白。Inbibo 的 Adonis（早期叫 AdonisFX）就是冲着填这个空白做的，官方文档和 CG Channel 的报道都直接把它定位成 Ziva 的替代者，Sony Pictures Imageworks、MPC 已在生产中使用。

Adonis 是一个**跑在 Maya 和 Houdini 里的数字解剖框架**（digital anatomy framework），核心思路是把角色的软组织拆成独立但可耦合的层：肌肉 → 筋膜（fascia）→ 脂肪 → 皮肤，每层用专门的求解器（solver）驱动，下层的运动结果驱动上层。2.x 版本把框架拆成两条产品线：

- **AdonisFX**：基础版，物理模拟求解器全集（肌肉、脂肪、皮肤、面部），是本篇的主体。
- **AdonisML**：在 AdonisFX 之上加机器学习层（ML Deformer + SmartTissue），用于把慢的全量仿真"蒸馏"成能交互速度跑的近似模型。

**它不用 FEM（有限元）**。这是 Adonis 官方在社区论坛专门写文章澄清的一点，因为 Ziva VFX 和 Weta 的 Tissue 系统都是基于 FEM，导致外界默认"角色仿真=FEM"。Inbibo 联合创始人 Paul Doyle 在帖子里给出的设计理由：

> "The solving methods we use were selected based on our experiences in production. In particular, we chose to prioritise speed, controllability, stability under extreme deformation, and the ability to iterate without specialist knowledge." "FEM ... is slow to solve ... hard to art-direct ... difficult to set up ... hard to maintain and extend."

官方没有公开 Adonis 具体用的数值方法名称（不像 Houdini 明确说 Vellum 用 XPBD、Otis 用 VBD），只确认了两点：**用四面体表示体积、但不是 FEM**；求解基于约束（constraint-based），可迭代收敛。这带来一个实用的架构特征——**跳到任意帧都能立即拿到准确结果，不依赖线性播放或前序帧的收敛状态**（官方称为 Fast-Converging Simulation），这是许多传统仿真求解器做不到的。

## 二、基本原理：分层求解与约束体系

### 2.1 分层架构

标准的完整解剖栈自下而上是：

```
mummy（骨骼/体积代理）
  └─ AdnMuscle / AdnRibbonMuscle（肌肉，可选 AdnGlue 粘合避免间隙）
      └─ AdnSkin（筋膜层，Rest Length Multiplier < 1）
          └─ AdnFat（脂肪，需与筋膜同拓扑）
              └─ AdnSkin（皮肤层）
                  └─ AdnSkinMerge（与动画蒙皮结果混合，产出最终网格）
```

`mummy` 是贯穿全栈的基准代理：一个包裹骨骼的简化统一网格，必须单一连续、无浮动碎片，且在肋骨/躯干等关键区域完全封闭防漏水（watertight），否则姿态-姿态之间的附着/滑动计算会不稳定。

### 2.2 约束（Constraints）目录

每个求解器的行为都是若干种约束的组合，理解这张表比记参数面板更有用：

| 约束类型 | 作用 |
| --- | --- |
| Attachment To Transform / To Geometry | 把顶点钉在外部 transform 或网格的静止位置附近 |
| Distance / Shape Preservation | 保持顶点间距 / 保持局部形状 |
| Fiber | Distance 约束的特化版，沿肌肉纤维方向模拟真实纤维收缩 |
| Glue | 把一个顶点粘到外部网格的另一点，无方向限制，AdnGlue 专用 |
| Slide On Geometry / On Segment | 允许顶点沿目标表面或两骨骼间的线段滑动，同时保持距离 |
| Self-Collision（Point-to-Point / Triangle-to-Triangle） | 自碰撞检测，后者更精确但更贵 |
| Volume / Volume Shape Preservation | 保持体积不被压缩/拉伸，AdnFat 专用第二种 |
| Uber | Hard + Slide + Soft 三种约束的复合体，AdnSkin 用 |

### 2.3 材质预设与刚度

所有求解器共享 8 档材质刚度预设（从软到硬）：`Fat: 1e3, Muscle: 5e3, Skin: 12e3, Rubber: 1e6, Tendon: 5e7, Leather: 1e8, Wood: 6e9`。也可以勾选 **Use Custom Stiffness** 绕过预设直接给数值。每种约束还能单独 override 全局刚度（`Attachments To Geometry / To Transform / Fiber / Shape Preservation / Slide On Geometry / Slide On Segment / Volume` 各自一个 override 字段，负值 = 用全局值，0 = 直接关闭该约束）。

### 2.4 单位与跨 DCC 缩放

**Adonis 内部永远用厘米**，不管 Maya 场景设的是什么单位。如果角色为了避免 Maya 精度问题被缩小建模（比如 170 单位的角色建成 17 单位），要把 `Space Scale` 设成 10 补偿——否则动力学行为（重力、惯性）会算错。Houdini 场景一般用米，从 Maya 转过去的绑定通常要整体放大 100 倍才能匹配 Adonis 的内部厘米尺度；一个快速验证手段是打开 Geometry Spreadsheet 直接看点坐标是否落在厘米量级。

Houdini 侧还有两条 Maya 没有的硬约束：几何体必须先 **Unpack**（不支持 PolySoup），且每条受 Adonis 影响的变形链必须用 `ADN_IN_<geo_name>` / `ADN_OUT_<geo_name>` 两个 Null 节点包起来定义"可变形区域"，这是跨 DCC 传输能识别哪些节点影响哪个几何体的依据。Adonis 在 Houdini 里**只在 SOP（几何）空间工作，不支持 object 级 transform**——变换要先烘焙到点位置上。

## 三、安装与授权

### 3.1 系统要求

| 项目 | 要求 |
| --- | --- |
| Maya | 2024 / 2025 / 2026 / 2027 |
| Houdini | 20.0 / 20.5 / 21.0 |
| OS | Windows 10+，Linux CentOS 7+ / Rocky 8+ / RHEL 8+（均 64-bit） |
| GPU | 建议 NVIDIA、显存 ≥6GB（用于 ML 推理加速，CPU 可降级跑） |
| RAM | 最低 8GB，建议 16GB+ |
| 磁盘 | 标准安装 ≥700MB；装 ML 依赖需 ≥7GB |

### 3.2 安装方式

Maya 侧是标准 `.mod` 模块，Houdini 侧是标准 `.json` package，都靠环境变量让宿主程序找到：

- **Maya**：把解压目录加进 `MAYA_MODULE_PATH`（改 `Maya.env` 或系统环境变量都行），重启 Maya 后从 Plug-in Manager 加载。
- **Houdini**：把解压目录同时加进 `HOUDINI_PACKAGE_DIR` 和 `ADN_INSTALL_PATH`（后者只能填一个路径，不能像前者一样用 `;`/`:` 拼接多个）。

多版本 Maya/Houdini 要下载对应版本的 Adonis 构建；同一台机器可以装多个版本但一次只能加载一个。

**ML 依赖不是默认装的**，是训练/GPU 推理才需要的一大批 Python 库，装在 Adonis 安装目录内部而不影响系统 Python。三种触发方式：菜单 `Adonis > Utils > Install ML Dependencies`；启动 Neural Training Tool 时自动检测缺失并弹窗提示；或者跑安装目录下的 `Adonis/python/adnml/install_dependencies`（`.bat`/`.sh`），这条路径适合无 DCC 的自动化训练机。

### 3.3 许可模式与价格（2026-07 官方 pricing 页）

| 维度 | 选项 |
| --- | --- |
| 授权方式 | Node-Locked（锁一台机器）/ Floating（浮动池，需自建许可服务器） |
| 授权类型 | Interactive（图形界面）/ Batch（无界面命令行，跑渲染农场需单独买） |
| 试用 | 30 天免费试用，Node-Locked Interactive，在线或离线激活均可 |

价格档位（GBP，AdonisFX）：

| 档位 | 适用 | 价格 |
| --- | --- | --- |
| Indie | 年收入 <£10 万的个人/小团队，仅 Node-Locked | £25/月 或 £250/年 |
| Pro | 生产工作室 | Node-Locked £110/月（£1,100/年）；Floating £150/月（£1,500/年） |
| Enterprise | 大型工作室 | 联系销售（多年期、全局访问许可） |

AdonisML 单独计价，Pro 起 **£3,000/年**，联系销售报价。许可证按 Adonis Bundle 自动生效，FX Bundle 能跑现成的 ML 模型（`AdnMLDeformer`/`AdnSmartTissue` 推理），但**提取训练数据、绘制神经簇、训练新模型都要 ML Bundle**——这是买错档位最容易踩的坑。

节点许可续费问题不影响历史工作："What will happen if I don't renew" 官方 FAQ 明确说不会失去已创建项目的访问权，只是插件到期后无法继续用。

## 四、核心工作流：四条路线

Inbibo 官方博客把常见做法归纳成四种，按投入成本递增排列，选型时先确定项目属于哪一种：

| 工作流 | 起点 | 适合场景 |
| --- | --- | --- |
| **Turbo** | 全套几何体（mummy/肌肉/筋膜/脂肪/皮肤）+ 一次脚本调用 | 快速出一个能动的 rig 给上级看可行性，非 hero 角色 |
| **Hybrid** | 已有动画蒙皮结果，无骨骼无肌肉 | 用 `AdnPush` 从皮肤内推生成筋膜层，叠脂肪+皮肤滑动，只加"组织反应感"（转身时腹部延迟、急停后肌肉回弹），不重建骨骼系统 |
| **Crafted** | 手工逐肌肉搭建，起点/止点/约束/权重全手绘 | Hero 角色，近景长镜头会被逐帧审视的角色，质量上限最高，Inbibo 官方 Hyena 示例资产走的就是这条路 |
| **Toon** | Turbo 起步 + 迭代打磨 | 卡通角色的极限挤压拉伸、瞬间变向、悬空姿态——传统解剖求解器把这些当失败条件直接炸掉，Adonis 因为逐层独立迭代求解，能在没收敛的情况下优雅退化，不锁死 |

Turbo/Hybrid/Crafted/Toon 不是互斥的技术栈，而是同一套求解器在不同自动化程度下的用法——Toon 本质是"Turbo 起步 + Crafted 式手调"。

## 五、Turbo 一键搭栈：`apply_turbo`

`AdnTurbo` 是把"肌肉 → 定位器/传感器 → Glue → 筋膜 → 脂肪 → 皮肤"整条流水线脚本化的入口，每层依赖上一层的输入，跳不过去（除了 Locators/Sensors 可以独立开关）：

```python
from adn.scripts.maya.turbo import apply_turbo

apply_turbo(
    mummies="mummy_GEO",
    muscles=["L_deltoid_GEO", "L_bicepsBrachii_GEO", "L_brachialis_GEO", "L_triceps_GEO"],
    fascia="fascia_GEO",
    fat="fat_GEO",
    skin="simSkin_GEO",
    glue=True,                    # 提供 fascia 时必须为 True，不能绕过
    glue_group_name="glue_GRP",
    create_glue_group=True,
    locators=True,
    locators_group_name="locators_GRP",
    create_locators_group=True,
    force=False,                  # True 会先清空场景内已有 Adonis 节点
    report_data={"errors": [], "warnings": []},
)
```

产出：每根肌肉一个 `AdnMuscle`（目标是 mummy）+ 对应定位器传感器驱动激活；`AdnGlue` 合并所有肌肉；筋膜/脂肪/皮肤各自的 `AdnSkin`/`AdnFat` 加一层 `AdnRelax` 去伪影。已知限制：**Glue 层不能绕过**（提供 fascia 就必须 `glue=True`）、默认参数不可自定义、不支持 Maya namespace、整个调用可以 Undo。

## 六、手工搭建单层：以 AdnMuscle 为例

Turbo 之外的手工/Crafted 路线，套路是所有 solver/deformer 共通的三步：**创建 → 刷权重 → 接传感器**。以最常用的 `AdnMuscle` 走一遍：

1. **创建**：选中目标（骨骼/其他肌肉，可选）再选中肌肉网格，`Adonis > Solvers > Muscle`。目标可以事后加/删（`Edit Muscle > Add/Remove Targets`）。
2. **刷权重**（必须用 Adonis Paint Tool，不是 Maya 自带笔刷）：先刷 `Attachments To Geometry/To Transform`（多目标会自动归一化），再刷 `Tendons`（腱附着区域刷 1.0，其余 0.0，决定纤维方向估算的起点），再刷 `Fibers Multiplier`（腱区刷 0，肌腹刷 1，让收缩集中在肌腹而不是均匀鼓起）。
3. **接传感器驱动激活**：选三根关节（如肩-肘-腕）创建 `AdnSensorRotation`，用 `Connection Editor` 把定位器的 `activationAngle` 接到肌肉的 `activation` 属性上——肘部弯曲角度变小时肌肉自动激活鼓起。

其余 solver 的输入要求速查（详细参数见第五节速查表对应文档）：

| Solver/Deformer | 输入要求 |
| --- | --- |
| AdnFat | 基础网格（如筋膜）+ 脂肪网格，**两者顶点数与三角化必须一致**，否则求解器直接中止 |
| AdnSkin | 一个或多个目标网格 + 待仿真的皮肤/筋膜网格 |
| AdnSkinMerge | 动画网格 + 仿真网格 + 空白最终网格，`Blend` 权重 0=完全跟动画，1=完全跟仿真 |
| AdnSimshape（面部） | Rest Mesh + 可选 Deform Mesh（驱动肌肉激活）+ Animated Mesh，所有输入顶点数必须一致 |

生成筋膜几何体没有专门工具，FAQ 给了两条 Maya 原生手段：低模用 `shrinkwrap` 变形器包住肌肉合并体；高质量场景用 `nCloth` 压力模拟（nucleus gravity 设 0，pressure 从 0 关键帧到 -1）。

## 七、AdonisML：ML Deformer 与 SmartTissue

AdonisML 在 AdonisFX 的仿真结果之上加两层，**都在 Maya/Houdini 内部推理，不是 UE5 里的东西**（下一节讲怎么接到 UE5）：

- **AdnMLDeformer**：姿态驱动的神经形变器。用骨骼关节的局部矩阵做输入，推理出蒙皮之上的增量位移，附带 mush 平滑消除推理噪声。**FX 许可就能用**——前提是模型本身是用 ML 许可训练出来的，FX 许可只管运行不管训练。
- **AdnSmartTissue**：不需要预建肌肉/筋膜/脂肪层的组织仿真替代方案，从输入网格自动生成体积代理（push 向内推 + relax 精修出内层网格），叠加体积保持/形状保持/硬约束求解。可选喂入训练过的 ML 模型来动态调制材质刚度（按姿态推断的肌肉激活值在 `ML Min/Max Stiffness` 间插值），没喂模型时退化成普通固定刚度求解器。

训练数据的产出链路（Data Extraction → Neural Training）：

```python
# 1. 提取训练数据（需要 ML 许可）
from adnml.scripts.maya import data_extraction
data_extraction.extract(
    rest_skin_path="|hyena|Geometry|Body_lod200_GRP|restSkin_Geo",
    sim_skin_path="|hyena|adonisfx_GRP|skinRender_GRP|skinRender_Geo",
    joint_names_list=[...],           # 驱动骨骼列表
    skincluster_name="skinCluster128",
    save_directory_path="path/to/export/folder",
    muscles_paths="|hyena|adonisfx_GRP|muscles_GRP",  # 提供则同时支持训练 SmartTissue
    skip_frames=3,                    # 典型 2-5
    stabilization_frames=8,           # 典型 5-10，越大越贵但姿态更"定"
)
# 产出 inputs.csv / outputs.csv / joints.json / extraction_config.json

# 2. 训练（DCC 内或独立 Python 均可）
from adnml.scripts.train import train
train(
    in_filepath="path/to/dataset/inputs.csv",
    out_filepath="path/to/dataset/outputs.csv",
    model_target_path="path/to/output/model.adnm",
    standardize_out=True,             # 大多数情况建议开启
    license_product="interactive",    # 独立/自动化训练用 "batch"
)
```

训练自动检测 GPU，无 GPU 回退 CPU（明显更慢），**不支持多 GPU**，只用第一块。神经簇（Neural Cluster，用 Neural Clustering Paint Tool 画）能给训练加局部性信息，数据量小时还能开数据增强（`random`/`simple` 两种协议，靠神经簇合成新姿态，可能带瑕疵）。

## 八、与 UE5 / ML Deformer 的结合

这是最容易搞混的一点：**Adonis 的 `AdnMLDeformer`/`AdnSmartTissue` 和 UE5 的 ML Deformer Framework 是两套完全独立的系统**，各自只在自己的宿主程序里推理，互相不能直接调用。它们的关系是"上下游"而不是"接口对接"：

```
Maya/Houdini（Adonis 仿真出 ground truth）
  → 导出 Alembic (.abc) 几何缓存 + FBX 骨骼动画
    → 导入 UE5：AnimSequence（姿态）+ GeometryCache（该姿态下的仿真结果）
      → UE5 ML Deformer Asset 训练自己的模型（NMM / Detail Pose / Vertex Delta）
        → 运行时用 UE5 ML Deformer Component 推理
```

也就是说，Adonis 在这条链路里扮演的角色和 UE5 文档里说的"外部 DCC 做肌肉模拟"完全一致（详见 [1.0-MLDeformer使用指南](../../Unreal/MLDeformer/1.0-MLDeformer使用指南.md) 第五章 5.1）：用 Crafted 或 Turbo workflow 跑出一批高质量仿真动画，导出 Alembic 序列作为 ground truth，喂给 UE5 的 ML Deformer Asset 重新训练一遍——**UE5 不认识 `.adnm` 模型文件，Adonis 也不认识 UE5 的 `.uasset`，两边模型格式互不兼容，必须各自训练各自的**。

几个实操上要注意的对应关系：

- **单位**：Adonis 内部用厘米，UE5 默认厘米，理论上不需要额外缩放，但 Maya→UE 常见的资产整体缩放（避免精度问题）依然要按 Adonis 的 `Space Scale` 和 UE 侧导入设置分别核对，两边独立换算，不要假设一边调好另一边自动对。
- **蒙皮一致性**：UE5 ML Deformer 训练时选的 `SkinningMode`（Linear / Dual Quaternion）必须和运行时角色实际用的蒙皮一致，这是 UE 侧的约束，与 Adonis 无关，但如果 Adonis 仿真的输入蒙皮和最终导出给 UE 训练用的蒙皮不是同一个，等于给错了 ground truth。
- **要不要用 Adonis 自己的 ML Deformer**：如果角色资产只在 Maya/Houdini 里播放（比如离线渲染、Maya 内预览动画），直接用 `AdnMLDeformer` 就够，不需要碰 UE5；只有目标是**游戏运行时/UE5 实时渲染**才需要走上面那条导出链路，重新在 UE5 里训练一遍。两条路径不能相互替代，训练数据可以共用（同一批仿真动画分别喂给两边），但模型不能共用。
- **SmartTissue 对应 UE5 的角色**：UE5 侧没有直接对应 SmartTissue 的官方组件，最接近的是 Chaos Flesh（实时四面体软体仿真）；如果需要"姿态学不到的二次抖动/回弹"，UE5 端的选择是 ML Deformer 的 Detail Pose Model（针对关键姿态残差）或干脆跑 Chaos Flesh 的实时仿真，而不是尝试把 Adonis 的 SmartTissue 概念搬进 UE5。

一句话总结选型：**离线内容用哪套仿真都行，实时/游戏运行时最终都要落到 UE5 自己的 ML Deformer 或 Chaos Flesh 上，Adonis 在这条链路里只负责产出高质量的训练数据（ground truth），不负责运行时推理**。

## 九、坑点速查表

| # | 坑 | 对策 |
| --- | --- | --- |
| 1 | `AdnFat` 的基础网格与脂肪网格顶点数/三角化不一致 | 求解器直接中止仿真，两者必须同拓扑 |
| 2 | Houdini 场景用米，Adonis 内部用厘米 | 从 Maya 导入的 rig 通常要整体放大 100 倍，用 Geometry Spreadsheet 核对点坐标量级 |
| 3 | Maya 角色为避免精度问题缩小建模 | 用 `Space Scale` 属性补偿（如 17 单位角色实际想模拟成 170 单位效果，设为 10） |
| 4 | Houdini 里几何体带 PolySoup 或未 Unpack | Adonis 不支持，用前必须 Unpack |
| 5 | Houdini 变形链没有 `ADN_IN_<geo>`/`ADN_OUT_<geo>` 包裹 | 跨 DCC 传输时组件（如实验性 API）无法识别哪些节点影响哪个几何体 |
| 6 | AdnTurbo 提供了 `fascia` 但 `glue=False` | 脚本报错，筋膜层要求 Glue 层必须启用，不能绕过 |
| 7 | AdnGlue 输出网格上叠加了 AdnRelax 等平滑器后无法刷权重 | 官方给的 workaround：插一个中转 pCube 转发 `inMesh`/`outMesh` 连接，见 AdnGlue 文档 Limitations 节 |
| 8 | 用 FX 许可尝试提取训练数据/训练新模型 | FX Bundle 只能**运行**已训练好的 ML 模型，提取数据/训练/画神经簇都要 ML Bundle |
| 9 | 用 AdnMLDeformer/AdnSmartTissue 却没装 ML 依赖 | GPU 推理不可用，静默退化为 CPU 推理（变慢但不报错），先用 `Adonis > Utils > Install ML Dependencies` |
| 10 | 训练用了多 GPU 的机器 | 不支持多 GPU，永远只用第一块可用设备 |
| 11 | 场景/对象名带 Maya namespace | API、Import/Export 工具、Turbo、Mirror 等**全部**不支持 namespace，命名要提前规划 |
| 12 | 期望 Adonis 的 `.adnm` 模型能直接喂给 UE5 ML Deformer | 两套系统模型格式互不兼容，UE5 侧必须用 Alembic ground truth 重新训练（见第八节） |
| 13 | 期望 AdonisML 就是"角色仿真上 UE5"的现成方案 | AdonisML 的 ML Deformer/SmartTissue 只在 Maya/Houdini 内推理，不是运行时能塞进游戏引擎的组件 |
| 14 | 想用 Adonis 做实时游戏内布料/软体 | 官方定位是离线/近实时的 DCC 内仿真框架，游戏运行时形变仍需 UE5 自己的 ML Deformer 或 Chaos Flesh 承接 |

## 十、参考链接

官方文档（v2.1.0，已逐条实测 200）：

- 概览：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/introduction>
- 术语表：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/terminology>
- 安装：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/installation>
- 系统要求：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/requirements>
- 许可：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/licensing>
- FAQ：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/faq>
- Release Notes：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/release_notes>
- Maya 简单搭建：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/simple_setup>
- Maya UI 总览：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/ui_overview>
- AdnMuscle：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/solvers/muscle>
- AdnSmartTissue：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/solvers/smart_tissue>
- AdnMLDeformer：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/deformers/ml_deformer>
- Data Extraction Tool：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/tools/data_extraction_tool>
- Neural Training Tool：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/tools/neural_training_tool>
- AdnTurbo 脚本：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/scripts/turbo>
- AdnTransfer 脚本：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/scripts/transfer>
- 实验性 Python API：<https://inbibo.co.uk/docs/adonisfx/v2.1.0/maya/api>

官方站点与社区：

- 产品页：<https://inbibo.co.uk/adonis>
- 价格页：<https://inbibo.co.uk/pricing>
- "AdonisFX and FEM" 设计理念说明（Paul Doyle）：<https://inbibo.discourse.group/t/adonisfx-and-fem-finite-element-method/41>
- "Four Workflows. One Framework"（Turbo/Hybrid/Crafted/Toon）：<https://inbibo.discourse.group/t/adonisfx-four-workflows-one-framework/62>

行业报道（Ziva VFX 停产背景与 Adonis 定位）：

- Unity 官方停产公告：<https://unity.com/blog/news/update-about-ziva>
- CG Channel：Unity discontinues the Ziva products（2024-04-03）：<https://www.cgchannel.com/2024/04/unity-discontinues-the-ziva-products/>
- CG Channel：Inbibo releases Adonis 2.1 with AdonisML（2026-07）：<https://www.cgchannel.com/2026/07/inbibo-releases-adonis-2-1-with-adonisml/>

UE5 侧对接：

- ML Deformer Framework 官方文档：<https://dev.epicgames.com/documentation/en-us/unreal-engine/ml-deformer-framework-in-unreal-engine>
- Chaos Flesh 官方文档：<https://dev.epicgames.com/documentation/en-us/unreal-engine/chaos-flesh-overview>
- 源码级参数考证：[1.0-MLDeformer使用指南](../../Unreal/MLDeformer/1.0-MLDeformer使用指南.md)

## 相关笔记

- [常用插件和工具](常用插件和工具.md) —— 第三方插件总览，Adonis 属于模拟类工具
- [1.0-MLDeformer使用指南](../../Unreal/MLDeformer/1.0-MLDeformer使用指南.md) —— UE5 侧 ML Deformer 的源码级参数契约，第八章讲的导出链路以该篇第五章 5.1 为准
- [11.0-修形CorrectiveShapes能力提升指南](../Rigging/解决方案/11.0-修形CorrectiveShapes能力提升指南.md) —— 手工修形路线，Adonis/ML Deformer 都是这条路线的自动化替代方向
