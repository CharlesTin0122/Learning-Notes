# 概述

- MHB.1（MetaHuman Body 1.0）身体的 **RBF 修正姿势（corrective pose）参考手册**，覆盖 7 个区域共 46 个修正姿势。
- 本笔记为原英文 PDF 的中文翻译整理，原始文件：[MHB1_Body_Corrective_Pose_Reference.pdf](MHB1_Body_Corrective_Pose_Reference.pdf)
- 配套落地笔记（机制验证与 Maya 方案）：[7.0-RigLogic驱动Blendshape修形-机制验证与Maya落地](7.0-RigLogic驱动Blendshape修形-机制验证与Maya落地.md)
- **它是叠加细化，不是替代**：文档里的热力图就是用来判断“哪里已经被关节修好了”（暖色）——blendshape 只补关节式修形做不出来的残余（褶皱、体积、滑动）。不要做重复修形，否则会双重补偿。
- **只能在既有姿势集上扩展**：Epic 的 MetaHuman Creator 校验会拒绝增删 RBF 姿势/solver，所以这条路的设计意图就是——DNA 求解器保持原样，把你的新修形做成 blendshape 挂在已有权重上。
- **命名必须精确**：UE 里 RigLogic 驱动的是 `body_lod0_mesh__<channel 名>`，骨架网格上没有这个名字的 morph target 就**静默跳过**，不报错。这是个很容易卡半天的坑。
- **同一机制在头部 DNA 里也在用**（FACIAL 的修正 blendshape 同样走控制索引），所以这套理解可以直接迁移。

## 如何阅读本文档

- 每个条目对应身体绑定中的一个 RBF 修正姿势。它的**控制索引（control index）**就是修正型混合变形 channel 所读取的值（`blendShapeChannelInputIndices`）；该 channel 随后跟随这个姿势的 RBF 权重从 0 变化到 1。
- **视图 A / 视图 B** 是开启 RigLogic 后在 Maya 中渲染的该姿势身体图，所以 DNA 中已有的修正关节与扭转关节（twist joint）都已生效。每个区域使用固定机位，因此同一区域内的姿势可以直接横向对比。
- **热力图（heat image）** 表示该姿势下 RigLogic 的修正关节与扭转关节，相对于纯蒙皮（skinning）把皮肤移动了多远。每张热力图都按各自的姿势单独缩放：灰色 = 无变化，红色 = 该姿势的最大数值（数值写在对应图片的说明里）。暖色区域已由修正关节处理；混合变形是在它们之上再做细化。
- 仅展示左侧。右侧姿势是左侧的镜像；其控制索引随每个姿势一并列出，也见文末附录。
- **驱动旋转（driver rotation）** 是该姿势下驱动关节的目标旋转，表示为关节局部空间中的「角度 + 轴」。
- 只渲染身体网格（`body_lod0_mesh`）；头部位于另一个独立的 DNA 中。

- 热力图色阶（灰 = 无变化 → 红 = 该姿势最大值）：
	- ![](attachments/MHB1_legend_heat.jpg)

## 读表须知（实测补充）

- **索引是绝对索引**：如 187 = raw 176 + PSD + ML + 偏移，是整个控制缓冲的下标；给 channel 写 behavior input 时必须用绝对值，写相对偏移会静默错位。
- **每个 solver 在 DNA 里比本文档多一个 `default` 姿势**（中性姿势、索引 176、无关节输出、值全 0）：本文档的「4 poses」不含它，实际 DNA 是 5 个。
- **`max corrective` 是蒙皮顶点最大位移（cm）**，与关节增量不是同一量纲，不能直接换算比较；实测 6 例中 2 例与本文档差 2~3%，其余姿势偏差更大。
- **`drives` 列在 Maya 里还会包含 `*_correctiveRoot_l` 这类修正根关节**，本文档只列叶子修正目标。

# 如何接入一个修正型混合变形

- 新增一个混合变形 channel（例如以姿势命名），映射到 `body_lod0_mesh`（需要的话也加上 LOD1），添加它的目标差值（target deltas），并把它的 behavior input 设为该姿势的控制索引。
- 在 Unreal 中，RigLogic 驱动名为 `body_lod0_mesh__<channel 名>` 的 morph target；骨架网格里必须存在名称完全一致的 morph target，否则会被**静默跳过**。
- 保持现有的 solver 与姿势不变；Epic 的 MetaHuman Creator 校验会拒绝新增或删除姿势。

# 区域总览

