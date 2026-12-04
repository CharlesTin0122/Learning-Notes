# 概述
- `composeMatrix` 把 `translate / rotate / scale / shear` 四组分量**组合**成一个 4x4 矩阵；`decomposeMatrix` 反过来把矩阵**拆**回这四组分量。两者都是纯数学节点，不依赖 transform 节点，不处理 pivot。
- 本文只讲这两个节点的算法本体：`M = S · Sh · R · T` 的正向拼装，以及「平移 → Gram-Schmidt 拆缩放/切变 → 3x3 反解欧拉角 → 镜像补负号」的反向拆解。
- 与 [03-Transform 节点属性与矩阵构建](03-Transform%20节点属性与矩阵构建.md) 的分工：那篇讲的是 **transform 节点的完整公式**（含 `rotatePivot` / `scalePivot` / `rotateAxis` / `offsetParentMatrix` / 两处 pivotTranslate）；本文只讲**两个矩阵节点**的纯 SRST，反解算法是本文重点。
- 与 [02-matrix 与 xformMatrix 的区别](02-matrix%20与%20xformMatrix%20的区别.md) 的关系：`xformMatrix` 存的就是这套分解量，读它相当于让节点帮你反解一次。
- 代码：工作区 `maya_matrix_math/` 下纯 Python 实现（不依赖 Maya 也能算，`mayapy` 下可与真节点逐位对照）。

# 一、先把约定钉死

## 行向量 / 平移在第四行
- Maya 是**行向量**约定：`p' = p · M`，所以平移占**第 4 行** `m[3][0..2]`，第 4 列恒为 `(0,0,0,1)`。
- 详见 [04-齐次坐标与矩阵的第四列](04-齐次坐标与矩阵的第四列.md)。本文所有代码都用「嵌套列表 4x4」，`m[行][列]`，与 `cmds.getAttr` 的扁平 16 个数按 `行*4+列` 对应。

## 组合顺序
```
M = S · Sh · R · T          # 行向量下，从左到右 = 先作用到后作用
```
- 先缩放（沿物体自身轴），再切变，再旋转，最后平移 —— 这就是 Maya 的约定。
- `R = R_a · R_b · R_c`，`(a,b,c)` 由 `rotateOrder` 决定；`xyz` 就是 `Rx · Ry · Rz`。

## 三个单轴旋转矩阵（行向量版，实测与节点一致）
```python
Rx = [[1,  0, 0],      Ry = [[ cy, 0, -sy],      Rz = [[ cz, sz, 0],
      [0, cx, sx],            [  0, 1,   0],            [-sz, cz, 0],
      [0,-sx, cx]]            [ sy, 0,  cy]]            [  0,  0, 1]]
```
- 注意 `Ry` 的 `-sy` 在右上角 —— 列向量教材里是 `[[cy,0,sy],[0,1,0],[-sy,0,cy]]`，两者是转置关系，照抄会得到反向旋转（最容易翻车的一处）。

# 二、ComposeMatrix：正向只要三步

```python
def compose_matrix(translate=(0, 0, 0), rotate=(0, 0, 0),
                   scale=(1, 1, 1), shear=(0, 0, 0), rotate_order="xyz"):
    r = euler_to_matrix(rotate, rotate_order)
    a = mat_mul(scale_matrix(scale), shear_matrix(shear))   # A = S·Sh（下三角）
    return mat_mul(mat_mul(a, r), translation_matrix(translate))
```
- `euler_to_matrix`：按 `rotate_order` 逐轴左乘，`for axis in "xyz": m = m · R_axis`。
- `shear_matrix`：切变是**下三角**，落位与节点 `inputShearX/Y/Z` 实测一致。

| 节点的 attribute | 落在矩阵哪一格 | 含义 |
|---|---|---|
| `inputShearX`（`shXY`） | `m[1][0]` | 第 2 行借第 1 行（Y 沿 X 剪切） |
| `inputShearY`（`shXZ`） | `m[2][0]` | 第 3 行借第 1 行 |
| `inputShearZ`（`shYZ`） | `m[2][1]` | 第 3 行借第 2 行 |

