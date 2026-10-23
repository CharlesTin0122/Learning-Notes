# 概述
- `transform` 是 `dagNode` 的子类，用来分组与变换其它 dagNode；Maya 里所有非 transform 的 dagNode 都必须挂在某个 transform 之下。
- transform 的特殊之处：面板上一堆属性（translate / rotate / pivot / shear …）会**共同构建成同一个变换矩阵**，文档给出了明确的分量顺序公式。
- 本文来自 Autodesk 节点文档 [transform node](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-Tech-Docs/Nodes/transform.html)，属性说明照文档整理，公式部分做了 **Maya 2024 实测校正**（文档里 rotatePivot 的乘序写反了）。
- 与矩阵属性本身的区别见 [02-matrix 与 xformMatrix 的区别](02-matrix%20与%20xformMatrix%20的区别.md)。

# 矩阵构建顺序
## 约定
- Maya 的矩阵是 **post-multiply**（后乘）：把点从 object space 变到 world space 是 `p' = p × worldMatrix`。
- 因此公式里从左到右就是「先作用 → 后作用」的顺序。

## 文档原文
```
matrix = SP⁻¹ · S · SH · SP · ST · RP · RA · R · RP⁻¹ · RT · T
```

## 实测修正版（Maya 2024，逐位对比误差 ~1e-14，浮点噪声）
```
matrix = SP⁻¹ · S · SH · SP · ST · RP⁻¹ · RA · R · RP · RT · T
```

- 只有 **rotatePivot 那一对**乘序与文档不同：`RP⁻¹ … RP`（文档写成 `RP … RP⁻¹`）。
- 同类的 scale 部分文档写的是 `SP⁻¹ … SP`，是对的 —— 说明文档这处是笔误，不是约定差异。
- 验证方式：全参数（translate/rotate/rotateAxis/scale/shear/rotatePivot/scalePivot/两处 pivotTranslate 全非 0）下
	- 文档字面公式 → 最大误差 `1.260024678`
	- 修正公式 → 最大误差 `~1e-14`（9 位小数显示为 0）
- 只开 rotatePivot 时更直观：`RP⁻¹·R·RP` 误差 0，`RP·R·RP⁻¹` 误差 2.0。
- 6 种 `rotateOrder`、负缩放、负 shear、720° 大角度全部验证吻合。

## 分量含义
| 符号 | 对应属性 | 说明 |
|---|---|---|
| `SP` | `scalePivot` | 缩放中心点平移；`SP⁻¹` 先把点移到中心，`SP` 再移回 |
| `S` | `scale` | 三轴缩放（对角矩阵） |
| `SH` | `shear` | 三向剪切（`shxy`/`shxz`/`shyz`） |
| `ST` | `scalePivotTranslate` | 缩放 pivot 补偿，作用在缩放之后 |
| `RP` | `rotatePivot` | 旋转中心点平移；`RP⁻¹` 先移到中心，`RP` 移回 |
| `RA` | `rotateAxis` | 局部轴向修正旋转，**固定按 `AX·AY·AZ`（XYZ）组合，不受 rotateOrder 影响** |
| `R` | `rotate` | 主旋转，组合顺序由 `rotateOrder` 决定 |
| `RT` | `rotatePivotTranslate` | 旋转 pivot 补偿 |
| `T` | `translate` | 平移 |

## 分量矩阵定义（文档原式）
```
SP = | 1   0   0   0 |   ST = | 1    0    0    0 |
     | 0   1   0   0 |        | 0    1    0    0 |
     | 0   0   1   0 |        | 0    0    1    0 |
     | spx spy spz 1 |        | sptx spty sptz 1 |

S  = | sx  0   0   0 |   SH = | 1    0    0    0 |
     | 0   sy  0   0 |        | shxy 1    0    0 |
     | 0   0   sz  0 |        | shxz shyz 1    0 |
     | 0   0   0   1 |        | 0    0    0    1 |

RP = | 1   0   0   0 |   RT = | 1    0    0    0 |
     | 0   1   0   0 |        | 0    1    0    0 |
     | 0   0   1   0 |        | 0    0    1    0 |
     | rpx rpy rpz 1 |        | rptx rpty rptz 1 |

RA = AX · AY · AZ              （rotateAxis，固定 XYZ）

AX = | 1  0  0  0 |   AY = | cy  0 -sy  0 |   AZ = | cz  sz  0  0 |
     | 0  cx  sx 0 |        | 0   1  0   0 |        | -sz cz  0  0 |
     | 0 -sx  cx 0 |        | sy  0  cy  0 |        | 0   0   1  0 |
     | 0  0   0  1 |        | 0   0  0   1 |        | 0   0   0  1 |

T  = | 1  0  0  0 |
     | 0  1  0  0 |
     | 0  0  1  0 |
     | tx ty tz 1 |
```

