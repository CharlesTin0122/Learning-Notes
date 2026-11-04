# 概述

- 本篇只写 **用 AI 给 Maya 写脚本/插件**的增量经验：形态选型、上下文投喂、幻觉清单、验证闭环、插件工程化、提示词模板。
- 通用方法论（IGVF 循环、提示词基础）见 [Vibe Coding 实践指南](vibe-coding-guide.md)；三平台横向对比与总流程见 [Vibecoding 脚本插件指南](Vibecoding脚本插件指南.md)，本篇不重复。
- 环境事实（**实测 2026-11-04，Maya 2024 GUI 只读探测**）：Maya 2024、`apiVersion` 20240200、Python 3.10.8、PySide2 5.15.2.1、mayapy = `C:\Program Files\Autodesk\Maya2024\bin\mayapy.exe`。
- Maya 没有编译器，AI 的代码「看起来对」就足以把用户场景改坏；本篇重心是**把 AI 的猜测变成事实**，而不是让它写得更快。

# 一、形态选型：先定「它是什么」，再让 AI 动笔

- 同一句需求做成不同形态，验收标准完全不同。先选形态，再写提示词，能省掉一半返工。

| 形态 | 交付物 | AI 适配度 | 必须守的约束 |
|---|---|---|---|
| 一次性脚本 | 脚本编辑器粘贴运行的一段代码 | 高（最甜） | 只在副本场景跑；带 try/except 与日志 |
| shelf 工具 | 一个 `.py` 模块 + 一个 shelf 按钮 | 高 | 按钮只调 `main()`，逻辑全在模块里 |
| 工具库（cmds/pymel） | 可被多个工具 import 的 package | 中 | 目录与 import 关系必须先定死 |
| PySide2 停靠窗口 | `MayaQWidgetDockableMixin` 子类 | 中 | 单例 + 主线程 + undo chunk |
| Python 插件（`loadPlugin` + `MPx*`） | `.py` 插件文件，`cmds.loadPlugin(path)` | 低 | 注册/反注册成对，MTypeId 不能冲突 |
| API 2.0 扩展（自定义节点/变形器） | 插件内 `MPxNode`、`MPxDeformerNode` | 低 | `MDataBlock` 语义、`setClean`、线程 |

- 选型规则：
	- 一次性任务才用一次性脚本；**只要会被用第二次**，直接升级成「模块 + shelf 按钮」。
	- 要密集遍历顶点/权重 → 直接指定 API 2.0，不要让 AI 用 `cmds` 循环。
	- 要常驻 UI → `MayaQWidgetDockableMixin`（本机实测可导入）；跨会话保持布局另有代价，库内记录过改写 workspace JSON 后 Maya 崩溃的坑，见 [PyQt 编写 Maya 插件问题汇总](../../MAYA/mayaUI/PyQt编写Maya插件问题汇总.md)。
	- 要新节点类型 → 先 Python 插件，性能不够再上 C++。

## 选型事实：Maya 2024 没有 `maya.api.OpenMayaMPx`（实测）

- 实测 `import maya.api.OpenMayaMPx` → `ModuleNotFoundError`；`om.MPxNode.__module__` 是 `OpenMaya`，即 **API 2.0 的 MPx\* 类都在 `maya.api.OpenMaya` 里**。
- API 1.0 的 `maya.OpenMayaMPx.MPxNode` 仍然存在（实测），两套并存正是 AI 混写的根源。
- 提示词里必须写明这条，否则 AI 十次有八次会写 `from maya.api import OpenMayaMPx`。

# 二、给 AI 的 Maya 上下文包

## 版本事实（直接粘进对话或规则文件）

```text
环境：Maya 2024（apiVersion 20240200），Python 3.10.8，Windows 11
解释器：mayapy = C:\Program Files\Autodesk\Maya2024\bin\mayapy.exe
UI：PySide2 5.15.2.1 + shiboken2（wrapInstance 第一参数传 int，不要 long()）
可用：maya.cmds / maya.mel / maya.api.OpenMaya[Anim|UI|Render] / maya.OpenMaya（API 1.0）
不可假设：pymel（取决于 sys.path）、maya.api.OpenMayaMPx（2024 不存在）、maya.api.OpenMayaUI.MQtUtil（不存在）
```

## pymel / cmds / API 2.0 的边界

