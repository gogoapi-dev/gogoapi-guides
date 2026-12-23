# 官方 Remote MCP 接入指南（联网搜索 + 读网页 Markdown + 生图直出）

在 Claude Code、Codex、Cursor 或 Cherry Studio 里接第三方 API 写代码时，纯文本模型天生没法查刚发布的框架文档，也不能在终端里随手生图落盘。

通过标准无状态 Streamable HTTP Remote MCP 端点 `https://api.gogoapi.dev/mcp`，直接复用你现有的 `GOGO_API_KEY` 和人民币余额，无需安装任何本地 Node/Python MCP 插件，也不用单独去国外绑卡买搜索服务。

## 1. 内置 3 个工具与透明计费

| 工具名 | 作用 | 计费说明 |
| :--- | :--- | :--- |
| `web_search` | 面向编程与技术排错的联网搜索 | ¥0.08 / 次，失败自动退回 |
| `fetch_markdown` | 将公开技术文档或网页转为干净 Markdown（内置 SSRF 内网拦截与防爆上下文截断） | ¥0.03 / 次，失败自动退回 |
| `generate_image` | 调用站内生图模型并返回公网可下载 HTTPS 直链（绝不塞 base64 撑爆上下文） | 同站内生图现价，无 MCP 溢价（默认 `gpt-image-2.6-flare` ¥0.15/张，支持传参切换 `nano-banana-2` / `nano-banana-3` 等） |

## 2. 主流客户端接入方式

### Claude Code（一行命令）

```bash
claude mcp add --transport http gogoapi https://api.gogoapi.dev/mcp \
  --header "Authorization: Bearer sk-your-gogoapi-key"
```

### Codex CLI（写入 `~/.codex/config.toml`）

```toml
[mcp_servers.gogoapi]
url = "https://api.gogoapi.dev/mcp"
bearer_token_env_var = "GOGO_API_KEY"
```

### Cursor（`~/.cursor/mcp.json`）

```json
{
  "mcpServers": {
    "gogoapi": {
      "url": "https://api.gogoapi.dev/mcp",
      "headers": {
        "Authorization": "Bearer sk-your-gogoapi-key"
      }
    }
  }
}
```

### CC-Switch / Cursor / Cherry Studio 一键唤起导入

登录 [gogoapi.dev/console/keys](https://gogoapi.dev/console/keys) 后点击任意活跃 Key 右侧的“一键接入”，可直接点按钮通过原生协议深链接（`ccswitch://`、`cursor://`、`cherrystudio://`）一键完成供应商与 Remote MCP 导入，无需手动编辑 JSON 或 TOML。

## 3. 安全与防呆说明

- Remote MCP 完全独立于 `/v1` 主接口，不会修改或注入你的模型对话请求体。
- 单 Key 默认配置 20 RPM 限流，防止失控 Agent 死循环刷空余额。
- 完整文档见 [https://gogoapi.dev/docs#remote-mcp](https://gogoapi.dev/docs#remote-mcp)。
