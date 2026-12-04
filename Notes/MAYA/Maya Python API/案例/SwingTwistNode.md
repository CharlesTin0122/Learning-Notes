# 概述

- `swingTwist` 是 X12RigAnimTools 里的一个 **Maya Python API 2.0 自定义节点 + 创建命令**（`scripts/ScriptPackages/connectTwistSwing/twist_swing_node.py`）。
- 一句话功能：把 driver 的**局部旋转**拆成「扭转（twist）」+「摆动（swing）」两半，各自乘一个权重后再合成，输出成 driven 的 `rotate`。
- 使用场景：四肢/脊柱的次生扭转骨骼 —— 想让 twist 骨只吃父骨绕骨轴的旋转、不吃弯肘弯膝的摆动，就用它把两个分量分开加权重。
- 本笔记的目标：把「为什么这么算」和「代码里每一行在干什么」讲透，读完能自己改/自己写一个类似节点。
- 相关笔记：
	- [2.0-自定义节点](../Maya%20Python%20API%202.0/2.0-自定义节点.md)
	- [3.0-自定义命令(API2)](../Maya%20Python%20API%202.0/3.0-自定义命令%28API2%29.md)
	- [1.3-MSyntax和MArgDatabase](../Maya%20Python%20API%202.0/基础知识/1.3-MSyntax和MArgDatabase.md)
	- [10.0-MDGModifier](../Maya%20Python%20API%202.0/基础知识/10.0-MDGModifier.md)
	- [3.0-节点属性为何是类属性而非实例属性](../Maya%20Python%20API%202.0/基础知识/3.0-节点属性为何是类属性而非实例属性.md)
	- [5.6-MoBu-MetaHuman身体修形驱动-OpenRigLogic](../../../Unreal/MetaHuman/5.6-MoBu-MetaHuman身体修形驱动-OpenRigLogic.md)（UE/MetaHuman 侧的 SwingTwist 行为层，同一套概念）

# 一、要解决的问题

- 一个关节的旋转在数学上可以拆成两件互不相干的事：
	- **Twist（扭转）**：绕自身骨轴的转动（前臂旋前/旋后、大腿内旋）。
	- **Swing（摆动）**：把骨轴指向另一个方向的转动（抬手臂、弯膝盖）。
- 绑定里常常要**分别**控制这两者，典型需求：
	- 前臂 twist 骨只跟 30% 的扭转，但 0% 的摆动（摆手不让扭转骨跟着飞出去）。
	- 大腿 twist 骨反向吃扭转（-0.5），补偿蒙皮的糖纸扭曲。
- 直接对欧拉角做乘法是错的：`rotateX * 0.3` 在 rotary 顺序下并不等于「绕骨轴转 30%」，姿势一大就跑偏、跳变、万向锁。
- 正确做法：先在**四元数**里做正交分解，各自缩放（slerp），再用目标自己的 `rotateOrder` 变回欧拉角。

# 二、前置数学：四元数速查

## 2.1 轴角表示

- 单位四元数 `q = (x, y, z, w) = (sin(θ/2)·n, cos(θ/2))`，`n` 是单位旋转轴（单位向量），`θ` 是旋转角（弧度）。
	- 在**单位四元数**中`(x,y,z)`决定旋转轴朝向，`(|w|)`决定旋转角度。
	- q 与 -q 是同一次旋转。w = +0.866 和 w = -0.866 都表示 60°，只差“站在哪个半球“。
	- 对单位四元数，w 的符号只做一件事：标记 这个四元数副本代表的是 θ ≤ 180° 的短表示，还是 θ > 180° 的长表示。
		- w > 0：规范区，唯一的短表示。任何旋转都有且仅有一个 w ≥ 0 的四元数。想给四元数排序、去重、存盘、当字典 key，必须先归到这个半球。
		- w = 0：赤道，两个奇异点之一。绕 n 转 180° 和绕 -n 转 180° 本来就是同一个结果，所以赤道上这两个点必然重合。
		- w < 0：南半球，不是“负旋转“，是长弧副本。
	- ：w ≥ 0 只保证每个四元数自身是短表示，并不能保证任意两帧之间 slerp 走最短弧。后者由 slerp 内部的 dot 符号（点乘）检查负责（Maya 的 MQuaternion.slerp 会做）。
