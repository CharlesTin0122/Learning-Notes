# Mission: 3D 数学（服务于绑定 / 动画 Tech Art）

## Why

让绑定和动画里那些"看起来像玄学"的问题——控制器一转就翻面、IK 在某处突然抖、权重一刷网格就塌、动画导出到 UE 后姿态偏了半度——变成能用数学定位、能用代码验证、能一句话讲清成因的问题。目标不是"学过线代"，而是**在真实 rig 上不再靠试错**。

## Success looks like

按重要性排序。前 3 条是这门课的"毕业线"。

1. **读得懂矩阵**：拿到 Maya 里任意 object / joint 的世界矩阵，能逐行说出它的 X/Y/Z 轴朝向、缩放、平移，能判断它是否正交、是否有负缩放、行列式意味着什么，并知道为什么 Maya 的平移在第四行、而 Unity 在第四列（UE 的 `FMatrix` 其实也是行向量，别记反）。
2. **写得出求解器**：能从零用 Python 写出 2 骨骼 IK 的解析解（余弦定理 + 极点向量），在真实 rig 上跑通并与 Maya 自带 IK 结果对比误差。
3. **说得清四元数**：能解释 slide/翻转类 bug——双覆盖（q 与 −q）、最短弧、slerp 与 nlerp 的差别、gimbal lock 的成因，并能用代码复现一个"插值转错方向"的案例再修好它。
4. 能讲清线性混合蒙皮的矩阵链（world · inverseBind），说清 candy-wrapper 效应的成因与 DQS 为什么能缓解。
5. 能在 3 分钟内给同事讲清楚"为什么 Maya 的矩阵平移在第四行"，并当场用一段 Python 演示。

## Constraints

- **时间**：12 周，每周 6–10 小时，总计约 80–120 小时。每周至少 1 次新课 + 1 次间隔复习。
- **现有基础**：向量 / 矩阵 / 欧拉旋转 / 四元数都"看过"（`Notes/math/` 有 15 篇笔记），但几何意义模糊、不能独立用来解决问题。详见 [learning-records/0001](learning-records/0001-prior-knowledge-is-exposure-not-retention.md)。
- **偏好**（用户明确选择）：交互式可视化 + 动手代码 + 真实 rig 案例 + 手动推导，四者结合；不要纯讲解型长文。
- **工具**：Maya 2024 + mayapy、MotionBuilder、Python 3 / NumPy。代码以 Python 为主，必要时 C++（OpenMaya）。
- **产物形式**：每课一个独立 HTML 课（`lessons/`），可打印；累积的速查文档放 `reference/`。
- **语言**：中文讲解，技术术语保留英文并在 `reference/glossary.html` 中统一。
- **验证习惯**：涉及 Maya 的代码先在 mayapy 里跑通，再在真实场景验证（遵循知识库根目录 AGENTS.md）。

## Out of scope

现在**不追**，避免稀释时间：

- 渲染光照 / BRDF / 着色器数学（PBR、IBL、软阴影）
- 微积分与微分方程的体系化补课（只在需要时点到，例如 IK 的 Jacobian）
- 完整光栅化管线、GPU 架构、后处理
- 竞赛级证明、抽象代数 / 完整群论
- 程序化生成、噪声、SDF 等几何算法（若三个月后仍有余力，另开一个 workspace）

## 三个月弧线

细节见 [reference/roadmap.html](reference/roadmap.html)。四段：

1. **W1–W3 能读会算**：矩阵可读化、齐次坐标、变换顺序、矩阵分解
2. **W4–W6 转得对**：旋转三种表示、rotateOrder 与 gimbal lock、四元数 I/II
3. **W7–W9 解得出**：2 骨骼 IK 解析解、Jacobian/CCD、蒙皮矩阵链与 LBS
4. **W10–W12 做得成**：DQS 与变形器、插值曲线、综合项目 + 复习
