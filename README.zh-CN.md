<h1 align="center"><img src="./assets/logo.svg" width="36" height="36" alt="" align="absmiddle">Prompt Research</h1>

<p align="center"><strong>输入一个网址，看看 GEO 用户会怎样搜索你的产品。</strong><br>
在 Codex、Claude Code 或 Cursor 中收集搜索词和 AI 联网检索词，按主题与搜索意图分组，保留每条结果的来源。主要是为了 GEO & SEO </p>

<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong>
</p>
<p align="center">
  <a href="https://promptresearch.online/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=prompt-research&amp;utm_content=readme_zh_badge"><img alt="Prompt Research Online" src="https://img.shields.io/badge/Prompt_Research-Online-5be584?labelColor=0b0c0e"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-16a34a"></a>
  <a href="https://agentskills.io/"><img alt="Agent Skills: SKILL.md" src="https://img.shields.io/badge/Agent_Skills-SKILL.md-6b7280"></a>
  <a href="https://www.sandbase.ai/"><img alt="Sandbase API" src="https://img.shields.io/badge/Sandbase-API-2563eb"></a>
</p>

<a id="preview"></a>
## 报告预览

> prompt research 下 example.com

Prompt Research 会读取页面，从原文中确认核心关键词，再收集相关查询、合并重复结果，按主题和搜索意图分组。完整示例见 [Adobe Firefly 示例报告](https://promptresearch.online/report/b6ffba46-4442-4777-899c-43757da6f321)，共 375 条结果。

<p align="center">
  <a href="https://promptresearch.online/">
    <img src="./assets/home.jpg" alt="Prompt Research 在线版首页" width="100%">
  </a>
</p>


<a id="quick-start"></a>
<a id="skill"></a>
## 快速开始

准备好 Node.js 20.19+ 和 npm，安装 Skill 并选择对应的客户端。Skill 已包含运行脚本，无需另装 MCP。

```sh
npx skills add https://github.com/JeffLi1993/aeo-prompt-research --skill prompt-research
```

在 Codex、Claude Code 或 Cursor 里输入：

```
prompt research 下 example.com
```

首次使用时，在自动打开的本机浏览器页面输入 Sandbase API Key。选择是否保存，再点 **Continue**，原任务会继续运行。已设置 `SANDBASE_API_KEY` 的进程会跳过配置。请勿在聊天窗口粘贴 Key。

[新注册 Sandbase 领 $5 API 额度](https://www.sandbase.ai/login?promo=3M5H4B6NT7) · [试用在线版](https://promptresearch.online/)

实际调用可能收费。没有桌面浏览器时，请为运行客户端的进程配置环境变量。升级旧版 Skill 时，请重新执行安装命令并允许更新。

<a id="cli"></a>
## 命令行 CLI

准备好 Node.js 20.19 或更高版本和 npm。[下载预编译 ZIP](https://github.com/JeffLi1993/aeo-prompt-research/releases/latest/download/prompt-research.zip)，解压后在项目根目录运行 `npm run setup`。按**空格**选择客户端，按**回车**确认。首次研究时再连接 Sandbase。

ZIP 已包含可执行文件。如果你克隆了源码仓库，首次运行同一条命令时会自动安装锁定版本的依赖并构建 CLI。

| 常用操作 | 命令 |
| --- | --- |
| 指定客户端，可按需删减 | `npm run setup -- --clients codex,claude,cursor` |
| 查看凭证来源 | `node dist/prompt-research.mjs auth --status` |
| 更换已保存的 Key | `node dist/prompt-research.mjs auth` |
| 手动在终端隐藏输入并保存 Key | `node dist/prompt-research.mjs auth --terminal` |
| 预估请求次数，不调用 API | `node dist/prompt-research.mjs run example.com --dry-run` |

安装后在项目根目录运行。默认研究美国市场，语言为英语。

```sh
# 生成 Markdown 报告
node dist/prompt-research.mjs run example.com --format md

# 研究德国市场，最多发出 120 次 HTTP 请求，导出为 CSV
node dist/prompt-research.mjs run example.com --country de --language de --mode full --max-requests 120 --format csv > prompts.csv
```

| 模式 | 数据来源 |
| --- | --- |
| `quick` 快速 | Google 自动补全、Google Trends |
| `standard` 标准（默认） | 在快速模式基础上，增加 Ahrefs 相关词、匹配词，以及 OpenAI、Claude 和 Gemini 的联网检索词 |
| `full` 完整 | 在标准模式基础上，增加页面自然排名关键词、Google 相关问题（PAA）和更多自动补全扩展查询 |

默认输出 JSON，进度信息写入标准错误流。部分数据源失败或分类未完成时，可查看报告中的 `errors` 字段。

<a id="mcp"></a>
## MCP 工具

MCP 服务使用 stdio 通信。接入其他客户端时，启动命令填 `node`，参数依次填已安装文件 `~/.prompt-research/prompt-research.mjs` 的绝对路径和 `mcp`。请把 `~` 展开为用户主目录。

| 工具 | 用法 |
| --- | --- |
| `research_start` | 提交一次网址，保存返回的任务 `id`。 |
| `research_status` | 使用 `id` 每隔几秒查询进度。 |
| `research_results` | 用 `offset` 和 `limit` 分页，用 `topic` 或 `intent` 筛选。 |
| `research_export` | 将 `json`、`csv` 或 `md` 文件保存到本地任务目录。 |
| `research_cancel` | 停止后续请求。已经提交的调用仍可能计费。 |

客户端断开后，本地任务可以继续运行。重新连接后用原任务 ID 查询即可，无需重复提交。电脑关机后，未完成的任务不会自动恢复。

<a id="sdk"></a>
## JavaScript SDK

在源码目录运行 `npm ci && npm run build`，设置环境变量 `SANDBASE_API_KEY`，然后在项目根目录用 ES 模块运行以下代码。

```js
import { createResearch } from 'prompt-research'

const client = createResearch({ apiKey: process.env.SANDBASE_API_KEY })
const report = await client.run({ url: 'example.com', mode: 'standard' })
console.log(report.topics)
```

如需更换服务商，按 `src/providers/types.ts` 中的 `Provider` 接口实现适配器，再传入 `createResearch({ provider })`。SDK 不依赖 CLI 或本地文件系统。`npm run watch` 只重新编译 SDK 模块。

<a id="privacy"></a>
## 费用与隐私

- 实际研究会将网址、页面摘录和查询词发送给 Sandbase 及其上游服务。请求上限包含轮询次数，无法直接限制消费金额。
- 依次读取进程环境变量 `SANDBASE_API_KEY`、系统凭证库、旧版明文文件 `~/.prompt-research/key`。不会扫描项目 .env。Codex 的 stdio MCP 可在对应服务的配置中使用 `env_vars = ["SANDBASE_API_KEY"]` 转发变量名。
- 本地页面只监听 127.0.0.1，五分钟后失效。取消勾选即可仅本次使用。保存时使用 macOS 钥匙串、Windows DPAPI（`~/.prompt-research/key.dpapi`）或 Linux Secret Service（需 secret-tool）。不自动删除旧文件。卸载时如需清除凭证，请同时移除系统中名为 `ai.sandbase.prompt-research` 的条目或 DPAPI 文件。
- 单独安装 Skill 时，可在 Skill 目录运行 `node scripts/run.mjs --status` 查看来源，或用 `--reset-key` 重新配置。
- MCP 任务和导出文件保存在 `~/.prompt-research/jobs/`，直到手动删除。CLI 默认将报告写入标准输出。

卸载时，先在客户端移除 `prompt-research` MCP 配置，再删除 `~/.agents/skills/`、`~/.claude/skills/` 或 `~/.cursor/skills/` 下对应的 `prompt-research` 文件夹。所有客户端断开连接后，如需清除 Key 和本地报告，可删除 `~/.prompt-research/`。

[MIT 许可证](./LICENSE) · [English](./README.md)

## 搜索意图

报告和 MCP 共用六个筛选值。Informational 表示获取信息，Navigational 表示寻找特定入口，Commercial 表示评估和比较，Transactional 表示购买、预约、报价等行动，Tools 表示直接使用工具或完成任务，Others 表示目的不明确。Unclassified 表示分类步骤失败。

V3 在合并近义词前逐条判断中英文组合句式。“哪款最便宜”属于比较，“最便宜的机票”指向交易。具体产品入口和通用工具由原有聚类请求区分。示例报告中单独复核的条目标记为 review。JSON 中的 intentVersion、intentMethod、intentReason 分别记录版本、判定方式和依据。旧版 Buying 在读取时按新规则判断，无法细分时归入 Commercial，原报告保持不变。
