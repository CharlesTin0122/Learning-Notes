# 概述

- 本篇是《Vibecoding 脚本插件指南》的 MotionBuilder 分篇，只写 MoBu 的**增量部分**：通用方法论见 [Vibe Coding 实践指南](vibe-coding-guide.md) 与系列[总览](Vibecoding脚本插件指南.md)。
- 读者：要给 MoBu 写批处理、Retarget、动捕清理、面板工具的绑定 / 管线 TA。
- 本机事实（实测，见第五节核验记录）：MotionBuilder 2019、Python 2.7.11、`pyfbsdk` 是编译好的 `pyfbsdk.pyd`，**没有可读源码**。
- 一句话结论：MoBu 是"文档最稀薄"的 DCC，AI 对 `pyfbsdk` 的幻觉率高于 Maya；它又**没有 headless 解释器**，所有验证只能发生在实机。因此流程必须反过来：**先只读探测 API，再写代码，最后才允许写入**。

# 一、先选型：MoBu 的五种脚本形态

- **Python Editor 一次性脚本**：最轻，验证想法用。成熟后可落到 `bin\config\Scripts\ActionScript` 并在 `ActionScript.txt` 注册成菜单项（见 [0.00-MoBu基础](../../MotionBuilder/操作/0.00-MoBu基础.md)）。
- **开机自启工具**：放在 `Documents\MB\<版本>\config\PythonStartup\`，适合挂 MCP 桥、日志、自动装面板；MCP 桥的完整做法见 [1.04-MoBuMCP远程Python执行桥编写指南](../../MotionBuilder/编程/1.04-MoBuMCP远程Python执行桥编写指南.md)。
- **PySide2 面板**：2019 内置的是 **PySide2**（实测 `PySide` / `PySide6` / `PyQt5` 全部 import 失败）。复杂 UI 一律 PySide2，见 [1.02-MB自定义Pyside界面](../../MotionBuilder/编程/1.02-MB自定义Pyside界面.md)。
- **自定义 Relation Constraint / 设备**：MoBu 真正的核心扩展点，但 AI 语料几乎为零。正解是**人工在 UI 里搭一个能用的关系约束，再让 AI 写代码复刻参数**（[0.01-MoBu约束节点](../../MotionBuilder/操作/0.01-MoBu约束节点.md)）。
- **与 Maya 的 FBX 往返**：MoBu 侧只负责 plot 与导出，别让 AI 猜导入导出参数；导入一律 `FileMerge`，禁止 `FileOpen`。

| 形态 | AI 可写度 | 主要风险 |
|---|---|---|
| Python Editor 脚本 | 高 | py2 语法、悬空对象 |
| 开机自启 | 中 | 异常静默、污染用户环境 |
| PySide2 面板 | 中高 | 线程崩、GC 一闪而过 |
| Relation / 设备 | 低（先人工） | API 全靠猜 |
| FBX 往返 | 中 | 改坏用户场景 |

- 选型经验：能用"脚本 + 只读"解决的，不做面板；能做面板的，不做插件。

# 二、本机事实与 Python 2.7 兼容对照表

- AI 的默认训练分布是 Python 3。它写 MoBu 代码时最致命的不是逻辑错，而是**第一行就 SyntaxError**，或者"能跑但静默算错"。
- 所以每次对话的第一句话里必须写死：`MotionBuilder 2019 / Python 2.7.11 / pyfbsdk`。

| AI 默认写法（py3） | 在本机的后果 | py2.7 正确写法 |
|---|---|---|
| `f"{name}_{i}"` | SyntaxError，整文件不执行 | `u"{0}_{1}".format(name, i)` |
| `def f(x: int) -> str:` | SyntaxError | 删掉注解，类型写进 docstring |
| `pathlib.Path(...)` | ImportError（实测无此模块） | `os.path.join` |
| `import queue` | ImportError（实测） | `import Queue`（大写，实测可用） |
| `yield from it` | SyntaxError | `for x in it: yield x` |
| `print(a, b)` | 输出 `('a', 'b')` 元组 | 首行 `from __future__ import print_function` |
| `3 / 2` | 结果是 `1`（实测） | `from __future__ import division` |
| `class Tool:` | 老式类，`super()` 失效 | `class Tool(object):` |
| `super().__init__()` | TypeError / 行为异常 | `super(Tool, self).__init__()` |
| `name` 直接拼接中文 | 偶发 `UnicodeDecodeError` | `unicode(name)` 统一转，文件头写 `# -*- coding: utf-8 -*-` |
| `d.keys()` 当视图 | 返回 list，逻辑会错 | 显式 `list(d.keys())` |
| `importlib.reload(m)` | AttributeError：`importlib` 在但无 `reload`（实测） | 用内建 `reload(m)`（实测存在） |
| `os.makedirs(p, exist_ok=True)` | TypeError：不认识该关键字（实测） | 先 `os.path.isdir(p)` 再建 |