- 由此得到两个常用反解：
```python
# 从四元数读回旋转角与转轴
angle = 2.0 * math.atan2(math.sqrt(x*x + y*y + z*z), w)   # 弧度
axis  = (x, y, z) / math.sqrt(x*x + y*y + z*z)            # 单位向量
```

- **半角**是关键：旋转角加倍的代价是「半角」这个设计让 `q` 和 `-q` 表示同一个旋转。

## 2.2 乘法顺序与 q / -q

- Maya 的 `a * b` 表示**先旋转 a，再旋转 b**（与 Maya 矩阵的行向量约定同序）。
- 因此 `q = twist * swing` 的读法是：**先摆动，再在摆动后的坐标系里扭转**。
- `q` 与 `-q` 是同一次旋转。代码里统一规定 `w >= 0`，目的是让后面从「单位四元数」出发的 slerp 走**短弧**（数值验证见第五节）。

## 2.3 slerp 就是角度线性缩放

- `MQuaternion.slerp(I, q, t)` 沿单位球大圆插值，等价于 **把旋转角 θ 缩放成 t·θ，转轴不变**。
- 实测：q 绕 Y 转 100°，`slerp(I, q, 0.25)` = 绕 Y 转 **25.000°**。
- 于是「按权重缩放旋转」不需要写任何三角函数，一行 slerp 就够。
- `t > 1` 时 slerp 会外插（角度按倍数放大），`t < 0` 则穿过恒等翻到反方向 —— 这正好可以用来做「反向驱动」。

# 三、算法总览

## 3.1 五步流程

```text
①  matrix ──► rot(matrix)        # 局部矩阵的旋转部分（含 rotateAxis 与 jointOrient）
                    │
②        rotateAxis⁻¹ · …· jointOrient⁻¹   ──►  q（纯 rotate 部分）
                    │
        ┌───────────┴────────────┐
③   twist = 投影(q, axis)    ④  swing = twist⁻¹ · q
        │                        │
⑤  slerp(I, twist, |wt|)  ×  slerp(I, swing, |ws|)   ──►  out
                    │
     out.asEulerRotation().reorderIt(driven.rotateOrder)  ──►  outRotate ──►  driven.rotate
```

## 3.2 核心算法（30 行）

- 把节点里跟 Maya 胶水无关的部分单独抄出来，就是这么点东西：

```python
import maya.api.OpenMaya as om


def decompose_swing_twist(rotation, twist_axis):
    """rotation == twist * swing，twist 只绕 twist_axis，swing 不含该轴分量。"""
    # ① q 与 -q 同解，统一取 w >= 0，保证后面 slerp 走短弧
    if rotation.w < 0.0:
        rotation = om.MQuaternion(-rotation.x, -rotation.y, -rotation.z, -rotation.w)

    # ② 投影：只保留 twist 轴上的向量分量，w 原样保留，再归一化
    components = [0.0, 0.0, 0.0]
    components[twist_axis] = (rotation.x, rotation.y, rotation.z)[twist_axis]
    twist = om.MQuaternion(components[0], components[1], components[2], rotation.w).normalizeIt()

    # ③ 剩下的就是摆动
    swing = twist.inverse() * rotation
    return twist, swing


def scale_rotation(rotation, weight):
    """|weight| 决定 slerp 比例；负权重取逆（反向驱动）。"""
    scaled = om.MQuaternion.slerp(om.MQuaternion(), rotation, abs(weight))
    if weight < 0.0:
        scaled = scaled.inverse()
    return scaled
```

# 四、逐行拆解

## 4.1 先把 jointOrient / rotateAxis 剥掉

- Maya transform（含 joint）的局部旋转是**三段的乘积**：

```text
局部旋转 = rotateAxis × rotate × jointOrient
```

- 其中 `jointOrient` / `rotateAxis` 是**绑定期的静置朝向**，不是动画。要从矩阵里取出「动画旋转」，必须两头各乘一个逆：

```python
rotation = om.MTransformationMatrix(matrix).rotation(asQuaternion=True)
rotation = rotate_axis.inverse() * rotation * joint_orient.inverse()
```

