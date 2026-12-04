# 概述

- 本篇讲的是**用 AI 编程（vibecoding）为 Maya / MotionBuilder / Unreal Engine 写脚本与插件**的方法：怎么组织上下文、怎么验证、怎么把 AI 的产出控制在"可交付"而不是"能动"。
- 读者：技术美术、绑定管线 TA、需要给 DCC 写小工具的动画/绑定从业者。
- 通用方法论（心态、IGVF 循环、提示词基础技巧）见前置阅读 [Vibe Coding 实践指南](vibe-coding-guide.md)；本篇只写 DCC 场景的**增量部分**，不重复通用内容。
- 平台细节分三篇，互相独立，可按需横向跳转：[Maya 篇](Vibecoding脚本插件指南-Maya.md)、[MotionBuilder 篇](Vibecoding脚本插件指南-MotionBuilder.md)、[Unreal 篇](Vibecoding脚本插件指南-Unreal.md)。

# 为什么 DCC 脚本是 Vibecoding 的甜区，也是最容易翻车的地方

- 甜区：脚本短、目标明确、复用价值高、失败可重来，属于"AI 生成 + 人审"最划算的区间。
- 翻车点：DCC 没有编译器，AI 写的代码**看起来对**，一跑就把用户场景改坏。危险不是"报错"，是"不报错但改错了"。

| 维度 | 通用开发（Web / 后端） | DCC 脚本 / 插件 |
|---|---|---|
| 反馈来源 | 编译器、单测、浏览器 | 运行中的 DCC 进程，无静态检查 |
| 错误代价 | 报错、页面异常 | 场景被改坏、文件被覆盖、DCC 崩溃丢未保存数据 |
| API 语料 | 海量 | `pymel` / `pyfbsdk` / `unreal` 语料稀疏，版本分裂严重 |
| 可回滚性 | 回滚代码即可 | 代码回滚了，场景/资产状态已经变了 |
| 主线程模型 | 通常不敏感 | 全部 UI 与场景操作挤在主线程，耗时任务必卡死 |

- 结论：流程重心要从"让 AI 写得快"移到"**让验证前置、让危险操作隔离**"。

# 核心工作流：六步闭环

## 步骤 1：写意图卡
- 一段话交代五件事：**目标、输入、输出、失败处理、怎么验证**。
- 缺"怎么验证"是最常见的失手点 —— AI 会自己编一个验收标准。

## 步骤 2：投喂上下文包
- 版本事实（DCC 版本、Python 版本）+ 目标 API 的官方文档片段 + 一条最小正确示例 + 已知坑。
- 不要写"用 Maya Python 写个控制器工具"，要写"在 Maya 2024 / Python 3.10 / pymel 下，输入骨骼名列表，输出……"。

## 步骤 3：要最小可运行骨架
- 先只处理**一个**对象、**一种**命名、**一条**分支。
- 骨架阶段允许不完整，但不允许不能跑。

## 步骤 4：先只读，再写入
- 第一版先做查询类操作（`ls` / `dir()` / 计数），确认能正确识别场景结构。
- 确认后再放开写入；写入前先备份场景或用临时副本。

## 步骤 5：小步迭代
- 一次只改一个维度（命名、层级、错误处理、性能），每步都跑。
- 报错全文原样回贴，不要转述成"报错了"。

## 步骤 6：固化回归
- 把验证过的行为写成 pytest 或自检脚本，卡在 `py_compile` + 关键断言上。
- 这次没写测试，下次 AI 改同一个函数时就没有安全网。

# 上下文工程：把 API 真相喂给 AI

## 四类上下文源
- **版本事实**：写进规则文件，让它成为每轮对话的默认前提（详见下表）。
- **官方文档片段**：把目标函数的签名、参数、返回值贴进对话，比让它"回忆"可靠一个数量级。
- **本地探测结果**：用 `dir()` / `getattr()` / `help()` 把"AI 猜的 API"变成"我确认过的 API"。
- **库内实测笔记**：本知识库里已有大量踩坑记录，直接作为上下文投喂比通用回答准确。

## 规则文件（`AGENTS.md` / `CLAUDE.md`）必须写什么
- 目标 DCC 与版本、Python 版本（例：Maya 2024 / Python 3.10；MoBu 2019 / Python 2.7）。
- 禁止项：不新建/不打开/不保存用户场景、不删节点、不碰 `.mb` 存档、不在 batch 下调 UI。
- 命名与结构：模块入口、`snake_case`、日志前缀、异常处理约定。
- 验证命令：mayapy 的完整路径、pytest 命令、MCP 调用方式（写清楚，AI 才不会瞎猜）。
- 交互约定："先给计划再写代码""不确定的 API 先探测再使用"。

