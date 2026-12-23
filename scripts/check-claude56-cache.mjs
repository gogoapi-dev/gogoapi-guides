#!/usr/bin/env node
// check-claude56-cache.mjs
// 零依赖 3 轮固定前缀脚本：验证 Anthropic /v1/messages（Claude Opus 5.6 / Sonnet 5.6）原生 Prompt Cache 穿透
// 用法: BASE_URL="https://api.gogoapi.dev" API_KEY="sk-xxx" MODEL="claude-sonnet-5-6" node scripts/check-claude56-cache.mjs

const BASE_URL = (process.env.BASE_URL || '').replace(/\/v1\/?$/, '').replace(/\/$/, '');
const API_KEY = process.env.API_KEY || '';
const MODEL = process.env.MODEL || 'claude-sonnet-5-6';

if (!BASE_URL || !API_KEY) {
  console.error('请先设置 BASE_URL 和 API_KEY 环境变量');
  process.exit(1);
}

const STATIC_SYSTEM = Array.from({ length: 95 }, (_, i) => (
  `Guideline #${i + 1}: Keep API handlers idempotent, validate request schemas strictly at boundaries, ` +
  `avoid silent error swallowing, and preserve deterministic TypeScript return types across modules.`
)).join('\n');

async function callTurn(turn, text) {
  const t0 = Date.now();
  const res = await fetch(`${BASE_URL}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 32,
      system: [
        {
          type: 'text',
          text: STATIC_SYSTEM,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [{ role: 'user', content: text }],
    }),
  });

  const ms = Date.now() - t0;
  if (!res.ok) {
    throw new Error(`Turn ${turn} HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`);
  }

  const data = await res.json();
  const u = data.usage || {};
  const input = u.input_tokens || 0;
  const created = u.cache_creation_input_tokens || 0;
  const read = u.cache_read_input_tokens || 0;
  const totalPrompt = input + created + read;
  const hitPct = totalPrompt > 0 ? ((read / totalPrompt) * 100).toFixed(1) : '0.0';

  console.log(
    `[Turn ${turn}] ${ms}ms | input=${input} | cache_write=${created} | cache_read=${read} | 命中率=${hitPct}%`
  );
}

const turns = ['Reply with only OK.', 'Reply with only 2.', 'Reply with only 3.'];
for (let i = 0; i < turns.length; i++) {
  await callTurn(i + 1, turns[i]);
  await new Promise((r) => setTimeout(r, 1500));
}
