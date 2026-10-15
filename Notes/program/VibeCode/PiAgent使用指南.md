# Pi Agent 使用指南

> 适用版本：**pi 1.1.0**（1.0 系列大版本，2026-10-07 发布）
> 最后更新：2026-10-10
> 官方仓库：[earendil-works/pi](https://github.com/earendil-works/pi)　官网/文档：[pi.dev](https://pi.dev/docs/latest)　包目录：[pi.dev/packages](https://pi.dev/packages)
> npm 包名：`@earendil-works/pi-coding-agent`（原 `@mariozechner/...` 已更名）

本篇只讲 **pi 自身**——它的设计哲学、内置能力、配置与用法。第三方扩展只在最后一节按需推荐。

---

## 一、pi 是什么

**pi** 是一款极简、有主见（opinionated）的终端 AI 编码代理。作者 Mario Zechner（badlogic，libGDX 作者），现由 **Earendil** 公司维护（Armin Ronacher 团队参与），Mario 仍是股东并主管技术。

一句话哲学：**"核心保持极小，把工作流交给扩展/技能/包去长"**。它不在核心里堆功能，而是给你一副干净的骨架，缺什么自己补。

### 1.1 默认形态

- **默认只给模型 4 个工具**：`read` / `write` / `edit` / `bash`（`grep` / `find` / `ls` 等只读工具按需开启）
- **渐进式披露**：复杂能力可放进扩展、skill 或脚本里，agent 需要时再调用，只在必要时付出 token 成本
- **自扩展**：pi 可以直接给自己写 TypeScript 扩展；社区能力通过 Pi Packages 补充
- **四种运行模式**：交互 TUI、print/JSON（`pi -p`，无头）、RPC（进程集成）、SDK（嵌入自己的应用）
- **无内置权限系统**：默认以启动用户的权限裸跑；需要隔离时官方建议容器化（Docker / micro-VM / OpenShell），或装权限类扩展

官方明确"**不做**"的清单（由扩展补）：子代理、权限弹窗、plan mode、todo、后台 bash。这是**设计选择**，不是缺陷。

### 1.2 重要版本线：0.87 → 0.99 → 1.0 → 1.1

理解 1.0 之后的形态，必须先知道 0.99/1.0 把哪些能力**收进了本体**：

| 版本 | 关键变化 |
|---|---|
| 0.99 | **内置 MCP + Codemode + tool search**（作为"内置扩展"随包发布）、系统主题、Sign in with ChatGPT、虚拟模型、classifier 模型 |
| 1.0 | **全屏 TUI 成为默认**、Codemode 瘦身约 40% prompt token、Codemode 图像生成、MCP OAuth 加固、`quietStartup: "header"`、Anthropic 复制代码登录 |
| 1.0.x | 工具通配符 `*` 与 `--no-mcp`、Codemode 图片落盘、Azure provider 更名、Nix flake、MCP 项目级覆盖、CIMD OAuth、任意工具的自定义渲染器 |
| 1.1 | **程序状态上报（OSC 7501）**、`--tools` 支持 `+name/-name` 增量调整、Claude Haiku 5.5、GPT-6 Luna classifier、llama.cpp 原生决策模型 |

> 因此：**搜索"pi + MCP"时命中的 `pi-mcp-adapter` 类扩展教程已过时**——MCP 现在是本体能力（见第五节）。本机旧配置里若还留着 pi-mcp-adapter，两条路径会同时生效、同名工具出现两次，排查前先确认走的是哪条。

### 1.3 monorepo 包结构（嵌入开发时才需要关心）

| 包 | 作用 |
|---|---|
| `@earendil-works/pi-coding-agent` | 交互式终端编码代理 CLI（日常用的就是它） |
| `@earendil-works/pi-agent-core` | Agent 运行时（工具调用、状态管理），可嵌入自己的应用 |
| `@earendil-works/pi-ai` | 统一多供应商 LLM API（OpenAI / Anthropic / Google …） |
| `@earendil-works/pi-tui` | 差分渲染的终端 UI 库 |

---

## 二、安装与升级

### 2.1 安装

```bash
# npm 全局安装（--ignore-scripts 禁用依赖生命周期脚本，pi 正常安装不需要它们）
npm install -g --ignore-scripts @earendil-works/pi-coding-agent

# 一键安装器（macOS / Linux，会装"受管安装"，钉住全部依赖）
curl -fsSL https://pi.dev/install.sh | sh

# Nix（1.0.1+）
nix run github:earendil-works/pi/stable
```

> `pi update` 在 npm 全局安装上会**建议迁移到安装器的受管安装**（受管安装钉住依赖、原子更新、只保留新旧两个版本）。npm 安装不再附带 `npm-shrinkwrap.json`，依赖不钉死。

### 2.2 升级命令族

```bash
pi update                 # 只更新 pi 本体（= pi update --self）
pi update --extensions    # 只更新扩展包 + 对齐钉住的 git ref
pi update --all           # 本体 + 包一起
pi update --models        # 只刷新模型目录
pi update npm:@foo/bar    # 更新单个包
```

装包可钉版本：`pi install npm:pkg@x.y.z` 或 `pi install git:host/user/repo@ref`。

### 2.3 Windows 注意

- pi **需要 bash**：自动查找顺序为 `settings.json` 的 `shellPath` → Git Bash（`C:\Program Files\Git\bin\bash.exe`）→ PATH 上的 `bash.exe`。装了 Git for Windows 即开箱可用。
- 1.0 起另有**原生 `powershell` 工具**（Windows 可选），可在 `defaultTools` 里用 `powershell` 取代或补充 `bash`。
- Windows 路径在 JSON 里必须用正斜杠或双反斜杠转义。

```json
{ "shellPath": "C:/Program Files/Git/bin/bash.exe" }
```

### 2.4 认证

```bash
# 方式一：环境变量 API key
export ANTHROPIC_API_KEY=sk-ant-...
pi

# 方式二：交互内登录（订阅 / API key / OAuth 都走这里）
pi
/login
```

`/login` 支持订阅登录（Claude Pro/Max、ChatGPT Plus/Pro、GitHub Copilot）、API key 落盘（`~/.pi/agent/auth.json`）、OAuth。1.0 起 `/login` 顶层还提供 **Radius** 与 **Anthropic 复制代码登录**（浏览器在另一台机器时用）。

模型切换：`/model` 或 `Ctrl+L`；强制刷新模型目录：`pi update --models`。

### 2.5 网络（代理）

pi 本体支持代理设置（全局）：

```json
{ "httpProxy": "http://127.0.0.1:7897" }
```

> 注意：这只作用于 **pi 自己**的请求。`pi install` 走的是 npm，npm **不读系统代理**，需要在 `~/.npmrc` 里单独写 `proxy` / `https-proxy`（否则走直连，装大体积原生包必超时）。

---

## 三、四种运行模式

| 模式 | 入口 | 用途 |
|---|---|---|
| 交互 TUI | `pi` | 日常使用；**1.0 起默认全屏**，`tuiMode: "regular"` 或 `--tui-mode regular` 回到普通滚动缓冲 |
| Print | `pi -p "..."` | 单轮无头执行，stdout 出结果；脚本化/验证首选 |
| JSON | `pi --mode json` | 逐行事件输出，供外部程序消费 |
| RPC | `pi --mode rpc` | stdin/stdout 上的 RPC，进程集成 |

Print 模式还会读取管道输入并合并进初始提示：

```bash
cat README.md | pi -p "总结这段文字"
pi -p @screenshot.png "这张图里是什么？"
```

SDK 见 1.3 的包结构，可在自己的应用里嵌入 pi 的 agent 循环。

---

## 四、内置工具与 Codemode（核心能力）

### 4.1 内置工具

| 工具 | 作用 |
|---|---|
| `read` | 读文本文件与支持的图片 |
| `bash` | 执行 shell 命令 |
| `powershell` | Windows 上执行 PowerShell 命令 |
| `edit` | 对已有文件做精确文本替换 |
| `write` | 新建或覆盖文件 |
| `grep` | 搜索文件内容 |
| `find` | 按 glob 查找路径 |
| `ls` | 列目录 |

**默认启用**为 `read` / `bash` / `edit` / `write`；`grep` / `find` / `ls` / `powershell` / `codemode` 通过 `defaultTools` 或 `--tools` 开启。

选择工具的三条路径：

```bash
pi --tools read,bash,edit,write "..."     # 严格白名单（替换默认）
pi --tools +codemode,-write "..."          # 1.1：增量调整默认集（加 codemode、去 write）
pi --exclude-tools 'mcp__*' "..."          # 从结果里剔除（支持通配符）
pi --no-builtin-tools                      # 关掉内置工具，保留扩展工具
pi --no-tools                              # 全关
```

对应设置项 `defaultTools`：

```json
{ "defaultTools": ["read", "bash", "edit", "write", "+codemode"] }
```

### 4.2 Codemode（0.99 起，1.0 瘦身）

`codemode` 让模型**写一段 JavaScript 去调用其它工具**，在 **QuickJS 沙箱**里跑。核心价值：**只有脚本的输出回到模型上下文**——于是可以并行调用、在返回前过滤大输出、大幅省 token。

```bash
# 不依赖 MCP 也能单独启用
pi --tools +codemode    # 或 settings.json: "defaultTools": ["+codemode"]
```

脚本内的全局对象：

| 全局 | 作用 |
|---|---|
| `tools.<name>(args)` | 调用任一工具（`bash` / `read` / MCP 工具…）；名字里非法字符变 `_` |
| `text(v)` / `image(v)` | 往输出里加文本 / 图片 |
| `console.log(...)` | 追加到 `<console_output>` 块 |
| `store(k,v)` / `load(k)` | 跨 codemode 调用保存小 JSON 值 |
| `ALL_TOOLS` | 全部可调用工具（含描述未列出的） |
| `searchTools(query,{limit,namespace})` | BM25 排序检索工具（异步） |
| `describeTool(name)` / `describeNamespace(name)` | 取单个工具 / 一个命名空间（如某 MCP server）的描述与声明 |
| `models` | 调用非 LLM 模型：classifier、图像生成 |

`models` 的三种用法：

```js
// 1) 分类：一次调用回答多个问题（choice / score / bool）
const jev = await models.getModelOfType("classifier", "typesafe", "jev-latest");
const r = await models.classify(jev, {
  state: { message: "..." },
  questions: {
    sentiment: { type: "choice", instructions: "用户情绪？",
                 criteria: { positive: "满意", negative: "不满", neutral: "中性" } },
  },
});

// 2) 图像生成（用会话凭据调图像模型，结果用 image() 展示）
const imgs = await models.generateImages(modelInfo, { input: [{ type: "text", text: "..." }] });
image(imgs.output[0]);

// 3) 查目录
await models.getAvailableOfType("classifier");   // 有可用凭据的
```

关键点：

- **只有脚本输出进模型上下文**——因此适合"跑 10 个命令只汇报一行"。
- `bash` 的**结构化输出**：脚本里拿到 `{ output, truncated, full_output_path?, exit_code, wall_time_seconds }`，`output` 最多 **1 MiB**（模型直连只看到 2000 行 / 50 KB）。
- `codemode` 描述里列出的工具声明共享约 **3000 token** 预算（`codemode.inlineBudget`），所以描述不会随 MCP server 连接而变化。
- 错误信息会**给出恢复方法**（拼错的工具名会提示最接近的名字）。

### 4.3 Tool search 与工具暴露（exposure）

`tool_search` 是另一个内置扩展：它**检索"未声明给模型"的工具，并把命中项声明给下一次调用**。与 MCP 配合用于"大工具集、不想常驻系统提示词"的场景。工具暴露级别（`exposure`）：

| 级别 | 行为 | 典型用途 |
|---|---|---|
| `codemode`（默认） | 只能从 codemode 脚本调用，不声明给模型 | 一般 MCP server |
| `deferred` | 直到 `tool_search` 命中才声明 | 大 server，发现后想直接调用 |
| `direct` | 像内置工具一样直接声明给模型 | 小而常用的工具集 |
| `hidden` | 注册但不可达 | 临时停用 |

`toolExposure` 可按工具名/通配符细粒度覆盖，例如：

```json
{
  "mcpServers": {
    "github": {
      "url": "https://api.githubcopilot.com/mcp/",
      "exposure": "deferred",
      "toolExposure": { "search_code": "direct", "get_*": "codemode", "delete_*": "hidden" }
    }
  }
}
```

---

## 五、内置 MCP（0.99 起，1.0 加固）

pi **本体**支持 MCP，走 **stdio 或 streamable HTTP**（旧 SSE 传输不支持）。这与 0.99 之前的第三方 `pi-mcp-adapter` 扩展是**两条不同路径**——排查问题前先确认哪条在暴露工具。

### 5.1 配置文件与优先级

| 位置 | 作用域 |
|---|---|
| `~/.pi/agent/mcp.json` | 用户全局（推荐写这里） |
| `.pi/mcp.json` | 项目级（**项目信任后**才读取；同名条目覆盖用户级） |

项目条目若**不含** `command` / `url` / `type`，则只覆盖同名用户级 server 的 `enabled` / `exposure` / `toolExposure`，其余（`env` / `headers` / `auth`）保留——用于"某个项目里关掉某 server"。

### 5.2 命令行管理

```bash
pi mcp add filesystem -- npx -y @modelcontextprotocol/server-filesystem .
pi mcp add docs --url https://example.com/mcp --bearer-token-env-var DOCS_TOKEN
pi mcp add -l tools --env API_KEY='${TOOLS_KEY}' -- uvx tools-mcp   # -l = 写项目级
pi mcp list [--json]          # 连接每个启用的 server，打印状态/工具/错误
pi mcp login <server>         # OAuth 登录（默认等 300s）
pi mcp logout <server>
pi mcp remove <server>
```

交互内用 `/mcp` 查看连接、登录、重连、改 exposure、启停 server；会话外改动后 `/reload`。

### 5.3 server 配置项

stdio：`command` / `args` / `env` / `cwd`。HTTP：`url` / `headers` / `oauth`。两者通用：

- `timeout`：**单请求超时秒数（默认 60）**，进度通知会重置
- `enabled: false`：保留条目但不连接
- `exposure` / `toolExposure`：工具暴露级别（见 4.3）
- `description`：一句话说明，用于系统提示词里的 server 列表、tool search 排序、`describeNamespace()`

### 5.4 迁移与 OAuth

- 迁移：Claude Desktop / Claude Code / Cursor 的 `mcpServers` **直接复制**；VS Code 从顶层 `servers` 搬、`${input:...}` 改环境变量；Codex TOML 转 JSON；OpenCode `type: local/remote` 分别转 stdio/url。
- OAuth 加固（1.0）：`oauth.authServerMetadataUrl`、RFC 9207 `iss` 校验、凭据**按 server 名+URL 分开存**、step-up 登录保留已授 scope；`clientRegistration: "cimd"`（1.0.1）用 pi.dev 的 Client ID 元数据文档识别 pi。

### 5.5 本机实测配置（`~/.pi/agent/mcp.json`）

采用**内置 MCP** 格式（注意 `timeout` 单位是秒、`exposure` 是内置概念，与旧 `pi-mcp-adapter` 的 `requestTimeoutMs` / `lifecycle` 不同）：

```json
{
  "mcpServers": {
    "maya-mcp": {
      "type": "stdio",
      "command": "C:/Users/dalaotian/Documents/maya/scripts/mayaMCP/mayaMcpServer/maya_mcp_server.exe",
      "timeout": 120,
      "exposure": "direct",
      "description": "Maya 场景操作与脚本执行（MayaMCP）。",
      "enabled": true
    },
    "mobu-mcp": {
      "type": "stdio",
      "command": "D:/Code/MoBuMCP/.venv/Scripts/python.exe",
      "args": ["D:/Code/MoBuMCP/server/mobu_mcp_server.py"],
      "timeout": 120,
      "exposure": "direct",
      "description": "MotionBuilder 场景操作与脚本执行（MoBuMCP）。",
      "enabled": true
    },
    "context7": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp"],
      "exposure": "direct",
      "description": "查询最新版本的库与框架文档及代码示例。",
      "enabled": true
    },
    "grep": {
      "url": "https://mcp.grep.app",
      "exposure": "direct",
      "description": "在公开 GitHub 仓库中搜索真实代码片段。",
      "enabled": true
    }
  }
}
```

配置要点：

- **`exposure: "direct"`**：本机把 DCC 等工具直接声明给模型（免检索）；工具少而常用时合适。工具数量大时改成 `codemode`（默认）或 `deferred` 更省 token。
- **`timeout: 120`**：DCC 里跑重脚本（加载 DNA 等）默认 60s 不够，放宽到 2 分钟。
- DCC 类前提：MoBu 侧监听器需在 MoBu GUI 内手动启动（TCP 4600），播放/模态框会阻塞 OnUIIdle 任务。

验证：

```bash
pi -p "调用 mcp 工具检查 Maya 与 MoBu 状态"
# Maya 2024 → {'maya_version': '2024', 'python_version': '3.10.8 ...'}
# MoBu 2019 → {"connected": true, 'mobu_version': 19000.0, ...}
```

> 一级工具名会做 server 前缀化，例如 `mcp__radius__search`。codemode 脚本里把它写成 `tools.mcp__radius__search`。

---

## 六、会话：树、分支、压缩

会话自动存到 `~/.pi/agent/sessions/`，按工作目录组织。

```bash
pi -c                    # 继续最近一次会话
pi -r                    # 浏览并选择会话
pi --session <path|id>   # 指定会话文件或 ID
pi --fork <path|id>      # 从一个会话 fork 出新会话
pi --no-session          # 临时会话，不保存
pi --name "my task"      # 设置会话显示名
```

会话内命令：

| 命令 | 作用 |
|---|---|
| `/session` | 显示会话文件、ID、消息数、token、成本 |
| `/tree` | 跳转到会话树的任意节点并从那里继续（可汇总被放弃的分支） |
| `/fork` | 从某条更早的用户消息新建会话 |
| `/clone` | 把当前活跃分支复制成新会话文件 |
| `/compact [prompt]` | 手动压缩上下文，可带自定义指令 |
| `/export [file]` / `/import <file>` | 导出（HTML/JSONL）/ 导入会话 |
| `/share` | 上传为私有 GitHub gist，生成可分享 HTML 链接 |
| `/resume` / `/new` / `/name <name>` | 恢复 / 新建 / 命名 |

- **压缩（compaction）**：超过阈值自动压缩旧消息；`compaction.enabled` / `reserveTokens` / `keepRecentTokens` 可调。溢出（overflow）时会压缩后重试一次。
- **分支汇总**：`/tree` 导航时可为被放弃的分支生成摘要（`branchSummary.*`）。

### 消息队列（回合中可继续投喂）

| 操作 | 作用 |
|---|---|
| `Enter` | 排队一条**转向（steering）**消息，本轮工具调用结束后送达 |
| `Alt+Enter` | 排队一条**跟进（follow-up）**消息，agent 全部工作结束后送达 |
| `Esc` | 中止，并把已排队消息还原到编辑器 |
| `Alt+Up` | 取回已排队消息 |

投递时机由 `steeringMode` / `followUpMode`（`all` / `one-at-a-time`）控制。

### 项目信任（Project Trust）

首次进入**含项目级配置/资源**的目录时，pi 会询问是否信任。信任后才加载 `.pi/settings.json`、`.pi` 资源、安装缺失的项目包、执行项目扩展。决定存 `~/.pi/agent/trust.json`。无头模式（`-p` / JSON / RPC）不弹窗，按 `defaultProjectTrust`（`ask` / `always` / `never`）处理；单次可 `-a` / `-na` 覆盖。

---

## 七、上下文与可扩展资源

### 7.1 上下文文件（AGENTS.md）

启动时加载：

- `~/.pi/agent/AGENTS.md`（全局）
- 从当前目录向上逐级父目录的 `AGENTS.md` 或 `CLAUDE.md`
- 当前目录

若某目录存在 `AGENTS.override.md`，该目录**改用它**（其余目录照常叠加）。用于写项目约定、命令、安全规则。`-nc` / `--no-context-files` 关闭。

### 7.2 系统提示词

- `.pi/SYSTEM.md`（项目）/ `~/.pi/agent/SYSTEM.md`（全局）：**替换**默认系统提示词
- `APPEND_SYSTEM.md`（同上两处）：**追加**

### 7.3 技能 / 提示模板 / 主题

- **Skills**：Markdown 程序性知识，作为 `/skill:name` 命令可用。
- **Prompt templates**：`/templatename` 展开。
- **Themes**：1.0 起默认 **system 主题**（取终端调色板），另有 `dark` / `light` 与自定义 JSON 主题。

### 7.4 扩展（Extensions）

TypeScript 模块，**无需编译**（jiti 加载）。入口：`~/.pi/agent/extensions/*.ts`（全局）或 `.pi/extensions/*.ts`（项目，信任后加载）。快速试跑用 `pi -e ./my-extension.ts`。

能力：注册自定义工具（`pi.registerTool`）、拦截/阻止工具调用、注入上下文、自定义压缩、`ctx.ui` 交互、自定义 TUI 组件、注册命令/快捷键/flag、状态持久化、自定义渲染。

```typescript
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

export default function (pi: ExtensionAPI) {
  pi.on("tool_call", async (event, ctx) => {
    if (event.toolName === "bash" && event.input.command?.includes("rm -rf")) {
      const ok = await ctx.ui.confirm("危险!", "允许 rm -rf？");
      if (!ok) return { block: true, reason: "Blocked by user" };
    }
  });

  pi.registerTool({
    name: "greet", label: "Greet", description: "按名字打招呼",
    parameters: Type.Object({ name: Type.String() }),
    async execute(id, params) {
      return { content: [{ type: "text", text: `Hello, ${params.name}!` }], details: {} };
    },
  });
}
```

> 扩展以你的完整权限运行、可执行任意代码。只装信任来源的扩展。`/reload` 可热重载自动发现位置的扩展。

### 7.5 Pi Packages

扩展 / 技能 / 提示模板 / 主题的**打包分发单位**（npm / git / 本地路径）。

```bash
pi install npm:@example/pi-tools@1.0.0
pi install git:github.com/example/pi-tools@v1
pi install ./local-package
pi -e npm:@example/pi-tools     # 仅本次运行加载，不入 settings
pi list                         # 已装包
pi remove npm:@example/pi-tools
pi config                       # 启/停包内资源（含内置扩展）
```

个人安装写入 `~/.pi/agent/settings.json` 的 `packages`；`-l` 写项目级 `.pi/settings.json`（信任后读取）。包可声明自己的运行时依赖。

---

## 八、模型与 Provider

### 8.1 选择与切换

- `/model`（或 Ctrl+L）切换模型；`/scoped-models` 管理 Ctrl+P 循环集合；`--models` / `enabledModels` 限定循环范围
- 模型可带思考等级简写：`--model sonnet:high`
- 刷新模型目录：`pi update --models`

### 8.2 思考等级

`off` / `minimal` / `low` / `medium` / `high` / `xhigh` / `max`。Shift+Tab 循环切换。默认在 `defaultThinkingLevel` 设置。可用 `thinkingBudgets` 为各等级定制 token 预算：

```json
{ "thinkingBudgets": { "minimal": 1024, "low": 4096, "medium": 10240, "high": 32768 } }
```

### 8.3 自定义 Provider / Model（`~/.pi/agent/models.json`）

支持 Ollama / vLLM / LM Studio / 各类代理。最小示例（本地模型只需 `id`）：

```json
{
  "providers": {
    "ollama": {
      "baseUrl": "http://localhost:11434/v1",
      "api": "openai-completions",
      "apiKey": "ollama",
      "compat": { "supportsDeveloperRole": false, "supportsReasoningEffort": false },
      "models": [{ "id": "llama3.1:8b" }, { "id": "qwen2.5-coder:7b" }]
    }
  }
}
```

- 支持的 API：`openai-completions`、`openai-responses`、`anthropic-messages`、`google-generative-ai`
- `apiKey` / `headers` 支持命令执行（`!cmd`）、环境插值（`$VAR` / `${VAR}`）、字面量
- 可**覆盖内置 provider 的 baseUrl**（走代理）而不重定义模型；`modelOverrides` 可微调内置模型
- 文件每次打开 `/model` 时重载，改完无需重启

### 8.4 缓存与虚拟模型

- **缓存预热**：`cacheWarming`（`off` / `streaming` / `idle`）在模型声明了缓存生命周期、且预计省下 ≥ $0.05 时保持 prompt 缓存热
- **缓存 miss 提示**：`showCacheMissNotices` 开启后显示显著缓存 miss、压缩用量等
- **虚拟模型**（0.99 实验性）：扩展可注册一个"虚拟模型"，**按请求路由到不同物理模型**（配合 classifier 做路由）

---

## 九、配置项速查（`~/.pi/agent/settings.json`）

| 分类 | 键 | 说明 |
|---|---|---|
| 模型 | `defaultProvider` / `defaultModel` / `defaultThinkingLevel` | 启动默认 |
| 模型 | `enabledModels` / `modelThinkingLevels` / `thinkingBudgets` | 循环集合 / 每模型思考等级 / 预算 |
| 工具 | `defaultTools` | 启动工具集；支持 `+name` / `-name` 增量 |
| 工具 | `codemode.mode` / `codemode.inlineBudget` | codemode 行为与声明预算 |
| UI | `tuiMode`（`regular` / `fullscreen`）、`fullscreenExitOutput`、`fullscreenScrollbar` | 全屏相关 |
| UI | `theme`、`quietStartup`、`collapseChangelog`、`editorPaddingX`、`outputPad` | 外观 |
| 交互 | `steeringMode` / `followUpMode` / `externalEditor` / `doubleEscapeAction` / `treeFilterMode` | 行为 |
| 压缩 | `compaction.enabled` / `reserveTokens` / `keepRecentTokens` | 自动压缩 |
| 重试 | `retry.enabled` / `maxRetries` / `baseDelayMs` / `retry.provider.*` | 自动重试 |
| 网络 | `httpProxy` | 代理（全局） |
| Shell | `shellPath` / `shellCommandPrefix` / `npmCommand` | Windows 常用 |
| 会话 | `sessionDir` | 会话目录 |
| 资源 | `packages` / `extensions` / `skills` / `prompts` / `themes` | 资源来源（支持 glob 与 `!` 排除） |
| 信任 | `defaultProjectTrust` | `ask` / `always` / `never`（仅全局） |

项目设置 `.pi/settings.json` 覆盖全局（对象**合并**）。

---

## 十、常用命令与快捷键

### 10.1 斜杠命令（节选）

`/login` `/logout` · `/model` `/scoped-models` `/settings` · `/resume` `/new` `/name` `/session` `/tree` `/fork` `/clone` `/compact` `/export` `/import` `/share` · `/copy` `/reload` `/hotkeys` `/changelog` `/quit` · `/mcp` · `/trust` · `/llama` · `/skill:name` · `/templatename`

### 10.2 编辑与快捷键

| 操作 | 方式 |
|---|---|
| 引用文件 | 输入 `@` 模糊搜索 |
| 路径补全 | `Tab` |
| 多行输入 | `Shift+Enter`（Windows Terminal 用 `Ctrl+Enter`） |
| 粘贴图片 | `Ctrl+V`（Windows `Alt+V`），或拖入终端 |
| 复制回复 | `Ctrl+X`（`/tree` 中复制选中消息） |
| 外部编辑器 | `Ctrl+G` |
| 运行 shell | `!command`（输出发给模型）/ `!!command`（不发） |
| 切换思考等级 | `Shift+Tab` |
| 全屏查找 | `Ctrl+Shift+F` |
| 双击 Esc | 打开 `/tree`（默认） |

---

## 十一、坑点与注意事项

1. **MCP 有两条路径**：本体内置 MCP 与第三方 `pi-mcp-adapter`。两者都装会**同名工具出现两次**；排查"改了配置不生效"前先确定哪条在起作用（`pi --version` ≥ 1.0 + 看 `settings.json` 的 `packages`）。
2. **内置 MCP 的 `mcp.json` 优先级**与旧 adapter 不同：仅 `~/.pi/agent/mcp.json`（用户）与 `.pi/mcp.json`（项目，需信任）。旧路径 `~/.config/mcp/mcp.json` 对内置 MCP 无效。
3. **`timeout` 是秒**（默认 60），DCC 重脚本要调大（本机 120）。
4. **`exposure` 决定工具怎么到模型**：`direct` 免检索但常驻 token；工具多时用 `codemode` / `deferred`。
5. **`--tools` 默认不清除 MCP 工具**，除非某项以 `mcp__` 开头；用 `--no-mcp` 或 `--exclude-tools 'mcp__*'` 才彻底关掉。
6. **`--no-extensions` 会连内置扩展一起关**（含 llama.cpp、mcp、codemode）；要单独留用 `pi -ne -e builtin:mcp`。
7. **工具输出守卫**：模型直连看到的工具输出截断到 2000 行 / 50 KB，超出落盘临时文件（路径随结果返回）；但 codemode 脚本里看得到最多 1 MiB。
8. **无权限系统**：重要仓库使用前装权限扩展（本机已装 `@gotgenes/pi-permission-system`）或容器化。
9. **Windows npm 全局前缀**：本机已迁至 `%LOCALAPPDATA%\npm-global`，`pi` / `pi install` 正常更新，**无需提权**。
10. **npm 与代理**：npm 不读系统代理，`~/.npmrc` 需写 `proxy` / `https-proxy`（否则装大包超时）。
11. **各 pi session 各自拉起独立的 MCP server 进程**（不跨 session 共享），多开 pi 时注意 DCC 监听端口冲突。

---

## 十二、扩展推荐（按 1.1 现状）

**先认清格局**：0.99/1.0 把 **MCP、Codemode、tool search、全屏 TUI、系统主题、虚拟模型** 收进了本体，所以过去"必装"的一批扩展现在**已被内置取代**——最典型的是 `pi-mcp-adapter`，**不要再装**（改配内置 `mcp.json` 即可）。

pi 仍然缺、且值得靠扩展补的能力如下。优先挑下载量大、维护活跃的。

### 12.1 强烈建议（补核心缺口）

| 包                                                         | 作用                               | 为什么                                                                                                           |
| --------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **@gotgenes/pi-permission-system**                        | 系统化权限审批（危险命令/敏感文件拦截）             | pi 无内置权限系统，这是最刚的缺口；**本机已装**                                                                                   |
| **pi-subagents**（nicobailon）或 **@tintinweb/pi-subagents** | 子代理（链式/并行执行、编排）                  | pi 明确不内置子代理。nicobailon 版是目录里下载量最高的编排平台；tintinweb 版是 Claude Code 1:1 风格（`Agent` / `steer_subagent` / `resume`） |
| **pi-lens**                                               | 实时代码反馈：LSP / linter / 格式化 / 类型检查 | pi 无内置 LSP，是"改完不知道对不对"的主要短板                                                                                   |

### 12.2 按需选装

| 包 | 作用 |
|---|---|
| **@plannotator/pi-extension** | 文件式 plan mode + 浏览器审阅 UI（pi 不做 plan mode） |
| **@juicesharp/rpiv-todo** | todo 工具 + 实时面板，重建自对话、耐 compaction |
| **@juicesharp/rpiv-ask-user-question** | 结构化向用户提问（对应"权限弹窗/交互"缺口） |
| **pi-web-access** / **pi-web-search** | 网页搜索/抓取、GitHub clone、PDF、YouTube；本体只做代码 |
| **pi-hermes-memory** / **pi-memory** | 跨会话持久记忆 + 会话搜索（pi 裸装是"金鱼记忆"） |
| **@ayulab/pi-rewind** | `/rewind` 检查点回滚（每轮 Git 快照，三档恢复范围） |
| **pi-background-tasks** | 后台任务（pi 明确不内置 background bash） |
| **pi-simplify** | 审查最近改动代码的质量 |
| **@narumitw/pi-usage** | 用量/成本展示 |
| **@langfuse/pi-observability-plugin** / **@langchain/langsmith-pi-extension** | 可观测性：把会话与调用上报到 Langfuse / LangSmith |
| **context-mode** / **billion-context** | 上下文压缩 / 大上下文策略（与内置 codemode 互补） |

### 12.3 与本机相关的两点

- 本机当前 `settings.json` 的 `packages` **只有 `@gotgenes/pi-permission-system`**，工具集为 `read/bash/powershell/edit/write/grep/find/ls/codemode`，MCP 走内置且四个 server 全 `direct` 暴露。**注意常驻 token 成本**：MCP 工具越多，`direct` 越吃系统提示词——工具变多时考虑改回 `codemode` 或 `deferred`。
- 若想恢复"子代理 + LSP + 记忆"这套组合，按 12.1 / 12.2 用 `pi install npm:<包名>` 装即可；试装可用 `pi -e npm:<包名>` 只在本次会话加载。

```bash
# 推荐装法
pi install npm:@gotgenes/pi-permission-system
pi install npm:pi-lens
pi install npm:pi-subagents
pi update --extensions        # 之后统一更新
```

---

## 相关笔记

- [ClaudeCode](ClaudeCode.md)
- [opencode](opencode.md)
- [HermesAgent使用指南](HermesAgent使用指南.md)
- [vibe-coding-guide](vibe-coding-guide.md)