## 让 AI 自己探测 API（可复用）

```python
"""只读探测：把 AI 猜的 API 变成事实，不触碰场景。"""
from __future__ import print_function


def probe_api(module, names):
    """检查 module 是否暴露 names 里的属性，返回缺失清单。"""
    missing = []
    for name in names:
        if hasattr(module, name):
            print("[OK]   %s.%s" % (module.__name__, name))
        else:
            print("[MISS] %s.%s" % (module.__name__, name))
            missing.append(name)
    return missing


# 在 Maya 里：
# from maya import cmds
# missing = probe_api(cmds, ["polySphere", "listRelatives", "file", "FK"])
```

- 把这段（或它的 py2 版本）写进规则文件，AI 会先自查再用，幻觉 API 的命中率会明显下降。
- 探测脚本本身也是验收工具：AI 说"用了 `cmds.FK()`"，跑一下就知道有没有这个命令。

# 验证闭环：三层金字塔

## L1 静态层
- `python -m py_compile <file>`：最快的语法/缩进检查，能挡住大部分 py2/py3 混写。
- `ruff`：抓未使用变量、未定义名字、裸 `except`，比读代码快。
- 注意：DCC 模块没有类型存根时，`mypy` / `pyright` 噪声极大，别把类型检查当通过标准。

## L2 无头层（Maya 专属）
- 用 Maya 自带解释器跑 pytest，不打开 GUI：`C:\Program Files\Autodesk\Maya2024\bin\mayapy.exe`。
- `maya.standalone.initialize()` 整个 session 只调一次，放在 `conftest.py` 的 session fixture 里。
- 这一层能验证**纯逻辑**（命名规则、层级计算、数据转换），验证不了 UI 和视口行为。

## L3 实机层
- Maya / MoBu 走 MCP 桥在真实进程里执行；UE 走编辑器 Python 控制台或 Output Log。
- 实机验证的铁律：**先只读，再写入；先副本，再正式**。
- 实机这一层是唯一能证明"在用户的真实场景里能用"的层，不能省。

## "AI 说修好了" ≠ 修好了：判据表

| AI 的说法             | 你必须看到的证据                         |
| ------------------ | -------------------------------- |
| "已修复"              | 原始复现步骤跑通，且场景状态与预期一致              |
| "这个 API 存在"        | `getattr` / `dir()` 探测命中，或官方文档原文 |
| "应该没问题"            | 在副本场景 / 空工程里跑通，而不是在你正在做的文件里      |
| "加了 try-except 兜底" | 异常分支被真的触发过一次，并看到预期日志             |
| "性能没问题"            | 在目标数据量级上实测过，不是小样本外推              |

# 三平台差异总表

| 维度        | Maya                       | MotionBuilder            | Unreal Engine                    |
| --------- | -------------------------- | ------------------------ | -------------------------------- |
| 解释器       | mayapy 或 Maya 内建           | MoBu 内建                  | 编辑器内嵌 Python（PythonScriptPlugin） |
| Python 版本 | 2024 为 3.10；2025+ 为 3.11   | 2019 为 2.7；新版需按安装核实      | UE5 系列，5.4+ 为 3.11               |
| UI 框架     | PySide2 / PySide6          | PySide2                  | Slate / Editor Utility Widget    |
| 无头验证      | `maya.standalone` + pytest | 无，只能实机                   | Commandlet / 编辑器脚本               |
| 热重载       | `reload` 顺序敏感              | 重开面板/重启                  | 重开编辑器或控制台重跑                      |
| 主线程       | 单线程                        | 单线程（`OnUIIdle`）          | GameThread / Editor Thread       |
| AI 高频坑    | `cmds` 参数幻觉、pymel 与 API 混用 | Python 2 语法、pyfbsdk 文档稀缺 | `unreal` 函数幻觉、Editor/Runtime 边界  |
| 崩溃代价      | 丢场景修改                      | 丢场景修改                    | 丢未保存资产                           |

# 可复用提示词模板

## T1 生成工具函数

```text
在 <DCC 版本> / Python <版本> 下写一个函数：
- 目标：<一句话>
- 输入：<类型与含义>
- 输出：<返回值或产生的场景结构>
- 约束：不新建/不删除无关节点；单个对象失败不中断整体；带类型注解、docstring、日志
- 先用 dir()/help() 确认你要用的 API 在本版本存在，再写代码
- 给出可最小验证的调用示例
```

## T2 API 用法审查

```text
下面这段代码是我从 AI 那里拿到的，请以 <DCC 版本> 官方 API 为准逐条审查：
1) 列出所有可能不存在的模块/函数/参数；
2) 指出与 <DCC> 当前 API 风格不一致的地方；
3) 给出可在当前进程里运行的只读探测代码，把每一条"可能不存在"变成事实。
```