- 乘积 `A = S·Sh` 展开后长这样，反解就是从这里的结构下手的：
```
A  = | sx        0      0 |      行0 长度 = sx
     | sy·shXY   sy     0 |      行1 扣掉 X 分量后 长度 = sy
     | sz·shXZ  sz·shYZ sz |      行2 扣掉 X、Y 分量后 长度 = sz
```
- 关键：`M` 的左 3x3 = `A · R`，而 `R` 是正交阵，`A·R` 的**每一行长度**与 `A` 的行长度相同 —— 这正是反解能"用行长度当缩放"的原因。

# 三、DecomposeMatrix：四步反解

## 步骤 1：平移直接抄
- `translate = (m[3][0], m[3][1], m[3][2])` —— 行向量约定下平移没有和旋转/缩放混在一起，白送。

## 步骤 2：Gram-Schmidt 拆出 缩放 + 切变 + 纯旋转
- 取左 3x3 的三行 `r0, r1, r2`，按「先归一化 X，再把 Y、Z 里混进来的 X/Y 分量扣掉」做正交化：

```python
sx  = |r0|                       R0 = r0 / sx
d10 = r1 · R0                    # = sy · shXY
q1  = r1 - d10·R0                sy = |q1|        R1 = q1 / sy
shXY = d10 / sy                  # ← 切变 = "被扣掉的那一截" ÷ 自身缩放
d20 = r2 · R0 ; d21 = r2 · R1    # = sz·shXZ ; = sz·shYZ
q2  = r2 - d20·R0 - d21·R1       sz = |q2|        R2 = q2 / sz
shXZ = d20 / sz ; shYZ = d21 / sz
```
- 为什么 `shXY = d10 / sy`：`d10` 是被投影掉的长度（`= sy·shXY`），而 `q1` 的长度正好是 `sy`，两者相除就把缩放约掉了。
- 输出的 `R0/R1/R2` 三行拼起来就是**纯旋转阵**（正交、行列式 +1），交给步骤 3。

## 步骤 3：3x3 矩阵 → 欧拉角（以 xyz 为核心）
- 展开 `M = Rx·Ry·Rz`（乘完就是手推的九项），只需要四个元素：

| 元素 | 展开式 | 用途 |
|---|---|---|
| `m[0][2]` | `-sin(ry)` | **中间轴**那一项 → `ry = asin(-m02)` |
| `m[1][2]` | `sin(rx)·cos(ry)` | 与 `m[2][2]` 一起 → `rx = atan2(m12, m22)` |
| `m[2][2]` | `cos(rx)·cos(ry)` | |
| `m[0][1]` | `cos(ry)·sin(rz)` | 与 `m[0][0]` 一起 → `rz = atan2(m01, m00)` |

```python
sin_ry = max(-1.0, min(1.0, -m[0][2]))      # 夹一下，防浮点越界让 asin 抛错
ry = math.asin(sin_ry)
if abs(m[0][2]) < 1.0 - 1e-12:              # 非万向锁
    rx = math.atan2(m[1][2], m[2][2])
    rz = math.atan2(m[0][1], m[0][0])
else:                                       # 万向锁
    rz = 0.0
    sign = 1.0 if m[0][2] < 0.0 else -1.0   # m02=-1 ⇔ ry=+90，m02=+1 ⇔ ry=-90
    rx = math.atan2(sign * m[1][0], m[1][1])
```
- **万向锁为什么这样处理**：`cos(ry)=0` 时 `rz` 只剩 `rx ∓ rz` 的组合，两个角无法分开。Maya 的做法是把**最后一个角（本例 rz）归零**，把差异全塞进 `rx`。
	- `ry = +90`：`m10 = sin(rx-rz)`、`m11 = cos(rx-rz)` → `rx = atan2(m10, m11)`、`rz = 0`；
	- `ry = -90`：变成 `rx+rz` 的组合，所以 `atan2` 前要给 `m10` 补负号。
	- 实测对照（节点与本文实现一致）：`(30, 90, 45) → (-15, 90, 0)`；`(30, -90, 45) → (75, -90, 0)`；`(-20, 90, 70) → (-90, 90, 0)`。