| 区域 | 驱动关节 | Solver | 姿势数 | 修正关节 |
| --- | --- | --- | --- | --- |
| 肩带（锁骨）<br>Shoulder girdle (clavicle) | `clavicle_l` | `clavicle_l_UERBFSolver` | 4 | `clavicle_out_l, clavicle_pec_l, clavicle_scap_l, spine_04_latissimus_l` |
| 肩关节（上臂）<br>Shoulder (upper arm) | `upperarm_l` | `upperarm_l_UERBFSolver` | 11 | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l, upperarm_twistCor_01_l` |
| 肘关节（下臂）<br>Elbow (lower arm) | `lowerarm_l` | `lowerarm_l_UERBFSolver` | 8 | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |
| 腕关节（手）<br>Wrist (hand) | `hand_l` | `hand_l_UERBFSolver` | 3 | `wrist_inner_l, wrist_outer_l` |
| 髋关节（大腿）<br>Hip (thigh) | `thigh_l` | `thigh_l_UERBFSolver` | 13 | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| 膝关节（小腿）<br>Knee (calf) | `calf_l` | `calf_l_UERBFSolver` | 5 | `calf_kneeBack_l, calf_knee_l, calf_twistCor_02_l, thigh_twistCor_01_l, thigh_twistCor_02_l` |
| 踝关节（脚）<br>Ankle (foot) | `foot_l` | `foot_l_UERBFSolver` | 2 | `ankle_bck_l, ankle_fwd_l` |

# 肩带（锁骨）——`clavicle_l`

- 英文名：Shoulder girdle (clavicle)
- 求解器：`clavicle_l_UERBFSolver`（SwingAngle，摆动角求解器）
- LOD：0、1
- 姿势数：4
- 区域最大修正：4.1 cm
- 修正关节：`clavicle_out_l`、`clavicle_pec_l`、`clavicle_scap_l`、`spine_04_latissimus_l`
- 固定机位：视图 A = 左前 3/4 视角，视图 B = 左后 3/4 视角

## 中性姿势（绑定姿势）

- 绑定姿势下没有任何修正效应。
- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_neutral_shoulder_girdle_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_neutral_shoulder_girdle_B.jpg)

## 姿势数据

| 姿势 | 控制索引 | 右侧索引 | 驱动旋转 | 最大修正 | 驱动的修正关节 |
| --- | --- | --- | --- | --- | --- |
| `clavicle_l_fwd_30` | 187 | 191 | 30.0° 绕 (0.00, 0.00, -1.00) | 1.32 cm | `clavicle_out_l, clavicle_pec_l, clavicle_scap_l, spine_04_latissimus_l` |
| `clavicle_l_back_30` | 188 | 192 | 30.0° 绕 (0.00, 0.00, 1.00) | 4.09 cm | `clavicle_out_l, clavicle_pec_l, clavicle_scap_l, spine_04_latissimus_l` |
| `clavicle_l_up_40` | 190 | 194 | 40.0° 绕 (0.00, -1.00, 0.00) | 3.76 cm | `clavicle_out_l, clavicle_pec_l, clavicle_scap_l, spine_04_latissimus_l` |
| `clavicle_l_down_20` | 189 | 193 | 20.0° 绕 (0.00, 1.00, 0.00) | 0.32 cm | `clavicle_out_l, clavicle_pec_l, clavicle_scap_l, spine_04_latissimus_l` |

## 姿势视图

### `clavicle_l_fwd_30`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_clavicle_l_fwd_30_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_clavicle_l_fwd_30_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 1.32 cm）：
	- ![](attachments/MHB1_clavicle_l_fwd_30_heat.jpg)

### `clavicle_l_back_30`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_clavicle_l_back_30_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_clavicle_l_back_30_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 4.09 cm）：
	- ![](attachments/MHB1_clavicle_l_back_30_heat.jpg)

### `clavicle_l_up_40`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_clavicle_l_up_40_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_clavicle_l_up_40_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 3.76 cm）：
	- ![](attachments/MHB1_clavicle_l_up_40_heat.jpg)

### `clavicle_l_down_20`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_clavicle_l_down_20_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_clavicle_l_down_20_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.32 cm）：
	- ![](attachments/MHB1_clavicle_l_down_20_heat.jpg)

# 肩关节（上臂）——`upperarm_l`

- 英文名：Shoulder (upper arm)
- 求解器：`upperarm_l_UERBFSolver`（SwingAngle，摆动角求解器）
- LOD：0、1
- 姿势数：11
- 区域最大修正：7.8 cm
- 修正关节：`upperarm_bck_l`、`upperarm_fwd_l`、`upperarm_in_l`、`upperarm_out_l`、`upperarm_twistCor_01_l`
- 固定机位：视图 A = 左前 3/4 视角，视图 B = 左后 3/4 视角

## 中性姿势（绑定姿势）

- 绑定姿势下没有任何修正效应。
- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_neutral_upperarm_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_neutral_upperarm_B.jpg)

## 姿势数据

| 姿势 | 控制索引 | 右侧索引 | 驱动旋转 | 最大修正 | 驱动的修正关节 |
| --- | --- | --- | --- | --- | --- |
| `upperarm_l_fwd_15` | 375 | 386 | 15.0° 绕 (0.00, 0.00, -1.00) | 0.71 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l` |
| `upperarm_l_fwd_90` | 379 | 390 | 90.0° 绕 (0.00, 0.00, -1.00) | 6.20 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l, upperarm_twistCor_01_l` |
| `upperarm_l_fwd_110` | 373 | 384 | 110.0° 绕 (0.00, 0.00, -1.00) | 7.55 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l` |
| `upperarm_l_back_10` | 377 | 388 | 10.0° 绕 (0.00, 0.00, 1.00) | 0.44 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l` |
| `upperarm_l_back_45` | 369 | 380 | 45.0° 绕 (0.00, 0.00, 1.00) | 2.76 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l` |
| `upperarm_l_in_10` | 374 | 385 | 10.0° 绕 (0.00, 1.00, 0.00) | 0.48 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l` |
| `upperarm_l_in_35` | 371 | 382 | 35.0° 绕 (0.00, 1.00, 0.00) | 1.64 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l, upperarm_twistCor_01_l` |
| `upperarm_l_out_15` | 376 | 387 | 15.0° 绕 (0.00, -1.00, 0.00) | 0.93 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l` |
| `upperarm_l_out_55` | 370 | 381 | 55.0° 绕 (0.00, -1.00, 0.00) | 4.03 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l, upperarm_twistCor_01_l` |
| `upperarm_l_out_85` | 372 | 383 | 85.0° 绕 (0.00, -1.00, 0.00) | 6.40 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l, upperarm_twistCor_01_l` |
| `upperarm_l_out_110` | 378 | 389 | 110.0° 绕 (0.00, -1.00, 0.00) | 7.83 cm | `upperarm_bck_l, upperarm_fwd_l, upperarm_in_l, upperarm_out_l, upperarm_twistCor_01_l` |

## 姿势视图

### `upperarm_l_fwd_15`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_fwd_15_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_fwd_15_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.71 cm）：
	- ![](attachments/MHB1_upperarm_l_fwd_15_heat.jpg)

### `upperarm_l_fwd_90`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_fwd_90_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_fwd_90_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 6.20 cm）：
	- ![](attachments/MHB1_upperarm_l_fwd_90_heat.jpg)

### `upperarm_l_fwd_110`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_fwd_110_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_fwd_110_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 7.55 cm）：
	- ![](attachments/MHB1_upperarm_l_fwd_110_heat.jpg)

### `upperarm_l_back_10`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_back_10_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_back_10_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.44 cm）：
	- ![](attachments/MHB1_upperarm_l_back_10_heat.jpg)

### `upperarm_l_back_45`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_back_45_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_back_45_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 2.76 cm）：
	- ![](attachments/MHB1_upperarm_l_back_45_heat.jpg)

### `upperarm_l_in_10`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_in_10_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_in_10_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.48 cm）：
	- ![](attachments/MHB1_upperarm_l_in_10_heat.jpg)

### `upperarm_l_in_35`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_in_35_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_in_35_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 1.64 cm）：
	- ![](attachments/MHB1_upperarm_l_in_35_heat.jpg)

### `upperarm_l_out_15`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_out_15_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_out_15_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.93 cm）：
	- ![](attachments/MHB1_upperarm_l_out_15_heat.jpg)

### `upperarm_l_out_55`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_out_55_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_out_55_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 4.03 cm）：
	- ![](attachments/MHB1_upperarm_l_out_55_heat.jpg)

### `upperarm_l_out_85`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_out_85_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_out_85_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 6.40 cm）：
	- ![](attachments/MHB1_upperarm_l_out_85_heat.jpg)

### `upperarm_l_out_110`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_out_110_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_upperarm_l_out_110_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 7.83 cm）：
	- ![](attachments/MHB1_upperarm_l_out_110_heat.jpg)

# 肘关节（下臂）——`lowerarm_l`

- 英文名：Elbow (lower arm)
- 求解器：`lowerarm_l_UERBFSolver`（SwingAngle，摆动角求解器）
- LOD：0、1
- 姿势数：8
- 区域最大修正：5.6 cm
- 修正关节：`lowerarm_bck_l`、`lowerarm_fwd_l`、`lowerarm_in_l`、`lowerarm_out_l`、`upperarm_bicep_l`、`upperarm_tricep_l`
- 固定机位：视图 A = 正视视角，视图 B = 背视视角

## 中性姿势（绑定姿势）

- 绑定姿势下没有任何修正效应。
- 视图 A（正视视角）：
	- ![](attachments/MHB1_neutral_lowerarm_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_neutral_lowerarm_B.jpg)

## 姿势数据

| 姿势 | 控制索引 | 右侧索引 | 驱动旋转 | 最大修正 | 驱动的修正关节 |
| --- | --- | --- | --- | --- | --- |
| `lowerarm_l_in_10` | 238 | 246 | 10.0° 绕 (0.00, 0.00, -1.00) | 0.46 cm | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |
| `lowerarm_l_in_35` | 232 | 240 | 35.0° 绕 (0.00, 0.00, -1.00) | 1.49 cm | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |
| `lowerarm_l_in_50` | 234 | 242 | 50.0° 绕 (0.00, 0.00, -1.00) | 2.31 cm | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |
| `lowerarm_l_in_75` | 235 | 243 | 75.0° 绕 (0.00, 0.00, -1.00) | 3.50 cm | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |
| `lowerarm_l_in_90` | 236 | 244 | 90.0° 绕 (0.00, 0.00, -1.00) | 4.84 cm | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |
| `lowerarm_l_in_110` | 231 | 239 | 110.0° 绕 (0.00, 0.00, -1.00) | 5.59 cm | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |
| `lowerarm_l_out_10` | 237 | 245 | 10.0° 绕 (0.00, 0.00, 1.00) | 0.30 cm | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |
| `lowerarm_l_out_35` | 233 | 241 | 35.0° 绕 (0.00, 0.00, 1.00) | 1.22 cm | `lowerarm_bck_l, lowerarm_fwd_l, lowerarm_in_l, lowerarm_out_l, upperarm_bicep_l, upperarm_tricep_l` |

## 姿势视图

### `lowerarm_l_in_10`

- 视图 A（正视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_10_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_10_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.46 cm）：
	- ![](attachments/MHB1_lowerarm_l_in_10_heat.jpg)

### `lowerarm_l_in_35`

- 视图 A（正视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_35_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_35_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 1.49 cm）：
	- ![](attachments/MHB1_lowerarm_l_in_35_heat.jpg)

### `lowerarm_l_in_50`

- 视图 A（正视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_50_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_50_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 2.31 cm）：
	- ![](attachments/MHB1_lowerarm_l_in_50_heat.jpg)

### `lowerarm_l_in_75`

- 视图 A（正视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_75_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_75_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 3.50 cm）：
	- ![](attachments/MHB1_lowerarm_l_in_75_heat.jpg)

### `lowerarm_l_in_90`

- 视图 A（正视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_90_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_90_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 4.84 cm）：
	- ![](attachments/MHB1_lowerarm_l_in_90_heat.jpg)

### `lowerarm_l_in_110`

- 视图 A（正视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_110_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_lowerarm_l_in_110_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 5.59 cm）：
	- ![](attachments/MHB1_lowerarm_l_in_110_heat.jpg)

### `lowerarm_l_out_10`

- 视图 A（正视视角）：
	- ![](attachments/MHB1_lowerarm_l_out_10_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_lowerarm_l_out_10_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.30 cm）：
	- ![](attachments/MHB1_lowerarm_l_out_10_heat.jpg)

### `lowerarm_l_out_35`

- 视图 A（正视视角）：
	- ![](attachments/MHB1_lowerarm_l_out_35_A.jpg)
- 视图 B（背视视角）：
	- ![](attachments/MHB1_lowerarm_l_out_35_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 1.22 cm）：
	- ![](attachments/MHB1_lowerarm_l_out_35_heat.jpg)

# 腕关节（手）——`hand_l`

- 英文名：Wrist (hand)
- 求解器：`hand_l_UERBFSolver`（SwingAngle，摆动角求解器）
- LOD：0、1
- 姿势数：3
- 区域最大修正：2.3 cm
- 修正关节：`wrist_inner_l`、`wrist_outer_l`
- 固定机位：视图 A = 左前视角，视图 B = 左侧偏后视角

## 中性姿势（绑定姿势）

- 绑定姿势下没有任何修正效应。
- 视图 A（左前视角）：
	- ![](attachments/MHB1_neutral_hand_A.jpg)
- 视图 B（左侧偏后视角）：
	- ![](attachments/MHB1_neutral_hand_B.jpg)

## 姿势数据

| 姿势 | 控制索引 | 右侧索引 | 驱动旋转 | 最大修正 | 驱动的修正关节 |
| --- | --- | --- | --- | --- | --- |
| `hand_l_up_20` | 200 | 203 | 20.0° 绕 (0.00, 0.00, -1.00) | 0.38 cm | `wrist_inner_l, wrist_outer_l` |
| `hand_l_up_90` | 201 | 204 | 90.0° 绕 (0.00, 0.00, -1.00) | 2.27 cm | `wrist_inner_l, wrist_outer_l` |
| `hand_l_down_90` | 199 | 202 | 90.0° 绕 (0.00, 0.00, 1.00) | 1.22 cm | `wrist_inner_l, wrist_outer_l` |

## 姿势视图

### `hand_l_up_20`

- 视图 A（左前视角）：
	- ![](attachments/MHB1_hand_l_up_20_A.jpg)
- 视图 B（左侧偏后视角）：
	- ![](attachments/MHB1_hand_l_up_20_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.38 cm）：
	- ![](attachments/MHB1_hand_l_up_20_heat.jpg)

### `hand_l_up_90`

- 视图 A（左前视角）：
	- ![](attachments/MHB1_hand_l_up_90_A.jpg)
- 视图 B（左侧偏后视角）：
	- ![](attachments/MHB1_hand_l_up_90_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 2.27 cm）：
	- ![](attachments/MHB1_hand_l_up_90_heat.jpg)

### `hand_l_down_90`

- 视图 A（左前视角）：
	- ![](attachments/MHB1_hand_l_down_90_A.jpg)
- 视图 B（左侧偏后视角）：
	- ![](attachments/MHB1_hand_l_down_90_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 1.22 cm）：
	- ![](attachments/MHB1_hand_l_down_90_heat.jpg)

# 髋关节（大腿）——`thigh_l`

- 英文名：Hip (thigh)
- 求解器：`thigh_l_UERBFSolver`（SwingAngle，摆动角求解器）
- LOD：0、1
- 姿势数：13
- 区域最大修正：8.8 cm
- 修正关节：`thigh_bck_l`、`thigh_bck_lwr_l`、`thigh_fwd_l`、`thigh_fwd_lwr_l`、`thigh_in_l`、`thigh_out_l`
- 固定机位：视图 A = 左前 3/4 视角，视图 B = 左后 3/4 视角

## 中性姿势（绑定姿势）

- 绑定姿势下没有任何修正效应。
- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_neutral_thigh_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_neutral_thigh_B.jpg)

## 姿势数据

| 姿势 | 控制索引 | 右侧索引 | 驱动旋转 | 最大修正 | 驱动的修正关节 |
| --- | --- | --- | --- | --- | --- |
| `thigh_l_fwd_10` | 326 | 339 | 10.0° 绕 (0.00, 0.00, 1.00) | 0.81 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_fwd_45` | 334 | 347 | 45.0° 绕 (0.00, 0.00, 1.00) | 3.56 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_fwd_90` | 328 | 341 | 90.0° 绕 (0.00, 0.00, 1.00) | 7.35 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_fwd_110` | 336 | 349 | 110.0° 绕 (0.00, 0.00, 1.00) | 7.64 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_bck_10` | 325 | 338 | 10.0° 绕 (0.00, 0.00, -1.00) | 0.81 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_in_l, thigh_out_l` |
| `thigh_l_bck_50` | 331 | 344 | 50.0° 绕 (0.00, 0.00, -1.00) | 4.27 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_bck_90` | 330 | 343 | 90.0° 绕 (0.00, 0.00, -1.00) | 8.11 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_in_50` | 335 | 348 | 50.0° 绕 (0.00, 1.00, 0.00) | 3.43 cm | `thigh_bck_l, thigh_fwd_l, thigh_in_l, thigh_out_l` |
| `thigh_l_out_10` | 333 | 346 | 10.0° 绕 (0.00, -1.00, 0.00) | 0.72 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_out_55` | 329 | 342 | 55.0° 绕 (0.00, -1.00, 0.00) | 3.95 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_out_85` | 337 | 350 | 85.0° 绕 (0.00, -1.00, 0.00) | 6.62 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_out_110` | 332 | 345 | 110.0° 绕 (0.00, -1.00, 0.00) | 8.05 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |
| `thigh_l_in_45_out_90` | 327 | 340 | 98.4° 绕 (-0.36, 0.36, 0.86) | 8.83 cm | `thigh_bck_l, thigh_bck_lwr_l, thigh_fwd_l, thigh_fwd_lwr_l, thigh_in_l, thigh_out_l` |

## 姿势视图

### `thigh_l_fwd_10`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_fwd_10_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_fwd_10_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.81 cm）：
	- ![](attachments/MHB1_thigh_l_fwd_10_heat.jpg)

### `thigh_l_fwd_45`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_fwd_45_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_fwd_45_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 3.56 cm）：
	- ![](attachments/MHB1_thigh_l_fwd_45_heat.jpg)

### `thigh_l_fwd_90`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_fwd_90_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_fwd_90_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 7.35 cm）：
	- ![](attachments/MHB1_thigh_l_fwd_90_heat.jpg)

### `thigh_l_fwd_110`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_fwd_110_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_fwd_110_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 7.64 cm）：
	- ![](attachments/MHB1_thigh_l_fwd_110_heat.jpg)

### `thigh_l_bck_10`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_bck_10_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_bck_10_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.81 cm）：
	- ![](attachments/MHB1_thigh_l_bck_10_heat.jpg)

### `thigh_l_bck_50`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_bck_50_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_bck_50_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 4.27 cm）：
	- ![](attachments/MHB1_thigh_l_bck_50_heat.jpg)

### `thigh_l_bck_90`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_bck_90_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_bck_90_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 8.11 cm）：
	- ![](attachments/MHB1_thigh_l_bck_90_heat.jpg)

### `thigh_l_in_50`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_in_50_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_in_50_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 3.43 cm）：
	- ![](attachments/MHB1_thigh_l_in_50_heat.jpg)

### `thigh_l_out_10`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_out_10_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_out_10_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.72 cm）：
	- ![](attachments/MHB1_thigh_l_out_10_heat.jpg)

### `thigh_l_out_55`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_out_55_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_out_55_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 3.95 cm）：
	- ![](attachments/MHB1_thigh_l_out_55_heat.jpg)

### `thigh_l_out_85`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_out_85_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_out_85_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 6.62 cm）：
	- ![](attachments/MHB1_thigh_l_out_85_heat.jpg)

### `thigh_l_out_110`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_out_110_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_out_110_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 8.05 cm）：
	- ![](attachments/MHB1_thigh_l_out_110_heat.jpg)

### `thigh_l_in_45_out_90`

- 视图 A（左前 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_in_45_out_90_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_thigh_l_in_45_out_90_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 8.83 cm）：
	- ![](attachments/MHB1_thigh_l_in_45_out_90_heat.jpg)

# 膝关节（小腿）——`calf_l`

- 英文名：Knee (calf)
- 求解器：`calf_l_UERBFSolver`（SwingAngle，摆动角求解器）
- LOD：0、1
- 姿势数：5
- 区域最大修正：8.5 cm
- 修正关节：`calf_kneeBack_l`、`calf_knee_l`、`calf_twistCor_02_l`、`thigh_twistCor_01_l`、`thigh_twistCor_02_l`
- 固定机位：视图 A = 左侧视角，视图 B = 左后 3/4 视角

## 中性姿势（绑定姿势）

- 绑定姿势下没有任何修正效应。
- 视图 A（左侧视角）：
	- ![](attachments/MHB1_neutral_calf_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_neutral_calf_B.jpg)

## 姿势数据

| 姿势 | 控制索引 | 右侧索引 | 驱动旋转 | 最大修正 | 驱动的修正关节 |
| --- | --- | --- | --- | --- | --- |
| `calf_l_back_50` | 180 | 185 | 50.0° 绕 (0.00, 0.00, -1.00) | 3.16 cm | `calf_kneeBack_l, calf_knee_l, calf_twistCor_02_l, thigh_twistCor_01_l, thigh_twistCor_02_l` |
| `calf_l_back_90` | 178 | 183 | 90.0° 绕 (0.00, 0.00, -1.00) | 5.26 cm | `calf_kneeBack_l, calf_knee_l, calf_twistCor_02_l, thigh_twistCor_01_l, thigh_twistCor_02_l` |
| `calf_l_back_120` | 177 | 182 | 120.0° 绕 (0.00, 0.00, -1.00) | 7.13 cm | `calf_kneeBack_l, calf_knee_l, calf_twistCor_02_l, thigh_twistCor_01_l, thigh_twistCor_02_l` |
| `calf_l_back_130` | 181 | 186 | 130.0° 绕 (0.00, 0.00, -1.00) | 7.51 cm | `calf_kneeBack_l, calf_knee_l, calf_twistCor_02_l, thigh_twistCor_01_l, thigh_twistCor_02_l` |
| `calf_l_back_150` | 179 | 184 | 150.0° 绕 (0.00, 0.00, -1.00) | 8.53 cm | `calf_kneeBack_l, calf_knee_l, calf_twistCor_02_l, thigh_twistCor_01_l, thigh_twistCor_02_l` |

## 姿势视图

### `calf_l_back_50`

- 视图 A（左侧视角）：
	- ![](attachments/MHB1_calf_l_back_50_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_calf_l_back_50_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 3.16 cm）：
	- ![](attachments/MHB1_calf_l_back_50_heat.jpg)

### `calf_l_back_90`

- 视图 A（左侧视角）：
	- ![](attachments/MHB1_calf_l_back_90_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_calf_l_back_90_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 5.26 cm）：
	- ![](attachments/MHB1_calf_l_back_90_heat.jpg)

### `calf_l_back_120`

- 视图 A（左侧视角）：
	- ![](attachments/MHB1_calf_l_back_120_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_calf_l_back_120_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 7.13 cm）：
	- ![](attachments/MHB1_calf_l_back_120_heat.jpg)

### `calf_l_back_130`

- 视图 A（左侧视角）：
	- ![](attachments/MHB1_calf_l_back_130_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_calf_l_back_130_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 7.51 cm）：
	- ![](attachments/MHB1_calf_l_back_130_heat.jpg)

### `calf_l_back_150`

- 视图 A（左侧视角）：
	- ![](attachments/MHB1_calf_l_back_150_A.jpg)
- 视图 B（左后 3/4 视角）：
	- ![](attachments/MHB1_calf_l_back_150_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 8.53 cm）：
	- ![](attachments/MHB1_calf_l_back_150_heat.jpg)

# 踝关节（脚）——`foot_l`

- 英文名：Ankle (foot)
- 求解器：`foot_l_UERBFSolver`（SwingAngle，摆动角求解器）
- LOD：0、1
- 姿势数：2
- 区域最大修正：0.8 cm
- 修正关节：`ankle_bck_l`、`ankle_fwd_l`
- 固定机位：视图 A = 左侧视角，视图 B = 左前 3/4 视角

## 中性姿势（绑定姿势）

- 绑定姿势下没有任何修正效应。
- 视图 A（左侧视角）：
	- ![](attachments/MHB1_neutral_foot_A.jpg)
- 视图 B（左前 3/4 视角）：
	- ![](attachments/MHB1_neutral_foot_B.jpg)

## 姿势数据

| 姿势 | 控制索引 | 右侧索引 | 驱动旋转 | 最大修正 | 驱动的修正关节 |
| --- | --- | --- | --- | --- | --- |
| `foot_l_up_35` | 196 | 198 | 35.0° 绕 (0.00, 0.00, 1.00) | 0.75 cm | `ankle_bck_l, ankle_fwd_l` |
| `foot_l_down_60` | 195 | 197 | 60.0° 绕 (0.00, 0.00, -1.00) | 0.82 cm | `ankle_bck_l, ankle_fwd_l` |

## 姿势视图

### `foot_l_up_35`

- 视图 A（左侧视角）：
	- ![](attachments/MHB1_foot_l_up_35_A.jpg)
- 视图 B（左前 3/4 视角）：
	- ![](attachments/MHB1_foot_l_up_35_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.75 cm）：
	- ![](attachments/MHB1_foot_l_up_35_heat.jpg)

### `foot_l_down_60`

- 视图 A（左侧视角）：
	- ![](attachments/MHB1_foot_l_down_60_A.jpg)
- 视图 B（左前 3/4 视角）：
	- ![](attachments/MHB1_foot_l_down_60_B.jpg)
- 修正效果（热力图，红色 = 该姿势最大修正 0.82 cm）：
	- ![](attachments/MHB1_foot_l_down_60_heat.jpg)

# 附录——左右姿势控制索引

| 区域 | 左侧姿势 | 左索引 | 右侧姿势 | 右索引 | 角度（°） | 轴 |
| --- | --- | --- | --- | --- | --- | --- |
| 肩带（锁骨） | `clavicle_l_fwd_30` | 187 | `clavicle_r_fwd_30` | 191 | 30.0 | (0.00, 0.00, -1.00) |
| 肩带（锁骨） | `clavicle_l_back_30` | 188 | `clavicle_r_back_30` | 192 | 30.0 | (0.00, 0.00, 1.00) |
| 肩带（锁骨） | `clavicle_l_up_40` | 190 | `clavicle_r_up_40` | 194 | 40.0 | (0.00, -1.00, 0.00) |
| 肩带（锁骨） | `clavicle_l_down_20` | 189 | `clavicle_r_down_20` | 193 | 20.0 | (0.00, 1.00, 0.00) |
| 肩关节（上臂） | `upperarm_l_fwd_15` | 375 | `upperarm_r_fwd_15` | 386 | 15.0 | (0.00, 0.00, -1.00) |
| 肩关节（上臂） | `upperarm_l_fwd_90` | 379 | `upperarm_r_fwd_90` | 390 | 90.0 | (0.00, 0.00, -1.00) |
| 肩关节（上臂） | `upperarm_l_fwd_110` | 373 | `upperarm_r_fwd_110` | 384 | 110.0 | (0.00, 0.00, -1.00) |
| 肩关节（上臂） | `upperarm_l_back_10` | 377 | `upperarm_r_back_10` | 388 | 10.0 | (0.00, 0.00, 1.00) |
| 肩关节（上臂） | `upperarm_l_back_45` | 369 | `upperarm_r_back_45` | 380 | 45.0 | (0.00, 0.00, 1.00) |
| 肩关节（上臂） | `upperarm_l_in_10` | 374 | `upperarm_r_in_10` | 385 | 10.0 | (0.00, 1.00, 0.00) |
| 肩关节（上臂） | `upperarm_l_in_35` | 371 | `upperarm_r_in_35` | 382 | 35.0 | (0.00, 1.00, 0.00) |
| 肩关节（上臂） | `upperarm_l_out_15` | 376 | `upperarm_r_out_15` | 387 | 15.0 | (0.00, -1.00, 0.00) |
| 肩关节（上臂） | `upperarm_l_out_55` | 370 | `upperarm_r_out_55` | 381 | 55.0 | (0.00, -1.00, 0.00) |
| 肩关节（上臂） | `upperarm_l_out_85` | 372 | `upperarm_r_out_85` | 383 | 85.0 | (0.00, -1.00, 0.00) |
| 肩关节（上臂） | `upperarm_l_out_110` | 378 | `upperarm_r_out_110` | 389 | 110.0 | (0.00, -1.00, 0.00) |
| 肘关节（下臂） | `lowerarm_l_in_10` | 238 | `lowerarm_r_in_10` | 246 | 10.0 | (0.00, 0.00, -1.00) |
| 肘关节（下臂） | `lowerarm_l_in_35` | 232 | `lowerarm_r_in_35` | 240 | 35.0 | (0.00, 0.00, -1.00) |
| 肘关节（下臂） | `lowerarm_l_in_50` | 234 | `lowerarm_r_in_50` | 242 | 50.0 | (0.00, 0.00, -1.00) |
| 肘关节（下臂） | `lowerarm_l_in_75` | 235 | `lowerarm_r_in_75` | 243 | 75.0 | (0.00, 0.00, -1.00) |
| 肘关节（下臂） | `lowerarm_l_in_90` | 236 | `lowerarm_r_in_90` | 244 | 90.0 | (0.00, 0.00, -1.00) |
| 肘关节（下臂） | `lowerarm_l_in_110` | 231 | `lowerarm_r_in_110` | 239 | 110.0 | (0.00, 0.00, -1.00) |
| 肘关节（下臂） | `lowerarm_l_out_10` | 237 | `lowerarm_r_out_10` | 245 | 10.0 | (0.00, 0.00, 1.00) |
| 肘关节（下臂） | `lowerarm_l_out_35` | 233 | `lowerarm_r_out_35` | 241 | 35.0 | (0.00, 0.00, 1.00) |
| 腕关节（手） | `hand_l_up_20` | 200 | `hand_r_up_20` | 203 | 20.0 | (0.00, 0.00, -1.00) |
| 腕关节（手） | `hand_l_up_90` | 201 | `hand_r_up_90` | 204 | 90.0 | (0.00, 0.00, -1.00) |
| 腕关节（手） | `hand_l_down_90` | 199 | `hand_r_down_90` | 202 | 90.0 | (0.00, 0.00, 1.00) |
| 髋关节（大腿） | `thigh_l_fwd_10` | 326 | `thigh_r_fwd_10` | 339 | 10.0 | (0.00, 0.00, 1.00) |
| 髋关节（大腿） | `thigh_l_fwd_45` | 334 | `thigh_r_fwd_45` | 347 | 45.0 | (0.00, 0.00, 1.00) |
| 髋关节（大腿） | `thigh_l_fwd_90` | 328 | `thigh_r_fwd_90` | 341 | 90.0 | (0.00, 0.00, 1.00) |
| 髋关节（大腿） | `thigh_l_fwd_110` | 336 | `thigh_r_fwd_110` | 349 | 110.0 | (0.00, 0.00, 1.00) |
| 髋关节（大腿） | `thigh_l_bck_10` | 325 | `thigh_r_bck_10` | 338 | 10.0 | (0.00, 0.00, -1.00) |
| 髋关节（大腿） | `thigh_l_bck_50` | 331 | `thigh_r_bck_50` | 344 | 50.0 | (0.00, 0.00, -1.00) |
| 髋关节（大腿） | `thigh_l_bck_90` | 330 | `thigh_r_bck_90` | 343 | 90.0 | (0.00, 0.00, -1.00) |
| 髋关节（大腿） | `thigh_l_in_50` | 335 | `thigh_r_in_50` | 348 | 50.0 | (0.00, 1.00, 0.00) |
| 髋关节（大腿） | `thigh_l_out_10` | 333 | `thigh_r_out_10` | 346 | 10.0 | (0.00, -1.00, 0.00) |
| 髋关节（大腿） | `thigh_l_out_55` | 329 | `thigh_r_out_55` | 342 | 55.0 | (0.00, -1.00, 0.00) |
| 髋关节（大腿） | `thigh_l_out_85` | 337 | `thigh_r_out_85` | 350 | 85.0 | (0.00, -1.00, 0.00) |
| 髋关节（大腿） | `thigh_l_out_110` | 332 | `thigh_r_out_110` | 345 | 110.0 | (0.00, -1.00, 0.00) |
| 髋关节（大腿） | `thigh_l_in_45_out_90` | 327 | `thigh_r_in_45_out_90` | 340 | 98.4 | (-0.36, 0.36, 0.86) |
| 膝关节（小腿） | `calf_l_back_50` | 180 | `calf_r_back_50` | 185 | 50.0 | (0.00, 0.00, -1.00) |
| 膝关节（小腿） | `calf_l_back_90` | 178 | `calf_r_back_90` | 183 | 90.0 | (0.00, 0.00, -1.00) |
| 膝关节（小腿） | `calf_l_back_120` | 177 | `calf_r_back_120` | 182 | 120.0 | (0.00, 0.00, -1.00) |
| 膝关节（小腿） | `calf_l_back_130` | 181 | `calf_r_back_130` | 186 | 130.0 | (0.00, 0.00, -1.00) |
| 膝关节（小腿） | `calf_l_back_150` | 179 | `calf_r_back_150` | 184 | 150.0 | (0.00, 0.00, -1.00) |
| 踝关节（脚） | `foot_l_up_35` | 196 | `foot_r_up_35` | 198 | 35.0 | (0.00, 0.00, 1.00) |
| 踝关节（脚） | `foot_l_down_60` | 195 | `foot_r_down_60` | 197 | 60.0 | (0.00, 0.00, -1.00) |