## R 的两种构建
- 若 `rotationInterpolation` 为四元数插值模式（文档说法）：`R = MQuaternion(rx, ry, rz, rw).asMatrix()`。
- 否则按 Euler：`R = RX · RY · RZ`，其中 **顺序由 `rotateOrder` 决定**。
- `rotateOrder` 取值：`0=xyz`、`1=yzx`、`2=zxy`、`3=xzy`、`4=yxz`、`5=zyx`；实测 6 种顺序与 `RX·RY·RZ` 的排列一一对应，误差 0。
- 注意：`rotationInterpolation` 文档明确标注 **deprecated、完全没被使用**，实测 `setAttr` 还被最小值 1 挡住，四元数分支实际上走不到。

# 属性速查
图例（对应文档里的小图标）：`in`=可输入、`out`=输出、`conn`=可连接、`store`=可存盘（storable）、`hidden`=隐藏。

## 变换核心
| 属性 | 短名 | 类型 | 默认 | 特性 | 说明 |
|---|---|---|---|---|---|
| `translate` | `t` | double3 | 0,0,0 | in·out·conn·store | 平移 |
| `rotate` | `r` | double3 | 0,0,0 | in·out·conn·store | 旋转（度） |
| `rotateOrder` | `ro` | enum | 0 | in·out·conn·store | `rx/ry/rz` 在矩阵里的组合顺序，0=xyz…5=zyx |
| `rotateAxis` | `ra` | double3 | 0,0,0 | in·out·conn·store | 应用 rotate **之前**的局部轴向修正；内部以四元数存储，锁住 Euler 单通道可能产生不可预测结果 |
| `rotateQuaternion` | `rq` | double4 | 0,0,0,0 | in·out·conn·store | 四元数旋转 `q = Xi + Yj + Zk + W`；**实测恒读出 (0,0,0,0)，写入不改变矩阵**，属僵尸属性 |
| `rotationInterpolation` | `roi` | enum | 1 | out·conn | **已废弃，完全没用** |
| `scale` | `s` | double3 | 1,1,1 | in·out·conn·store | 缩放 |
| `shear` | `sh` | double3 | 0,0,0 | in·out·conn·store | 剪切，三分量交叉作用（见 SH 矩阵） |

## pivot 与补偿
| 属性 | 短名 | 类型 | 默认 | 特性 | 说明 |
|---|---|---|---|---|---|
| `rotatePivot` | `rp` | double3 | 0,0,0 | in·out·conn·store | 绕其旋转的点 |
| `rotatePivotTranslate` | `rpt` | double3 | 0,0,0 | in·out·conn·store | 旋转 pivot 修正，用于「移动 pivot 但不改变整体矩阵」 |
| `scalePivot` | `sp` | double3 | 0,0,0 | in·out·conn·store | 缩放中心 |
| `scalePivotTranslate` | `spt` | double3 | 0,0,0 | in·out·conn·store | 缩放 pivot 修正 |
| `transMinusRotatePivot` | `tmrp` | double3 | — | out·conn | 名字像「translate 减 pivot」，**实测恒等于 `-(rotatePivot + rotatePivotTranslate)`**，与 translate/scale/rotate 全部无关 |

- `transMinusRotatePivot` 的正确用法：想让 pivot 落在目标位置 P，就设 `translate = P + tmrp`，也就是 `translate = P - (rp + rpt)`。
- 「移动 pivot 不改变矩阵」靠的是：`t` 与 `rpt` / `spt` 成对变化 —— Maya 的 pivot 操纵器就是这么做的（balance）。

## 矩阵输出
| 属性 | 短名 | 类型 | 默认 | 所属 | 特性 | 说明 |
|---|---|---|---|---|---|---|
| `matrix` | `m` | matrix | identity | dagNode | out·conn | 完整 local 变换矩阵（即上面的公式结果） |
| `inverseMatrix` | `im` | matrix | identity | dagNode | out·conn | `matrix` 的逆 |
| `xformMatrix` | `xm` | matrix | identity | dagNode | out·conn | 同信息，但以可插值的 `MTransformationMatrix` 格式存储 |
| `worldMatrix[0]` | `wm` | matrix | identity | dagNode | out·conn | 世界矩阵 |
| `worldInverseMatrix[0]` | `wim` | matrix | identity | dagNode | out·conn | 世界矩阵逆 |
| `parentMatrix[0]` | `pm` | matrix | identity | dagNode | out·conn | 父级矩阵，**已包含 `offsetParentMatrix`** |
| `parentInverseMatrix[0]` | `pim` | matrix | identity | dagNode | out·conn | 父级矩阵逆 |
| `dagLocalMatrix` | `dlm` | matrix | identity | transform | out·conn | local 矩阵，**包含 `offsetParentMatrix`**（=`matrix × opm`） |
| `dagLocalInverseMatrix` | `dlim` | matrix | identity | transform | out·conn | `dagLocalMatrix` 的逆 |
| `offsetParentMatrix` | `opm` | matrix | identity | transform | in·out·conn·store | 隐式父级矩阵，插在「DAG 父级」与「local 变换」之间 |

