# 本篇定位
- 通用方法论见 [vibe-coding-guide.md](vibe-coding-guide.md)，本篇只讲 UE 侧特有难点：反射生成的 `unreal` 模块幻觉密集、Python/C++/蓝图边界分明、编辑器与运行时上下文不能混、批量资产操作又慢又不可逆。
- 前提认知：`unreal` 由 `UFUNCTION`/`UPROPERTY` 反射生成，不是手写 SDK；类名与参数类型被引擎定义死，AI 靠猜必错——这是后面所有规范的根源。
- 说明：本篇依据 Epic 官方 Python API 文档、库内笔记与工程判断；**本机无 UE MCP 连接、未启动编辑器**，标注"依据官方文档/库内笔记"处为静态核对，非实机验证。

# 第一步：先选对容器
- AI 写 UE 脚本失败，常常不是代码错，而是形态选错：拿 Python 去干必须 C++ 的活，或为一次性任务去建插件。

| 形态 | 什么时候用 | 主要限制 |
|---|---|---|
| Python 编辑器脚本（PythonScriptPlugin） | 一次性批处理、跨资产扫描改写、导出报告、验证脚本 | 只在编辑器进程内；打包后无 Python；不能新增 UCLASS |
| Editor Utility Widget/Blueprint | 要交给美术点按钮、要参数面板与即时反馈 | 复杂数据处理笨重，常需 Execute Python Command 桥接 |
| Commandlet | 无人值守、CI 前置检查、夜间批处理 | 无完整编辑器上下文；成败靠返回码表达 |
| C++ 编辑器插件（Type=Editor） | 要新增类型、自定义资产编辑器、引擎内部 API、性能硬指标 | 编译与升级成本；但**给 Python 暴露只需一个 `UFUNCTION(BlueprintCallable)`** |
| 运行时 Gameplay（C++/蓝图） | 玩家能看到的行为、动画状态机、Gameplay 能力 | 与编辑器工具是两个世界，Editor 专用类不可用 |
| 动画侧脚本化（Control Rig / IK Retargeter / AnimData） | 批量重定向、批量改帧率、骨骼轨迹改写 | Python 覆盖不全，重活常落 C++（见 [UE5调整动画资产帧率](../../Unreal/U++案例/UE5调整动画资产帧率.md)） |

- 一句话判据：改已有资产属性跑一遍 → **Python**；要别人反复用 → **Editor Utility**；要被机器调用 → **Commandlet**；要新类型/引擎内部/极速 → **C++ 插件**；玩家运行时要用 → **绝不用编辑器脚本**。
- 最省事组合：**C++ 插件提供能力，Python 负责编排，Editor Utility 负责人机界面**，各管一段。

# 第二步：喂给 AI 的上下文
- AI 对 UE 的默认知识是跨版本、跨插件混杂的，不喂上下文就是赌运气。每次会话至少给齐下面几项。

## 版本与目标进程
- 给出版本号（本库涉及 UE5.8 与 5.x）、是否写 C++、PythonScriptPlugin / EditorScriptingUtilities / Blutility 是否启用。
- 明确目标进程：编辑器内 / Commandlet / 打包运行时，**三者可用 API 集合不同**。
- 让脚本自己打印环境，别让 AI 猜：
```python
import sys, unreal
print(sys.version)                                  # 内置 Python 版本，实测为准
print(unreal.SystemLibrary.get_engine_version())
print(unreal.Paths.project_content_dir())
```

## 类与命名
- 三件套分工（用法样例见 [02-UnrealPython方法使用](../../Unreal/Unreal%20Python/02-UnrealPython方法使用.md)）：`unreal.EditorAssetLibrary` 管资产业务，`unreal.AssetRegistry` / `AssetRegistryHelpers` 只查元数据不快加载，`unreal.SystemLibrary` 等属函数库。
- 命名铁律：C++/蓝图是 PascalCase，Python 一律 **snake_case**。把这条钉死，否则 AI 会把蓝图节点名 `GetSelectedAssets` 当 Python 函数写。
- 子系统门面优先用 `unreal.get_editor_subsystem(unreal.EditorActorSubsystem)`；旧的 `unreal.EditorLevelLibrary` 在 UE5 已弃用。

