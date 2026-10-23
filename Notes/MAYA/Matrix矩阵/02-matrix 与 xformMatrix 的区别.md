# 概述
- `transform` 节点上同时存在 `matrix`（短名 `m`）与 `xformMatrix`（短名 `xm`）两个矩阵属性。
- 两者**读取出来的 16 个数完全相同**，描述的是同一个 local 变换；区别在**存储格式**：`matrix` 是纯 `MMatrix`，`xformMatrix` 以 `MTransformationMatrix`（分解式）保存，因此便于插值。
- 两者都只描述 **local** 变换：包含 `rotatePivot` / `scalePivot` / `rotateAxis` / `jointOrient` / `shear`，**不含父级变换，也不含 `offsetParentMatrix`**。
- 需要世界矩阵用 `worldMatrix`；需要「local + offsetParentMatrix」用 `dagLocalMatrix`。

# 官方定义
- `xformMatrix (xm)`：本地变换矩阵。包含与 dagNode 上的 matrix 属性相同的信息，但以易于插值​​的格式存储。
- `dagLocalMatrix (dlm)`：dagNode的本地变换矩阵，包括offsetParentMatrix。
- 参考：[transform node 属性文档](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-Tech-Docs/Nodes/transform.html)

# 属性族关系
Maya 采用行向量（row-vector）约定，乘法从左到右依次作用：

```
matrix         == xformMatrix                          # 数值逐位相等
dagLocalMatrix == matrix × offsetParentMatrix
parentMatrix   == 父级 worldMatrix × offsetParentMatrix
worldMatrix    == matrix × parentMatrix                # 等价于 dagLocalMatrix × 父级 worldMatrix
```

- `matrix` / `xformMatrix`：只看自己这一层，父级与 `offsetParentMatrix` 都不进来。
- `dagLocalMatrix`：Maya 2020 引入 `offsetParentMatrix` 后新增，是「带 OPM 的 local」。
- `parentMatrix`：**已经包含 `offsetParentMatrix`**（官方：「dag parent world matrix, if inheriting transform, times offsetParentMatrix」）。
- `worldMatrix`：真正用于取世界位置/朝向，父子层级全部乘进来。

实测（父级 T(10,0,0)，子级 `offsetParentMatrix` = 平移 (0,5,0)，子级 translate = 0）：

| 属性 | 平移行 |
|---|---|
| `matrix` | (0,0,0) |
| `dagLocalMatrix` | (0,5,0) |
| `parentMatrix` | (10,5,0) |
| `worldMatrix` | (10,5,0) |

**踩坑**：既然 `parentMatrix` 已含 OPM，别再把 `dagLocalMatrix × parentMatrix` 当世界矩阵用 —— 会重复计算一次 OPM。

# 实测对比（Maya 2024，mayapy）
| 场景 | `matrix` 平移行 | `xformMatrix` | `worldMatrix` |
|---|---|---|---|
| 仅 T/R/S `(1,2,3)` | (1,2,3) | 完全一致 | 完全一致 |
| 加 `rotatePivot(5,0,0)` + `scalePivot` + `rotatePivotTranslate` | (3.5088,-3.2233,5.5517) | **完全一致** | 完全一致 |
| 再加 `rotateAxis(10,0,0)`、`jointOrient(0,20,0)`、`shear(10,0,0)` | — | 完全一致 | 完全一致 |
| 有父级（父 T(10,0,0)+rotY90，子 T(2,0,0)） | local (2,0,0) | 完全一致 | 世界 (10,0,-2) |
| 加 `offsetParentMatrix`（平移 5,5,5 + 旋转） | (1,2,3) | 完全一致 | **(7,6,8)** |

- 一致性差值为 `0.000000`，说明 `matrix` 与 `xformMatrix` 在读取侧没有数值差异。
- 也说明**「xformMatrix 不含 pivot」这个流传很广的说法在 Maya 2024 上不成立**，pivot 偏移老老实实折进了矩阵里。

# 真正的差异
## 存储格式与插值
- `matrix`：`matrix` 数据类型，存 16 个 double，Maya 把它当 `MMatrix` 用。
- `xformMatrix`：同样以 4x4 暴露，但语义上是 `MTransformationMatrix`，可无损分解为 translate / quaternion / scale / shear / pivot。
- 因此做**插值/混合**时用 `xformMatrix`：
	- 对 16 个元素直接线性插值，旋转到 180° 附近会塌陷、非均匀缩放会引入错误 shear；
	- 按分解量插值（translate lerp + quaternion slerp + scale lerp）才是刚体正确的。
- 典型用途：matrix 混合、constraint 驱动、姿态缓存、动画层、`blendMatrix` 类自定义节点。

## 只读输出
- `cmds.attributeQuery("matrix", n=node, writable=True)` 与 `xformMatrix` 均为 `False`，二者都是 DG 计算输出，不是可存盘的普通输入属性。
- 都 `connectable=True`，可以作为 driver 连到别的节点（如 `offsetParentMatrix`、`multMatrix.matrixIn[]`）。

