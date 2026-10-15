# DSH Agent 预设：Obsidian 笔记（`obsidian-notes`）

这个目录装着给 DeepSeek Harness 用的「Obsidian 笔记」Agent 预设，用来编写与整理
`D:\Learning-Notes` 知识库的笔记。

```
.dsh/
├── README.md                        ← 本文件（维护说明）
└── preset-obsidian-notes/           ← 预设 bundle（已安装到 dsh profile）
    ├── package.json                 ← bundle 声明（dsh.bundle.patch）
    ├── cordis.patch.yml             ← preset 定义：人设 + 插件清单
    └── skills/                      ← 随预设提供的 3 个 skill
        ├── obsidian-vault-navigation/SKILL.md   ← 知识库地图与检索
        ├── obsidian-note-writing/SKILL.md       ← 写/补写笔记的规范
        └── obsidian-note-organizing/SKILL.md    ← 体检与批量整理的规矩
```

## 怎么用

1. 在 DSH 里新建会话，工作目录建议选 `D:\Learning-Notes`（这样 Vault 根目录的
   `AGENTS.md` 会作为工作区指令自动加载）。
2. 在模式/预设选择器里选 **「Obsidian 笔记」**（id：`obsidian-notes`）。
3. 直接用中文提要求即可，例如：
   - 「把 UE5.8 ChaosCloth 的 Brush 新功能整理成一篇笔记，放到 Unreal/布料 下」
   - 「体检一下 program/C++ 目录：列出断链、孤儿笔记和和 MOC 不一致的地方，先别改」
   - 「补写 `📝 待写清单.md` 里 Rigging 的那几篇空笔记」

## 这个预设做了什么

- **人设**：中文笔记助手，内置 Vault 写作约定（Markdown 相对链接、同级 `attachments/`、
  不改历史 `[[wikilink]]`、不做全库格式化、收工报告改动文件）。
- **工作区指令**：自动加载 Vault 根目录 `AGENTS.md` / `README.md`（项目根标记：`.git`、`.obsidian`）。
- **3 个 skill**：导航 / 撰写 / 整理，按需加载，不需要时不占上下文。
- **工具**：文件读写与检索、PowerShell、计划模式、待办、联网查资料、上下文压缩、
  子代理与 workflow（大批量体检时并行分工）、goal、present。
- 运行 Windows 时用 `tool-pwsh`，其他平台自动切到 `tool-bash`。

## 维护

| 想改什么 | 改哪里 | 生效方式 |
|---|---|---|
| 人设 / 提示词（prefix、suffix） | `preset-obsidian-notes/cordis.patch.yml` 的 `persona.config` | 重启 DSH（或重跑 `plugin_manager` 的 install_bundle 重新应用 patch） |
| 插件清单（加/减工具、计划模式、委派等） | 同上文件的 `plugins:` 列表 | 同上 |
| skill 内容 | `skills/<name>/SKILL.md` | 立即生效（skill 根目录被监视，无需重启） |
| 新增 skill | 新建 `skills/<kebab-case-name>/SKILL.md`，frontmatter 必须有 `name` + `description` | 立即生效 |

- **预设行 id 必须唯一**：`config.id: obsidian-notes`（Loader 行 id `preset-obsidian-notes`）。
- **新增的 skill 要放在 `skills/` 第一层**（`skills/<name>/SKILL.md`），嵌套目录不会被发现。
- **改路径时注意两处**：`cordis.patch.yml` 里的 `bundledSkillDir`，以及 `persona` 里写死的
  `D:\Learning-Notes`。若知识库搬家，这两处都要改，然后再重跑一次安装。

### 重新应用 / 卸载

- 重新应用：`plugin_manager` → `install_bundle`，target 填
  `D:\Learning-Notes\.dsh\preset-obsidian-notes`。
- 禁用/卸载：`plugin_manager` → `set_bundle`（enabled: false）或 `remove_bundle`，
  target 填 `@local/dsh-obsidian-notes-preset`；随后 `C:\Users\dalaotian\.dsh\profiles\desktop\package.json`
  里对应的 `dependencies` 与 `bundles` 项会被移除。

### 版本管理

本目录**未**被 `.gitignore` 忽略，会随 Vault 一起被 git 记录（`obsidian-git` 的
`vault backup:` 提交也会带上它）。如果不希望它进版本库，把 `.dsh/` 加进 `.gitignore`
即可——但那样换机器就要重新安装，也无法一起同步 skill 的改动。