- `cmds`：命令层，等价 MEL，**一次调用一条 undo 记录**。建节点、设属性、跑命令都用它；不要拿它做逐顶点循环。
- `pymel`：`cmds` 的面向对象皮，属性式访问 + 自动补全。写法舒服，但**安装状态不可假设**：实测本机 GUI 的 pymel 来自项目 `scripts\ThirdParty\pymel`，而 mayapy 里不一定有 → 见 [maya.standalone使用指南](../../MAYA/MayaPython/maya.standalone使用指南.md) 的 `No module named 'pymel'`。
- API 2.0：批量读写属性、组件、矩阵、权重必须走这里；语义是「一次拿到整块数据」，不是「每个元素发一次命令」。边界讨论见 [什么是API，何时使用API](../../MAYA/MayaPython/什么是API，何时使用API.md)。
- 混写禁区：API 1.0 的 `MObject` 不能传给 API 2.0 的函数；两套 `MSelectionList` 同名不同型。AI 最爱把 2.0 的 `om.MSelectionList` 和 1.0 的 `om1.MObject` 拼在一起。

## 为什么「密集操作」必须要求 API 2.0（有实测数字）

- `cmds` 每次调用都要经命令解析 + undo 记录 + 依赖图求值，逐顶点循环就是 O(n) 次命令开销。
- 只读实测（用户工程文件，59 个 skinCluster 里的第一个）：`MFnSkinCluster.getWeights(shape, components)` **一次返回 4,460,800 个权重值**（6970 顶点 × 640 influence）。同样的数据用 `cmds.skinPercent` 逐顶点做，就是 6970 次命令。
- 一次写入也走 API：`setWeights(shape, components, influences, weights, normalize=True, returnOldWeights=False)`；复杂批量堆叠用 `MDGModifier` + `doIt()`/`undoIt()`，见 [MDGModifier](../../MAYA/Maya%20Python%20API/Maya%20Python%20API%202.0/基础知识/10.0-MDGModifier.md)。

## 投喂清单

- 目标函数的 `__doc__`（C 扩展的 docstring 就是权威签名，实测可读）。
- MEL `help "命令名"` 的完整 flag 表（有原文，AI 就编不出来）。
- 库内对应笔记路径 + 其中「实测坑」段落（本库的密度是最大资产）。
- 一条能跑通的最小正确示例（10 行以内）。
- 禁止项：不 new/open/save、不动选择集、不删节点、不在 batch 下建 UI。

# 三、AI 在 Maya 里的高频幻觉（每条附验证方法）

| AI 的写法 | 实测事实（Maya 2024） | 一行验证 |
|---|---|---|
| `from maya.api import OpenMayaMPx` | 模块不存在，MPx 类在 `maya.api.OpenMaya` | `find_spec('maya.api.OpenMayaMPx')` |
| `cmds.skinCluster(maxInfluences=4)` | flag 名是 `-mi -maximumInfluences` | `mel.eval('help "skinCluster"')` |
| `cmds.file(rename=p, force=True)` | `-rename` 必须单独用，否则 `RuntimeError` | 见 standalone 笔记实测 |
| `influenceObjects()` 返回 `MObjectArray` | 实测 docstring：`-> MDagPathArray` | 读 `__doc__` 或 `type()` |
| `MFnSkinCluster.numInfluenceObjects()` | 该方法不存在（实测 `AttributeError`） | `hasattr` 探一下 |
| `from maya.api.OpenMayaUI import MQtUtil` | API 2.0 里没有 MQtUtil | `hasattr`，改从 `maya.OpenMayaUI` 取 |
| `cmds.about(ui=True)` 判 GUI | `Invalid flag 'ui'` | 用 `cmds.about(batch=True)` |
| batch 下 `cmds.window()` | 静默无效果、不报错 | standalone 笔记实测 |

- 结论：**每个幻觉都有一行验证**。把右列当上下文喂给 AI，比反复叮嘱「不要编」有用得多。
- 本库旧笔记也可能是幻觉源：`13.0-MFnSkinCluster` 是早期 AI 生成稿，把 `influenceObjects()` 记成 `MObjectArray`、还列了不存在的 `numInfluenceObjects()`。**引用库内笔记时也要先核签名**，见 [MFnSkinCluster](../../MAYA/Maya%20Python%20API/Maya%20Python%20API%202.0/基础知识/13.0-MFnSkinCluster.md)。

# 四、验证闭环：三层，加 Maya 特有的四把尺子

## L1 静态层

- `python -m py_compile`：拦 py2/py3 混写、缩进、f-string 误用。
- `ruff`：未定义名字、未使用变量、裸 `except`。
- 别把 `mypy`/`pyright` 当门槛：实测 `cmds.skinCluster` 这类包装函数 `__annotations__` 为空，maya 模块也没有类型存根，噪声大于收益。

