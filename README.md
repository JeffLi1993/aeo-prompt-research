<h1 align="center"><img src="./assets/logo.svg" width="36" height="36" alt="" align="absmiddle"> Prompt Research</h1>

<p align="center"><strong>Enter a URL and see how GEO users search for your product.</strong><br>
In Codex, Claude Code or Cursor, collect search queries and AI search fan-outs, group them by topic and intent, and keep the source for each result. Built for GEO &amp; SEO.</p>

<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a>
</p>
<p align="center">
  <a href="https://promptresearch.online/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=prompt-research&amp;utm_content=readme_badge"><img alt="Prompt Research Online" src="https://img.shields.io/badge/Prompt_Research-Online-5be584?labelColor=0b0c0e"></a>
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-16a34a"></a>
  <a href="https://agentskills.io/"><img alt="Agent Skills: SKILL.md" src="https://img.shields.io/badge/Agent_Skills-SKILL.md-6b7280"></a>
  <a href="https://www.sandbase.ai/"><img alt="Sandbase API" src="https://img.shields.io/badge/Sandbase-API-2563eb"></a>
</p>

<a id="preview"></a>
## Report preview

> prompt research example.com

Prompt Research reads the page, verifies a seed phrase against its text, then collects, deduplicates and groups queries. See the full [Adobe Firefly sample report](https://promptresearch.online/report/b6ffba46-4442-4777-899c-43757da6f321) with 375 results.

<p align="center">
  <a href="https://promptresearch.online/">
    <img src="./assets/home.jpg" alt="Prompt Research online homepage" width="100%">
  </a>
</p>

<a id="quick-start"></a>
<a id="skill"></a>
## Quick start

Install Node.js 20.19+ and npm. Run this command and select your client. The Skill includes its own runner, so MCP is optional.

```sh
npx skills add https://github.com/JeffLi1993/aeo-prompt-research --skill prompt-research
```

In Codex, Claude Code or Cursor, type:

```
prompt research example.com
```

On your first run, enter your Sandbase API key in the local browser window. Choose whether to remember it and click **Continue**. Your report starts automatically. If the process already has `SANDBASE_API_KEY`, you can skip setup. Never paste a key into chat.

[Get $5 in API credits with a new Sandbase account](https://www.sandbase.ai/login?promo=3M5H4B6NT7) · [Try the hosted version](https://promptresearch.online/)

Live requests may incur charges. On headless systems, set the environment variable for the process running the client. To update an older Skill, rerun the install command and allow it to update.

<a id="cli"></a>
## CLI

Install Node.js 20.19+ and npm. [Download the prebuilt ZIP](https://github.com/JeffLi1993/aeo-prompt-research/releases/latest/download/prompt-research.zip), unzip it and run `npm run setup` in the project folder. Select clients with **Space** and press **Enter**. Connect Sandbase on your first run.

The ZIP includes the executable. If you cloned the repository, the same command installs the locked dependencies and builds the CLI on first use.

| Task | Command |
| --- | --- |
| Install for selected clients | `npm run setup -- --clients codex,claude,cursor` |
| Check the credential source | `node dist/prompt-research.mjs auth --status` |
| Replace the saved key | `node dist/prompt-research.mjs auth` |
| Save a key from a masked terminal prompt | `node dist/prompt-research.mjs auth --terminal` |
| Preview requests without spending credits | `node dist/prompt-research.mjs run example.com --dry-run` |

Run from the project root after setup. The default market is the US and the default language is English.

```sh
# Generate a Markdown report
node dist/prompt-research.mjs run example.com --format md

# Research the German market, cap at 120 HTTP requests, export CSV
node dist/prompt-research.mjs run example.com --country de --language de --mode full --max-requests 120 --format csv > prompts.csv
```

| Mode | Sources |
| --- | --- |
| `quick` | Google Autocomplete and Trends |
| `standard` (default) | Quick sources plus Ahrefs related and matching terms and OpenAI, Claude and Gemini search fan-outs |
| `full` | Standard sources plus organic keywords, People Also Ask and expanded autocomplete queries |

JSON is the default output. Progress goes to stderr. Check `errors` for missing sources or incomplete classification.

<a id="mcp"></a>
## MCP

The server uses stdio. For another MCP client, use `node` as the command and pass two arguments, the absolute path to the installed `~/.prompt-research/prompt-research.mjs` and `mcp`. Expand `~` to your home directory.

| Tool | Use |
| --- | --- |
| `research_start` | Submit a URL once and keep the returned `id`. |
| `research_status` | Check progress by `id` every few seconds. |
| `research_results` | Page with `offset` and `limit`. Filter by `topic` or `intent`. |
| `research_export` | Save `json`, `csv` or `md` in the local job directory. |
| `research_cancel` | Stop further requests. Submitted calls may still be billed. |

The local worker survives client disconnects. Reconnect with the same job ID. Jobs do not resume after machine shutdown.

<a id="sdk"></a>
## JavaScript SDK

In a source checkout, run `npm ci && npm run build`. Set `SANDBASE_API_KEY` in the environment, then run this ES module from the repository root.

```js
import { createResearch } from 'prompt-research'

const client = createResearch({ apiKey: process.env.SANDBASE_API_KEY })
const report = await client.run({ url: 'example.com', mode: 'standard' })
console.log(report.topics)
```

To switch backends, implement `Provider` in `src/providers/types.ts` and pass it to `createResearch({ provider })`. The SDK has no CLI or filesystem dependency. `npm run watch` rebuilds SDK modules only.

<a id="privacy"></a>
## Costs and privacy

- Live requests send URLs, page evidence and queries to Sandbase and its upstream providers. The HTTP cap includes polls and does not set a spending limit.
- The runner checks the process environment (`SANDBASE_API_KEY`), system storage, then the legacy plaintext file `~/.prompt-research/key`. It never scans project .env files. For Codex stdio MCP, add `env_vars = ["SANDBASE_API_KEY"]` to the server configuration to forward the variable by name.
- The setup page listens only on 127.0.0.1 and expires after five minutes. Uncheck Remember for one run. Saved keys use macOS Keychain, Windows DPAPI (`~/.prompt-research/key.dpapi`) or Linux Secret Service (requires secret-tool). Legacy files are left intact. To clear saved credentials, also remove the `ai.sandbase.prompt-research` system entry or the DPAPI file.
- For a standalone Skill, run `node scripts/run.mjs --status` from its directory to check the source or use `--reset-key` to replace a saved key.
- MCP reports stay under `~/.prompt-research/jobs/` until deleted. The CLI writes to stdout.

To uninstall, remove the `prompt-research` MCP entry and the matching skill folder under `~/.agents/skills/`, `~/.claude/skills/` or `~/.cursor/skills/`. After disconnecting all clients, remove `~/.prompt-research/` if you no longer need the key or reports.

[MIT License](./LICENSE) · [简体中文](./README.zh-CN.md)

## Search intent

Use the same six intent filters in reports and MCP. For example, “Is it worth it?” is Commercial, “Book an appointment” is Transactional, and “Convert this PDF to Word” is Tools. Informational covers learning, Navigational covers destinations, and Others covers unclear goals. Unclassified means the classification step failed.

Each classified JSON row includes intentVersion, intentMethod and intentReason. Version 3 checks English and Chinese phrases before merging similar prompts. “Which is cheapest?” compares options. “Cheapest flight” looks for an offer. The existing clustering call distinguishes a named product from a generic tool. The archived sample marks individually reviewed decisions as review. Older Buying rows are reinterpreted on read, with Commercial as the fallback. Stored reports are left intact.
