# mGear Shifter 组件（Component）使用指南

> 本文系统梳理 mGear 5.x 的 **Shifter Guide Manager** 中全部内置组件（`arm_2jnt_01` 等）的定位、特点与用法。数据来源为随包源码 `mgear/shifter_classic_components/` 与 `mgear/shifter_epic_components/` 下每个组件的 `guide.py`（定义定位器与参数）和 `__init__.py`（定义连接器与构建逻辑）。
>
> 相关笔记：[9.0-使用mGear绑定MetaHuman角色](解决方案/9.0-使用mGear绑定MetaHuman角色.md)、[6.0-mGear框架中增加Ribbon](解决方案/6.0-mGear框架中增加Ribbon.md)、[3.0-mgear_matrixConstraint节点分析](常用算法和问题/3.0-mgear_matrixConstraint节点分析.md)。

---

## 一、先理解 Shifter 的组件模型

Shifter 是 mGear 的**模块化绑定生成器**。绑定不是手搭的，而是由若干**组件（Component）**拼装而成：每个组件先在场景里放一套**导引（Guide）**——一堆定位器/箭头，摆好位置和朝向；点击 Build 后，Shifter 读取导引，按组件类型的算法生成控制器、关节、约束和 IK/FK 网络。

### 组件命名规律

组件类型名形如 `arm_2jnt_01`：

- **功能名**（`arm` / `leg` / `spine` / `chain`…）：这个组件做什么。
- **变体描述**（`2jnt` / `3jnt` / `FK_spline` / `freeTangents`…）：算法或关节数的区别。
- **版本号**（`_01` / `_02`…）：**不是"新旧"，而是并存的不同实现**。高版本号通常是后来加入的改进版，但旧版本仍保留，因为已有资产依赖它、或它的行为更适合某些场景。选型时按特性挑，而非无脑选最大号。

### 两大组件库：Classic vs EPIC

| 库 | 目录 | 定位 |
| --- | --- | --- |
| **Classic** | `shifter_classic_components` | 通用电影/影视绑定，控制器丰富、形变优先，不保证与游戏引擎骨骼一一对应 |
| **EPIC** | `shifter_epic_components`（`EPIC_` 前缀） | **游戏引擎就绪（game-ready）**，关节结构对齐 UE Mannequin/骨骼层级，导出干净，适合 UE5 管线 |

做 UE/MetaHuman 管线优先用 `EPIC_*`；做影视或需要更花哨形变控制用 Classic。二者可混用（EPIC 组件的连接器也接受部分 Classic 组件，见后文 foot）。

### 导引由两类元素构成

- **定位器（addLoc）**：一个空间点，决定关节/控制器位置（如 arm 的 `elbow`、`wrist`、`eff`）。
- **刀片/箭头（addBlade，通常名 `blade`）**：一个带朝向的箭头，**决定极向量平面 / 关节滚动轴**。链类和脊椎类几乎都用它定义链的走向平面。摆导引时 blade 的朝向常被忽略，却是关节轴向乱掉的头号原因。

`root` 是每个组件都有的主导引点（源码里不用显式 addLoc）。上表的 LOC 列只列出 root 之外的额外定位器。

---

## 二、所有组件共有的公共参数

下面这些参数几乎每个组件的 Settings 里都有，先讲清楚，后面各组件不再重复：

| 参数 | 类型 | 含义 |
| --- | --- | --- |
| `useIndex` | bool | 关闭时关节按组件自动编号命名；开启后配合 `parentJointIndex` 手动指定关节链接入点，用于自定义关节层级 |
| `parentJointIndex` | long | 本组件关节挂到父组件关节链的第几号关节下（`-1` = 挂到父组件默认末端） |
| `ikrefarray` / `upvrefarray` / `pinrefarray` / `refArray` | string | **空间切换（space switch）参考列表**，逗号分隔的其他组件名。生成后控制器上会出现一个下拉，用来切换 IK/极向量/Pin 的父空间。这是 mGear 空间切换的配置入口 |
| `mirrorBehaviour` | bool | 镜像行为：开启后左右控制器旋转轴镜像（一侧正一侧负），做对称 pose 更自然；关闭则两侧轴向一致 |
| `neutralpose` / `neutralRotation` | bool | 以中立姿态（零旋转）构建控制器，让通道值从 0 开始，动画更干净 |

