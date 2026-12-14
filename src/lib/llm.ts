import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import type { AiMode, AiResult, LlmConfigInfo } from '../types';
import {
  getAiMode,
  getManagedStatus,
  getServerUrl,
  recognizeFoodManaged,
  saveServerUrl,
  setAiMode,
  testManagedConnection,
} from './managedAI';

const NATIVE_CONFIG_KEY = 'foodkard.llm.config.v1';
const STORAGE_FALLBACK_KEY = 'foodkard.llm.config.fallback';

interface NativeConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

const FOOD_PROMPT = `你是「好好吃饭」App 的专业食物营养识别引擎。请分析用户上传的食物照片，识别其中所有可食用项目和饮品。

规则：
1. 以中国常见食物的营养数据为基准，估算照片中每种食物可食部分的重量（克）。
2. 若为混合菜肴（如炒饭、麻辣烫、沙拉），按整体菜品输出一项，可在名称里标注主要组成；不要把同一份食物拆成重复的食材。
3. 有包装或品牌信息时名称尽量具体；看不清就不要猜测品牌。
4. 每项营养值均为每 100 克可食部分：kcal、protein、carbs、fat，单位分别为千卡、克。
5. 只识别画面中真实出现的食物，不要补充餐具、桌面、人物等。
6. 份量估计要务实：一碗米饭约 200g，一个鸡蛋约 50g，一杯牛奶约 250g，一份炒菜约 200–300g。
7. confidence 为 0 到 1 的识别置信度。
8. 如果照片中没有食物或无法识别，items 返回空数组，并在 notes 说明原因。
9. 只返回 JSON，不要 Markdown 代码块，不要额外文字。

返回格式：
{
  "summary": "一句话概括这餐",
  "items": [
    {
      "name": "香煎鸡胸肉",
      "emoji": "🍗",
      "estimated_grams": 150,
      "per_100g": { "kcal": 165, "protein": 31, "carbs": 0, "fat": 3.6 },
      "confidence": 0.92
    }
  ],
  "notes": "份量按常见外卖份量估算，仅供参考"
}

最多输出 8 项。营养数据必须合理，不要输出负数。`;

const TEST_IMAGE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

const AI_SESSION_KEY = 'foodkard.ai.session.v1';
let fallbackSessionId = '';