## 资产路径四种写法
| 形态 | 示例 |
|---|---|
| Reference / Text Path | `StaticMesh'/Game/A/B.B'` |
| Full Name | `StaticMesh /Game/A/B.B` |
| Path Name | `/Game/A/B.B` |
| Package Name | `/Game/A/B` |

- AI 最常把 Package Name 当 Path Name 用；`load_asset` / `save_asset` 吃路径字符串，想用对象就走 `*_loaded_asset` 版本。
- `/Game/` 是虚拟路径，`Content/` 才是磁盘路径，别把 `D:\...\Content\...` 塞进 `unreal` 调用。

## Editor 与 Runtime 边界
- 类名带 `Editor` 的（`EditorAssetLibrary`、`EditorActorSubsystem`）只在编辑器可用，进 runtime 轻则空函数重则编译不过。
- 反向也危险：`GameplayStatics` 在编辑器脚本里能跑，但它操作的是运行中的世界，对批量改资产无意义。
- Python 只存在于编辑器进程，"用 Python 给游戏加功能"这条路不存在，需求阶段就要堵死。

## 最强一招：让它读 stub
- 开开发者模式后 `Intermediate/PythonStub/unreal.py` 就是完整 API 定义（见 [01 - UnrealPython入门](../../Unreal/Unreal%20Python/01%20-%20UnrealPython入门.md)）。让它对照 stub 写，或把 `dir(unreal.EditorAssetLibrary)` 输出贴给它，能消掉大半幻觉。

# AI 幻觉清单
- `save_asset` 传对象：官方签名是 `save_asset(asset_to_save: str, only_if_is_dirty=True)`，吃路径；传对象要用 `save_loaded_asset`。
- `get_assets_by_class` 传字符串：UE5 起参数是 `TopLevelAssetPath`，不是 `"/Script/Engine.AnimSequence"`。
- 编造方法：`EditorAssetLibrary.save_all`、`get_asset_by_name` 之类名字合理但不存在的 API。
- 旧版本残留：`EditorLevelLibrary`、`EditorLoadingAndSavingUtils` 与 UE4 写法混用。
- Python 2 旧例：`print` 语句、`unicode()`、`iteritems()`；UE5 内置 Python 3，直接抄会 `SyntaxError`。
- 插件类幻觉：写 `unreal.MetaHumanComponent` 这类未启用/不存在的类。**类不存在只报 `AttributeError`，AI 不会自觉发现**。
- 事务幻觉：以为包了 `ScopedEditorTransaction` 就等于落盘；它只维护 undo 缓冲，save 是另一件事。
- 图表幻觉：Python **不能改蓝图图表节点与连线**，只能读写默认值、CDO 属性、组件层级。"用 Python 重连蓝图"必然翻车。
- 枚举幻觉：`unreal.AssetRegistryDependencyOptions()` 需显式传参，AI 常无参构造再赋值。

# 验证闭环三个台阶
## 台阶一：编辑器内即时验证
- Output Log 筛 `LogPython`；别只用 `print`，用带级别的接口：`unreal.log` / `unreal.log_warning` / `unreal.log_error`。
- 日志落在 `Saved/Logs/<ProjectName>.log`，Commandlet 也写这里，事后可 grep。
- 脚本结尾必须打印汇总（处理 N / 跳过 M / 失败 K），失败时非零退出（`sys.exit(1)`），否则 CI 永远绿。

## 台阶二：DryRun 与事务
- 所有写盘脚本默认 `DRY_RUN = True`，只打印计划、计数与前 5 条样例，确认后才落盘。
- 编辑器改动包事务，名字要能进 Undo 历史；`ScopedEditorTransaction` 有 `__enter__` / `__exit__` / `cancel()`（[官方文档](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/ScopedEditorTransaction)）：
```python
import unreal

def rename_prefix(paths, old, new, dry_run=True):
    """批量替换资产名前缀；dry_run 时不落盘。"""
    plan = []
    for path in paths:
        name = path.rsplit("/", 1)[-1].split(".")[0]
        if name.startswith(old):
            plan.append((path, path.rsplit("/", 1)[0] + "/" + new + name[len(old):]))

    unreal.log("plan=%d sample=%s" % (len(plan), plan[:3]))
    if dry_run or not plan:
        return

    with unreal.ScopedEditorTransaction("batch rename") as trans:
        try:
            for src, dst in plan:
                if not unreal.EditorAssetLibrary.rename_asset(src, dst):
                    unreal.log_error("rename failed: %s" % src)
        except Exception:
            trans.cancel()   # 出错整体回滚
            raise
```
- 台阶递进：单资产 → 单目录（`recursive=False`）→ 全库。**不要一上来就全库**。