> **关于空间切换**：`ikrefarray` 等的值要填其他组件的**完整组件名**（可在 Guide Manager 里看），构建后动画师在控制器属性里切换。这是 mGear 相比手搭绑定的一大便利。

---

## 三、控制器与工具类组件（Utility / Control）

这类组件不针对身体部位，是搭建绑定的通用积木。

| 组件 | 关键定位器 | 特点与用法 |
| --- | --- | --- |
| **control_01** | `sizeRef` | 最通用的单控制器。带空间切换（`ikrefarray`）、旋转顺序选择（`default_rotorder`）、图标形状（`icon`）。`joint`/`leafJoint`/`addLeafJoint` 决定是否生成绑定关节。做额外控制器、道具控制、局部微调的首选 |
| **EPIC_control_01** | `sizeRef` | control_01 的 game-ready 版。多了 `backwards_ref_jnt`、`descriptionName`（用描述名而非索引命名，导出更可读）。UE 管线里加自定义控制器用它 |
| **EPIC_layered_control_01** | `sizeRef` | **多层叠加控制器**，`rbf_layers` 指定叠加层数，配合 `ctlTransMult/RotMult/SclMult` 缩放各层输入。专为接 **RBF / Pose Driver** 等外部驱动而设计——修形、机械联动的输入端 |
| **sdk_control_01** | `sizeRef`, `pivot` | 专门给 **Set Driven Key** 用的控制器，`customPivot` 可自定义枢轴。做表情/机械 SDK 驱动器 |
| **ui_container_01** | `sizeRef` | 在视口里画一个**方框容器**，用来盛放滑杆——面部 GUI 面板的外框 |
| **ui_slider_01** | `sizeRef` | **滑杆控制器**，配合 ui_container 搭建面部/自定义 UI 面板。默认小尺寸（`ctlSize=0.25`） |

> control_01 支持 `standard/orientation/position/point` 四种连接器，是最灵活的可挂接组件。ui_* 组件搭出的面板通常放在角色头前的一个独立 UI 区域。

---

## 四、手臂组件（Arm）

所有 arm 组件导引都是 `root`（肩点）→ `elbow` → `wrist` → `eff`（末端朝向），核心是 2 段骨 IK/FK 手臂。共有参数：`blend`（IK/FK 默认混合）、`ikrefarray`/`upvrefarray`/`pinrefarray`（IK/极向量/肘 Pin 空间切换）、`maxstretch`（最大拉伸）、`div0`/`div1`（上臂/前臂的 roll/bendy 分段数）、`extraTweak`（每段额外 tweak 控制器）、`ikTR`（IK 同时控旋转与平移）。

| 组件 | 相对前一版新增 | 用法建议 |
| --- | --- | --- |
| **arm_2jnt_01** | 基础版：2 段骨 + roll 骨 + 肘 Pin | 经典影视手臂的起点 |
| **arm_2jnt_02** | **新的 Up Vector roll 控制**（roll 方式改进） | 需要更好上臂 roll 时用 |
| **arm_2jnt_03** | 在 02 基础上加 `elbowThickness`（**肘部厚度控制**） | 卡通/需要肘部体积变化 |
| **arm_2jnt_04** | 在 03 基础上加 `guideOrientWrist`（腕部朝向由导引决定） | 需要精确锁定腕关节朝向 |
| **arm_2jnt_freeTangents_01** | 经典 bendy 手臂，**bendy 切线自由**（无 `supportJoints`，切线控制器可自由摆） | 追求柔顺 bendy 曲线的卡通/生物手臂 |
| **EPIC_arm_01** | game-ready；多 `blade`、`FK_rest_T_Pose`（FK 静置为 T-Pose）、`use_blade` | UE 角色手臂标准选择 |
| **EPIC_arm_02** | 默认 `blend=0`（默认 FK）、默认开镜像、`leafJoints`、`rest_T_Pose` | 更贴近新版 UE 骨骼约定的手臂 |
| **EPIC_mannequin_arm_01** | 多一个 `base` 定位器，结构对齐 **UE Mannequin** | 直接绑 UE 标准 Mannequin/MetaHuman |

