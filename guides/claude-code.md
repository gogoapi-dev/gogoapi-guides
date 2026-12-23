# Claude Code 接入与常见报错排查（ANTHROPIC_BASE_URL 404 / 缓存失效）

使用第三方 Anthropic 兼容网关接入 Claude Code 时，最常踩的两个坑是路径拼接报 404 和多轮长上下文掉缓存。

## 1. 标准环境变量配置

在 `~/.zshrc` 或 `~/.bashrc`（或 Claude Code 的 `~/.claude/settings.json`）中配置：

```bash
export ANTHROPIC_BASE_URL="https://api.gogoapi.dev"
export ANTHROPIC_AUTH_TOKEN="sk-your-gogoapi-key"
```

也可以在 `~/.claude/settings.json` 中固化，避免每次新开终端重复 export：

```json
{
  "env": {
    "ANTHROPIC_BASE_URL": "https://api.gogoapi.dev",
    "ANTHROPIC_AUTH_TOKEN": "sk-your-gogoapi-key"
  }
}
```

## 2. 为什么容易报 404？

Claude Code 会自动在 `ANTHROPIC_BASE_URL` 后拼接 `/v1/messages`。

- 如果你在 `ANTHROPIC_BASE_URL` 末尾额外手写了 `/v1`，部分严格网关会收到 `/v1/v1/messages` 直接返回 `404 Not Found`。
- 最稳妥的写法是只填根域名 `https://api.gogoapi.dev`（GogoAPI 网关侧已兼容带或不带 `/v1`，但填根域名符合所有标准 Anthropic SDK 规范）。

## 3. 一行命令解锁联网搜索、读网页与生图（Remote MCP）

Claude Code 接第三方 API 后默认缺少联网查文档和生图能力，可以直接挂载官方 Remote MCP，共用同一把 Key 和余额：

```bash
claude mcp add --transport http gogoapi https://api.gogoapi.dev/mcp \
  --header "Authorization: Bearer sk-your-gogoapi-key"
```

详细工具列表和单价见 [remote-mcp.md](./remote-mcp.md)。

## 4. 写代码保缓存与防变傻习惯

1. **不要在活跃会话中途增删 MCP 或修改 `CLAUDE.md`**：工具定义和系统规则排在请求体最前部，改动一次就会让后面十几万 Token 的前缀缓存全部失效重算。
2. **上下文过 60% 主动切窗**：别等自动压缩把目录边界和约束揉丢。先让当前窗口把已改文件和下一步计划写进 `.tmp_handoff.md`，再执行 `/clear`，新窗口直接 `@.tmp_handoff.md 接着干`。
3. **验证当前网关是否透传缓存**：运行 [scripts/cache_audit.mjs](../scripts/cache_audit.mjs)（`PROTOCOL="anthropic"`）核对 `cache_read_input_tokens` 是否在第 2 轮正常上涨。

## 参考

- 实时延迟与多轮缓存命中率公开页：[https://gogoapi.dev/status](https://gogoapi.dev/status)
- CC-Switch 一键导入与控制台：[https://gogoapi.dev/console/keys](https://gogoapi.dev/console/keys)