## 台阶三：UE5.8 内置 MCP
- 开着 UnrealMCP 就能让 AI 直接调编辑器并读回结果，是最短的验证闭环（流程见 [UnrealMCP](../../Unreal/UnrealMCP.md)）：
	- 插件面板开 UnrealMCP，可同时开 Terminal 与 EditorToolSet（后者把终端接到 AI Agent）。
	- 编辑器偏好设置里让 MCP 常驻。
	- 控制台执行 `ModelContextProtocol.GenerateClientConfig ClaudeCode`（或 `All`），再 `ModelContextProtocol.StartServer`。
	- 配置生成在项目根目录；在 Windows 终端启动 ClaudeCode 后 `/mcp` 查状态。
- 库内笔记的实测结论：UE 自带终端输入中文会乱码，建议在普通 Windows 终端里跑。
- 纪律：MCP 只是把"跑一次看结果"变快，**不改变"必须先 DryRun"**——它让错误也变快了。

# 性能与安全边界
- 官方对 `EditorAssetLibrary` 的原文警告：*"All operations can be slow. The editor should not be in play in editor mode."* 原样转述给 AI：**批处理前退出 PIE**。
- 一次遍历反复使用：`list_assets` / `get_assets_by_path` 只调一次；禁止在循环里再查 registry 或 `does_asset_exist`。
- AssetRegistry 只读元数据、不加载资产，优先用它筛选；官方自己标了 `get_all_assets` "可能很慢，能用 filter 就用 filter"。
- 保存策略：路径 → `save_asset`（会先 load）；对象 → `save_loaded_asset`；批量 → **`save_loaded_assets`**。绝不"改一个存一个"，package 反复冲刷会把几十秒的活拖成半小时。
- 长任务用 `unreal.ScopedSlowTask` 报进度、支持取消。
- 分批控内存：几千资产同时 load 会吃满内存，每 200 个一批并释放引用。
- 不可逆操作单独审：`delete_asset` / `delete_directory` 是**强制删除**，官方明确它不检查引用、会关掉资产编辑器、**可能清空 undo 缓冲**；`consolidate_assets` 会真删源资产。必须先打印完整清单、人工确认、工程已提交。
- 生产纪律：AI 生成的脚本**先在空项目或副本工程跑通**再到生产，跑前提交版本库。UE 侧风险比普通代码更高——资产是二进制、diff 不可读、回滚只能靠版本库。

# 与 Maya / MoBu 的分工与数据契约
- 职责切法：**DCC 端负责"资产正确"，UE 端负责"进引擎后仍然正确"**。
	- Maya：骨骼/命名/控制器、bindpose 唯一化、单位帧率、FBX 导出选项、顶点色与 UV 等权重图输入。
	- MoBu：动捕与表演数据的清理烘焙，输出干净 FBX 动画。
	- UE：导入配置（骨架匹配、LOD、材质槽）、导入后校验、批量打标签与重导、动画数据层处理。
- 契约要写成脚本里的常量，别写在提示词里让 AI 每次猜：
	- 命名：严格匹配目标 Skeleton，不做大小写变体；UE 侧统一前缀 `SKM_` / `SK_` / `Anim_` / `ABP_`。
	- 路径：`/Game/Characters/<CharName>/{Mesh,Anim,Rig}`。
	- 帧率：DCC 导出即目标帧率，UE 不再二次采样；确要改帧率属 `IAnimationDataController` 层，见库内 [UE5调整动画资产帧率](../../Unreal/U++案例/UE5调整动画资产帧率.md) 的 C++ 范式。
	- bindpose 只有一个，导入后"动作错位"先查这里，见 [FBX资产导入注意事项](../../Unreal/项目规范/0.0-Unreal引擎FBX资产导入注意事项.md)。
