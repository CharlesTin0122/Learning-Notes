# 教学笔记（工作记录，非课程内容）

## 用户偏好

- **语言**：中文讲解；技术术语保留英文原文，首次出现给中英对照，之后统一用 `reference/glossary.html` 里的叫法。
- **学习方式**：明确选择"交互式可视化 + 代码实现 + 真实 rig 案例 + 手动推导"四者结合。不要只讲不练，也不要只练不讲。
- **强度**：每周 6–10 小时。单课控制在 20–30 分钟可完成，避免一次性塞太多（工作记忆有限）。
- **工作区位置**：用户选择放在 vault 内 `Teaching/3D-Math/`，而不是仓库根目录（避免污染 850+ 笔记的知识库根目录）。这是一次**对 teach 技能默认路径的有意偏离**——所有路径都以此目录为根。
- 用户是 Maya 绑定 TA，**任何抽象概念都要尽快落到 Maya 里**（矩阵 → worldMatrix，四元数 → quaternion 通道，IK → ikHandle）。

## 教学约定（自己遵守）

- 每课只教一个"能立刻用的动作"，课末必须有一个 tangible win。
- 每课的三段结构固定：**问题 → 知识 → 动手**。知识部分只讲支撑这次动手所需的最少内容。
- 每课末尾必须有：主源（一个）、求助于 agent 的提示、上一课/参考文档的链接。
- 小测选项字数尽量相等，正确答案位置轮换；答错不揭晓、鼓励重试（retrieval practice）。
- 概念讲完后不要立刻给结论，先让用户在模拟器/代码里"撞一下"，再收口。
- 间隔复习：每 3 周安排一次只做检索练习的短课（不看笔记，先回忆）。

## 环境事实

- Vault 根目录：`D:\Learning-Notes`（大型 Obsidian 知识库，约 850+ 篇笔记）。
- 已有数学笔记：`Notes/math/`（15 篇，见 learning-records/0001）。
- 知识库约定：Markdown 相对链接、附件放同级 `attachments/`、不用 wiki 链接。本课程用 HTML，不受这些约束，但在 `.md` 文件里引用笔记时仍按此规范。
- `Notes/math/MOC-math.md` 标注"自动生成"，**不要手工编辑它**。
- 每次改动后需创建 Git commit（知识库根目录 AGENTS.md 要求）。

## 已核实的事实（避免以后教错）

Maya 2024 侧全部用 `mayapy + maya.standalone` 实测过，不是凭记忆：

- `cmds.getAttr("obj.worldMatrix")` 返回**扁平 16 个 float**（不是 `[(...)]`），行主序，平移在索引 12–14。网上 `[0]` 的写法会崩。
- `xform -q -ws -m` 与 `worldMatrix` 的 16 个数顺序一致。
- `rotateOrder = XYZ` 的旋转矩阵（**行向量写法**）= `Rx · Ry · Rz`，不是 `Rz · Ry · Rx`。
- 关节 3×3 = `S · R · Jo` —— **jointOrient 在 rotate 的外层**。曾误写成"jointOrient 先于 rotate 生效"，已纠正。
- `MPoint * MMatrix` 会应用平移；`MVector * MMatrix` 不会。
- `rotateY = 90` + `translate = (3,4,5)` 的矩阵前三行为 `(0,0,-1)`、`(0,1,0)`、`(1,0,0)`。

跨引擎侧（**本机未装 UE/Unity，无法实测，据源码与文档**）：

- UE 的 `FMatrix` 在 C++ 侧是**行向量**（`v * M`，平移在 `M[3][0..2]`），与 Maya 同侧；列向量的是 Unity `Matrix4x4`、OpenGL / GLSL、GLM。
- Maya → UE 真正的坑不是转置，而是 **Y-up 右手系 → Z-up 左手系** 的轴系与手性转换。

## 待办 / 想法

- [ ] 三个交互组件（`matrix-lab.js` / `homogeneous-lab.js` / `transform-order-lab.js`）各自重复实现了画布网格、箭头、多边形、标签绘制。抽成 `assets/canvas-kit.js`，否则第四个 lab 会继续抄。
- [ ] 若用户完成 0001，下一课：齐次坐标与 4×4 的第四列/行（把 w 讲透）。
- [ ] 需要一个 3D 版的 `matrix-lab`（绕某轴旋转、显示三个基向量），W2 前写。
- [ ] W7 前准备一个可复用的"rig 事故"素材库（翻面、抖、塌），用于真实案例课。
- [ ] 考虑给每课加一个"给同事讲 3 分钟"的出口作业，逼输出。