- 顺序**不能写反**：`rotateAxis⁻¹ × R × jointOrient⁻¹` 与 `jointOrient⁻¹ × R × rotateAxis⁻¹` 只有在两者都为 0 时结果相同 —— 这也是单元测试专门盯的一个点。
- 两个逆的位置由「矩阵同序」决定：`A⁻¹ · (RA·R·JO) · B⁻¹` 想把 RA 消掉，RA⁻¹ 就得顶在**最左边**；消 JO 的逆要挂在**最右边**。
- 副产品：这样写之后**不需要知道 driver 是 joint 还是 transform**，`jointOrient` 输入接不接都行（命令只在 driver 是 joint 时才连它，其余情况端口停在默认值 0，效果等价）。

## 4.2 投影法求 twist

- 记 `n = n∥ + n⊥`（`n∥` 是旋转轴在 twist 轴上的分量）。把四元数的向量部分也只保留 `n∥` 那份：

```text
q      = ( sin(θ/2)·(n∥ + n⊥),  cos(θ/2) )
twist' = ( sin(θ/2)·n∥,          cos(θ/2) )      # 未归一化
```

- 归一化后它仍是一个单位四元数、且向量部分只有 twist 轴 → **必定是一个纯绕该轴的旋转**。
- 归一化不是走过场，投影后模长小于 1（除非 `n⊥ = 0`），不归一化 `twist.inverse()` 就会失真。
- 顺手能推出一条很有用的公式 —— 扭转角是多少：

```text
θ_twist = 2 · atan( tan(θ/2) · |n∥| )
```

- 读法：**旋转轴越贴近骨轴，扭转角越接近总角**；旋转越偏（纯摆动），扭转角越接近 0。
- 也解释了为什么 twist 不能直接用欧拉角某一轴代替：欧拉分量与实际转轴没有线性关系。

## 4.3 swing = twist⁻¹ × q

- 因为 `q = twist × swing`，左乘 `twist⁻¹` 就得到摆动。
- 这个 `swing` 有两条性质（都写在测试里做断言）：
	1. **在 twist 轴上的向量分量恒为 0** —— 即它是绕某个垂直于骨轴的轴的纯摆动。推导很干净：`twist = (a, 0, w)/n`，`twist⁻¹·q` 在 twist 轴分量上等于 `(w/n)·(v_axis − a) = 0`（因为 `a` 就是 `v_axis` 的投影）。
	2. **`w` 恒 > 0** —— 后面 `scale_rotation` 里 `slerp(I, swing, |w|)` 因此天然走短弧。
- 注意：分解是**唯一**的（给定 twist 轴），所以「用投影法还是用别的算法」只影响 twist 与 swing 之间的分配比例，不影响 `twist × swing == q` 这个恒等式。

## 4.4 权重缩放

```python
scaled = om.MQuaternion.slerp(om.MQuaternion(), rotation, abs(weight))  # 角度 × |weight|
if weight < 0.0:
    scaled = scaled.inverse()                                          # 反向驱动
```

- 三种取值语义：
	- `weight = 0` → 恒等（该分量不参与）
	- `weight = 1` → 原样，此时 `out == q`，全权重输出必须精确还原 driver 的 `rotate`
	- `weight < 0` → 取逆 = 反向驱动（阻尼/抵消场景）
	- `|weight| > 1` → slerp 外插，角度按倍数放大（如 30° 扭转 × 2 = 60°）
- 属性上只设了 **softMin / softMax = ±1**：滑条范围受限，但手动输入可以突破（外插是特性，不是 bug）。
- 用 `abs(weight)` + 最后取逆，而不是直接 `slerp(I, q, weight)`，是因为 slerp 的 `t < 0` 在 Maya 里语义不保证（最短路径会插手），显式取逆更可控。

## 4.5 合成与欧拉重排

```python
out_rotation = scale_rotation(twist, twist_weight) * scale_rotation(swing, swing_weight)
euler = out_rotation.asEulerRotation().reorderIt(ROTATE_ORDERS[rotate_order])
```