- 跨端最大坑：AI 会把 `import pymel` 和 `import unreal` 塞进同一脚本。两个进程不共享解释器，流程必须是"Maya/MoBu 导出 → 统一目录 → UE 导入校验 → 回读报告"。
- 重定向、Control Rig 这类工作先读 [UE5动画重定向](../../Unreal/项目规范/UE5动画重定向.md)、[1.00-Control Rig](../../Unreal/Control%20Rig/1.00-Control%20Rig.md)，把"人做的判断"和"脚本能批的机械动作"分开再交给 AI。
- 动画语义（距离匹配、同步组、惯性化）属 AI 必须理解的上下文，不是它能替你决定：先让它读 [1.0-惯性化（inertialization）节点](../../Unreal/Lyra/基础知识/1.0-惯性化（inertialization）节点.md)、[1.0-骨架、模型、动画、姿势](../../Unreal/深入浅出高级运动系统/1.0-骨架、模型、动画、姿势.md) 再动脚本。

# 提示词模板
- 模板一 · 写批处理器：
```text
环境：UE5.8 编辑器内 Python，PythonScriptPlugin 已启用，非 CI。
任务：写批量处理 SkeletalMesh 的函数。硬约束：
1) 输入是资产路径列表，不要自己扫全库；
2) 默认 dry_run=True，只打印计划、计数、前 5 条样例；
3) 单资产失败不中断整体，记录失败清单；
4) 写操作包进 unreal.ScopedEditorTransaction，出错 cancel；
5) 保存用 save_loaded_assets 批量调用，禁止循环内逐个 save；
6) 结尾打印 summary 并返回失败路径列表；
7) 只用 unreal 里真实存在的 API，不确定的先问我，不要凭记忆写。
```
- 模板二 · 审查 API：贴代码，要求逐行把每个 `unreal.*` 调用标注为「文档确认存在（给签名）/ 不确定 / 确定不存在（给正确写法）」，重点查路径形态、传对象还是字符串、是否误用 Editor 类、是否循环内重复查询。
- 模板三 · 生成 C++ 编辑器模块：要求 .uplugin 的 Type 为 Editor、LoadingPhase 用 `PostEngineInit`；函数加 `UFUNCTION(BlueprintCallable)` 以便 Python 直接调；不假设我现有工程结构，缺信息就问。
```cpp
// Source/AssetValidator/AssetValidator.Build.cs 关键行
PublicDependencyModuleNames.AddRange(new[] {
    "Core", "CoreUObject", "Engine", "UnrealEd", "EditorScriptingUtilities", "Blutility"
});
```
- 模板四 · 蓝图迁脚本：先只做依赖盘点（涉及资产、要改属性、需要的编辑器 API、哪些 Python 做不到），我确认后再实现属性批处理部分，保留 UI 流程兜底。**不要尝试用 Python 生成或重连蓝图节点。**

# 错误示范 → 正确示范
- 场景：批量给目录下 SkeletalMesh 设置 LODGroup 并保存。错误示范（AI 最常给的样子，看着完全合理）：
```python
import unreal
lib = unreal.EditorAssetLibrary()
for path in lib.list_assets("/Game/Characters"):
    mesh = lib.load_asset(path)
    mesh.set_editor_property("lod_group", "Character")
    lib.save_asset(path)          # 每改一个就存一次
```
- 问题：`save_asset` 逐个刷盘，几百资产就卡死；`set_editor_property` 一抛异常整批中断；没筛类型，Skeleton/贴图也被 load；没有 dry run 与回滚。
- 正确示范：
```python
import unreal

def set_lod_group(asset_dir, lod_group, dry_run=True):
    """为目录下 SkeletalMesh 设置 LODGroup，返回失败路径列表。"""
    reg = unreal.AssetRegistryHelpers.get_asset_registry()
    data = reg.get_assets_by_path(unreal.Name(asset_dir), recursive=True) or []
    targets = [d.get_asset() for d in data
               if str(d.asset_class_path.asset_name) == "SkeletalMesh"]

    unreal.log("hit=%d dry_run=%s" % (len(targets), dry_run))
    if dry_run or not targets:
        return []

    failed = []
    with unreal.ScopedEditorTransaction("set LODGroup") as trans:
        try:
            for mesh in targets:
                try:
                    mesh.set_editor_property("lod_group", lod_group)
                except Exception as exc:          # 单个失败不拖垮整批
                    failed.append("%s: %s" % (mesh.get_path_name(), exc))
        except Exception:
            trans.cancel()
            raise
        unreal.EditorAssetLibrary.save_loaded_assets(targets)   # 一次批量落盘

    unreal.log("done ok=%d fail=%d" % (len(targets) - len(failed), len(failed)))
    return failed
```
- 差异点：一次遍历按类型筛选、异常隔离、批量保存、事务包裹、dry run、失败清单——这就是"能跑"与"能上生产"的距离。

