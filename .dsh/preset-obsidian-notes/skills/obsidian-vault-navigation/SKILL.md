---
name: obsidian-vault-navigation
description: Use when locating notes, folders, MOC indexes, templates or attachments in 老田的 Learning-Notes Obsidian 知识库, and when deciding which domain folder or filename a new note belongs to.
---

# 知识库导航

知识库根目录 `D:\Learning-Notes`，笔记全部在 `Notes/` 下。约 876 篇 Markdown 笔记、4000+ 个附件（57 个 `attachments/` 目录），属于大型 Vault：**永远先缩小范围再检索**，不要 glob/grep 整个 Vault 后把结果全读进上下文。

## 入口

| 用途 | 路径 |
|---|---|
| 首页导航 | `Notes/🏠 Home.md`（各领域 MOC 的 wiki 链接 + 篇数） |
| 领域索引 | `Notes/<领域>/MOC-<领域>.md`：`MOC-MAYA`、`MOC-Unreal`、`MOC-program`、`MOC-math`、`MOC-MotionBuilder`、`MOC-Misc`、`MOC-Work` |
| 待办 | `Notes/📝 待写清单.md`：空笔记 / 极短笔记清单 |
| 模板 | `Notes/Templates/`（`Unreal Learning.md`、`Data Structure & Algorithm.md`） |
| 写作约定 | 根目录 `AGENTS.md`、`README.md`（会自动作为工作区指令加载） |

`MOC-*`、`🏠 Home.md`、`📝 待写清单.md` 由外部工具 Hermes 生成，格式是**既有事实**：MOC 用 `[[wikilink]]` 且用 `## 📄 根目录` / `## 📁 <子目录>` 分组；`📝 待写清单.md` 用 URL 编码的 Markdown 相对链接（相对 `Notes/`，如 `MAYA/Matrix矩阵/01-Matrix%20FK.md`）。不要整篇重写它们，也不要凭它们推断笔记的正文格式。

## 领域与目录

```
Notes/
├── MAYA/            Rigging(初级/进阶/常用算法和问题/解决方案)、Maya Python API、mayaUI、
│                    MAYA C++ API、Mel、Matrix矩阵、布料、Bifrost、ThirdPartyPlugins…
├── Unreal/          Control Rig、UEC++、Unreal Python、unreal_gameplay、Lyra、ALS v4、
│                    MetaHuman、MLDeformer、Physics、Dataflow、布料、项目规范、基础知识…
├── program/         Python、C++、C语言九日集训-英雄哥、数据结构与算法、VibeCode
├── MotionBuilder/   操作、编程(pyfbsdk)
├── math/            矩阵、四元数等绑定相关数学
├── Misc/            杂项、面试笔记
├── Work/            工作相关
└── Templates/       Obsidian 模板
```

归属判断顺序：①在 `MOC-<领域>.md` 里搜关键词，看同类笔记放在哪个子目录；②用检索工具在该领域目录内搜主题词；③读该子目录里 1–2 篇同主题笔记确认风格；④仍然无法判断（例如主题横跨 Maya 与 Unreal）就列 2–3 个候选目录问用户，不要自己拍板。

## 命名体系

- `Notes/MAYA/Rigging/` 等目录用章节编号前缀：`1.02-`、`2.05-`、`11.0-`，前缀后接中文名，如 `3.0-mGear框架中增加Ribbon.md`。新增笔记沿用同目录的编号规则（先看同级文件名最大编号，再决定下一个号）。
- 其余目录多为主题名直接命名（如 `Maya的插件加载原理.md`），部分沿用来源标题。
- 文件名可以含中文、空格、全角括号（`（Matrix ）`）。**shell 中处理路径务必加双引号**；链接里空格和中文常被 URL 编码（`%20`、`%E7%9F%A9`），比对文件是否存在时要先解码。

## 附件与生成物

- 附件放在**与该笔记同级的 `attachments/` 目录**（`attachmentFolderPath: "./attachments"`），用相对路径引用；同名冲突会出现 `-1`、`-2` 后缀。
- `Excalidraw/`、各处的 `.canvas`、以及带大段 JSON/base64 的 `.md` 都由 Excalidraw / Canvas / Kanban 等插件生成，**不要手工编辑**；`media-lib/index.base` 是 Obsidian Bases 文件；`.trash/` 是本地回收站。
- `.obsidian/` 只跟踪 `app.json`、`core-plugins.json`、`community-plugins.json`，其余是本地状态，不要改。

## 检索建议

- 优先用 fs-search 的 grep / glob 工具而不是 shell：中文内容与 git 转义在 shell 里更容易出错（`git status` 会把中文显示成 `\xxx` 转义）。
- 检索先限定目录（如 `Notes/Unreal/Control Rig`）、再加关键词；glob 结果超过上限时用更具体的模式而不是加大 limit。
- 统计类问题（篇数、空笔记、断链）写一次性脚本批处理并只输出汇总，不要把每篇笔记读进上下文。
