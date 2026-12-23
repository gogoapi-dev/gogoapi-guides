# Codex CLI `config.toml` 配置与 Responses API 避坑

Codex CLI 对 `config.toml` 的字段层级和 `wire_api` 协议非常敏感，配置位置写错经常会出现模型读不到、400 参数错误或直接回退到官方登录页。

## 1. 标准 `~/.codex/config.toml` 模板

注意：`model_provider` 和 `model` 必须写在**文件最顶层**，放在 `[model_providers.gogoapi]` 区块下面是无效的。

```toml
model_provider = "gogoapi"
model = "gpt-6.3-astra"
model_reasoning_effort = "medium"

[model_providers.gogoapi]
name = "gogoapi"
base_url = "https://api.gogoapi.dev/v1"
wire_api = "responses"
env_key = "GOGO_API_KEY"
```

接着在终端导出环境变量（或写入 `~/.zshrc`）：

```bash
export GOGO_API_KEY="sk-your-gogoapi-key"
```

## 2. 三个高频踩坑点

1. **`wire_api` 必须填 `"responses"`**：新版 GPT 系列编程模型在 Codex CLI 中走 OpenAI Responses 协议，填错或漏填容易在工具调用、流式推理或上下文缓存时报错。
2. **顶层字段位置错位**：很多人把 `model_provider = "gogoapi"` 顺手贴进了 `[model_providers.gogoapi]` 节里面，结果 Codex 启动时仍然尝试去读默认官方端点。
3. **额度掉得异常快**：大概率是单个旧会话聊了几十轮仍不切窗，或者中途停顿超过缓存 TTL 后继续追问导致十余万 Token 全量重算。复杂排错用高推理档，补单测、改样式直接切低档或轻量模型。

## 3. 在同一个 `config.toml` 中顺手挂载 Remote MCP

在 `~/.codex/config.toml` 末尾追加几行，即可让 Codex 自动获得联网查最新文档、网页转 Markdown 和直接生图落盘能力（共用同一个 `GOGO_API_KEY` 和余额）：

```toml
[mcp_servers.gogoapi]
url = "https://api.gogoapi.dev/mcp"
bearer_token_env_var = "GOGO_API_KEY"
```

## 4. 使用 CC-Switch 一键导入

如果本机装了 [CC-Switch](https://github.com/farion1231/cc-switch)，无需手改 `config.toml`。登录 [gogoapi.dev/console/keys](https://gogoapi.dev/console/keys) 点击“一键接入”，可直接通过 `ccswitch://` 深度链接一键导入 Codex 供应商配置与 Remote MCP。