## 分解出的 translation ≠ 面板上的 translate
- pivot 为 0 时两者一致；pivot 非 0 时，矩阵里的平移是「含 pivot 补偿的等效平移」。
- 实测：`translate=(1,2,3)`、`rotY=90`、`scale=2`、`rotatePivot=(5,0,0)` 时
	- 属性面板 `translate` 仍是 `(1,2,3)`；
	- `xformMatrix` / `matrix` 分解出的 translation 是 `(6.0, 2.0, 8.0)`。
- 结论：不要把「分解矩阵得到的 translation」当成节点 `translate` 属性回写，pivot 非 0 时会跳。

# 代码
读取并对比四个矩阵属性。本机 Maya 2024 / mayapy 实测未捆绑 `pymel`，所以用 `maya.cmds` + API 2.0 写；pymel 用法只是把 `cmds.getAttr` 换成 `pm.getAttr`。

```python
import maya.cmds as cmds
from maya.api import OpenMaya as om


def matrix_snapshot(node: str) -> dict[str, list[float]]:
    """读取 transform 上的矩阵属性，便于逐位对比。

    Args:
        node: transform 节点名。

    Returns:
        属性名 -> 16 个 float（行优先展开）。
    """
    return {
        "matrix": cmds.getAttr(f"{node}.matrix"),
        "xformMatrix": cmds.getAttr(f"{node}.xformMatrix"),
        "dagLocalMatrix": cmds.getAttr(f"{node}.dagLocalMatrix"),
        "worldMatrix": cmds.getAttr(f"{node}.worldMatrix[0]"),
    }


def decompose_xform(node: str) -> dict[str, tuple]:
    """把 xformMatrix 分解为 TRS。

    Note:
        pivot 非 0 时，返回的 translate 含 pivot 补偿，不是 translate 属性值。
    """
    tm = om.MTransformationMatrix(om.MMatrix(cmds.getAttr(f"{node}.xformMatrix")))
    quat = tm.rotation(asQuaternion=True)
    return {
        "translate": tuple(tm.translation(om.MSpace.kTransform)),
        "rotate_quat": (quat.x, quat.y, quat.z, quat.w),
        "scale": tuple(tm.scale(om.MSpace.kTransform)),
    }
```

pivot 影响的最小复现：

```python
import maya.cmds as cmds

t = cmds.polyCube(name="demo")[0]  # polyCube 返回 [transform, polyCube 节点]
cmds.setAttr(f"{t}.translate", 1, 2, 3)
cmds.setAttr(f"{t}.rotateY", 90)
cmds.setAttr(f"{t}.scale", 2, 2, 2)
print(decompose_xform(t)["translate"])  # (1.0, 2.0, 3.0)

cmds.setAttr(f"{t}.rotatePivot", 5, 0, 0)
print(cmds.getAttr(f"{t}.translate"))    # 仍是 [(1.0, 2.0, 3.0)]
print(decompose_xform(t)["translate"])  # (6.0, 2.0, 8.0)
```

# 踩坑
- **不要用 `setAttr` 写 `matrix` / `xformMatrix`**：实测写入值只污染属性缓存，`translate`/`rotate` 不变，`dgdirty` 一次就被 DG 重算覆盖回原值。
	- 改变换请写 `translate` / `rotate` / `scale`，或用 `cmds.xform(node, m=...)`、`MFnTransform.set()`。
	- 实测 `cmds.xform -m` 后 `translate` 正确变成 `(1,2,3)`。
- **千万别拿 `matrix` 当世界矩阵**：带父级就错。取世界用 `worldMatrix[0]`，反解世界偏移用 `worldMatrix × worldInverseMatrix`。
- **`offsetParentMatrix` 会被漏掉**：读 `matrix` / `xformMatrix` 看不到 OPM；需要完整 local 用 `dagLocalMatrix`。
- **`parentMatrix` 含 OPM**：它 = 父级 worldMatrix × offsetParentMatrix，所以有 OPM 时 `parentMatrix` 不再是单纯父级矩阵。
- **`inverseMatrix` 只是 `matrix` 的逆**，也就等于 `xformMatrix` 的逆，同样不含父级与 OPM。

# 实践选择
- 纯矩阵运算、父子跟随、`aimMatrix`/`multMatrix` 连线：`matrix`（`multMatrix` 的 `matrixIn[]` 就是 matrix 类型）。
- 需要插值、混合、分解 TRS、姿态缓存、动画层：`xformMatrix`。
- 需要世界：`worldMatrix[0]`。
- 需要「local 含 OPM」：`dagLocalMatrix`（或 `matrix × offsetParentMatrix`）。

# 关联
- [5- Maya 矩阵节点：使用 offsetParentMatrix 进行空间切换](bindpose.com/5-%20Maya%20矩阵节点：使用%20%20offsetParentMatrix%20进行空间切换.md)
- [1- Maya 矩阵节点：基于节点的矩阵约束](bindpose.com/1-%20Maya%20矩阵节点：基于节点的矩阵约束.md)