- 建议在脚本头部固定这两行，让 AI 的"顺手写法"大部分被救回来：

```python
# -*- coding: utf-8 -*-
"""MoBu 2019 / Python 2.7.11 专用；禁止 f-string、类型注解、pathlib。"""
from __future__ import division, print_function
```

# 三、喂给 AI 的 MoBu 上下文

- **`pyfbsdk` 为什么幻觉率高**：官方只有离线 SDK Help，在线可搜内容极少；且它是 C 扩展，`help()` 只能给出裸签名，没有 docstring 示例。AI 于是从 Maya 的 `cmds` 习惯外推，编出长得非常合理的假 API。
- 必投喂的六条事实：① 版本与 py2.7；② 纯 OOP（拿对象、改属性），不是 `cmds` 的字符串命令；③ 类族 `FBPlug → FBComponent → FBBox → FBModel`；④ 单例入口 `FBSystem()` / `FBApplication()`；⑤ 场景求值要 `FBSystem().Scene.Evaluate()`；⑥ UI 与场景操作必须在主线程。
- **入口要精确**：找对象用 `FBFindModelByLabelName("名字")`（未命中返回 `None`，实测）；批量遍历用 `FBSystem().Scene.Components` 配 `isinstance`；选择集用 `FBModelList()` + `FBGetSelectedModels()`；Take 列表用 `Scene.Takes`。
- **不要给 AI 看错的例子**：笔记里流行的 `FBSystem().Scene.Models` 在 2019 **不存在**（实测），照抄就是 AttributeError。
- 把"探测"写进提示词，让 AI 自己查证，而不是你事后返工：

```python
# -*- coding: utf-8 -*-
# 定义入口函数，交给 MoBuMCP 执行；只读，绝不碰场景
import pyfbsdk


def probe(names):
    """返回缺失的 API 清单，把 AI 的猜测变成事实。"""
    missing = [n for n in names if not hasattr(pyfbsdk, n)]
    print("MISSING: %s" % missing)
    return missing
```

# 四、验证闭环：没有 headless，只能在实机做只读探针

- Maya 有 `mayapy` + `maya.standalone`，MoBu **没有等价物**：`pyfbsdk` 只能在内嵌解释器里 import，无法在外部进程初始化场景。所以"无头层"这一级直接消失，全部压力落在实机。
- 可用的三层：L1 用 **py2 解释器**跑 `py_compile`（用 py3 解释器检查 py2 代码会误报，反之亦然）；L2 用 MoBuMCP 做**只读探针**；L3 在**场景副本**里才允许写入。
- 只读红线（写进规则文件）：禁止 `FileNew` / `FileOpen` / `FileSave`，禁止 `FBCreate` / `FBDelete`，禁止改当前选择与时间轴。只允许查版本、查计数、`hasattr` / `dir()` 探测、打印模块路径。
- 判据：AI 说"这个 API 存在"，你必须看到 `hasattr` 命中；AI 说"应该没问题"，必须在副本场景跑通。

# 五、实机核验记录（MoBuMCP 只读，实测）