## L2 无头层：mayapy + pytest

- 用 Maya 自带解释器，不要用系统 Python —— C 扩展只有这一份。`initialize()` 整个 session 只调一次。

```python
# conftest.py —— 整个 pytest 会话只初始化一次 Maya
import pytest
import maya.standalone


@pytest.fixture(scope="session", autouse=True)
def maya_session():
    """初始化 Maya 运行时；会话结束时归还许可。"""
    maya.standalone.initialize(name="python")
    yield
    maya.standalone.uninitialize()
```

- 环境隔离（源头见 [maya.standalone使用指南](../../MAYA/MayaPython/maya.standalone使用指南.md)）：
	- `userSetup.py` 一定会被执行 → 个人环境的 MCP、回调会污染批处理，必要时用隔离变量绕开。
	- `MAYA_PLUG_IN_PATH` 与 GUI 不一致 → 加载插件用绝对路径。
	- 中文不要塞进 `-c` 内联代码（`UnicodeEncodeError: surrogates not allowed`），写成 `.py` 跑。
	- `initialize()`/`uninitialize()` 重复调用**不报错**（实测），别靠它兜底，自己用单例标志管状态。
- 这一层只验纯逻辑：命名规则、层级计算、数据转换。UI、视口、modelPanel 一律验不了。

## L3 实机层：MCP 只读核验

- 前提：用户可能正开着**改过的**工作文件（本次探测时 `cmds.file(q=True, modified=True)` 就是 `True`）。
- 铁律（写进规则文件，让 AI 复述一遍再动手）：
	- 禁 `cmds.file(new/open/save/rename)`。
	- 禁建/删/改节点、禁 `cmds.undo()`、禁改选择集与偏好。
	- 只允许 `q=True` 查询、`import`/`getattr` 探测、`cmds.about`、`cmds.help`。
- 四把尺子（全部只读，可复用）：
	1. **`dir()`/`hasattr`**：确认模块里有没有这个名字，`maya.api.OpenMayaMPx` 一测就现形。
	2. **读 `__doc__`**：C 扩展 docstring 就是签名，`getWeights(shape, components) -> (MDoubleArray, int)` 这种信息 AI 记不住。
	3. **MEL `help "命令"`**：拿完整 flag 表且不执行命令。`cmds.help` 只给概述，flag 表得走 `mel.eval`。
	4. **`importlib.util.find_spec`**：探测包是否在 `sys.path` 上且**不执行包代码**，是最省副作用的「装没装」检查。

```python
"""只读核验骨架：不改场景，只把 AI 的猜测变成事实。"""
import importlib
import importlib.util

import maya.mel as mel


def verify(spec: dict) -> dict:
    """按 {模块: [名字...]} 逐条核验存在性，返回 {模块: {名字: bool}}。"""
    return {
        name: {attr: hasattr(importlib.import_module(name), attr) for attr in attrs}
        for name, attrs in spec.items()
    }


def probe_flags(command: str) -> str:
    """拿 MEL 命令的完整 flag 表，不执行命令本身。"""
    return mel.eval('help "{}"'.format(command))


def probe_signature(obj) -> str:
    """C 扩展对象的真实签名就在 __doc__ 第一行。"""
    return (obj.__doc__ or "").splitlines()[0]


def is_installed(package: str) -> bool:
    """只查 sys.path，不 import、不触发包初始化。"""
    return importlib.util.find_spec(package) is not None
```

## 本次只读核验记录（2026-11-04，Maya 2024 GUI）

- 环境：`cmds.about(version=True)` → `'2024'`；`sys.version` → `3.10.8`；`cmds.about(apiVersion=True)` → `20240200`；`cmds.about(batch=True)` → `False`；`cmds.undoInfo(q=True, state=True)` → `True`。
- 模块：`maya.api.OpenMayaMPx` → `ModuleNotFoundError`；`MPxNode` 在 `maya.api.OpenMaya`；`MQtUtil` 不在 `maya.api.OpenMayaUI`，在 API 1.0 的 `maya.OpenMayaUI`；`MayaQWidgetDockableMixin` 可导入；`shiboken2.wrapInstance(size_t, PyType)` 可用。
- flag：`help "polySphere"` 有 `-r/-radius`、`-sx/-subdivisionsX` 等；`help "skinCluster"` 是 `-mi -maximumInfluences`（不是 `-maxInfluences`），`-nw -normalizeWeights` 是 **Int 不是 bool**；`cmds.about(ui=True)` → `Invalid flag 'ui'`。
- 签名：`influenceObjects() -> MDagPathArray`（实测 `type` 为 `MDagPathArray`，本场景 640 个 influence）；`getPathAtIndex(plugIndex) -> MDagPath`；`getWeights` 一次返回 `MDoubleArray`（长度 4,460,800）。
- pymel：`find_spec('pymel')` 命中 `...\X12RigAnimTools\scripts\ThirdParty\pymel` —— GUI 能用，但来源是项目目录，不能推广成「装了 Maya 就有 pymel」。