- 合成顺序必须与分解顺序**一致**（都是 `twist * swing`），否则权重不等时结果与原始旋转无关。
- `asEulerRotation()` 默认按 XYZ 分解，**必须**再 `reorderIt()` 成 driven 自己的旋转序，否则 driven 的插值/拷贝会在欧拉空间里跳变。
- 节点不用 Maya 的 `MEulerRotation::kXYZ` 硬编码，而是拿 `driven.rotateOrder` 的整数直接查表，靠的是「transform.rotateOrder 枚举 0~5」与「MEulerRotation 旋转序常量」顺序完全一致这一点（测试 `test_旋转序常量与transform枚举对齐` 锁死了这个前提）。
- 三种欧拉写法描述同一个朝向的实例（`q` 来自 Euler(20,45,0)）：

| rotateOrder | 输出欧拉（度） |
|---|---|
| XYZ | (20.000, 45.000, 0.000) |
| YZX | (14.433, 43.219, -13.995) |
| YXZ | (13.995, 46.781, -14.433) |
| ZYX | (27.236, 41.641, -18.882) |

# 五、数值验证（mayapy 实跑）

- 分解结果实测（`rotation == twist * swing` 全部成立，误差 < 1e-9）：

| 输入（rotateOrder=XYZ） | twistAxis | q (x, y, z, w) | twist | swing |
|---|---|---|---|---|
| (20°, 45°, 0°) | X | (0.160430, 0.376870, -0.066452, 0.909844) | 20.000° 绕 +X | 45.000° 绕 +Y |
| (0°, 90°, 0°) | X | (0.000000, 0.707107, 0.000000, 0.707107) | 0°（恒等） | 90.000° 绕 +Y |
| (60°, 0°, 0°) | X | (0.500000, 0.000000, 0.000000, 0.866025) | 60.000° 绕 +X | 0°（恒等） |
| (0°, 180°, 0°) | X | (0.000000, 1.000000, 0.000000, 0.000000) | 0°（恒等，**不出 NaN**） | 180.000° 绕 +Y |
| (10°, 20°, 30°) | Y | (0.038135, 0.189308, 0.239298, 0.951549) | 22.504° 绕 +Y | 28.047°，轴 (0.3470, 0, 0.9378) |

- 关键读法：
	- 前两行/第三行说明「只绕骨轴转 → twist 拿满、swing 为 0」，「纯摆动 → twist 归零」。
	- 第五行的 `22.504°` 而不是欧拉的 `20°`，正是 `θ_twist = 2·atan(tan(θ/2)·|n∥|)` 的结果，也说明 **twist 不能靠读欧拉分量猜**。
	- 每行 swing 在 twist 轴上的分量都精确为 `0.000000000`。

- 权重对总角的影响（输入 `(20°, 45°, 0°)`，twistAxis=X，swing 权重固定 1）：

| twist 权重 | 合成后总角 |
|---|---|
| +1.0 | 49.032°（= 还原原始旋转） |
| +0.5 | 46.041° |
| 0.0 | 45.000°（纯摆动） |
| -0.5 | 46.041°（反向扭转抵消一部分） |
| +2.0 | 59.508°（扭转角翻倍） |

# 六、边界情况与设计取舍

- **twist = 180°**：老实现（API 1.0 版）用 `MVector.rotateTo()` 求摆动，反向向量时转轴不定会算歪；投影法没有这个问题 —— 测试 `test_扭转180度时半权重仍绕扭转轴` 断言 180° 扭转 × 0.5 严格等于 90°。
- **投影退化成零四元数**：当 `w = 0` 且 twist 轴分量也是 0（例如绕 Y 转 180°、却拿 X 当 twist 轴），投影得到 `(0,0,0,0)`。Maya 的 `normalizeIt()` 对此返回恒等四元数而不是 NaN，所以 `twist` 变成 0°，`swing` 独吞全部旋转 —— 语义上也说得通。
- **权重全 0**：输出恒等，driven 停在 `rotate = 0`。
- **只输出 `rotate`，不带静置补偿**：driven 的最终朝向 = `driven.rotateAxis × out × driven.jointOrient`，所以 driven 与 driver 的静置朝向必须一致（同朝向、或 driven 是纯 transform，即 JO/RA 全 0）。C++ 版 `swingTwistMatrix` 多吃了 `driverRestMatrix` / `targetRestRotation`，就是为了补偿这个差值。
- **不叠加**：命令检测到 `driven.rotate` 已有输入连接（含子插头被 K 帧）就直接报错 —— 复合插头是整体写的，叠加需要额外节点。
- 与旧的 `connect_twist_swing_logic.py`（pymel 拼节点版）对比：