| 结论 | 实测值 | 对写码的意义 |
|---|---|---|
| 解释器环境 | `sys.version` = 2.7.11；`FBSystem().Version` = 19000.0；`pyfbsdk.__file__` 指向 `bin\x64\pyfbsdk.pyd` | 版本判断只信 `FBSystem().Version` |
| `FBApplication` 无版本号 | `.Version` 抛 AttributeError | 别写 `FBApplication().Version` |
| `FBScene` 没有 `Models` | `hasattr(Scene,'Models')` = False；实有 `Components`(117)、`Cameras`、`Lights`、`ModelSkeletons`、`Characters`、`Constraints`、`Devices`、`Groups`、`RootModel`、`Takes`(1) | 遍历模型改走 `Components` + `isinstance` |
| 求值 / 空闲回调存在 | `Scene.Evaluate` 与 `FBSystem().OnUIIdle` 均存在 | 1.04 的主线程队列模型前提成立 |
| UI 类归属 | `FBButton` / `FBTool` / `FBAttachType` / `FBAddRegionParam` / `ShowTool` 都在 **pyfbsdk**；`pyfbsdk_additions` 只有 19 个名，全是工具与布局封装（`FBCreateUniqueTool`、`FBVBoxLayout`、`FBToolManager`…），**没有 `FBButton`** | 写 `from pyfbsdk_additions import FBButton` 必 ImportError |
| py2 模块差异 | `pathlib`、`queue` 缺失；`Queue`、`json`、`io`、`functools` 可用；`importlib.reload` 不存在但内建 `reload` 在；`os.makedirs(exist_ok=True)` 报 TypeError；内建 `unicode` / `xrange` 在；`3/2` = 1 | 兼容对照表逐条可信 |
| 容器语义 | `FBModelList` 不是 `list` 子类；`FBFindModelByLabelName` 未命中返回 `None` | 不能切片，务必 `is None` 判断 |
| 观察者 / 设备入口 | `FBObserver`、`FBListener`、`FBDeviceManager` 不存在；`FBEvent` 存在；设备走 `FBSystem().Devices` / `Scene.Devices` | AI 编的观察者类名直接证伪 |
| Qt 绑定 | `PySide2` 可 import；`PySide` / `PySide6` / `PyQt4` / `PyQt5` 均失败 | 2019 只写 PySide2 |

- 未核验项：2019 与 2024 的同名 API 差异（本机只有 2019，1.04 记录的 2024 为 Python 3.10）。取证方法同上——在两台机器上跑同一个 `hasattr` 清单，做差集。

# 六、内存与稳定性

- **对象生命周期**：Python 变量只是 C++ 对象的句柄。`FBDelete()` 之后场景对象已销毁，而 Python 侧引用仍在，**再访问是崩溃而不是异常**——MoBu 直接退出，未保存的场景全丢。
- **不要长期持有 FBComponent**：把模型塞进模块级 list 会延长生命周期、干扰 GC，也容易拿到已失效句柄。缓存 `LongName` 字符串，需要时再 `FBFindModelByLabelName` 取回。
- **批量处理要分片**：每处理 N 个对象调一次 `Scene.Evaluate()`，而不是每个都调；长任务放在主线程会卡死 UI，且 `OnUIIdle` 在播放时根本不触发。
- **回调会泄漏**：`OnUIIdle.Add` 挂上去的回调，`reload` 前必须 `Remove`，否则旧回调变幽灵，与新回调同帧打架。
- **编码**：外部数据一律当 unicode 处理，`unicode(x)` 包一层；中文注释必须靠文件头 `# -*- coding: utf-8 -*-` 兜底。

# 七、提示词模板与「错误 → 正确」对照

## 模板 T1：环境前置（每轮开头贴一次）

```text
环境：MotionBuilder 2019 / Python 2.7.11 / pyfbsdk（C 扩展，无源码可读）。
硬约束：禁用 f-string、类型注解、pathlib、queue、yield from、super()；
字符串统一 unicode()；场景操作只在主线程；不写 FileNew/FileOpen/FileSave；
不信任任何未经 hasattr 验证的 API。
```

## 模板 T2：先探测后写码

```text
我要用到的 API 列表：<贴清单>。
请先给出一段只读探测代码（hasattr / dir / 计数），确认哪些在本机存在，
再基于探测结果写业务代码。探测代码不得创建、删除或修改任何场景对象。
```

## 模板 T3：py2 兼容审查

```text
以下代码是 py3 风格，请逐行指出在本机会 SyntaxError 或静默算错的地方，
按「行号 → 后果 → py2.7 写法」列表输出，不要重写整个文件。
<贴代码>
```

## 对照 1：打印与格式化

```python
# 错误：py3 写法，第一行就炸
print(f"找到 {len(models)} 个模型")          # SyntaxError
print("a", "b")                              # 输出 ('a', 'b')
```

