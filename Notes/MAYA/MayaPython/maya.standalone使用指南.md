---
tags:
  - Maya
  - Python
  - Pipeline
---

# maya.standalone 使用指南（mayapy 无界面批处理）

> 本篇基于 Autodesk 官方文档 [Running Python scripts outside a Maya session](https://help.autodesk.com/cloudhelp/2022/ENU/Maya-SDK/Maya-Python-API/PythonOutsideMayaSession.html)（2022 版 SDK 文档，2026-09 实测链接仍 200）与 [Python from an external interpreter](https://help.autodesk.com/cloudhelp/2026/ENU/Maya-Scripting/files/GUID-83799297-C629-48A8-BCE4-061D3F275215.htm)（2026 版）整理，**全部行为断言已于 2026-09 在本机 Maya 2024（mayapy 3.10.8，Windows 11）实测复核**，实测中发现的官方文档未覆盖差异已在正文标注。PyMEL 在 standalone 下的补充行为参考 [PyMEL 1.0.9 官方文档](https://help.autodesk.com/cloudhelp/2020/ENU/Maya-Tech-Docs/PyMel/standalone.html)。
> 相关笔记：[cymel使用指南](cymel使用指南.md)（cymel 在 mayapy 里的自动初始化，以及与原生 `initialize` 的差异）；[3.0-maya启动流程](../Maya%20Pipeline%20Essentials/3.0-maya启动流程.md)（GUI 模式的启动链路，与本篇的 headless 链路对照）。

## 一、解决什么问题

`maya.standalone` 是 Maya 官方的**无界面（headless）Python 运行时**：在一个独立 Python 解释器里加载 Maya 全部库、初始化场景图，之后 `maya.cmds` / `maya.OpenMaya` 都能用，但没有 UI。典型场景：

- **批量场景处理**：农场批量导出 FBX / ABC / 贴图检查 / 权重检查，每个文件一个进程，崩了不连累下一个
- **管线服务**：资产工具链的后端（CLI 工具、MCP 服务等）
- **自动化测试**：CI 里跑绑定工具的回归测试
- **开发调试**：比开一个完整 Maya 快得多，改脚本→重跑循环短

和 `mayabatch.exe` 的关系：`mayapy` + `maya.standalone.initialize()` 约等于 `mayabatch`（都运行在 batch 模式，`cmds.about(batch=True)` 返回 True），但 `mayapy` 给你的是**完整的 Python REPL**，可以自由 import 第三方库、接调试器，而不是只能执行 MEL/脚本文件。

## 二、解释器：mayapy 与各版本 Python 版本对照

必须用 **Maya 自带的 mayapy 解释器**——它和 Maya 内部 Python 是同一个运行时，C 扩展（`OpenMaya.pyd` 等）只有这一份。系统 Python 版本对不上时 import 直接失败。

位置：`<Maya安装目录>\bin\mayapy.exe`（本机：`C:\Program Files\Autodesk\Maya2024\bin\mayapy.exe`）。

| Maya 版本 | 内置 Python | 备注 |
|---|---|---|
| Maya 2023 | 3.9 | |
| Maya 2024 | 3.10 | 本机实测 `3.10.8 (MSC v.1933)` |
| Maya 2025 | 3.11 | 本机实测 `3.11.4` |
| Maya 2026 | 3.11 | 本机实测 `3.11.9` |

两个环境变量（官方建议显式设置）：

- `MAYA_LOCATION`：指向 Maya 安装根目录（如 `C:\Program Files\Autodesk\Maya2024`）。官方文档明确建议**设绝对路径，而不是 cd 到 bin 目录里启动**。
- `PYTHONHOME`：Maya 内部会自己管理这个变量，**外部解释器场景不要手工设置**（实测 mayapy 环境里它是未设置状态，属正常）。

## 三、基本流程

### 3.1 最小可用脚本

```python
# -*- coding: utf-8 -*-
"""standalone 批处理脚本骨架"""
import maya.standalone

# 初始化（name 参数可选，默认就是 'python'；它决定 Maya 认为自己的应用名）
maya.standalone.initialize(name='python')

import maya.cmds as cmds   # initialize 之后 import 最稳妥（见 4.1 的顺序问题）

# ---- 业务逻辑 ----
cmds.file(r'D:\proj\char.ma', open=True, force=True)
# ... 处理场景 ...
cmds.file(r'D:\proj\char_out.ma', exportAll=True, force=True, type='mayaAscii')

# 退出前清理：归还许可、卸载 Maya 库、关闭会话
maya.standalone.uninitialize()
```

初始化耗时明显（加载全部 Maya 库 + 初始化场景），属正常现象；单进程里**初始化一次、循环处理 N 个文件**，不要一个文件起一个进程（除非要进程隔离防崩溃）。

### 3.2 命令行调用

```bash
# bash / git-bash（路径用正斜杠）
MAYA_LOCATION="C:/Program Files/Autodesk/Maya2024" \
  "C:/Program Files/Autodesk/Maya2024/bin/mayapy.exe" "D:/tools/batch_export.py"

# PowerShell
$env:MAYA_LOCATION = "C:\Program Files\Autodesk\Maya2024"
& "C:\Program Files\Autodesk\Maya2024\bin\mayapy.exe" "D:\tools\batch_export.py"
```

### 3.3 保存文件的正确写法（实测坑）

`cmds.file` 的 `-rename` 标志**必须单独使用**，和 `force` 等其他标志拼在一起直接报错（实测 Maya 2024）：

```python
# 错：RuntimeError: The -rename flag must be used by itself.
cmds.file(rename=path, force=True)

# 对：rename 单独一步，save 时再给 force
cmds.file(rename=r'D:/out/scene.ma')
cmds.file(save=True, force=True, type='mayaAscii')   # type 不给时按扩展名推断
```

实测 `.ma` / `.mb` 均可正常写出（`type='mayaAscii'` / `type='mayaBinary'`）。

## 四、API 详解

| API | 签名 | 说明 |
|---|---|---|
| `maya.standalone.initialize(name='python')` | `name`：应用名，可选，默认 `'python'` | 加载 Maya 库、检出许可、初始化场景图；运行在 batch 模式 |
| `maya.standalone.uninitialize()` | 无参数 | 归还许可、卸载库、关闭会话；退出前调用，可避免解释器带错退出 |
| `maya.standalone.isStandalone()` | 无参数 | 查询当前是否 standalone 环境（判断运行环境的辅助手段） |

### 4.1 import 与 initialize 的顺序

- 实测（Maya 2024）：`initialize()` 之前 `import maya.cmds` **不会报错**，但没有初始化就调用任何命令必然失败。稳妥写法仍是先 `initialize()` 再 import 业务模块。
- 在 **Maya 内部**（脚本编辑器、mayabatch 里）调用 `initialize()` / `uninitialize()` 会报错——Maya 进程内库已自动初始化。同一个脚本要兼顾两种环境时，用 try 包裹（官方推荐的兼容写法）：

```python
# 该脚本既能在 Maya 里跑，也能在 mayapy 里跑
try:
    import maya.standalone
    maya.standalone.initialize()
except Exception:
    pass  # 已在 Maya 进程内，无需初始化

# ... 业务逻辑 ...

try:
    maya.standalone.uninitialize()
except Exception:
    pass
```

> 注意：裸 `except: pass` 会吞掉初始化本身的真错误（许可问题、库加载失败也会被静默略过，到第一条 cmds 调用才炸）。调试新环境时先去掉 try 直接跑，确认 initialize 本身能成功，再套兼容壳。

### 4.2 重复调用（实测与官方描述不一致，注意）

官方文档强调 `initialize()` / `uninitialize()` 在 Maya 进程内调用会报错，容易让人以为重复调用有严格保护。**实测 Maya 2024 mayapy 环境下：`initialize()` 调第二次不报错，`uninitialize()` 调第二次也不报错**——它们不是幂等保护，更像静默吞掉。所以不要依赖"调错了会报错"来兜底，初始化状态请自己管理（例如模块级单例标志）。

## 五、能做什么 / 不能做什么

`maya.standalone` = **batch 模式**，等价于 `mayabatch` 的一切限制（官方原话："all normal Maya batch mode restrictions are in place, including the disabling of the UI commands"）。

### 5.1 能做（均实测通过，Maya 2024）

| 能力 | 实测结果 |
|---|---|
| `maya.cmds` 全量非 UI 命令 | `polySphere` / `ls` / `file` open+save 均正常 |
| `maya.OpenMaya` / API 2.0 | 正常 |
| 打开/保存 `.ma` / `.mb` | 正常（6.8KB 的 polySphere 场景写出后可重新打开） |
| 撤销系统 | **可用**：`cmds.undo()` 正常回退（易被误以为 batch 下没有 undo） |
| `cmds.about(batch=True)` | 返回 `True`（可作为运行模式判断） |
| 加载插件 `cmds.loadPlugin` | 可用，但见 6.3 的路径坑 |

### 5.2 不能做 / 受限

| 限制 | 说明 |
|---|---|
| UI 命令 | `window` / `modelPanel` 等 UI 创建命令在 batch 下不可用（实测 `cmds.window()` 静默不弹窗而非报错，不要靠"报错提示"发现误用）。`modelPanel` 依赖 GUI，standalone 下无法渲染（见 [7.0-maya的modelPanel](../Maya%20Python%20API/Maya%20Python%20API%202.0/基础知识/7.0-maya的modelPanel.md)） |
| `scriptJob` | 不工作（无事件循环）。PyMEL 官方文档建议改用 `api.MMessage` 系回调 |
| 交互式视口操作 | 没有视口，一切依赖"看得见"的功能（刷权重 UI、Graph Editor 操纵）都不可用 |
| Qt 界面 | 无 Maya 主事件循环。历史上 mayapy 里裸用 Qt 函数会崩（Autodesk 官方 KB：2018.2 已修复，2016 需先 initialize 再用 Qt）；需要 Qt 时 initialize 之后可用 `QtGui.QGuiApplication.palette()` 这类无窗口功能，但别指望起完整 UI |

## 六、坑点（实测踩到 / 官方明确警告）

### 6.1 userSetup.py 会被执行——批处理环境不是"干净"的

官方文档说明 initialize 会执行用户 `userSetup.py`。**实测确认，且后果比文档写的严重**：本机 `userSetup.py` 里的 MCP 启动代码在批处理下报 `RuntimeError: Maya command error`（尝试查询 commandPort 失败）；`kAfterOpen` 回调还会往**新保存的每个场景里写入** `embeddedNodeRL4`、`dx11Shader` 等 GUI 环境专用节点——批量导出的资产被无声污染，重新打开时报 `Warning: Unknown object type`。

管线级批处理脚本应当绕开用户脚本：设置 `MAYA_NO_USER_SETUP` 等隔离变量，或用 `-c` 指定干净启动流程；个人环境先确认自己的 `Documents/maya/scripts/userSetup.py` 在批处理下无害。

### 6.2 pymel 不会自动可用（2024 实测）

实测 Maya 2024 的 mayapy 里 `import pymel.core` 报 `ModuleNotFoundError: No module named 'pymel'`。原因：PyMEL 在新版 Maya 里是**可选组件**（安装器里勾选 "PyMEL for Maya" 才装，本机的 `C:\Program Files\Autodesk\PyMEL for Maya 2023\pymel.txt` 就是该组件的标记文件），`Python/Lib/site-packages/` 里没有 pymel。解决：用安装器补装 PyMEL 组件，或 `mayapy -m pip install pymel`（需要网络与匹配的 Python 3.10 包）。

另外注意：**原生 `initialize()` 只执行 `userSetup.py`，不执行 `userSetup.mel`**（cymel 文档指出并补上了这一步，见 [cymel使用指南](cymel使用指南.md)），而 GUI 启动两个都执行。依赖 `userSetup.mel` 的环境配置在 mayapy 里会缺失。

PyMEL 装好后还有一层差异：`import pymel.core` 做的初始化**远超**原生 standalone（会补跑 Autodesk 初始化 MEL、用户偏好、userSetup.mel），所以它启动明显更慢，但行为更接近 GUI 会话；PyMEL 官方也警告 standalone 下 `scriptJob` 不可用，要用 `MMessage` 回调替代。

### 6.3 插件不在默认路径（MAYA_PLUG_IN_PATH 缺失项）

实测 `cmds.loadPlugin('MayaUsdProxyShapePlugin')` 报 `Plug-in ... was not found on MAYA_PLUG_IN_PATH`——mayapy 启动时构造的 `MAYA_PLUG_IN_PATH` 与 GUI Maya 不完全一致，部分插件目录没进来。批处理要加载插件时，先 `os.environ['MAYA_PLUG_IN_PATH']` 加上 `<Maya根>/plug-ins` 相关路径或用插件绝对路径加载，并在团队环境里固化这套路径设置（可参考 [Maya的插件加载原理](Maya的插件加载原理.md)）。

### 6.4 中文输出 / 编码

- 向 mayapy 传含中文的 `-c "..."` 命令行参数时，Windows 下经过 bash→Windows 的编码转换可能直接报 `UnicodeEncodeError: surrogates not allowed`（实测踩到）。**脚本内容含中文没问题（文件里写 UTF-8 即可），但不要把中文塞进 `-c` 内联代码**，写成 .py 文件跑。
- 批处理输出重定向到文件时留意控制台代码页，`# -*- coding: utf-8 -*-` + `print()` 在 mayapy 里本身是 UTF-8 输出。

### 6.5 许可与退出

`uninitialize()` 会**归还许可**——对浮动许可用户，批处理进程长驻不退出会一直占席位。长驻服务型脚本（如 MCP 桥）要么接受占用，要么空闲时 uninitialize / 按需重启进程。

### 6.6 长驻进程的内存

官方建议退出前 `uninitialize()`。实测它对"二次调用不报错"（见 4.2），但**不要**据此在长驻服务里反复 init/uninit 刷新状态——未定义行为，真需要干净状态就重启整个进程。

## 七、典型应用模式

### 7.1 批量处理目录（每文件一个干净场景）

```python
import glob
import maya.standalone
maya.standalone.initialize(name='python')
import maya.cmds as cmds

for ma in glob.glob(r'D:\proj\scenes\*.ma'):
    cmds.file(ma, open=True, force=True)   # force: 丢弃未保存修改
    # ... 每个文件的处理逻辑 ...
    out = ma.replace('.ma', '_out.fbx')
    cmds.file(out, exportAll=True, force=True, type='FBX export')

maya.standalone.uninitialize()
```

### 7.2 环境探测（同一脚本兼容 Maya 内 / mayapy 两种运行环境）

```python
def in_maya_gui() -> bool:
    """是否运行在 Maya 交互进程内（而非 mayapy standalone）"""
    import maya.cmds as cmds
    return not cmds.about(batch=True)
```

（`cmds.about` 没有 `-ui` 查询标志，实测 `cmds.about(ui=True)` 报 `Invalid flag`；用 `batch` 判断即可。）

### 7.3 配合 cymel / 自定义库

standalone 下 import cymel 会自动完成 Maya 初始化并补跑 `userSetup.mel`（比原生 initialize 更接近 GUI 行为），适合"批处理环境要对齐交互环境"的场景——差异细节见 [cymel使用指南](cymel使用指南.md) 的 standalone 一节。

## 参考链接

- [Running Python scripts outside a Maya session](https://help.autodesk.com/cloudhelp/2022/ENU/Maya-SDK/Maya-Python-API/PythonOutsideMayaSession.html)（Autodesk，Maya 2022 SDK 文档；2024/2026 的同路径 404，2022 版为该主题现存的最新有效官方页，2026-09 验证 200）
- [Python from an external interpreter](https://help.autodesk.com/cloudhelp/2026/ENU/Maya-Scripting/files/GUID-83799297-C629-48A8-BCE4-061D3F275215.htm)（Autodesk，Maya 2026，外部解释器环境搭建 / site-packages 路径表）
- [Standalone Maya Python Interpreter](https://help.autodesk.com/cloudhelp/2020/ENU/Maya-Tech-Docs/PyMel/standalone.html)（PyMEL 1.0.9 文档，2026-09 验证 200；PyMEL 对 standalone 的补初始化与 scriptJob 警告）
- [Mayapy crashes with certain Qt functions](https://autodesk.com/support/technical/article/caas/sfdcarticles/sfdcarticles/Mayapy-crashes-with-certain-Qt-functions-if-maya-standalone-isn-t-initialized.html)（Autodesk KB）