| | pymel 拼节点版 | 本节点 |
|---|---|---|
| 节点数量 | 10+（multMatrix / decomposeMatrix / quatNormalize / quatInvert / quatProd / quatSlerp …） | 1 |
| 撤销 | 一堆零散命令 | 一个 `MDGModifier` |
| twist 求法 | `quatNormalize` 保留 w + 单轴分量（等价于投影） | 投影 + 显式归一化，180° 更稳 |
| driven.jointOrient | 会被清零（改动了绑定静置朝向） | 不动 |

# 七、代码地图

## 7.1 模块结构

```text
twist_swing_node.py
├── maya_useNewAPI()              声明使用 API 2.0（模块级，必须有）
├── ROTATE_ORDERS                 0~5 → MEulerRotation 旋转序常量
├── decompose_swing_twist()       纯函数：投影分解
├── scale_rotation()              纯函数：权重缩放
├── SwingTwistNode(om.MPxNode)    DG 节点：属性 + compute
└── SwingTwistCommand(om.MPxCommand)  一键创建命令：校验 + 连线 + 撤销
```

- 两个纯函数被单独提到模块级，就是为了能在 `pytest` 里直接调、不依赖 Maya 场景。

## 7.2 节点属性表

| 属性 | 类型 | 方向 | 说明 |
|---|---|---|---|
| `matrix` | matrix | in | driver 的局部矩阵 |
| `rotateAxis` | double3(angle) | in | driver 的静置 rotateAxis |
| `jointOrient` | double3(angle) | in | driver 的静置 jointOrient（非 joint 不接） |
| `rotateOrder` | enum | in | driven 的旋转序 |
| `twistAxis` | enum (X/Y/Z) | in | 扭转轴 |
| `twist` / `swing` | float | in | 权重，默认 1，软限制 ±1 |
| `outRotate` | double3(angle) | out | 只读、不存盘 |

- 复合角度属性用 `MFnUnitAttribute.kAngle` 建三个子属性、再用 `MFnNumericAttribute.create()` 拼成 double3，与 `transform.rotate` 同构 —— 这样才能从 `outRotate` 连到 `rotate`，也才能单独读 `outRotateX`。
- 属性是**类属性**（`aOutRotate = om.MObject()`），原因见 [3.0-节点属性为何是类属性而非实例属性](../Maya%20Python%20API%202.0/基础知识/3.0-节点属性为何是类属性而非实例属性.md)。

## 7.3 initialize：最容易踩的一条

```python
outputs = (cls.aOutRotate, cls.aOutRotateX, cls.aOutRotateY, cls.aOutRotateZ)
for attr in (cls.aTwistWeight, ... ):
    cls.addAttribute(attr)
    for output in outputs:                 # 复合 + 三个子插头，一个都不能漏
        cls.attributeAffects(attr, output)
```

- 漏声明哪条，那个输入就**静默失效**（不报错，输出停在旧值）。测试里 `test_改单个输入会重算` 就是逐条输入去改、断言输出必须变。
- 为什么四个输出都要？Composition 上 `outRotate` 与 `outRotateX/Y/Z` 是不同插头，Maya 可能只拉其中任意一个。

## 7.4 compute：请求-响应

```python
if plug.attribute() not in (cls.aOutRotate, cls.aOutRotateX, cls.aOutRotateY, cls.aOutRotateZ):
    return None          # API 2.0 没有 om.kUnknownParameter，直接 return
```

- 用 `plug.attribute()` 判归属而不是 `plug == aOutRotate`：子插头被单独拉时 `plug` 是 `outRotateX`，用 `plug.parent()` 比会更麻烦（`MPlug.parent()` 在非子插头上抛 `TypeError`）。
- 角度属性的内部单位是**弧度**，`asDouble3()` 拿到的就是弧度，可以直接喂 `MEulerRotation`；写回用 `set3Double()`。
- 收尾三件套：`h_out.setClean()` + `data.setClean(plug)`，只清复合插头会让子插头一直脏。

## 7.5 命令侧