所有 arm 组件都通过连接器接 `shoulder_01`（见第六节）。选型速记：**UE 管线 → EPIC/mannequin；影视 → 2jnt_0x 按需要的 roll/厚度特性挑；柔顺 bendy → freeTangents**。

---

## 五、腿与脚组件（Leg / Foot）

### 腿 Leg

导引 `root`（髋）→ `knee` → `ankle` → `eff`；3 段版多一个 `foot`。参数与 arm 类似（`blend`/`maxstretch`/`div*`/空间切换），无 `ikTR`。

| 组件 | 特点 |
| --- | --- |
| **leg_2jnt_01** | 标准 2 段腿，含 stretch/roundness/IK-FK |
| **leg_2jnt_02** | 加 `kneeThickness`（膝盖厚度控制） |
| **leg_2jnt_freeTangents_01** | 自由切线 bendy 腿（无 supportJoints/extraTweak） |
| **leg_3jnt_01** | **3 段腿**，为四足/动物后腿设计。`full3BonesIK` 控制三骨 IK 强度，`ikSolver` 可选 **IK Spring / IK Rotation Plane** 解算器，`ikOri` 控 IK 朝向 |
| **EPIC_leg_01 / 02** | game-ready 2 段腿；02 默认 `maxstretch=100`（近乎无限拉伸）、带 `leafJoints`/`rest_T_Pose` |
| **EPIC_leg_3jnt_01** | game-ready 三段动物后腿 |
| **EPIC_mannequin_leg_01** | 多 `base` 定位器，对齐 UE Mannequin |

> 做**人类角色**用 2jnt，做**四足动物后腿（跖行/趾行）**用 3jnt——多出的 `foot` 关节正是踝→跖的额外一节。

### 脚 Foot（反转脚 / Reverse Foot）

| 组件 | 定位器 | 特点 |
| --- | --- | --- |
| **foot_bk_01** | `heel`, `outpivot`, `inpivot` | 经典**反转脚**（back/reverse foot），用反向控制器实现 foot roll（脚跟/脚尖/内外侧翻转）。`useRollCtl` 决定是否额外给 roll 控制器，`rollAngle` 设默认折角 |
| **EPIC_foot_01** | `heel`, `outpivot`, `inpivot` | game-ready 反转脚 |

**脚的连接器很关键**：foot 组件不是独立的，它的 `connections` 明确列出可对接的腿组件——`foot_bk_01` 接 `leg_2jnt_01`/`leg_ms_2jnt_01`/`leg_3jnt_01`；`EPIC_foot_01` 接 `EPIC_leg_01/02`、也兼容 `leg_2jnt_01`/`leg_3jnt_01`。**摆导引时把 foot 的 root 作为 leg 的子级挂上去**，Build 时才会正确拼接踝关节。反转脚原理详见 [1.0-反转脚](进阶/1.0-反转脚.md)。

---

## 六、肩与脊椎、颈组件（Shoulder / Spine / Neck）

### 肩 Shoulder

| 组件 | 定位器 | 特点 |
| --- | --- | --- |
| **shoulder_01** | `tip` + `blade` | 简单锁骨/肩胛，带手臂的空间切换（`refArray`）和 Orbit 控制 |
| **shoulder_02** | `tip`, `orbit` + `blade` | 多一个显式 `orbit` 定位器，肩部环绕控制更精确 |
| **EPIC_shoulder_01** | `tip` + `blade` | game-ready 版，带 `descriptionName` |