# 五、插件工程化

## 目录结构（先定结构，AI 才不会编）

```text
X12RigAnimTools/
	scripts/
		ThirdParty/          # pymel 等第三方，只读
		rig_tools/           # 自己的 package，必须 __init__.py
			__init__.py
			path_utils.py    # 纯逻辑，可在 mayapy 里跑 pytest
			weights.py
			ui/
				__init__.py
				skin_panel.py  # PySide2，只在 GUI 入口 import
		userSetup.py         # 只做挂载入口，不写业务
	plug-ins/python/
		myNode.py            # loadPlugin 的 Python 插件
	icons/
```

- 分层硬规则：**纯逻辑模块只 import `maya.cmds`/`maya.api`，绝不 import PySide2**；UI 单独一层。否则 pytest 和 batch 直接崩。

## 部署：`.mod` 优先，`userSetup.py` 只做挂载

- `.mod` 本质是一组环境变量（`MAYA_PLUG_IN_PATH`、`MAYA_SCRIPT_PATH`、`PYTHONPATH`、`XBMLANGPATH`），可热插拔、可版本管理，见 [Maya 的插件加载原理](../../MAYA/MayaPython/Maya的插件加载原理.md)。
- `userSetup.py` 只注册菜单/shelf/回调；UI 构建必须 `maya.utils.executeDeferred`（执行时主窗口还没建完），batch 下用 `cmds.about(batch=True)` 跳过。时序见 [3.0-maya 启动流程](../../MAYA/Maya%20Pipeline%20Essentials/3.0-maya启动流程.md)。

## shelf 部署

- 按钮的 `command` 只调入口函数，不内联逻辑：

```python
import maya.cmds as cmds

cmds.shelfButton(
    annotation="打开蒙皮权重工具",
    image1="commandButton.png",
    command="import rig_tools.ui.skin_panel as m; m.show()",
)
```

- 好处：改逻辑不用重做按钮；按钮里塞多行代码是热重载的死敌。

## 热重载：顺序错了等于没 reload

- `from x import y` 是**拷贝引用**：只 reload 父模块不会更新已 import 过 `y` 的子模块。依赖方向必须「先深后浅」。

```python
import importlib
import sys


def reload_tree(package_name: str) -> list:
    """按模块层级从深到浅 reload，返回被 reload 的模块名列表。"""
    names = [n for n in sys.modules
             if n == package_name or n.startswith(package_name + ".")]
    for name in sorted(names, key=lambda n: n.count("."), reverse=True):
        importlib.reload(sys.modules[name])
    return names
```

- Qt 侧：旧窗口要 `close()` + `deleteLater()` 并清 Python 引用，否则新旧两个实例同时响应信号；单例做法见 [0.6-窗口单例化](../../MAYA/mayaUI/Pyside%20For%20Maya/0.6-窗口单例化.md)。
- Python 插件（`loadPlugin`）**不友好于 reload**：`MPx*` 注册在 Maya 里，重载前必须 `unloadPlugin`，且旧实例还在场景中。开发期「改完重启 Maya」比硬 reload 稳。

## 日志与错误

- Python 侧统一 `logging`（带工具名前缀）；UI 侧额外 `MGlobal.displayError/Warning`，因为 Qt 槽函数里的异常只进 Script Editor，用户看不到（详见 [PyQt 编写 Maya 插件问题汇总](../../MAYA/mayaUI/PyQt编写Maya插件问题汇总.md)）。
- `sys.tracebacklimit = 0` 只留一行错误，但**调试期不要加**。
- 需要断点时用 debugpy 附到 Maya，步骤见 [Debugging in Maya with debugpy and VSCode](../../MAYA/MayaPython/Debugging%20in%20Maya%20with%20debugpy%20and%20VSCode.md)。