- `offsetParentMatrix` 文档原意：可以喂一个矩阵作为输入，配合 `inheritsTransform` 决定是否按世界空间解释；用来表达「逻辑父级」而不必真的建 transform 节点。
- 实测的乘法关系（行向量约定）：`parentMatrix = 父级 worldMatrix × opm`，`worldMatrix = matrix × parentMatrix`，所以别再拿 `dagLocalMatrix × parentMatrix` 当世界矩阵（会重复一次 opm）。
- 实测（父级 T(10,0,0)、子级 `opm` = 平移 (0,5,0)、子级 translate = 0）：`matrix`=(0,0,0)、`dagLocalMatrix`=(0,5,0)、`parentMatrix`=(10,5,0)、`worldMatrix`=(10,5,0)。

## 继承
| 属性 | 短名 | 类型 | 默认 | 特性 | 说明 |
|---|---|---|---|---|---|
| `inheritsTransform` | `it` | bool | true | in·out·conn·store | 是否继承父级变换 |

- 设为 `false` 时该 transform 视作处于世界空间：父级变换不再影响它，`parentMatrix` 返回**单位矩阵**；若自己还挂了 `offsetParentMatrix`，则返回的就是那个 opm。
- 实测：子级 `opm`=(0,5,0)、父级 T(10,0,0) 时，开启继承 `worldMatrix`=(10,5,0)，关掉后变成 (0,5,0)。
- 注意这是「局部地忽略父级」，不影响子级对它的继承。

## 限制（limits）
六组，每组「数值 + 三轴使能」两个属性：

| 属性 | 短名 | 对应使能 | 短名 |
|---|---|---|---|
| `minTransLimit` | `mntl` | `minTransLimitEnable` | `mtle` |
| `maxTransLimit` | `mxtl` | `maxTransLimitEnable` | `xtle` |
| `minRotLimit` | `mnrl` | `minRotLimitEnable` | `mrle` |
| `maxRotLimit` | `mxrl` | `maxRotLimitEnable` | `xrle` |
| `minScaleLimit` | `mnsl` | `minScaleLimitEnable` | `msle` |
| `maxScaleLimit` | `mxsl` | `maxScaleLimitEnable` | `xsle` |

- 类型都是 double3（Enable 为 compound 三通道），特性 `in·out·conn·store`。
- 超出范围的值会被 clamp：实测 `translate=(10,-10,0)` + `max=5` / `min=-2` → 读回 `(5,-2,0)`；`rotate=100` + `maxRotLimit=30` → 读回 `30`。
- 注意 `rotate` 的 limit 是对 Euler 角度值 clamp，不是角度归一化。

## 显示与句柄
| 属性 | 短名 | 类型 | 默认 | 特性 | 说明 |
|---|---|---|---|---|---|
| `displayHandle` | `dh` | bool | false | in·out·conn·store | 是否显示该 transform 的选择手柄 |
| `displayLocalAxis` | `dla` | bool | false | in·out·conn·store | 是否显示局部旋转轴 |
| `displayRotatePivot` | `drp` | bool | false | in·out·conn·store | 是否显示旋转 pivot |
| `displayScalePivot` | `dsp` | bool | false | in·out·conn·store | 是否显示缩放 pivot |
| `selectHandle` | `hdl` | double3 | 0,0,0 | in·out·conn·store | 选择手柄位置（object space） |
| `showManipDefault` | `smd` | enum | 0 | in·out·conn·store | 选中时默认显示哪个操纵器：0=none 1=translate 2=rotate 3=scale 4=transform 5=global default 6=smart 7=specified |
| `specifiedManipLocation` | `sml` | typed | nullptr | in·conn·hidden | `smd=7` 时，连到这里节点的类型决定显示哪种操纵器 |

## 其它
| 属性 | 短名 | 类型 | 默认 | 特性 | 说明 |
|---|---|---|---|---|---|
| `dynamics` | `dyn` | bool | false | in·conn | 连接上表示该 transform 属于动力学模拟 |
| `geometry` | `g` | Generic | n/a | in·conn | 用于位置约束（positional constraint）的 geometry 属性 |