肩组件是手臂的父组件（arm 的连接器写的就是 `shoulder_01`）：**先搭肩，再把 arm 挂到肩的 tip 上**。

### 脊椎 Spine

脊椎是 IK 驱动的样条，通用参数：`position`（控制器沿链位置偏移）、`maxstretch`/`maxsquash`（拉伸/挤压）、`softness`、`division`（样条细分/关节数）、`lock_ori`（末端朝向锁定强度）、`autoBend`、`centralTangent`（中段切线控制）、`IKWorldOri`（IK 用世界朝向）。

| 组件 | 定位器 | 特点与选型 |
| --- | --- | --- |
| **spine_FK_01** | `eff` + `blade` | **FK 为主**、上叠一个 IK 控制。喜欢逐段 FK 摆脊椎的用它 |
| **spine_ik_01** | `eff` + `blade` | **IK 样条 + 顶部跟随 IK 的 FK 层**，可选 auto-bend 和中段切线。最常用的通用脊椎，`ctlOrientation` 可选 `yx/xy/zx` |
| **spine_ik_02** | `eff` + `blade` | 在 ik_01 基础上**多一个 hip（髋）关节**，髋部独立控制 |
| **spine_S_shape_01** | `eff`, `tan0`, `tan1` + `blade` | **S 形脊椎**，显式切线控制器，做 S 曲线体态（卡通、生物） |
| **EPIC_spine_01 / 02** | `spineBase`, `spineTop`, `chest`, `tan0`, `tan1` + `blade` | game-ready，导引更细（分 base/top/chest），`lock_ori_pelvis`/`lock_ori_chest` 分别锁骨盆和胸腔朝向，默认开 autoBend/centralTangent/IKWorldOri。**UE 角色脊椎标准选择** |
| **EPIC_spine_cartoon_01** | `eff`, `tan0`, `tan1` + `blade` | game-ready 的卡通 S 形脊椎 |

脊椎绑定的整体思路见 [5.0-Spine Rig](进阶/5.0-Spine%20Rig.md)、[5.1-Spine可滑动IK控制器](进阶/5.1-Spine可滑动IK控制器.md)。

### 颈 Neck

| 组件 | 定位器 | 特点 |
| --- | --- | --- |
| **neck_ik_01** | `neck`, `head`, `eff`, `tan0`, `tan1` + `blade` | IK+FK 颈，可选切线控制（`tangentControls`）。`headrefarray` 给头部空间切换，`chickenStyleIK`（鸡脖式 IK：头锁世界、脖子跟随）默认开，`IKWorldOri` 头部世界朝向 |
| **EPIC_neck_01 / 02** | 同上 | game-ready 版，带 `leafJoints`。01/02 为并存变体，按 UE 骨骼层级需要选 |

---

## 七、链条组件（Chain）——最庞大的一族

Chain 家族共有一个特点：**导引不是固定几个点，而是一条可变长度的链**（用 `blade` 定义走向，链点数量由用户在 Guide 里加）。它们是绑尾巴、辫子、绳索、触手、机械臂、衣物飘带的主力。共有参数：`neutralpose`、`overrideNegate`（镜像负向覆盖）、`keepLength`、`overrideJntNb`+`jntNb`（覆盖关节数）、`extraTweak`。

### 基础链

| 组件 | 特点 |
| --- | --- |
| **chain_01** | 最简 IK/FK 链，带 IK 空间切换（`mode` 选 IK/FK/blend），支持 `standard/orientation/parent` 连接器 |
| **chain_02** | 在 01 上加 `chainAiming`（链瞄准）、`mirrorBehaviour`。更可控的通用链 |
| **lite_chain_01** | **超轻量 FK 链**，节点最少、性能最好。只要 FK、不要 IK 时用它 |
| **EPIC_chain_01** | game-ready 轻链，带 `descriptionName` |
| **EPIC_chain_IK_FK_01** | game-ready 的 IK/FK 链，等价 Classic 的 chain_01 |