## undo 语义：AI 最容易交付「能跑但撤不回」的工具

- 一个按钮里 N 条命令 = N 次 undo，用户要按 N 次才回到原点。必须包 chunk，且异常路径也要关：

```python
from contextlib import contextmanager


@contextmanager
def undo_chunk(name: str = "rig tool"):
    """把多条命令合成一次 undo；finally 保证 chunk 一定关闭。"""
    import maya.cmds as cmds

    cmds.undoInfo(openChunk=True, chunkName=name)
    try:
        yield
    finally:
        cmds.undoInfo(closeChunk=True)
```

- API 修改（`setWeights` 等）**不进 Maya 的 undo 栈**：要么用 `MDGModifier.doIt()/undoIt()`，要么抄 cymel 的 `docmd(redo, undo)` 模式把 API 修改包成可撤销命令，见 [cymel 使用指南](../../MAYA/MayaPython/cymel使用指南.md) 第 8.1 节。
- 提示词里写死：「所有写操作必须有且只有一次 undo；用 try/finally 保证 `closeChunk` 一定执行」。

# 六、Maya 专属提示词模板

## P1 环境事实 + 探测前置（每条需求开头都贴）

```text
环境：Maya 2024（apiVersion 20240200）/ Python 3.10.8 / PySide2 5.15.2.1。
硬约束：
1) 不得假设 pymel 存在；需要 pymel 时先 find_spec 探测，探测不到就用 cmds 或 OpenMaya。
2) API 2.0 的 MPx* 类在 maya.api.OpenMaya 里，不存在 maya.api.OpenMayaMPx。
3) 每个 cmds flag 必须对照 MEL help 表确认；不确定就标「待核验」并附探测代码。
4) 超过 ~1000 个顶点/元素的操作禁止 cmds 循环，用 API 2.0 整块读写。
```

## P2 生成 shelf 工具骨架

```text
在 Maya 2024 下写一个 shelf 工具：
- 目录 rig_tools/（package，带 __init__.py），入口 rig_tools/tools/<tool>.py 的 main()
- 逻辑层只 import maya.cmds / maya.api；UI 层才 import PySide2
- 所有写操作包一次 undo chunk（try/finally 关闭）
- 失败时 logging.exception + MGlobal.displayError，单对象失败不中断整体
- 先给能跑的骨架（空实现 + 日志 + 一条可用命令），我确认后再补业务
```

## P3 审查 AI 自己写的 API 用法

```text
逐条审查下面这段代码在 Maya 2024 / Python 3.10 下是否成立：
1) 列出所有可能不存在的模块、类、方法、cmds flag；
2) 每条给出只读探测代码（hasattr / __doc__ / mel.eval('help') / find_spec）；
3) 指出 API 1.0 与 API 2.0 混用的位置；
4) 指出在 mayapy(batch) 下会静默失效的部分；
5) 先给结论表，不要直接改代码。
<粘贴代码>
```

## P4 pytest + standalone

```text
为这个模块写 pytest：
- conftest.py 用 session 级 autouse fixture 初始化 maya.standalone，整个会话只初始化一次；
- 只测纯逻辑（命名、层级、矩阵、数据转换），不碰 UI 与视口；
- 断言信息要能区分「命名错 / 层级错 / 数据类型错」；
- 给出用本机 mayapy 的完整调用命令，不要用系统 python。
```

# 七、错误示范 → 正确示范

## 错误示范（AI 典型产出，五处会炸）

```python
import maya.api.OpenMayaMPx as ommpx          # ① 2024 无此模块
import maya.cmds as cmds


def fix_skin(mesh: str, joints: list) -> None:
    sc = cmds.skinCluster(mesh, joints, maxInfluences=4)    # ② flag 名错
    for vtx in cmds.ls(mesh + ".vtx[*]", fl=True):          # ③ 逐顶点 cmds，O(n) 次命令
        cmds.skinPercent(sc[0], vtx, transformValue=[(joints[0], 1.0)])
    cmds.file(rename=mesh + "_ok.mb", force=True)           # ④ -rename 不能和其它 flag 并用
    cmds.window(title="done")                               # ⑤ batch 下静默无效
```

- ① `ModuleNotFoundError`；② `Invalid flag`；③ 性能塌陷；④ `The -rename flag must be used by itself`；⑤ 不报错但什么也没发生。
- 共同点：**五处都能通过「看起来对」的代码评审**，只有跑起来才知道。

## 正确示范（同一需求）