function makeSessionId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `fk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function aiSessionId(): string {
  try {
    const stored = localStorage.getItem(AI_SESSION_KEY);
    if (stored) return stored;
    const id = makeSessionId();
    localStorage.setItem(AI_SESSION_KEY, id);
    return id;
  } catch {
    if (!fallbackSessionId) fallbackSessionId = makeSessionId();
    return fallbackSessionId;
  }
}

function isOpenCodeEndpoint(baseUrl: string): boolean {
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host === 'opencode.ai' || host.endsWith('.opencode.ai');
  } catch {
    return false;
  }
}

function shouldTuneReasoning(baseUrl: string, model: string): boolean {
  if (!/deepseek/i.test(model)) return false;
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host === 'api.deepseek.com' || host === 'opencode.ai' || host.endsWith('.opencode.ai');
  } catch {
    return false;
  }
}

export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

export function emptyLlmConfig(): LlmConfigInfo {
  return {
    mode: 'managed',
    configured: false,
    model: '',
    source: 'none',
    serverUrl: '',
    managedAvailable: false,
    managedConfigured: false,
    managedModel: '',
    managedMessage: '无法读取 AI 配置',
    managedImageRetentionDays: 0,
    managedImageRetentionPermanent: false,
    quota: null,
    byokConfigured: false,
    byokBaseUrl: 'https://api.openai.com/v1',
    byokModel: 'gpt-4o-mini',
  };
}

async function getNativeConfig(): Promise<NativeConfig | null> {
  try {
    const { value } = await Preferences.get({ key: NATIVE_CONFIG_KEY });
    if (value) {
      const parsed = JSON.parse(value) as NativeConfig;
      if (parsed.baseUrl && parsed.model && parsed.apiKey) return parsed;
    }
  } catch {
    // 尝试 localStorage
  }
  try {
    const raw = localStorage.getItem(STORAGE_FALLBACK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NativeConfig;
    return parsed.baseUrl && parsed.model && parsed.apiKey ? parsed : null;
  } catch {
    return null;
  }
}

async function saveNativeConfig(config: NativeConfig): Promise<void> {
  const raw = JSON.stringify(config);
  try {
    await Preferences.set({ key: NATIVE_CONFIG_KEY, value: raw });
  } catch {
    localStorage.setItem(STORAGE_FALLBACK_KEY, raw);
  }
}

async function clearNativeConfig(): Promise<void> {
  try {
    await Preferences.remove({ key: NATIVE_CONFIG_KEY });
  } catch {
    // ignore
  }
  localStorage.removeItem(STORAGE_FALLBACK_KEY);
}

function publicNativeConfig(config: NativeConfig | null) {
  return {
    configured: Boolean(config?.apiKey),
    baseUrl: config?.baseUrl || 'https://api.openai.com/v1',
    model: config?.model || 'gpt-4o-mini',
  };
}

export async function getLlmConfig(force = false): Promise<LlmConfigInfo> {
  const [mode, byok, managed] = await Promise.all([
    getAiMode(),
    isNative() ? getNativeConfig() : Promise.resolve(null),
    getManagedStatus(force),
  ]);
  const effectiveMode: AiMode = isNative() ? mode : 'managed';
  const byokInfo = publicNativeConfig(byok);
  const configured = effectiveMode === 'managed' ? managed.configured : byokInfo.configured;

  return {
    mode: effectiveMode,
    configured,
    model: effectiveMode === 'managed' ? managed.model : byokInfo.model,
    source:
      effectiveMode === 'managed'
        ? managed.configured
          ? 'server'
          : 'none'
        : byokInfo.configured
          ? 'device'
          : 'none',
    serverUrl: managed.serverUrl,
    managedAvailable: managed.available,
    managedConfigured: managed.configured,
    managedModel: managed.model,
    managedMessage: managed.message,
    managedImageRetentionDays: managed.imageRetentionDays,
    managedImageRetentionPermanent: managed.imageRetentionPermanent,
    quota: managed.quota,
    byokConfigured: byokInfo.configured,
    byokBaseUrl: byokInfo.baseUrl,
    byokModel: byokInfo.model,
  };
}

export async function saveAiSettings(input: {
  mode: AiMode;
  serverUrl?: string;
}): Promise<LlmConfigInfo> {
  await setAiMode(input.mode);
  if (input.serverUrl !== undefined) await saveServerUrl(input.serverUrl);
  return getLlmConfig();
}

export async function saveLlmConfig(input: {
  baseUrl: string;
  model: string;
  apiKey?: string;
  keepExistingKey?: boolean;
}): Promise<LlmConfigInfo> {
  if (!isNative()) {
    throw new Error('网页版使用托管识别，自带 Key 仅在 App 内可用');
  }

  validateBaseUrl(input.baseUrl);
  if (!input.model.trim()) throw new Error('请填写模型名称');
  const existing = await getNativeConfig();
  const apiKey = input.apiKey?.trim() || existing?.apiKey || '';
  if (!apiKey) throw new Error('请填写 API Key');
  const config: NativeConfig = {
    baseUrl: input.baseUrl.trim().replace(/\/+$/, ''),
    model: input.model.trim(),
    apiKey,
  };
  await saveNativeConfig(config);
  await setAiMode('byok');
  return getLlmConfig();
}

export async function clearLlmConfig(): Promise<LlmConfigInfo> {
  if (isNative()) await clearNativeConfig();
  return getLlmConfig();
}

export async function testLlmConfig(): Promise<{ message: string; latencyMs: number }> {
  const mode = await getAiMode();
  if (!isNative() || mode === 'managed') {
    return testManagedConnection();
  }

  const config = await getNativeConfig();
  if (!config) throw new Error('还没有配置视觉大模型');
  const startedAt = Date.now();
  const payload = await callNativeCompletion(config, [
    {
      role: 'user',
      content: [
        { type: 'text', text: '这是一张测试图片。请只回复两个字：正常。' },
        { type: 'image_url', image_url: { url: TEST_IMAGE } },
      ],
    },
  ], 160);
  return {
    message: extractContentText(payload).slice(0, 60) || '正常',
    latencyMs: Date.now() - startedAt,
  };
}

export async function recognizeFood(image: string, note: string): Promise<AiResult> {
  const mode = await getAiMode();
  if (!isNative() || mode === 'managed') {
    return recognizeFoodManaged(image, note);
  }

  const config = await getNativeConfig();
  if (!config) {
    throw new Error('还没有配置视觉大模型。请到「我的 → AI 识别设置」配置，或使用演示识别。');
  }
  const userText = note
    ? `请识别这张食物照片。用户补充说明（仅作份量参考）：${note}`
    : '请识别这张食物照片，估算食物种类、份量和营养数据。';
  const payload = await callNativeCompletion(
    config,
    [
      { role: 'system', content: FOOD_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'text', text: userText },
          { type: 'image_url', image_url: { url: image } },
        ],
      },
    ],
    2600,
  );
  const text = extractContentText(payload);
  const parsed = extractJson(text);
  return sanitizeResult(parsed);
}

async function callNativeCompletion(
  config: NativeConfig,
  messages: unknown[],
  maxTokens: number,
): Promise<unknown> {
  const endpoint = /\/chat\/completions\/?$/.test(config.baseUrl)
    ? config.baseUrl
    : `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;

  const requestBody: Record<string, unknown> = {
    model: config.model,
    messages,
    temperature: 0.2,
    max_tokens: maxTokens,
  };
  if (shouldTuneReasoning(config.baseUrl, config.model)) {
    requestBody.reasoning_effort = 'low';
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
  };
  if (isOpenCodeEndpoint(config.baseUrl)) {
    headers['x-opencode-session'] = aiSessionId();
    headers['User-Agent'] = `HaoHaoChiFan/1.4.7 (${Capacitor.getPlatform() === 'ios' ? 'iOS' : 'Android'})`;
  }

  let response;
  try {
    response = await CapacitorHttp.request({
      url: endpoint,
      method: 'POST',
      headers,
      data: JSON.stringify(requestBody),
      connectTimeout: 20_000,
      readTimeout: 90_000,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`无法连接模型服务：${message.slice(0, 160)}`);
  }

  let payload = response.data;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      // keep string
    }
  }

  if (response.status < 200 || response.status >= 300) {
    const providerMessage =
      (payload as { error?: { message?: string }; message?: string })?.error?.message ||
      (payload as { message?: string })?.message ||
      (typeof payload === 'string' ? payload : '');
    if (response.status === 401 || response.status === 403) {
      throw new Error('API Key 无效或没有访问权限，请检查 AI 设置');
    }
    if (response.status === 404) {
      throw new Error('接口地址或模型不存在，请检查 API 地址和模型名称');
    }
    if (response.status === 429) {
      throw new Error('请求太频繁或账户额度不足，请稍后再试');
    }
    throw new Error(`模型服务返回错误（${response.status}）：${String(providerMessage).slice(0, 160)}`);
  }

  return payload;
}