- **6 种 rotateOrder 不用写 6 套公式**，用「换坐标轴次序」的技巧：

```python
order = "yzx"                                  # 举个例
idx = [AXIS_INDEX[ch] for ch in order]         # yzx -> [1,2,0]
permuted = [[m[idx[r]][idx[c]] for c in range(3)] for r in range(3)]
ex, ey, ez = _euler_xyz_from_matrix(permuted)  # 复用同一套 xyz 公式
k = 1.0 if _permutation_is_even(idx) else -1.0 # 奇排列要整体取反
```
- 原理：把矩阵的**行和列同时按 `(a,b,c)` 重排**，得到的 `C` 在数学上就是 `Rx·Ry·Rz` 形式的问题，于是同一套公式通吃。
- 唯一开关是**排列奇偶性**：`xzy / yxz / zyx` 是奇排列，重排会翻转旋转平面的手性，三个角**整体取反**；`xyz / yzx / zxy` 是偶排列，不取反。
- 该技巧对 6 种顺序全部实测通过（含万向锁行）。

## 步骤 4：镜像矩阵（负缩放）补负号
- 左 3x3 的行列式 `< 0` 时，说明矩阵**不是**「旋转 + 全正缩放」能表示的（真正的镜像）。
- Maya 的处理：把负号**记到 Z 轴** —— 先 `r2 = -r2`，照常做完 Gram-Schmidt，最后 `sz = -sz`。等价于"Z 轴翻转"。
- 所以反解结果里只有 `sz` 可能为负，`sx / sy` 恒为正；这在蒙皮/约束里很重要（缩放符号影响法线与绕序）。

# 四、实测数据（Maya 2024 / mayapy，可复现）

## 一致性
| 项目 | 结果 |
|---|---|
| compose vs `composeMatrix` 节点（全参数：T/R/S/Shear，6 种 order，含负缩放） | 最大误差 `2.4e-15` |
| decompose 的 translate / scale / shear | `0` / `0` / `5.6e-17` |
| decompose 的 rotate（节点取主解时） | `2.2e-12` 度 |
| 反解 → 重组 → 回到原矩阵 | `4.4e-14` |
| `MTransformationMatrix`（OpenMaya）正/反解 | `8.9e-16` / `0` |

## 分支差异（重点，别当 bug）
- 欧拉角反解天然有两支解（角值差 180 的翻转），矩阵完全相同。
- 800 例随机（负缩放 + 切变 + 6 order）：**43 例（5.4%）** 角值与节点差**恰好 180.000**；对这 43 例用各自分量重组，矩阵最大差 `1.887e-15` → **两支等价解，不是错误**。
- 2000 例统计：节点取非主解 **97 例（4.8%）**；本文实现 **0/2000**（`asin` 主值恒给 `|中间角| ≤ 90` 的主解）；两边都取主解时角值最大差 `1.8e-11`。
- 节点的另一支并不等于教科书第二解（`rx+180, 180-ry, rz+180`）—— 2000 例里只有 28/97 吻合，说明它是从矩阵元素直接 `atan2` 出来的，分支随元素符号走。
- **节点不做角度归一化**：实测输出过 `(20.59, 254.771, 25.383)` 这种 `>180` 的角。
- 结论：**比较 decompose 结果要比矩阵，不要比角**；非要比角就先判同一支（中间轴角 `|·| ≤ 90` 即主解）。