## T3 生成 pytest

```text
为这个模块写 pytest，要求：
- conftest.py 用 session 级 fixture 初始化 maya.standalone，整个会话只初始化一次；
- 只测纯逻辑，不依赖 UI 和视口；
- 每个用例给出输入/期望输出；
- 断言失败信息要能直接看出是命名、层级还是数据类型错了。
```

## T4 批量处理脚本

```text
写一个批处理脚本，要求：
- 逐个文件处理，单个失败不中断整体，末尾汇总失败清单；
- 每个文件处理前先记录关键状态，处理后再记录，便于 diff；
- 遇到已有输出文件时默认跳过并记录，不静默覆盖；
- 支持 --dry-run，先打印将要做的操作，不实际写入。
```

## T5 PySide 面板

```text
写一个 PySide2 面板：
- 不做耗时操作在主线程；耗时任务放 QThread，通过 signal 更新进度；
- 关闭窗口要能安全中断后台任务；
- 面板可重复打开不产生重复实例；
- 先给可运行的骨架（空窗口 + 按钮 + 进度条），我确认后再接业务逻辑。
```

## T6 报错排查

```text
这是完整报错与最小复现代码：
<粘贴 traceback 全文>
<粘贴最小复现片段>
请先判断是环境问题（版本/路径/许可）、API 误用，还是逻辑错误；给出区分三者的探测命令，再给修复方案。不要直接改代码。
```

# 反模式清单（DCC 特化）

| 反模式 | 在 DCC 里的具体表现 | 正确做法 |
|---|---|---|
| 一句话生成整套工具 | 一次吐 500 行，无法定位哪一步错了 | 拆到单函数、单对象、单分支 |
| 相信"已修复" | 报错消失但层级/命名错了 | 用状态 diff 验收，不看口头结论 |
| 在用户工作场景试写 | 直接在你正在绑定的文件里跑 | 副本场景 / 空场景先跑 |
| 混用 API 层级 | pymel、cmds、OpenMaya 随机拼接 | 明确分工，边界写进规则文件 |
| 忽略 undo 语义 | 操作无法撤销或撤销一半 | 用 `undoInfo` chunk 或上下文管理器包裹 |
| batch 里调 UI | mayapy 下静默失败或崩溃 | 用 `cmds.about(batch=True)` 分支 |
| 把 py3 代码丢进老 MoBu | f-string / `print()` / 类型注解直接语法错误 | 先确认版本，再要求 py2.7 兼容写法 |
| 忽略用户脚本污染 | 批处理被 `userSetup.py` 影响、场景被写入额外节点 | 批处理环境与个人设置隔离 |
| 让 AI 猜 API | 不存在的函数名看起来很合理 | 先 `dir()` 探测再使用 |

# 交付前检查清单

- [ ] 规则文件里已写明 DCC 版本、Python 版本、禁止项、验证命令
- [ ] 代码里用到的每个可疑 API 都在真机探测过
- [ ] 最小骨架先跑通，而不是一次性交付完整工具
- [ ] 危险操作在副本场景验证过，且有备份
- [ ] 有 pytest 或自检脚本，覆盖命名、层级、异常路径
- [ ] 异常处理与日志可读，失败能定位到具体对象
- [ ] 已理解 AI 写的每一段关键逻辑，能独立改
- [ ] 提交信息写清"做了什么、怎么验证的"

# 系列导航与相关笔记

- [Maya 篇：脚本与插件](Vibecoding脚本插件指南-Maya.md)：pymel / API 2.0 边界、standalone pytest、插件工程化
- [MotionBuilder 篇：pyfbsdk 与 Python 2.7 防御](Vibecoding脚本插件指南-MotionBuilder.md)：API 稀缺场景下的验证策略
- [Unreal 篇：Python / C++ / 蓝图分工](Vibecoding脚本插件指南-Unreal.md)：编辑器工具与批量资产操作
- [Vibe Coding 实践指南](vibe-coding-guide.md)：通用方法论（心态、IGVF 循环、提示词基础）
- [vibecoding的缺点](vibecoding的缺点.md)：什么时候不该用 vibecoding
- [ClaudeCode](ClaudeCode.md) / [opencode](opencode.md)：AI 编程工具本身的使用方法
- [maya.standalone使用指南](../../MAYA/MayaPython/maya.standalone使用指南.md)：无头验证的一手实测记录
- [1.04-MoBuMCP远程Python执行桥编写指南](../../MotionBuilder/编程/1.04-MoBuMCP远程Python执行桥编写指南.md)：MoBu 实机验证链路
- [UnrealMCP](../../Unreal/UnrealMCP.md)：UE 编辑器内的 AI 调用通道