function extractContentText(payload: unknown): string {
  const content = (payload as {
    choices?: Array<{ message?: { content?: unknown } }>;
  })?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string') {
          return (part as { text: string }).text;
        }
        return '';
      })
      .join('\n');
  }
  return '';
}

function extractJson(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('模型返回格式无法解析，请重试');
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new Error('模型返回的 JSON 无法解析，请重试');
  }
}

function safeNumber(value: unknown, fallback = 0): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function sanitizeResult(parsed: unknown): AiResult {
  const source = parsed as {
    summary?: unknown;
    notes?: unknown;
    items?: Array<{
      name?: unknown;
      emoji?: unknown;
      estimated_grams?: unknown;
      grams?: unknown;
      per_100g?: Record<string, unknown>;
      per100g?: Record<string, unknown>;
      confidence?: unknown;
    }>;
  };
  const rawItems = Array.isArray(source?.items) ? source.items : [];
  const items = rawItems.slice(0, 8).map((item) => {
    const per = item?.per_100g || item?.per100g || {};
    return {
      name: String(item?.name || '未知食物').trim().slice(0, 40) || '未知食物',
      emoji: String(item?.emoji || '🍽️').trim().slice(0, 8) || '🍽️',
      grams: Math.min(5000, Math.max(1, Math.round(safeNumber(item?.estimated_grams ?? item?.grams, 100)))),
      per100g: {
        kcal: Math.min(1200, Math.max(0, Math.round(safeNumber(per.kcal)))),
        protein: Math.min(200, Math.max(0, safeNumber(per.protein))),
        carbs: Math.min(200, Math.max(0, safeNumber(per.carbs))),
        fat: Math.min(200, Math.max(0, safeNumber(per.fat))),
      },
      confidence: Math.min(1, Math.max(0, safeNumber(item?.confidence, 0.7))),
    };
  });
  return {
    summary: String(source?.summary || (items.length ? '识别到这些食物' : '没有识别到食物')).slice(0, 120),
    notes: String(source?.notes || '营养值为估算结果，仅供参考。').slice(0, 400),
    items,
    demo: false,
  };
}

function validateBaseUrl(value: string): void {
  const trimmed = value.trim();
  if (!trimmed) throw new Error('请填写 API 地址');
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error('API 地址格式不正确，应以 https:// 开头');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('API 地址仅支持 http/https');
  }
}