```python
import maya.api.OpenMaya as om
import maya.api.OpenMayaAnim as oma
import maya.cmds as cmds


def _skin_fn(skin: str) -> tuple:
    """取 (MFnSkinCluster, 几何体的 MDagPath)。"""
    sel = om.MSelectionList()
    sel.add(skin)
    fn = oma.MFnSkinCluster(sel.getDependNode(0))
    return fn, fn.getPathAtIndex(0)      # 实测返回 MDagPath


def fix_skin(mesh: str, joints: list, max_influences: int = 4) -> None:
    """绑定并整块归一权重，一次 undo 可撤销，batch 下同样可用。"""
    cmds.undoInfo(openChunk=True)
    try:
        skin = cmds.skinCluster(
            mesh, joints,
            maximumInfluences=max_influences,   # 实测 flag 名（短名 -mi）
        )[0]
        cmds.setAttr(skin + ".maxInfluences", max_influences)   # 属性名不是 flag 名
        fn, shape = _skin_fn(skin)
        weight_count = len(fn.influenceObjects())      # 实测：MDagPathArray
        weights, _ = fn.getWeights(shape, om.MObject())  # 一次拿全量，不逐顶点
        fn.setWeights(shape, om.MObject(), list(range(weight_count)), weights, True)
    finally:
        cmds.undoInfo(closeChunk=True)      # 异常也要收口，否则后续操作被并进 chunk
```

- 两版的差别不在「写法优雅」，而在**每一条都对着实测事实**：模块归属、flag 名、属性名、数据通道、undo 边界。
- 若确实要写文件，拆成两步：`cmds.file(rename=path)` 单独一步，`cmds.file(save=True, force=True, type="mayaAscii")` 另一步（`-rename` 不能带别的 flag）。

# 八、坑与反模式清单

| 坑 | 表现 | 对策 |
|---|---|---|
| 拿属性名当 flag 名 | `Invalid flag 'maxInfluences'` | 先 `help "命令"`，属性用 `setAttr` |
| 逐顶点 `cmds` 循环 | 几千顶点就卡死 | API 2.0 整块读写 |
| chunk 没在 finally 里关 | 后续所有操作被并进同一个 undo | 用 `contextmanager` |
| API 修改不进 undo 栈 | Ctrl+Z 撤不掉权重 | `MDGModifier` 或 `docmd` |

- 反模式一句话：**「这次应该没问题」= 还没验证**。Maya 里唯一算数的证据是「在副本场景里跑通 + 状态 diff 一致」。

# 九、交付前检查清单

- [ ] 规则文件写明 Maya 2024 / Python 3.10.8 / 禁写操作 / mayapy 路径
- [ ] 用到的每个可疑模块、类、flag 都在真机里探测过（`hasattr`/`__doc__`/`help`/`find_spec`）
- [ ] API 2.0 与 API 1.0 没有被混写
- [ ] 密集操作走 API 2.0，没有 `cmds` 逐顶点循环
- [ ] 所有写操作有且只有一次 undo，`closeChunk` 在 finally 里
- [ ] 在副本场景验证过，且记录了操作前后的状态 diff
- [ ] pytest 能跑（mayapy + session fixture），覆盖命名/层级/异常路径
- [ ] 异常与日志可读，失败能定位到具体对象
- [ ] 交付说明写清「怎么验证的」，而不是只写「已完成」

# 相关笔记

- [Vibecoding 脚本插件指南](Vibecoding脚本插件指南.md)：系列总览与三平台差异总表
- [Vibe Coding 实践指南](vibe-coding-guide.md)：通用方法论与提示词基础
- [maya.standalone使用指南](../../MAYA/MayaPython/maya.standalone使用指南.md)：mayapy 无头验证的一手实测记录
- [cymel使用指南](../../MAYA/MayaPython/cymel使用指南.md)：`docmd` 让 API 修改可 undo
- [Maya 的插件加载原理](../../MAYA/MayaPython/Maya的插件加载原理.md)：`.mod` 与环境变量部署
- [3.0-maya 启动流程](../../MAYA/Maya%20Pipeline%20Essentials/3.0-maya启动流程.md)：userSetup 时机与 UI 延迟构建
- [PyQt 编写 Maya 插件问题汇总](../../MAYA/mayaUI/PyQt编写Maya插件问题汇总.md)：停靠窗口、undo chunk、错误显示
- [MDGModifier](../../MAYA/Maya%20Python%20API/Maya%20Python%20API%202.0/基础知识/10.0-MDGModifier.md)：批量 DG 操作与 undo
