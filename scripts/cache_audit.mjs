#!/usr/bin/env node
/**
 * cache_audit.mjs
 * Zero-dependency 3-turn fixed-prefix Prompt Cache & input token bloat auditor.
 * Requires Node.js 18+ (native fetch).
 *
 * OpenAI-compatible usage:
 *   BASE_URL="https://api.gogoapi.dev/v1" API_KEY="sk-xxx" MODEL="deepseek-v4.1-flash-1214" node scripts/cache_audit.mjs
 *
 * Anthropic native /v1/messages usage:
 *   BASE_URL="https://api.gogoapi.dev" API_KEY="sk-xxx" MODEL="claude-sonnet-5-5" PROTOCOL="anthropic" node scripts/cache_audit.mjs
 */

const BASE_URL = (process.env.BASE_URL || '').replace(/\/$/, '');
const API_KEY = process.env.API_KEY || '';
const MODEL = process.env.MODEL || 'gpt-4o-mini';
const PROTOCOL = (process.env.PROTOCOL || 'openai').toLowerCase();
const DELAY_MS = Number(process.env.DELAY_MS || 1500);

if (!BASE_URL || !API_KEY) {
  console.error('Missing BASE_URL or API_KEY.');
  console.error('Example: BASE_URL="https://api.gogoapi.dev/v1" API_KEY="sk-xxx" MODEL="deepseek-v4.1-flash-1214" node scripts/cache_audit.mjs');
  process.exit(1);
}

// Build a deterministic ~2,200+ token static prefix to exceed minimum cache thresholds across providers.
const STATIC_PREFIX = Array.from({ length: 90 }, (_, i) => (
  `Rule #${i + 1}: Keep pure functions deterministic, validate external payloads at service boundaries, ` +
  `preserve strict TypeScript null checks, and never mutate shared request context objects in place.`
)).join('\n');

const estPrefixTokens = Math.round(STATIC_PREFIX.length / 4);
const sessionId = `cache-audit-${Date.now()}`;

async function runOpenAITurn(turn, question) {
  const endpoint = BASE_URL.endsWith('/chat/completions')
    ? BASE_URL
    : `${BASE_URL}/chat/completions`;

  const t0 = Date.now();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_KEY}`,
      'X-Session-ID': sessionId,
    },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      max_tokens: 32,
      messages: [
        { role: 'system', content: STATIC_PREFIX },
        { role: 'user', content: question },
      ],
    }),
  });

  const elapsedMs = Date.now() - t0;
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Turn ${turn} HTTP ${res.status}: ${errBody.slice(0, 240)}`);
  }

  const data = await res.json();
  const u = data.usage || {};
  const promptTokens = u.prompt_tokens ?? u.input_tokens ?? 0;
  const cachedTokens =
    u.prompt_tokens_details?.cached_tokens ??
    u.prompt_cache_hit_tokens ??
    u.cache_read_input_tokens ??
    0;

  return { elapsedMs, promptTokens, cachedTokens, cacheWriteTokens: 0 };
}

async function runAnthropicTurn(turn, question) {
  const base = BASE_URL.endsWith('/v1') ? BASE_URL : `${BASE_URL}/v1`;
  const endpoint = base.endsWith('/messages') ? base : `${base}/messages`;

  const t0 = Date.now();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'X-Session-ID': sessionId,
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 32,
      temperature: 0,
      system: [
        {
          type: 'text',
          text: STATIC_PREFIX,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [{ role: 'user', content: question }],
    }),
  });

  const elapsedMs = Date.now() - t0;
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Turn ${turn} HTTP ${res.status}: ${errBody.slice(0, 240)}`);
  }

  const data = await res.json();
  const u = data.usage || {};
  const uncachedInput = u.input_tokens ?? 0;
  const cacheWriteTokens = u.cache_creation_input_tokens ?? 0;
  const cachedTokens = u.cache_read_input_tokens ?? 0;
  const promptTokens = uncachedInput + cacheWriteTokens + cachedTokens;

  return { elapsedMs, promptTokens, cachedTokens, cacheWriteTokens };
}

const prompts = [
  'Reply with only the word OK.',
  'Reply with only the number 2.',
  'Reply with only the number 3.',
];

console.log(`Auditing ${MODEL} via ${PROTOCOL.toUpperCase()} (${BASE_URL})`);
console.log(`Estimated static prefix: ~${estPrefixTokens} tokens | session: ${sessionId}\n`);

const results = [];

for (let i = 0; i < prompts.length; i++) {
  const turn = i + 1;
  const r = PROTOCOL === 'anthropic'
    ? await runAnthropicTurn(turn, prompts[i])
    : await runOpenAITurn(turn, prompts[i]);

  const hitRate = r.promptTokens > 0 ? (r.cachedTokens / r.promptTokens) * 100 : 0;
  const bloatRatio = estPrefixTokens > 0 ? r.promptTokens / estPrefixTokens : 0;
  results.push({ turn, ...r, hitRate, bloatRatio });

  const writeInfo = r.cacheWriteTokens > 0 ? ` | cache_write=${r.cacheWriteTokens}` : '';
  console.log(
    `[Turn ${turn}] ${r.elapsedMs}ms | prompt=${r.promptTokens} (est ~${estPrefixTokens}, ${bloatRatio.toFixed(2)}x) | ` +
    `cached=${r.cachedTokens} (${hitRate.toFixed(1)}%)${writeInfo}`
  );

  if (i < prompts.length - 1) {
    await new Promise((resolve) => setTimeout(resolve, DELAY_MS));
  }
}

console.log('\n--- Summary ---');
const warmTurns = results.slice(1);
const maxHit = Math.max(...warmTurns.map((x) => x.hitRate));
const maxBloat = Math.max(...results.map((x) => x.bloatRatio));

if (maxBloat > 1.8) {
  console.log(`[WARN] Input token bloat detected (${maxBloat.toFixed(2)}x estimated). Upstream may be injecting hidden prompts or tools.`);
}
if (maxHit < 50) {
  console.log(`[WARN] Warm-turn cache hit rate stayed low (max ${maxHit.toFixed(1)}%). Check sticky-session routing or provider cache support.`);
} else if (maxBloat <= 1.8) {
  console.log(`[PASS] Healthy prefix caching verified (max hit ${maxHit.toFixed(1)}%, token ratio ${maxBloat.toFixed(2)}x).`);
}