# 易错点
- **别照文档公式直接写代码**：`RP`/`RP⁻¹` 被写反了，正确是 `RP⁻¹ · RA · R · RP`。文档里 scale 部分（`SP⁻¹ · S · SH · SP`）才是对的。
- **`rotateAxis` 不受 `rotateOrder` 影响**：`RA` 永远按 `AX·AY·AZ`（XYZ）组合；`rotateOrder` 只管 `rotate`。
- **`rotateAxis` 内部是四元数**：文档明确提示锁住单个 Euler 通道可能出现不可预测结果 —— 绑定里要「换轴」应考虑整体重建轴向而不是单锁 `raX`。
- **`rotationInterpolation` / `rotateQuaternion` 是废弃残留**：`roi` 标了 deprecated 且设值会被最小值拦住；`rq` 读出来恒为 (0,0,0,0)、写入不改变矩阵。别拿它做四元数插值，用 `xformMatrix` 那套。
- **`transMinusRotatePivot` 名字有坑**：它不是 `translate - rotatePivot`，而是 `-(rotatePivot + rotatePivotTranslate)`。
- **`inheritsTransform = false` 只屏蔽父级**：`parentMatrix` 变单位矩阵（自己挂了 opm 时返回 opm），但自己仍是父级、子级仍会继承你。
- **`offsetParentMatrix` 参与 `parentMatrix` 但不参与 `matrix`**：要「local 含 opm」读 `dagLocalMatrix`；`worldMatrix = matrix × parentMatrix`，千万别用 `dagLocalMatrix × parentMatrix`。
- **限制属性要成对开**：只设 `maxTransLimit` 而不开对应 `Enable` 不会生效。

# 代码
按实测修正公式重建 local 矩阵，并与 `.matrix` 逐位对比（Maya 2024 实测误差 `~1e-14`，即浮点噪声）：

```python
import math
import maya.cmds as cmds
from maya.api import OpenMaya as om

_D = math.radians
_ORDER = {0: 'xyz', 1: 'yzx', 2: 'zxy', 3: 'xzy', 4: 'yxz', 5: 'zyx'}


def _rot(axis: str, a: float) -> om.MMatrix:
    c, s = math.cos(a), math.sin(a)
    if axis == 'x':
        return om.MMatrix([[1, 0, 0, 0], [0, c, s, 0], [0, -s, c, 0], [0, 0, 0, 1]])
    if axis == 'y':
        return om.MMatrix([[c, 0, -s, 0], [0, 1, 0, 0], [s, 0, c, 0], [0, 0, 0, 1]])
    return om.MMatrix([[c, s, 0, 0], [-s, c, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]])


def _euler(vec, order: str) -> om.MMatrix:
    ang = dict(zip('xyz', (_D(v) for v in vec)))
    out = om.MMatrix()
    for axis in order:
        out = out * _rot(axis, ang[axis])
    return out


def _trans(v) -> om.MMatrix:
    return om.MMatrix([[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0],
                       [v[0], v[1], v[2], 1]])


def build_matrix(node: str) -> om.MMatrix:
    """按 Maya 实测的正确顺序重建 transform 的 local 矩阵。

    Note:
        Autodesk 文档把 rotatePivot 写成 RP * ... * RP^-1，
        实测正确为 RP^-1 * ... * RP（Maya 2024）。
    """
    g = lambda a: cmds.getAttr(f"{node}.{a}")[0]

    sp, st = _trans(g('scalePivot')), _trans(g('scalePivotTranslate'))
    sx, sy, sz = g('scale')
    S = om.MMatrix([[sx, 0, 0, 0], [0, sy, 0, 0], [0, 0, sz, 0], [0, 0, 0, 1]])
    shxy, shxz, shyz = g('shear')
    SH = om.MMatrix([[1, 0, 0, 0], [shxy, 1, 0, 0], [shxz, shyz, 1, 0], [0, 0, 0, 1]])
    rp, rt = _trans(g('rotatePivot')), _trans(g('rotatePivotTranslate'))

    ra = _euler(g('rotateAxis'), 'xyz')                       # RA 固定 XYZ
    order = _ORDER[int(cmds.getAttr(f"{node}.rotateOrder"))]
    R = _euler(g('rotate'), order)                            # R 按 rotateOrder

    return (sp.inverse() * S * SH * sp * st
            * rp.inverse() * ra * R * rp
            * rt * _trans(g('translate')))


def check(node: str) -> float:
    """返回重建矩阵与 .matrix 的最大逐位误差。"""
    actual = om.MMatrix(cmds.getAttr(f"{node}.matrix"))
    built = build_matrix(node)
    return max(abs(actual[i] - built[i]) for i in range(16))
```

# 关联
- [02-matrix 与 xformMatrix 的区别](02-matrix%20与%20xformMatrix%20的区别.md)
- [5- Maya 矩阵节点：使用 offsetParentMatrix 进行空间切换](bindpose.com/5-%20Maya%20矩阵节点：使用%20%20offsetParentMatrix%20进行空间切换.md)
- [4- Maya 矩阵节点：分解旋转为摆动Swing 和扭曲 Twist](bindpose.com/4-%20Maya%20矩阵节点：分解旋转为摆动Swing%20和扭曲%20Twist.md)
