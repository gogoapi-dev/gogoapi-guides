# Prompt Cache 失效排查指南：为什么单次 curl 很快，真实编程账单却翻 4 倍

写代码用 Claude Code、Codex 或自建 Agent 时，单次 `curl` 首字延迟看着很快，但跑完一天账单却比预期贵出四五倍，多半是 Prompt Cache 没吃上，或者中间链路存在输入 Token 膨胀。

## 1. 常见的 3 类隐蔽异常

| 现象 | 实测特征 | 根因 |
| :--- | :--- | :--- |
| 单轮快、多轮 0% 缓存 | 单次首字 1.7s~2.9s，但带固定会话连跑 5 轮 `cached_tokens` 全为 0 | 网关层用普通 Round-Robin 轮询把同一会话打散到不同上游账号/节点，KV Cache 无法跨节点复用 |
| 输入 Token 凭空注水 | 本地发送 ~1,800 token，账单按 8,295 `prompt_tokens` 计费，第 2 轮报虚假高缓存 | 中间层往请求头部悄悄拼接了数千 Token 的隐藏提示词或工具定义 |
| 客户端自身前缀抖动 | 前几轮正常，中途某一轮缓存突然归零 | 在 System Prompt 头部放入了动态时间戳/随机 ID，或在活跃会话中途增删 MCP 工具 |

在 150k~200k 的真实编程长上下文下，90% 缓存命中和 0% 缓存的真实账单差距在四到五倍，单靠看标价表根本看不出来。

## 2. 用零依赖脚本 3 轮测出真伪

直接运行本仓库自带的 [scripts/cache_audit.mjs](../scripts/cache_audit.mjs)（需 Node.js 18+，零第三方依赖）：

```bash
# OpenAI / DeepSeek 兼容接口
BASE_URL="https://api.gogoapi.dev/v1" \
API_KEY="sk-your-key" \
MODEL="deepseek-v4.1-flash-1214" \
node scripts/cache_audit.mjs

# Anthropic 原生 /v1/messages 接口
BASE_URL="https://api.gogoapi.dev" \
API_KEY="sk-your-key" \
MODEL="claude-sonnet-5-5" \
PROTOCOL="anthropic" \
node scripts/cache_audit.mjs
```

### 怎么读输出结果

1. **盯 Turn 2 / Turn 3 的 `cached` 命中率**：正常支持前缀缓存且有 Sticky Session 的线路，第 2、3 轮会迅速升至 `75% ~ 95%`。连续 3 轮都是 `0%` 基本可判定网关掉缓存或模型未开启缓存。
2. **盯 `est` 膨胀比**：英文静态测试前缀的合理误差在 `0.85x ~ 1.25x`。如果出现 `2.5x` 甚至 `4.0x` 以上，说明请求在途中被硬塞了额外提示词。
3. **核对协议字段差异**：
   - OpenAI `/v1/chat/completions`：`usage.prompt_tokens_details.cached_tokens`
   - DeepSeek 兼容返回：`usage.prompt_cache_hit_tokens`
   - Anthropic `/v1/messages`：`usage.cache_creation_input_tokens`（写入）与 `usage.cache_read_input_tokens`（读取）

## 3. 开发侧保缓存 3 条习惯

- **静态前置、动态后置**：项目规范、长文档、固定工具定义永远放最前；当前时间、git diff 和单次报错日志放在最后一条 `user` 消息里。
- **网关侧强制 Sticky Session**：按会话 ID 或前缀哈希在 5~10 分钟窗口内固定路由槽位，避免无脑轮询。
- **看真实多轮监控而非单次探活**：可以参考 [gogoapi.dev/status](https://gogoapi.dev/status) 这种公开近 14 天真实多轮流式缓命率与 P50 首字延迟的口径。