# 坑清单
- 在 PIE 里跑批处理：官方明确不建议，先停止 PIE。
- 用 Content 磁盘路径调 `unreal`：一律用 `/Game/` 虚拟路径。
- `list_assets` 的 `recursive` 默认 `True`：以为只处理当前层，结果扫了整棵树。
- 资产名与包名混用：`/Game/A/B.B` 与 `/Game/A/B` 不是一回事，重命名会因多出 `.B` 失败。
- `delete_*` 会关掉别人正在编辑的资产窗口并可能清 undo 缓冲：跑前提醒协作者保存。
- Commandlet 里 `EditorAssetLibrary` 行为不同，要命令行先试。
- 只加 try-except 不加日志：只知道失败，不知失败在哪。
- 长任务不带 `ScopedSlowTask`：编辑器假死，用户以为崩了直接强杀。

# 交付 checklist
- [ ] 形态选型明确（Python / EUW / Commandlet / C++ / runtime），没有混用。
- [ ] 提示词给了 UE 版本、目标进程、已启用插件。
- [ ] 每个 `unreal.*` API 都对照过 stub 或官方文档，无"我记得有"的方法。
- [ ] 输入边界明确：来自选中集或显式路径列表，不隐式扫全库。
- [ ] 默认 `dry_run=True`，且 dry run 输出过清单与计数。
- [ ] 写操作在 `ScopedEditorTransaction` 内，异常时 `cancel()`。
- [ ] 保存走批量接口，循环内无 `save`。
- [ ] 单资产失败不影响整批，结尾有 summary 与失败列表。
- [ ] 不可逆操作（删除/合并/重命名）已人工复核清单，工程已提交。
- [ ] 先在副本或空项目跑通，再到生产工程。
- [ ] 结论区分了"文档确认"与"未实机验证"，没把推断写成实测。

# 相关笔记
- 系列：[Vibecoding脚本插件指南.md](Vibecoding脚本插件指南.md)、[Vibecoding脚本插件指南-Maya.md](Vibecoding脚本插件指南-Maya.md)、[Vibecoding脚本插件指南-MotionBuilder.md](Vibecoding脚本插件指南-MotionBuilder.md)。
- [vibe-coding-guide.md](vibe-coding-guide.md) —— 通用方法论与反模式。
- [UnrealMCP](../../Unreal/UnrealMCP.md) —— UE5.8 内置 MCP 开启流程。
- [02-UnrealPython方法使用](../../Unreal/Unreal%20Python/02-UnrealPython方法使用.md)、[01 - UnrealPython入门](../../Unreal/Unreal%20Python/01%20-%20UnrealPython入门.md) —— 常用类清单与 stub。
- [0.0-Unreal引擎FBX资产导入注意事项](../../Unreal/项目规范/0.0-Unreal引擎FBX资产导入注意事项.md)。
- [UE5调整动画资产帧率](../../Unreal/U++案例/UE5调整动画资产帧率.md)。
- [UE5动画重定向](../../Unreal/项目规范/UE5动画重定向.md)、[1.00-Control Rig](../../Unreal/Control%20Rig/1.00-Control%20Rig.md)。
- [5.4-MoBu-MetaHuman面部驱动实战-OpenRigLogic](../../Unreal/MetaHuman/5.4-MoBu-MetaHuman面部驱动实战-OpenRigLogic.md)。
- [MOC-Unreal](../../Unreal/MOC-Unreal.md)。
- 官方 API：[EditorAssetLibrary](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/EditorAssetLibrary)、[AssetRegistry](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/AssetRegistry)、[ScopedEditorTransaction](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/ScopedEditorTransaction)。