- `doIt` 的执行顺序是有讲究的：**先把所有校验做完，再 `createNode`**。
	- 校验 driver/driven 必须是 DAG 的 transform（`getDagPath` + `hasFn(MFn.kTransform)`）；
	- 校验 `driven.rotate` 未被占用（`_has_incoming_connection` 连子插头一起查，因为 K 帧也算连接）；
	- 校验 `twistAxis ∈ {0,1,2}`。
	- 任何一条失败都不留节点 —— 半成品节点一旦进了 DG 就得靠 undo 收拾。
- 连线全部走一个 `MDGModifier`，`doIt` 里只 `redoIt()`，`undoIt` 里一次 `undoIt()`：

```text
driver.matrix        → node.matrix
driver.rotateAxis    → node.rotateAxis
driver.jointOrient   → node.jointOrient       (仅 driver 是 joint)
driven.rotateOrder   → node.rotateOrder
node.outRotate       → driven.rotate
```

- flag 解析用了小工具函数 `flag_value(flag, getter, default)`，把「是否设置过 flag」和「取默认值」收成一行，避免四个 flag 写四遍 `isFlagSet`。

# 八、API 2.0 备忘（1.0 思维容易写错）

| 事项 | API 1.0 | API 2.0（本文件） |
|---|---|---|
| 声明新 API | 不需要 | 模块级 `maya_useNewAPI()` |
| creator 返回 | `asMPxPtr(Node())` | 直接返回实例 |
| 属性开关 | `setWritable(False)` | `attr.writable = False`（property） |
| `MSyntax` 开关 | `syntax.enableEdit(False)` | `syntax.enableEdit = False` |
| 未知插头 | 返回 `MStatus.kUnknownParameter` | **没有**这个常量，直接 `return None` |
| `connectedTo` | 传入 MPlugArray 出参 | 直接返回列表 |
| `getObjectList` | 出参 | 直接返回 `MSelectionList` |
| `MPlug.parent()` | 宽容 | 非子插头抛 `TypeError` |
| `setResult(字符串)` | 命令返回字符串 | 恒返回**单元素列表** |

# 九、动手实验

- 用 `mayapy` 跑单元测试（真 pymel、真 DAG，不用开 Maya UI）：

```powershell
PYTHONPATH=.mayapy-libs `
  "C:/Program Files/Autodesk/Maya2024/bin/mayapy.exe" -m pytest tests/maya/test_twist_swing_node.py -q
```

- 在自己的场景里手搓一组对照，观察权重语义：

```python
import maya.cmds as cmds

cmds.loadPlugin(r"D:\...\scripts\ScriptPackages\connectTwistSwing\twist_swing_node.py")

driver = cmds.joint(name="driver_jnt")
driven = cmds.createNode("transform", name="driven_grp")   # 静置朝向必须与 driver 一致
node = cmds.swingTwist(driver, driven, name="st1", twistAxis=0)[0]

cmds.setAttr(driver + ".rotate", 30, 0, 0)      # 绕 X = 纯扭转（twistAxis=X）
cmds.setAttr(node + ".twist", 0.5)              # → driven.rotateX 应为 15
cmds.setAttr(node + ".swing", 0.0)

cmds.setAttr(driver + ".rotate", 0, 40, 0)      # 绕 Y（对 twistAxis=X 是纯摆动）
cmds.setAttr(node + ".twist", 1.0)
cmds.setAttr(node + ".swing", 1.5)              # → driven.rotateY 应为 60
```

- 想验证「投影公式」：改 `twistAxis` 到非 0 值，用 `θ_twist = 2·atan(tan(θ/2)·|n∥|)` 手算，再和 `outRotate` 对比。

# 总结

- 算法本体只有三步：**投影求 twist → 左乘求逆得 swing → 各自 slerp 后重新合成**。
- 三个坑：`jointOrient / rotateAxis` 要**两头剥**（顺序别写反）、`w >= 0` 要**先统一**（否则 slerp 走长弧）、欧拉输出要**跟 driven 的 rotateOrder 配对**。
- 节点工程上的坑：`attributeAffects` 必须覆盖**每个子插头**；`compute` 用 `plug.attribute()` 判归属；命令先校验后建节点、全部动作用一个 `MDGModifier` 兜住撤销。
- 这个模块是「一个纯数学函数 + 一层 Maya 胶水」的典型样板，同样的骨架可以套到任何四元数驱动节点（弹簧、LookAt、卷曲、IK-FK 混合）。
