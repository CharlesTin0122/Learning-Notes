---
name: obsidian-note-writing
description: Use when creating a new note, filling in an empty or stub note, or adding/rewriting the body of an existing note in the Learning-Notes 知识库, to follow the vault's link, attachment, naming and formatting conventions.
---

# 撰写知识笔记

## 动手前

1. **定目录与文件名**：先看 `Notes/<领域>/MOC-<领域>.md` 里有没有同类笔记（见 skill `obsidian-vault-navigation`），再读该目录里 1–2 篇同主题笔记。编号目录（如 `Rigging/`）沿用同级编号；拿不准就问用户，不要新建目录或自造编号体系。
2. **确认是新建还是补写**：`📝 待写清单.md` 里列出的空笔记优先补写而不是新建重复笔记；同名或近同名笔记先合并考虑。
3. 新建文件放在**与当前笔记同目录**（`newFileLocation: "current"`）；不要随手在 Vault 根目录或 `Notes/` 根目录建笔记。

## 必须遵守的写作约定（源自 `.obsidian/app.json`）

| 规则 | 值 |
|---|---|
| 链接格式 | Markdown `[文本](路径)`，**不要**写 `[[wikilink]]` |
| 链接路径 | 相对路径（相对当前笔记） |
| 附件目录 | 同级 `attachments/`，引用也用相对路径 |
| 新文件位置 | 当前笔记所在目录 |

- 跨笔记链接：`[4.2.2-四元数原理](4.2.2-四元数原理.md)`；子目录链接：`[Tips](../Tips.md)`（空格/中文要 URL 编码，如 `01-Matrix%20FK.md`）。
- 图片：先把文件放进同级 `attachments/`，再引用 `![](attachments/图片名.png)`；带空格或中文的用 `%20` 编码；Vault 里也有 `![说明|300](attachments/x.png)` 这种带宽度后缀的写法，可沿用。
- `consistent-attachments-and-links` 插件会自动维护附件与链接一致性：手写不合规的链接可能被它改写或清理，所以宁可多检查一遍路径。

## 笔记正文

- 用**中文**书写，技术术语保留英文原文（Control Rig、pyfbsdk、ChaosCloth、FABRIK…）；不要中英混杂地翻译专有名词。
- 结构：文件开头一个 `# 标题`（与文件名一致或更完整）；正文常用 `# 概述` 起头，再按主题分 `## / ###`；学习类笔记结尾可用 `# 总结`。参考 `Notes/Templates/Unreal Learning.md`（`Tags:`、`Reference：`、`# 概述`、`# 总结`）。
- **默认不加 YAML frontmatter**：全库只有 16 篇有 frontmatter，主流是纯 Markdown。用户明确要求属性时才加，并沿用既有写法：
  ```yaml
  ---
  date created: 2023-12-06 16:20
  tags:
    - '#数学'
  date updated: 2023-12-09 10:42
  ---
  ```
  不要凭空添加 tag、别名或属性字段。
- 代码：用带语言标注的围栏（```python / ```cpp / ```mel / ```powershell）。示例代码遵循全局规范——Maya Python 优先 `pymel`、密集数学用 Maya Python API 2.0、PEP 8 + 类型注解 + docstring、MotionBuilder 注意内存泄露与 UI 线程安全、UE 用最新 `unreal` 模块。
- 历史笔记里的 `[[wikilink]]`、旧标题、旧编号都是既有格式：**不要顺手改写**，除非用户明确要求整理。
- 不要手工编辑插件生成的内容：`.canvas`、`Excalidraw/`、以及带大段 JSON/base64 的 `.md`。

## 收工

1. 如果是**新文件**，检查对应 `MOC-<领域>.md` 是否需要补一条条目：在该文件已有的 `## 📁 <子目录>` 分组下按现有格式加 `- [[笔记名]]`（MOC 是 Hermes 生成的 wiki 链接格式，**照它的格式加一行**，不要整篇重写；也不要因此去改别的笔记的链接格式）。用户不需要时可跳过，但要说明。
2. 报告改了什么：列出新增/修改的完整路径，一句话说明每处改动，以及遗留待办（例如图片还没插入、某处内容待用户确认）。
3. 需要核对引用来源或 API 行为时，可用 web 检索/抓取；引用外部内容要在笔记里给出参考链接（放在 `Reference：` 行或对应小节）。
