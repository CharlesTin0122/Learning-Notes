# 3D 数学（绑定/动画向）资源

> 最后核实：2026-11-04。每条链接都实际访问验证过。

## Knowledge

- [视频课程: 线性代数的本质（Essence of Linear Algebra）](https://www.3blue1brown.com/?topic=linear-algebra) —— 3Blue1Brown / Grant Sanderson
  用在哪：第 1-2 周先把"矩阵 = 空间变换"的直觉建起来；看特征向量、行列式、基变换前先过一遍动画，再回教材看公式。

- [交互式在线书: Immersive Linear Algebra](https://immersivemath.com/ila/index.html) —— J. Ström、K. Åström、T. Akenine-Möller
  用在哪：向量、点积、矩阵、行列式、线性映射都能拖着看；"几何意义模糊"时逐章动手，比读定义快。

- [免费在线书: 3D Math Primer for Graphics and Game Development（第 2 版全文）](https://gamemath.com/) —— Fletcher Dunn、Ian Parberry
  用在哪：12 周主教材。第 4-6 章矩阵与齐次坐标、第 8 章朝向表示（欧拉角/矩阵/四元数对比）、第 13 章曲线，绑定里九成的矩阵问题都能在这查。

- [教材官网: Mathematics for 3D Game Programming and Computer Graphics, 3rd ed.](https://www.mathfor3dgameprogramming.com/) —— Eric Lengyel
  用在哪：需要严格推导时翻（4.4 齐次坐标、4.6.3 slerp、11 章曲线）；站上有全书目录与配套 C++ 矩阵/四元数代码，可直接对照 Maya API 的写法。

- [长文: Understanding Quaternions](https://www.3dgep.com/understanding-quaternions/) —— Jeremiah van Oosten / 3D Game Engine Programming
  用在哪：第一次正经学四元数时从前往后读：从复数推到 q·v·q⁻¹，讲清"为什么四个数能表示三维旋转"，再回头理解 Maya 的 rotateQuaternion。

- [交互式文章: Let's remove Quaternions from every 3D Engine](https://marctenbosch.com/quaternions/) —— Marc ten Bosch
  用在哪：乘法表记不住、或被"四元数活在 4D"绕晕时看；用旋量（rotor）从平面旋转重新推一遍，gimbal lock 与插值两节对绑定最有用。

- [交互式可视化: Visualizing quaternions](https://eater.net/quaternions) —— Ben Eater
  用在哪：解释"四元数插值为什么不会翻面"时用它的可拖拽超球演示；讲课时比静态图省很多口舌。

- [技术文章: Homogeneous Coordinates](https://www.songho.ca/math/homogeneous/homogeneous.html) —— Song Ho Ahn
  用在哪：w 分量到底在做什么、为什么平行线能在无穷远相交；把 4x4 矩阵第四列/行的存在感补上。

- [技术文章: OpenGL Transformation](https://www.songho.ca/opengl/gl_transform.html) —— Song Ho Ahn
  用在哪：分不清 row-major / column-major，或要解释"Maya 的矩阵与 OpenGL 互为转置"时对照看；含 4x4 每个元素的几何含义。

- [官方文档: Matrix Transformation Order（MotionBuilder SDK）](https://help.autodesk.com/cloudhelp/2025/ENU/MotionBuilder-SDK/files/MotionBuilder-SDK-Architecture/GUID-E54E8AB7-1768-430C-AF47-67CB5A44FEEE.html) —— Autodesk MotionBuilder SDK 2025
  用在哪：MoBu 里 GlobalTransformationMatrix 是按 GlobalT · GlobalR · GlobalS 单独拼的，和 Maya 不是一个惯例；跨 Maya/MoBu 对位、查旋转顺序时以这页为准。

- [官方文档: transform node（变换矩阵合成顺序）](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-Tech-Docs/Nodes/transform.html) —— Autodesk Maya 2024 技术文档
  用在哪：拆 matrix 时看它给的公式与"matrices are post-multiplied in Maya（p' = p * wm）"；rotateOrder 的 0-5 枚举、rotateAxis、rotatePivot 的确切位置都在这页。

- [官方文档: joint node（jointOrient 与关节矩阵）](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-Tech-Docs/Nodes/joint.html) —— Autodesk Maya 2024 技术文档
  用在哪：诊断 jointOrient / rotateAxis / segmentScaleCompensate 造成的错位；这页给出 matrix = [S]·[RO]·[R]·[JO]·[IS]·[T]，是读关节世界矩阵的唯一权威顺序。

- [官方文档: Orient Joint Options](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-CharacterAnimation/files/GUID-29DF5D0F-1BDE-4464-850C-45769B3CF1CA.htm) —— Autodesk Maya 2024 帮助
  用在哪：建骨架前定 Primary/Secondary Axis 时看；它明说"想让关节绕某轴转，该轴就不能是 Primary Axis"这条最容易踩的约束。

- [论文页: Skinning with Dual Quaternions（I3D 2007）](https://users.cs.utah.edu/~ladislav/kavan07skinning/kavan07skinning.html) —— Ladislav Kavan、Steven Collins、Jiří Žára、Carol O'Sullivan
  用在哪：想彻底搞懂 LBS 的 candy-wrapper 与体积塌陷的根因时读；摘要里也写明了从 LBS 迁到 DQS 需要改多少代码。

- [论文页: Geometric Skinning with Approximate Dual Quaternion Blending（TOG 2008）](https://users.cs.utah.edu/~ladislav/kavan08geometric/kavan08geometric.html) —— Ladislav Kavan 等
  用在哪：真要落地 DQS 时用它——近似混合、GPU 友好，比 2007 那篇更接近引擎里的实现。

- [课程: Skinning: Real-time Shape Deformation（SIGGRAPH 2014）](https://skinning.org/) —— Alec Jacobson、Zhigang Deng、Ladislav Kavan、J. P. Lewis
  用在哪：把 LBS、DQS、球面混合、自动权重放进同一张地图；Part I（Kavan 写的 direct methods 讲义）最适合当蒙皮数学的骨架。

- [官方文档: skinCluster node（蒙皮数学参数）](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-Tech-Docs/Nodes/skinCluster.html) —— Autodesk Maya 2024 技术文档
  用在哪：查 skinningMethod（classical / dual quaternion / blended）、bindPreMatrix、maxInfluences、weightDistribution 的确切语义——candy-wrapper 该不该开 DQS 就看这页。

- [技术文章: Simple Two Joint IK](https://theorangeduck.com/page/simple-two-joint) —— Daniel Holden
  用在哪：手写 2-bone 解析解时照它抄：余弦定理解膝角 → 再旋 hip 把 heel 转到目标；clamp 与稳定弯折轴的处理都给了，比教材公式好落地。

- [官方文档: IK solvers](https://help.autodesk.com/cloudhelp/2024/ENU/Maya-CharacterAnimation/files/GUID-952FC4B3-19A6-4055-B034-3A7D15EC66D6.htm) —— Autodesk Maya 2024 帮助
  用在哪：选 solver 前先看：单链 / 旋转平面 / 2-bone / 弹簧各自适用面，以及"2 骨链别用 single chain"这类会直接导致 flip 的官方结论。

- [官方文档: Control Rig](https://dev.epicgames.com/documentation/en-us/unreal-engine/control-rig-in-unreal-engine) —— Epic Games / Unreal Engine 5 文档
  用在哪：把 IK 与约束的数学落回 UE 时查入口（Solve Directions、Full-Body IK、约束、Space Switching），别只在 Maya 里想问题。

- [在线书: A Primer on Bézier Curves](https://pomax.github.io/bezierinfo/) —— Pomax
  用在哪：调动画曲线/FCurve 手柄时查：de Casteljau、导数与切线、弧长、曲线分割，全是可交互图。

- [在线书章节: Curves in 3D（第 13 章）](https://gamemath.com/book/curves.html) —— Fletcher Dunn、Ian Parberry
  用在哪：需要"lerp → Hermite → Bézier → 样条"一条线的严格定义时读；讲清了 Hermite 切线怎么对应 Maya 的 tangent 类型。

- [官方文档（中文）: "变换"(Transform)属性 / 旋转顺序](https://help.autodesk.com/cloudhelp/2024/CHS/Maya-Basics/files/GUID-5E48C3B8-5861-4C85-8805-20681013F148.htm) —— Autodesk Maya 2024 帮助
  用在哪：向同事/学生解释 rotateOrder 一改姿态就变，直接引这段官方中文原文；顺带确认 translate/rotate 在世界空间、scale 在局部空间。

- [在线书（中文）: 贝塞尔曲线入门](https://pomax.github.io/bezierinfo/zh-CN/index.html) —— Pomax（官方站内中文版）
  用在哪：中文读者先看这版；注意中文进度约 37%，推导细节仍要回英文页对照。

## Wisdom (Communities)

- [Tech-Artists.Org](https://www.tech-artists.org/)
  用在哪：TA 向的公开论坛，Rigging / Coding 分区里能搜到 Maya、UE Control Rig、Python API 的具体坑；提问前先搜历史帖，很多"矩阵错位"问题已有答复。

- [Autodesk Community: Maya Forum](https://forums.autodesk.com/t5/maya-forum/bd-p/maya-forum-en)
  用在哪：怀疑是 Maya 自身行为（不是自己算错）时来这里搜索/提问，官方支持人员会回；适合验证"这到底是 bug 还是我的矩阵理解错了"。

- [Epic Developer Community Forums](https://forums.unrealengine.com/)
  用在哪：Character & Animation 分区讨论 Control Rig、IK、动画蓝图；Maya → UE 的导入/坐标约定问题在这里比在 Maya 论坛更容易问到人。

- [Rigging Dojo](https://www.riggingdojo.com/)
  用在哪：老牌绑定教学站，Free Learning Resources 一页汇总了免费起步路线（含 MotionBuilder、Motion Capture、Maya API），适合当 12 周之外的延伸清单。

- [Mathematics Stack Exchange](https://math.stackexchange.com/)
  用在哪：卡在纯数学定义（四元数共轭、矩阵可逆性、特征值几何意义）时搜；带 [linear-algebra] / [quaternions] 标签，答案有投票与审核。

## Gaps

- Scratchapixel（https://www.scratchapixel.com/）：https 会强制跳 http，web_fetch 两次都失败；只从首页确认了存在（首页列出 4x4 矩阵变换、插值等课程），无法逐页验证内容，故未收录。
- David Eberly / Geometric Tools 四元数文档（https://www.geometrictools.com/Documentation/Quaternions.pdf）：PDF 不受 web_fetch 支持；Documentation/ 目录返回 403，Documentation.html 虽可访问但链接列表未渲染，无法确认具体文档名，故未收录。
- Kavan 论文 PDF 直链（kavan07skinning.pdf、kavan08geometric.pdf）：同样受 PDF 限制，已改用同目录的 HTML 摘要页收录，正文请从该页点进 PDF。
- FABRIK 官方页（https://www.andreasaristidou.com/FABRIK.html）：域名 fetch 失败，无法确认可达；该主题改用 theorangeduck 的 2-bone 解析解补位。
- Ryan Juckett 的 Analytic Two-Bone IK（http://www.ryanjuckett.com/programming/analytic-two-bone-ik-in-2d/）：跨域重定向后 fetch 失败，站点疑似已下线。
- Thomas Jakobsen《Advanced Character Physics》（http://www.teknikus.dk/tj/gdc2001.htm）：该域名现已变成丹麦语内容农场，原文不存在，属"链接会骗人"的典型，明确不收录。
- 3Blue1Brown 官方 B 站号（https://space.bilibili.com/88461692）：B 站返回验证码页，web_fetch 无法确认页面内容；仅能确认 3blue1brown.com 官方页脚列出了该链接，故未写入正文。
- r/TechnicalArtist（https://www.reddit.com/r/TechnicalArtist/）：www、old、about.json 三种入口全部 fetch 失败，无法确认，故未收录。
- UCSD Buss 的 IK 讲义（https://mathweb.ucsd.edu/~sbuss/ResearchWeb/ikmethods/index.html）：fetch 失败。
- Maya 2024 的 SDK 版 "Skinning" 章节页（GUID-0C8CA6E9-...）在 2024/ENU/Maya-SDK 下已 404，只剩旧版本可访问，故改用 skinCluster 节点页。
- 仍缺的高质量可验证内容：CCD、Jacobian / 阻尼最小二乘（DLS）的权威 HTML 讲解；四元数可视化与 DQS 的"面向美术"中文资料；《3D 数学基础》等正规中译本的官方页面（无法验证，未收）。

> 备注：`## Wisdom` 整节是可选项——不加入任何社区也完全能按 Knowledge 走完 12 周；社区只是卡住时加速用的。