## 分支稳定性
- 沿轴 `(sin t, 0, cos t)` 扫 `t = 0, 1e-9, 1e-7, 1e-5, 1e-3, 0.1, 0.5, 1.0`：节点与本文实现在每个 `t` 上**完全一致**，中间没有因浮点误差跳支的区间 → 不需要任何 epsilon 特判。

## 性能
- 纯 Python `decompose`：`0.007 ms/次`；`decomposeMatrix` 节点（create + setAttr + getAttr + delete）：`0.051 ms/次` → 约 **7 倍**，且节点路径每节点 4 次 `cmds` 调用，5k+ 节点时是线性放大的瓶颈（反解本身是纯算术，适合批量预计算）。

# 五、坑（都踩过）

1. **别拿带缩放的原始矩阵直接反解欧拉角**：行向量长度不是 1 时 `m02` 会超出 `[-1,1]`，`asin` 要么抛错要么被夹成 ±1，直接产出 `(0, ±90, 0)` 这类垃圾并伴随大量"跳支"。必须先走完 Gram-Schmidt 拿到纯旋转阵。
2. **`cmds.getAttr('xxx.matrix')` 返回 16 个扁平数**（`行*4+列`），不是 4x4；`cmds.setAttr(..., type='matrix')` 同样要 16 个。`MMatrix` 赋值要逐元素 `setElement`；`om.MMatrix()` 空构造是全 0 矩阵而不是单位阵，写 `om.MMatrix(om.MMatrix.kIdentity)`。
3. **`om.MEulerRotation.decompose()` 不能当标准答案**：Maya 2024 API 2.0 里能用，但 200/200 抽样与 `decomposeMatrix` 节点不一致（差最多 180 度，偶尔 1.3~1.5 度）。想复刻节点就自己算。
4. **万向锁归零的是最后一个角**（本例 `rz`），不是 `rx`；按"归零第一个角"的教程写，矩阵虽然等效但数值对不上节点。
5. **切变符号**：`shXY` 落在 `m[1][0]`（下三角），语义是「Y 行借 X 分量」；写成上三角会让 compose 与节点差一个转置，误差肉眼可见（量级 0.1~1.0）。
6. 5k+ 节点的矩阵批量计算**不要**逐节点 `cmds.getAttr`，读 `matrix` 后自己算，或走 `MFnMatrixData`。

# 六、怎么用

```python
# 1) 直接算（不需要 Maya 场景）
from maya_matrix_math import compose_matrix_degrees, decompose_matrix_degrees
m = compose_matrix_degrees(translate=(1, 2, 3), rotate=(15, 25, 35),
                           scale=(2, 2, 1), shear=(0.05, 0.1, 0.15))
d = decompose_matrix_degrees(m, "xyz")     # rotate 已经是"度"
print(d["translate"], d["rotate"], d["scale"], d["shear"])

# 2) 和真节点对照
import maya.cmds as cmds
n = cmds.createNode("decomposeMatrix")
cmds.setAttr(n + ".inputMatrix", *[v for row in m for v in row], type="matrix")
print(cmds.getAttr(n + ".outputTranslate")[0], cmds.getAttr(n + ".outputRotate")[0])
```

- 自检（`mayapy` 下跑；覆盖 6 种 order / 负缩放 / 切变 / 万向锁 / 节点连线往返，全部通过才打印 `PASS`）：
```
mayapy test_maya_matrix_math.py
```

# 总结
- 正向：`M = S·Sh·R·T`，切变是下三角，`R` 按 `rotateOrder` 逐轴左乘。
- 反向：平移照抄 → Gram-Schmidt（行长度 = 缩放，被扣掉的分量 ÷ 缩放 = 切变）→ 用 `m02 = -sin(ry)` 那四项反解欧拉角（万向锁把末角归零）→ 行列式为负就把负号记到 `sz`。
- 6 种 `rotateOrder` 靠"行列按轴序重排 + 奇排列取反"复用一套公式。
- 欧拉角有两支等价解，节点约 5% 概率给非主解，**比矩阵不比角**。
