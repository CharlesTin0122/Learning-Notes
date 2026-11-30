# 概述

- 用途：与 **Pixel Light Effects**（3D/4D 扫描 + MetaHuman 定制）视频会议的现场追问卡，中英对照，可直接照念。
- 相关背景：[MHB1-身体修正姿势参考](../Unreal/MetaHuman/MHB1-身体修正姿势参考.md)、[7.0-RigLogic驱动Blendshape修形-机制验证与Maya落地](../Unreal/MetaHuman/7.0-RigLogic驱动Blendshape修形-机制验证与Maya落地.md)
- 我方目标：判断对方是「**能交付**」还是「**能解释**」，并为 POC 划定范围。
- 核心判断依据：对方回复确认了 **DNA 路线**（"written into the DNA … outputs morph weights … no extra script"），但**回避了「怎么把通道写进 DNA」** —— 而这正是 Epic 官方工具链缺失的一环。

# 一、开场 30 秒（先定调）

- 先给约束，让他们自己判断能不能接：
	- 角色量级：hero ___ 个 / 主要 NPC ___ 个 / 群众 ___ 个
	- 目标平台：___；UE 版本：___；上线时间：___
- 一句话宣示技术水位（能把对话拉到同级）：
	- 中文：我们在 DNA 层做过核查，MHB.1 身体是 215 个 RBF 姿势、72 个 solver、**0 个 blendshape 通道**。
	- English: "We've been through the MHB.1 body DNA at the data level — 215 RBF poses, 72 solvers, and zero blend shape channels in the shipped rig."

# 二、五个必问（按优先级）

| # | 中文问法 | English | 为什么问 | 期待听到 |
| --- | --- | --- | --- | --- |
| 1 | 能否把你们改过的 `body.dna` 发我们？我们自己查通道数和输入索引。 | Could you send us the actual body.dna you modified? We'd like to inspect the channel count and input indices ourselves. | 一票验证，比任何录屏都硬 | 爽快答应；推脱只给视频 = 存疑 |
| 2 | 你们用什么把通道写进 DNA？Epic 的 dnacalib 没有新增通道的 API。 | What tool do you use to write the channels into the DNA? As far as we know dnacalib doesn't expose an add-channel API. | 分辨自研能力 vs 复述文档 | 说出具体手段：自研 writer / Epic 内部工具 / 手改二进制 |
| 3 | 0.041 ms 是单 solver、单角色，还是整个身体？含不含 morph target 的 GPU 开销？ | Is that 0.041 ms per solver, per character, or the whole body pass? Does it include the GPU cost of applying the morph targets? | 决定能不能上屏 20 个 NPC | 能拆开逐项讲 = 真测过 |
| 4 | 通道和 target 在 LOD1–3 存在吗？远景会不会丢掉修形？ | Do the channels and targets exist on LOD1 through LOD3, or only LOD0? What happens at distance? | 超写实游戏远中近都要看 | 有 LOD 方案，或明说只做 LOD0 |
| 5 | 我们从 MetaHuman Creator 重新导出角色，你们加的东西还在吗？ | If we re-export a character from MetaHuman Creator later, do your added channels survive the round trip? | 决定长期可维护性 | 有明确工作流；含糊则追问 |

# 三、分支追问（听他怎么答，再往下切）

## 若他说「我们有自研 writer」

- 写的是哪一层？behavior / geometry 都要动吗？
- 写完后怎么校验？会不会破坏 DNA 版本兼容（2.5 / 2.6 …）？
- 能不能给我们一份改前 / 改后的 DNA 做 diff？

## 若他说「用 Epic 的工具就行」

- 直接点出事实：`dnacalib2 3.1.5` 只有 `SetBlendShapeTargetDeltas` / `Rename` / `Remove` / `Prune` / `Clear`，**没有 Add**；MetaHuman for Maya 的 pose editor 导出器也只导 `geometry` / `RBF` / `swing-twist`。
- English: "dnacalib only has set / rename / remove for blend shape targets — there's no add. And the Maya pose editor exports only geometry, RBF and swing-twist. So we'd like to know which part of the pipeline actually creates the channel."
- 然后观察他是否改口，还是坚持 —— 这直接反映他是否真的做过。