### 样条驱动链（Spline）——尾巴/脊柱状柔体

| 组件                                       | 主从关系             | 特点                                                                             |
| ---------------------------------------- | ---------------- | ------------------------------------------------------------------------------ |
| **chain_FK_spline_01**                   | —                | FK 链驱动一条样条关节，每段额外 IK 控制器                                                       |
| **chain_FK_spline_02**                   | —                | 在 01 上加每关节 `extraTweak` 和 `leafJoints`                                         |
| **chain_FK_spline_variable_IK_01**       | **FK 主 / IK 从**  | `ikNb` 可变 IK 控制器数量，FK 拖动、IK 跟随                                                 |
| **chain_IK_spline_variable_FK_01**       | **IK 主 / FK 从**  | `fkNb` 可变 FK 数，IK 样条为主。`ctlOrientation` 选 `xz/yz/zx`，带 stretch/squash/softness |
| **chain_IK_spline_variable_FK_stack_01** | IK 主 / FK 从 + 堆叠 | 在 ik_spline 上加 stack 插槽，可被同类链分层驱动（stack 机制详见下方[堆叠链专节](#堆叠链stack运动的分层叠加)；Local 模式仅单层，Global 可多级）        |
| **tangent_spline_01**                    | —                | `tip`, `tan0~2`, `tiptan` 定位器，切线样条，`rootRefArray`/`tipRefArray` 两端空间切换         |

### 可变 IK / 特殊链

| 组件 | 特点 |
| --- | --- |
| **chain_variable_IK_01** | 沿链**可变数量 IK 控制器**（`ikNb`），不走样条 |
| **chain_whip_01** | **鞭子风格**，带滑动（sliding），做鞭子/触手甩动 |
| **chain_loc_ori_01** | 链的朝向直接取自各定位器（locator orientation），朝向完全手控 |
| **cable_01** | `tip`, `tan0`, `tan1` + `blade`，**两端固定的简单缆线**，`div` 分段。绑管线/电缆 |
| **hydraulic_01** | `tip` + `blade`，**液压杆**（两端互相瞄准伸缩），`div` 分段。机械绑定核心件 |
| **EPIC_hydraulic_01** | game-ready 液压杆 |

### 弹簧 / 动力学链——自动摆动

| 组件 | 特点 |
| --- | --- |
| **chain_spring_01** | **FK 链 + 弹簧**：末端自动跟随/延迟摆动（secondary motion），无需手 K。绑尾巴/耳朵/饰品的自动飘动 |
| **chain_spring_gravity_01** | 弹簧 + **重力**，摆动带下坠感 |
| **chain_spring_lite_stack_master_01** | 弹簧链，可作为 `lite_chain_stack` 的**主控**驱动多条从属轻链 |

### 堆叠链（Stack）——运动的分层叠加

**先厘清 "stack" 的确切含义**：它**不是**"堆叠多个组件"，而是指每个控制器上方预先盖好的**一摞 transform 层**。普通 Shifter 控制器是 `npo → ctl` 两层，stack 链在每个 IK/FK 控制器上方额外空出两层作为"插槽"，等着被另一条同类链接管：

```
root
 └─ ik0_global_npo
     └─ ik0_global_in       ← 【全局插槽】接 master 的 global_out
         └─ ik0_local_npo
             └─ ik0_local_in    ← 【局部插槽】接 master 的 ik_ctl
                 └─ ik0_npo
                     └─ ik0_ctl      ← 动画师实际操作的控制器
```

因为插槽在控制器**之上**，主链运动灌进 `_in` 层，动画师在 `ctl` 上的 K 帧值不受影响，二者经层级自然**叠加（additive）**。这就是 "stack" ——运动的分层堆叠。连接建立就是把主链输出的 `scale/rotate/translate` 三通道直连到从链插槽。

| 组件 | 特点 |
| --- | --- |
| **chain_stack_01** | 可堆叠链，`simpleFK` 简化模式，`visHost` 指定可见性宿主 |
| **lite_chain_stack_01 / 02** | 轻量可堆叠链（01/02 为并存变体） |
| **chain_IK_spline_variable_FK_stack_01** | 在 IK/FK 样条链上加 stack 插槽（详见下方专节） |
| **chain_net_01** | **网状链**：由 `masterChainA`/`masterChainB` 两条主链按 `bias`（0~1）混合驱动，做双主控插值网络 |

**主从配置的公共参数**：

- `masterChainLocal` / `masterChainGlobal`：主链的组件名。**不是手打**，而是在 Settings 里选中主链 root 后点 "pick master" 按钮拾取。拾取会校验：必须**同类型组件**、不能选自己（防成环）、且**主链段数 ≥ 从链段数**，否则拒绝。
  - **Local** 模式：从链拷贝主链控制器的**原始局部通道值**（IK 和 FK 都接）。
  - **Global** 模式：从链跟随主链**累积后的世界运动**（由主链算出的 `global_out` 广播）。
- `cnxOffset`：索引偏移。默认主链第 i 节驱动从链第 i 节；偏移后错位对齐，超出范围**自动钳到主链最后一节**（fallback，非报错）。
- `isGlobalMaster`（stack 专有）：勾上后组件退化成**纯广播器**——只建 IK 控制器和 global 输出，跳过 FK、样条、division，自身不产出关节，只负责给下游从链发运动。

> **关于"仅单层 stack"——源码警告只对 Local 模式成立**（Maya 2024 + mGear 5.3.3 实测）：
>
> | 模式 | 直接从链 | 从链的从链 | 结论 |
> | --- | --- | --- | --- |
> | **Global** | 跟动 | **跟动** | **可多级传递** |
> | **Local** | 跟动 | **不动** | **严格单层** |
>
> - **Local 不传递的机制**：从链的 `local_in` 直连主链 `ctl.translate/rotate/scale`。主链被它自己上游驱动时，运动经**层级**传递、**不写进 ctl 的通道值**（实测主链 ctl 的 translate 始终为 `[0,0,0]`），所以孙子链读到的恒为 0。这正是源码 DESCRIPTION 那句警告 "the master has more inputs will not move the slave of the slave, only the direct slave" 的来由。
> - **Global 能传递的机制**：`global_out` 由 `global_ref.worldMatrix × out_npo.parentInverseMatrix` 实时算出，而 `global_ref` 挂在 `ctl` 之下、位于 `global_in` 插槽的下游，因此**世界运动会被累积进 global_out** 再广播给下一级。
>
> **实用结论**：需要多级叠加就用 **Global**；用 Local 时让每条从链**直接**指向同一个 master，别指望链式传递。

> 弹簧链是**动力学自动摆动**，stack 链是**手动分层驱动**，两者常配合：主链用 spring 自动飘（`chain_spring_lite_stack_master_01` 正是为此设计，可当 `lite_chain_stack` 的主控），多条 stack 从链叠不同幅度。

---

## 八、面部与手部细节组件（Face / Hand）

| 组件 | 定位器 | 特点 |
| --- | --- | --- |
| **eye_01** | `look` | 眼球控制，带 look-at（注视）控制器和空间切换。`upVectorDirection` 选 `X/Y/Z` 上向量 |
| **mouth_01** | `rotcenter`, `lipup`, `liplow`, `jaw` | 嘴唇 + 下颌，`rotcenter` 定下颌旋转中心 |
| **mouth_02** | 同上 | 多一个 **offset Jaw** 额外下颌偏移控制 |
| **meta_01** | `blade` | **掌骨（metacarpal）张开**：手掌张合、脚掌张开。`intScale/intRotation/intTranslation` 控制插值哪些通道，`metaCtl` 是否给独立掌控制器 |
| **EPIC_meta_01** | `blade` | game-ready 掌骨组件 |

> 手指本身通常用 `lite_chain_01` 或 `EPIC_chain_01` 逐指搭，掌骨张开用 meta 组件统管。手指绑定思路见 [2.0-手指绑定](解决方案/2.0-手指绑定.md)。

---

## 九、挤压/形变组件（Squash）

| 组件 | 定位器 | 特点 |
| --- | --- | --- |
| **squash_01** | `tip` + `blade` | **线性挤压拉伸**，`squashX/Y/Z` 和 `stretchX/Y/Z` 分轴设定挤压/拉伸比。做卡通 squash & stretch |
| **squash4Sides_01** | `top`, `bottom`, `ext`, `int` | **四向挤压**：上下 + 内外四个方向独立控制，做更精细的体积形变（脸颊、肚子） |

---

## 十、实用工作流建议

1. **先规划组件树，再摆导引**：绑定是一棵组件父子树（root → spine → shoulder → arm，spine → leg → foot…）。在 **Guide Manager** 里按父子关系添加组件，子组件的 root 挂到父组件对应关节。
2. **blade 朝向必须摆对**：链类和肢体类的关节滚动轴、极向量平面都由 blade 决定。导引看着位置对、Build 出来关节轴乱，八成是 blade 没摆好。
3. **左右对称用镜像**：只搭一侧（如带 `mirrorBehaviour`/`overrideNegate` 的组件），用 mGear 的 **Mirror/Duplicate** 复制另一侧，别两侧各摆一遍。参考 [9.0](解决方案/9.0-使用mGear绑定MetaHuman角色.md) 里"删除一半模板、调整完镜像"的流程。
4. **空间切换在搭建期就填**：`ikrefarray`/`upvrefarray` 等填好其他组件名，Build 后动画师才有 IK/极向量父空间下拉可切。
5. **UE 管线全程用 EPIC 组件**：EPIC 系列的关节结构、命名（`descriptionName`）、rest pose（`rest_T_Pose`）都为引擎导出优化，混搭 Classic 会给 FBX 导出和 retarget 埋坑。
6. **版本号按特性选，不按大小选**：如 `arm_2jnt_01` 到 `04` 是"基础 → 新 roll → 加肘厚 → 加腕朝向"的能力叠加，不需要肘部厚度就没必要上 03/04。

---

## 附：组件速查索引

- **控制/工具**：control_01、EPIC_control_01、EPIC_layered_control_01、sdk_control_01、ui_container_01、ui_slider_01
- **手臂**：arm_2jnt_01~04、arm_2jnt_freeTangents_01、EPIC_arm_01/02、EPIC_mannequin_arm_01
- **腿**：leg_2jnt_01/02、leg_2jnt_freeTangents_01、leg_3jnt_01、EPIC_leg_01/02、EPIC_leg_3jnt_01、EPIC_mannequin_leg_01
- **脚**：foot_bk_01、EPIC_foot_01
- **肩**：shoulder_01/02、EPIC_shoulder_01
- **脊椎**：spine_FK_01、spine_ik_01/02、spine_S_shape_01、EPIC_spine_01/02、EPIC_spine_cartoon_01
- **颈**：neck_ik_01、EPIC_neck_01/02
- **链**：chain_01/02、lite_chain_01、chain_FK_spline_01/02、chain_FK_spline_variable_IK_01、chain_IK_spline_variable_FK_01、chain_IK_spline_variable_FK_stack_01、chain_variable_IK_01、chain_whip_01、chain_loc_ori_01、chain_stack_01、lite_chain_stack_01/02、chain_net_01、chain_spring_01、chain_spring_gravity_01、chain_spring_lite_stack_master_01、tangent_spline_01、cable_01、hydraulic_01、EPIC_chain_01、EPIC_chain_IK_FK_01、EPIC_hydraulic_01
- **面部/手**：eye_01、mouth_01/02、meta_01、EPIC_meta_01
- **挤压**：squash_01、squash4Sides_01