```python
# 正确：py2.7
from __future__ import print_function
print("找到 {0} 个模型".format(len(models)))
```

## 对照 2：UI 类的 import

```python
# 错误：pyfbsdk_additions 里没有 FBButton（实测）
from pyfbsdk_additions import FBButton, FBAddRegionParam
```

```python
# 正确：控件在 pyfbsdk，只有工具/布局封装在 additions
from pyfbsdk import FBButton, FBAddRegionParam, FBAttachType, ShowTool
from pyfbsdk_additions import FBCreateUniqueTool
```

## 对照 3：遍历场景模型

```python
# 错误：FBScene 没有 Models（实测）
for m in FBSystem().Scene.Models:
    print(m.Name)
```

```python
# 正确：Components + isinstance
from pyfbsdk import FBSystem, FBModel
for comp in FBSystem().Scene.Components:
    if isinstance(comp, FBModel) and comp is not None:
        print(unicode(comp.Name))
```

## 对照 4：线程与打开文件

```python
# 错误：socket/QThread 里直接调 pyfbsdk（崩进程），以及用 FileOpen 导 FBX
def worker():
    FBSystem().Scene.Evaluate()        # 跨线程，crash 不是 exception
FBApplication().FileOpen(path)         # 直接替换用户场景
```

```python
# 正确：任务排队到 OnUIIdle 主线程执行；导入用 Merge
FBSystem().OnUIIdle.Add(on_ui_idle)    # 主线程里再调场景 API
FBApplication().FileMerge(path)        # 合并而非替换（实测存在）
```

# 八、坑清单与交付 checklist

| 坑 | 表现 | 对策 |
|---|---|---|
| 把 py3 代码丢进 2019 | SyntaxError，或 `print` 输出元组 | 套 py2 对照表 + py2 解释器 `py_compile` |
| 信了 `Scene.Models` | AttributeError | 先 `hasattr` 探测，改 `Components` |
| 猜 UI 类归属 | ImportError | `FBButton` 在 pyfbsdk |
| 在用户场景试写 | 场景被改坏且无法回滚 | 副本场景 / 空场景 |
| 跨线程调 pyfbsdk | 进程崩溃、丢未保存数据 | `OnUIIdle` 排队 |
| `FBDelete` 后继续用 | 悬空引用，直接崩 | 删完即置 `None`，重查不重存 |
| 信 `FBApplication().Version` | AttributeError | 用 `FBSystem().Version` |

- [ ] 提示词里已写死 MoBu 2019 / Python 2.7.11，并附禁止项清单
- [ ] 用到的每个 `FB*` 类与函数都在实机 `hasattr` 过
- [ ] 代码能过 py2 解释器的 `py_compile`
- [ ] 没有任何 `FileNew` / `FileOpen` / `FileSave`，导入走 `FileMerge`
- [ ] 写入类操作在副本场景验证过，且有 Git 或场景备份兜底
- [ ] UI 与 `OnUIIdle` 回调都在主线程，关闭/重载时已 `Remove`
- [ ] 遍历模型走 `Components` + `isinstance`，且做 `is None` 防御
- [ ] 已读懂 AI 写的关键逻辑，能独立改

# 相关笔记

- [Vibecoding 脚本插件指南（总览）](Vibecoding脚本插件指南.md)：六步闭环、三平台差异总表
- [1.01-pyfbsdk](../../MotionBuilder/编程/1.01-pyfbsdk.md)：类族、属性系统、与 Maya 的范式差异
- [1.03-MoBu2019的Python2编程防御](../../MotionBuilder/编程/1.03-MoBu2019的Python2编程防御.md)：py2 防御清单与安全模板
- [1.00-mb编程概述](../../MotionBuilder/编程/1.00-mb编程概述.md)：plot、帧控制、批处理与最佳实践
- [1.02-MB自定义Pyside界面](../../MotionBuilder/编程/1.02-MB自定义Pyside界面.md)：PySide2 面板与主窗口父子关系
- [1.04-MoBuMCP远程Python执行桥编写指南](../../MotionBuilder/编程/1.04-MoBuMCP远程Python执行桥编写指南.md)：实机验证链路与线程模型
- [vibecoding的缺点](vibecoding的缺点.md)：什么时候不该用 vibecoding
