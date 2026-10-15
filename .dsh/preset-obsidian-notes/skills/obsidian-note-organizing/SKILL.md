---
name: obsidian-note-organizing
description: Use when auditing, reorganizing, deduplicating, relinking or batch-editing existing notes and MOC indexes in the Learning-Notes 知识库, including empty-note cleanup, broken-link and orphan-note hunts, and safe bulk refactors.
---

# 整理知识笔记

整理会触碰大量既有文件，风险高于写新笔记。总原则：**先只读体检 → 出计划 → 小步落地 → 可验证**。

## 铁律

- 动手前先看仓库状态（`git status --short`、必要时 `git log --oneline -5`）。`obsidian-git` 会自动产生 `vault backup: <date>` 提交，那不是人工整理，别据此推断笔记结构变化。
- **限定范围**：一次只处理一个目录或一个明确的文件清单。全库 876 篇 / 4000+ 附件，禁止全库格式化、批量重命名、批量重写链接。
- 批量操作**先写一次性脚本，先 dry-run**：先只输出"将要改动的文件与改动内容"，把清单给用户确认后再执行。用 Python 或 PowerShell，路径加双引号。
- 不要动这些：`.canvas`、`Excalidraw/`、带大段 JSON/base64 的插件生成 `.md`、`.trash/`、`.obsidian/` 下除 `app.json`/`core-plugins.json`/`community-plugins.json` 之外的文件、`media-lib/index.base`。
- 历史格式（`[[wikilink]]`、旧编号、旧标题层级）**默认保持原样**；只有用户明确要求时才改写，且要逐项报告。
- `MOC-*`、`🏠 Home.md`、`📝 待写清单.md` 由外部工具 Hermes 生成：整篇重生成是它的职责。你可以按既有格式补单条，但要在报告里说明"若 Hermes 重跑会覆盖"。

## 常见体检项

| 体检项 | 做法 | 注意事项 |
|---|---|---|
| 空 / 极短笔记 | 扫描 `Notes/**/*.md`（排除 `attachments/`、`Excalidraw/`、`.trash/`）的字符数：<30 视为全空、<50 视为极短 | `📝 待写清单.md` 就是这个口径（21 篇全空 + 4 篇极短），可对比校验 |
| 断链 | 提取 Markdown 链接 `[t](p)` 与 `[[wiki]]`，先 URL 解码（`%20`、`%E7…`），再相对笔记目录解析，列出不存在的目标 | 只报告不动手；`attachments/` 里的链接同样检查 |
| 孤儿笔记 | 没有任何笔记链接、也不在任何 `MOC-*` 中的文件 | 未完成笔记、素材页天然是孤儿，先分类再给建议 |
| MOC 与磁盘不一致 | 对比磁盘文件与 `MOC-*` 条目（按 `## 📁 <目录>` 分组） | 缺条目 → 建议补；多余条目 → 可能是改名/删除，报给用户 |
| 重复 / 近重复 | 同名或高度相似标题、内容前 200 字相似度 | 合并要用户确认，不要自动删 |
| 未引用附件 | `attachments/` 中没有任何笔记引用的文件 | 只列清单；`oz-clear-unused-images` 插件负责清理，别自己删 |

## 重命名 / 移动笔记

- 改名会影响入链，且 `consistent-attachments-and-links` 插件也会维护链接：**能请用户在 Obsidian 里改名（含自动更新链接）就请用户做**；必须由你操作时，先统计出全部指向它的链接（含 URL 编码形式），改名后一次性更新，再用链接检查脚本复验。
- 移动文件时要确认相对链接层级变化（`../`、`./attachments/`）。
- 不要为了"统一"改编号：编号体系与学习阶段绑定，改了会破坏 MOC 与既有引用。

## 落地与复验

1. 执行前把计划改动清单（文件路径 + 一句改动说明 + 数量）给用户确认；批量超过约 20 个文件时务必先问。
2. 执行后：`git status --short` + `git diff --stat` 核对改动范围是否与计划一致；重跑同一个体检脚本确认问题数下降；抽查 2–3 个改动文件的实际内容。
3. 报告：改动清单（新增/修改/删除的完整路径）、未处理项与原因、复验方式与结果。发现异常先停下来说明，不要继续扩大改动。
