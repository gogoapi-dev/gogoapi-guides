# gogoapi-guides

面向 AI 编程开发者的一线实操配置手册与 Prompt Cache 实测自检脚本（覆盖 Claude Code、Codex CLI、Cursor、CC-Switch、Cherry Studio 与 Remote MCP）。

Practical configuration templates, troubleshooting guides, and a zero-dependency Prompt Cache audit script for AI coding agents (Claude Code, Codex CLI, Cursor, CC-Switch, Cherry Studio, and Remote MCP).

- 官网与控制台：[https://gogoapi.dev](https://gogoapi.dev)
- 实时状态与缓命监控：[https://gogoapi.dev/status](https://gogoapi.dev/status)
- 完整接入文档：[https://gogoapi.dev/docs](https://gogoapi.dev/docs)
- 开源上下文引擎：[gogoapi-dev/gogo-baton](https://github.com/gogoapi-dev/gogo-baton)

## 目录 / Contents

| 文档 / 脚本 | 解决什么问题 |
| :--- | :--- |
| [scripts/cache_audit.mjs](./scripts/cache_audit.mjs) | 零依赖 Node.js 18+ 脚本：3 轮固定长前缀实测任意 API 线路的真实 Prompt Cache 命中率与输入 Token 膨胀比（兼容 OpenAI 与 Anthropic 协议） |
| [scripts/check-claude56-cache.mjs](./scripts/check-claude56-cache.mjs) | 专测 Anthropic `/v1/messages`（Claude Opus 5.6 / Sonnet 5.6）原生 `ephemeral` 显式缓存写入与穿透命中率 |
| [guides/claude-code.md](./guides/claude-code.md) | Claude Code 接入避坑（`ANTHROPIC_BASE_URL` 报 404、保留上下文缓存、一行命令挂载 Remote MCP） |
| [guides/codex-cli.md](./guides/codex-cli.md) | Codex CLI `config.toml` 完整模板（`wire_api = "responses"` 与顶层字段常见报错、Remote MCP 配置） |
| [guides/prompt-cache-audit.md](./guides/prompt-cache-audit.md) | 为什么单次 curl 很快但多轮编程账单翻 4 倍：排查无粘性轮询掉缓存、隐式提示词注水与前缀抖动 |
| [guides/remote-mcp.md](./guides/remote-mcp.md) | 同一个 API Key 接入官方 Remote MCP（联网搜文档、网页转 Markdown、生图直出）及 CC-Switch / Cursor / Cherry Studio 一键导入 |

## 30 秒自检你的 API 线路有没有掉缓存

很多第三方接口单次 `curl` 首字延迟看着很快，但跑真实多轮编程时因为网关做普通轮询或隐式注入隐藏提示词，缓存命中率掉成 0% 甚至输入 Token 凭空翻倍。

直接用仓库里的零依赖脚本实测 3 轮固定长前缀（支持 OpenAI `/v1/chat/completions` 与 Anthropic `/v1/messages`）：

```bash
# 1. 检测 OpenAI / DeepSeek 兼容接口
BASE_URL="https://api.gogoapi.dev/v1" \
API_KEY="sk-your-key" \
MODEL="deepseek-v4.1-flash-1214" \
node scripts/cache_audit.mjs

# 2. 检测 Anthropic 原生 /v1/messages 接口（显式带 ephemeral cache_control）
BASE_URL="https://api.gogoapi.dev" \
API_KEY="sk-your-key" \
MODEL="claude-sonnet-5-6" \
PROTOCOL="anthropic" \
node scripts/cache_audit.mjs
```

正常支持前缀缓存的线路，Turn 2 / Turn 3 的 `cached` 命中率通常会直接升到 `75% ~ 95%`，且输入 Token 估算膨胀比落在 `0.85x ~ 1.25x` 之间。详细排查步骤见 [guides/prompt-cache-audit.md](./guides/prompt-cache-audit.md)。

## 快速接入速查 / Quick Config Reference

- **OpenAI / Codex / Cursor / Cherry Studio 兼容端点**：`https://api.gogoapi.dev/v1`
- **Anthropic / Claude Code 原生端点**：`https://api.gogoapi.dev`（注意不要重复拼 `/v1`）
- **官方 Remote MCP 端点（Streamable HTTP）**：`https://api.gogoapi.dev/mcp`

如果你使用 **CC-Switch**、**Cursor** 或 **Cherry Studio**，登录 [gogoapi.dev/console/keys](https://gogoapi.dev/console/keys) 点击对应 Key 右侧的“一键接入”，支持通过 `ccswitch://`、`cursor://`、`cherrystudio://` 深链接直接唤起客户端完成导入。

## License

[MIT](./LICENSE)