## 若他说「这个问题不重要 / 我们保证能用」

- 把话题拉回可验证项：**只认可交付物**。"Let's make it concrete: send us the DNA, we'll verify in five minutes."

# 四、性能专问（0.041 ms 的口径）

| 要确认的 | English | 记录 |
| --- | --- | --- |
| 口径：单 solver / 单角色 / 全身 | Per solver, per character, or whole-body? | ___ |
| 是否含 morph target 的 GPU 开销 | Does it include GPU morph application? | ___ |
| 测试机器与档位 | What hardware and which quality tier? | ___ |
| 同屏 10 / 20 个角色时的实测 | What's the number with 10 or 20 characters on screen? | ___ |
| 可优化手段 | What would the reduction involve — fewer poses, LOD-gated solvers, or GPU work? | ___ |

- 若他答不出「不含 morph 开销」，说明这个数字只是 RigLogic 求值本身，**不能代表最终渲染成本**。

# 五、现场必须拿到的东西

- [ ] 一份**改过的 `body.dna`**（我们回来自己验：通道数、input indices、LOD 覆盖）
- [ ] UE 工程里跑起来的**录屏**：摆 `clavicle_l` 到 30°，看 morph target 从 0 → 1
- [ ] 一个**已上线游戏项目**的对接人（可联系）
- [ ] 他们工具链的**一页说明**（谁写 DNA、怎么校验、怎么回滚）

# 六、我方要给出的约束（别忘了说）

- 角色分档数量与交付节奏
- 目标平台（PC / 主机 / 移动端）、UE 版本
- 是否会用 MetaHuman Creator 回流（决定他们怎么处理 MHC 校验）
- 我方现有管线：Maya 2024 + MHB.1 + 自有 RBF 驱动（MoBu / Maya 两侧已有实现）
- 数据合规：演员 likeness 授权与生物特征数据存储（这条必须提，见下）

# 七、商务与合规（时间够就问）

- **IP 归属**：DNA 修改、雕塑数据、皱纹贴图、扫描原始数据归谁？工具是否 escrow？
- **演员 likeness 授权**：合同里谁承担肖像权？我们的演员合同与他们的扫描协议怎么对齐？
- **生物特征数据合规**：4D 人脸扫描在中/加两地属敏感个人信息，存储、保留期、跨境传输怎么处理？
- **版本升级**：Epic 升 MHB / UE 大版本后，定制怎么迁移，费用谁承担？
- **POC 范围**：先做 1 个 hero 角色全流程，达标再谈框架合同 —— 他们接受吗？

# 八、会后 24 小时动作

- [ ] 收到 DNA 后跑三项检查：`getBlendShapeChannelCount()`、`getBlendShapeChannelInputIndices()` 是否含目标姿势索引、LOD1–3 是否有 target
- [ ] 在 UE 里验证 morph target 命名与驱动
- [ ] 用他们的性能数字对照我方同屏角色预算，形成结论
- [ ] 记录本次会议结论到本笔记「会议记录」小节

# 九、我们手里的验证锚点

| 事实（已实测） | 用途 |
| --- | --- |
| MHB.1 body DNA：342 关节 / 4 LOD / 215 个 RBF 姿势 / 72 solver / **0 个 blendshape 通道** | 他们若说「身体本来就有修正通道」，是错的 |
| 参考文档里 46 个控制索引与真实 `body.dna` **100% 吻合**（含右侧镜像） | 说明文档是照真数据写的，技术底子不虚 |
| `dnacalib2 3.1.5` 无 Add 命令；pose editor 导出器无 blendshape 项 | 他们若含糊说「用 Epic 工具就能加」，要追问到底 |
| 头部 DNA 有 782 个通道，其中 18 个读 RBF 槽位 | 证明「RBF 权重驱动 blendshape」在正式数据里确有先例 |

# 会议记录

- 时间：2026-12-01 中午（视频会议）
- 参会：
- 待填：对方对 5 个必问的回答
