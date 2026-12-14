import express from 'express';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import sharp from 'sharp';
import { createDeviceAuth, safeTokenEqual } from './device-auth.js';
import { UsageStore } from './usage-store.js';
import { UserStore, UserStoreError } from './user-store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(ROOT, '.data');
const CONFIG_PATH = path.join(DATA_DIR, 'llm-config.json');
const USAGE_PATH = path.join(DATA_DIR, 'usage.json');
const USERS_PATH = path.join(DATA_DIR, 'users.json');
const DEVICE_SECRET_PATH = path.join(DATA_DIR, 'device-secret');

const PORT = Number(process.env.PORT || 18787);
const ADMIN_TOKEN = String(process.env.ADMIN_TOKEN || '').trim();
const FREE_DAILY_LIMIT = intEnv('FREE_DAILY_LIMIT', 100);
const FREE_MONTHLY_LIMIT = intEnv('FREE_MONTHLY_LIMIT', 2000);
const IP_DAILY_LIMIT = intEnv('IP_DAILY_LIMIT', 300);
const USAGE_KEEP_IMAGES = /^(1|true|yes)$/i.test(String(process.env.USAGE_KEEP_IMAGES || ''));
// 0 表示永久保留；正数表示保留天数。
const USAGE_IMAGE_DAYS = intEnv('USAGE_IMAGE_DAYS', 0);
const USAGE_IMAGE_DIR = path.join(DATA_DIR, 'usage-images');
const TRUST_PROXY = /^(1|true|yes)$/i.test(String(process.env.TRUST_PROXY || ''));

const DEVICE_SECRET = await loadDeviceSecret();
const deviceAuth = createDeviceAuth(DEVICE_SECRET);
const usage = new UsageStore({
  filePath: USAGE_PATH,
  dailyLimit: FREE_DAILY_LIMIT,
  monthlyLimit: FREE_MONTHLY_LIMIT,
  ipDailyLimit: IP_DAILY_LIMIT,
  imageDir: USAGE_KEEP_IMAGES ? USAGE_IMAGE_DIR : '',
  imageRetentionDays: USAGE_IMAGE_DAYS,
});
await usage.init();
const users = new UserStore({ filePath: USERS_PATH });
await users.init();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', TRUST_PROXY ? 1 : false);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '12mb' }));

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

const AI_SESSION_ID = randomUUID();

// ── 工具函数 ─────────────────────────────────────────────

function intEnv(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? Math.round(value) : fallback;
}

function imageRetentionInfo() {
  return {
    imageRetentionDays: usage.imagesEnabled ? usage.imageRetentionDays : 0,
    imageRetentionPermanent: usage.imagesEnabled && usage.imageRetentionDays === 0,
  };
}

async function loadDeviceSecret() {
  const fromEnv = String(process.env.DEVICE_TOKEN_SECRET || '').trim();
  if (fromEnv.length >= 16) return fromEnv;
  try {
    const existing = (await fsp.readFile(DEVICE_SECRET_PATH, 'utf8')).trim();
    if (existing.length >= 16) return existing;
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.warn('[auth] 读取设备密钥失败，将重新生成：', error?.message || error);
    }
  }
  const secret = randomBytes(32).toString('hex');
  await fsp.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  await fsp.writeFile(DEVICE_SECRET_PATH, `${secret}\n`, { mode: 0o600 });
  return secret;
}

class ApiError extends Error {
  constructor(status, message, extra = null) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const wrap = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

function clientIp(req) {
  return String(req.ip || req.socket?.remoteAddress || 'unknown');
}

function hashIp(ip) {
  return createHmac('sha256', DEVICE_SECRET).update(ip).digest('hex').slice(0, 32);
}

function bearerToken(req) {
  const header = String(req.headers.authorization || '');
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

function requireDevice(req, res, next) {
  const login = deviceAuth.verify(bearerToken(req));
  if (!login) {
    res.status(401).json({ error: '设备未授权，请重新打开 App 后再试' });
    return;
  }
  req.deviceId = login.deviceId;
  req.userId = login.userId;
  next();
}

function isAdminRequest(req) {
  return Boolean(ADMIN_TOKEN) && safeTokenEqual(bearerToken(req), ADMIN_TOKEN);
}

function requireAdmin(req, res, next) {
  if (!ADMIN_TOKEN) {
    res.status(503).json({ error: '管理接口未启用，请先在服务端设置 ADMIN_TOKEN' });
    return;
  }
  if (!isAdminRequest(req)) {
    res.status(401).json({ error: '管理令牌不正确' });
    return;
  }
  next();
}

// ── 简单内存限流 ─────────────────────────────────────────

const rateBuckets = new Map();

function checkRateLimit(key, max, windowMs) {
  const now = Date.now();
  const recent = (rateBuckets.get(key) || []).filter((time) => now - time < windowMs);
  if (recent.length >= max) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
    rateBuckets.set(key, recent);
    return { ok: false, retryAfter };
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 5000) {
    for (const [bucketKey, times] of rateBuckets) {
      const alive = times.filter((time) => now - time < 10 * 60 * 1000);
      if (alive.length) rateBuckets.set(bucketKey, alive);
      else rateBuckets.delete(bucketKey);
    }
  }
  return { ok: true, retryAfter: 0 };
}

function enforceRateLimit(checks) {
  for (const check of checks) {
    if (!check.result.ok) {
      throw new ApiError(429, '请求太频繁，请稍后再试', { retryAfter: check.result.retryAfter });
    }
  }
}

// ── 配置存储 ─────────────────────────────────────────────

function envConfig() {
  const baseUrl = (process.env.LLM_BASE_URL || '').trim();
  const model = (process.env.LLM_MODEL || '').trim();
  const apiKey = (process.env.LLM_API_KEY || '').trim();
  if (!apiKey || !baseUrl || !model) return null;
  return { baseUrl, model, apiKey, source: 'env' };
}

async function readFileConfig() {
  try {
    const raw = await fsp.readFile(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed?.apiKey || !parsed?.baseUrl || !parsed?.model) return null;
    return { ...parsed, source: 'file' };
  } catch {
    return null;
  }
}

async function effectiveConfig() {
  const file = await readFileConfig();
  if (file) return file;
  return envConfig();
}

function publicConfig(config) {
  return {
    configured: Boolean(config),
    baseUrl: config?.baseUrl || 'https://api.deepseek.com',
    model: config?.model || 'deepseek-flash',
    source: config?.source || 'none',
  };
}

function normalizeBaseUrl(input) {
  const value = String(input || '').trim().replace(/\/+$/, '');
  if (!value) throw new ApiError(400, '请填写 API 地址');
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError(400, 'API 地址格式不正确，应以 https:// 开头');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new ApiError(400, 'API 地址仅支持 http/https');
  }
  return value;
}

function normalizeModel(input) {
  const value = String(input || '').trim();
  if (!value) throw new ApiError(400, '请填写模型名称');
  if (value.length > 120) throw new ApiError(400, '模型名称过长');
  return value;
}

async function saveFileConfig(config) {
  await fsp.mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  await fsp.writeFile(CONFIG_PATH, JSON.stringify(config, null, 2), { mode: 0o600 });
  try {
    await fsp.chmod(CONFIG_PATH, 0o600);
  } catch {
    // Windows 上可能不支持，忽略
  }
}

function endpointFor(baseUrl) {
  if (/\/chat\/completions\/?$/.test(baseUrl)) return baseUrl;
  return `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
}

function isOpenCodeEndpoint(baseUrl) {
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host === 'opencode.ai' || host.endsWith('.opencode.ai');
  } catch {
    return false;
  }
}

function shouldTuneReasoning(baseUrl, model) {
  if (!/deepseek/i.test(model)) return false;
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host === 'api.deepseek.com' || host === 'opencode.ai' || host.endsWith('.opencode.ai');
  } catch {
    return false;
  }
}

// ── 调用大模型 ───────────────────────────────────────────

async function callChatCompletion(config, messages, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 75_000);
  const startedAt = Date.now();

  const requestBody = {
    model: config.model,
    messages,
    temperature: options.temperature ?? 0.2,
    max_tokens: options.maxTokens ?? 2600,
  };
  if (shouldTuneReasoning(config.baseUrl, config.model)) {
    requestBody.reasoning_effort = 'low';
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
    'User-Agent': 'HaoHaoChiFan/1.4.8 (Server)',
  };
  if (isOpenCodeEndpoint(config.baseUrl)) {
    headers['x-opencode-session'] = AI_SESSION_ID;
  }

  let response;
  try {
    response = await fetch(endpointFor(config.baseUrl), {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeout);
    if (error?.name === 'AbortError') {
      throw new ApiError(504, '模型响应超时，请稍后重试或更换模型');
    }
    throw new ApiError(502, `无法连接模型服务：${shortMessage(error?.message)}`);
  }
  clearTimeout(timeout);

  const rawText = await response.text();
  let payload = null;
  try {
    payload = JSON.parse(rawText);
  } catch {
    // 非 JSON
  }

  if (!response.ok) {
    const providerMessage = payload?.error?.message || payload?.message || rawText;
    console.error(`[llm] HTTP ${response.status}:`, shortMessage(providerMessage, 300));
    if (response.status === 401 || response.status === 403) {
      throw new ApiError(502, '模型服务鉴权失败，请检查服务端 LLM_API_KEY');
    }
    if (response.status === 404) {
      throw new ApiError(502, '接口地址或模型不存在，请检查服务端模型配置');
    }
    if (response.status === 429) {
      throw new ApiError(502, '模型服务繁忙或额度不足，请稍后再试');
    }
    throw new ApiError(
      502,
      `模型服务返回错误（${response.status}）：${shortMessage(providerMessage, 180)}`,
    );
  }

  const content = payload?.choices?.[0]?.message?.content;
  const text = extractContentText(content);
  if (!text) {
    throw new ApiError(502, '模型没有返回内容，请重试或更换模型');
  }

  return {
    text,
    model: payload?.model || config.model,
    elapsedMs: Date.now() - startedAt,
  };
}

function extractContentText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && typeof part.text === 'string') return part.text;
        return '';
      })
      .join('\n');
  }
  return '';
}

function shortMessage(message, max = 200) {
  const text = String(message || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function extractJson(text) {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new ApiError(502, '模型返回格式无法解析，请重试');
  }
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new ApiError(502, '模型返回的 JSON 无法解析，请重试');
  }
}

function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function sanitizeResult(parsed) {
  const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
  const items = rawItems.slice(0, 8).map((item) => {
    const name = String(item?.name || '未知食物').trim().slice(0, 40);
    const emoji = String(item?.emoji || '🍽️').trim().slice(0, 8) || '🍽️';
    const grams = Math.min(5000, Math.max(1, Math.round(safeNumber(item?.estimated_grams ?? item?.grams, 100))));
    const per100gSource = item?.per_100g || item?.per100g || {};
    return {
      name: name || '未知食物',
      emoji,
      grams,
      per100g: {
        kcal: Math.min(1200, Math.max(0, Math.round(safeNumber(per100gSource.kcal)))),
        protein: Math.min(200, Math.max(0, safeNumber(per100gSource.protein))),
        carbs: Math.min(200, Math.max(0, safeNumber(per100gSource.carbs))),
        fat: Math.min(200, Math.max(0, safeNumber(per100gSource.fat))),
      },
      confidence: Math.min(1, Math.max(0, safeNumber(item?.confidence, 0.7))),
    };
  });

  return {
    summary: String(parsed?.summary || (items.length ? '识别到这些食物' : '没有识别到食物')).slice(0, 120),
    items,
    notes: String(parsed?.notes || '营养值为估算结果，仅供参考。').slice(0, 400),
    demo: false,
  };
}

async function normalizeImage(image) {
  validateImage(image);
  const match = /^data:image\/(?:png|jpe?g|webp|gif);base64,([\s\S]+)$/i.exec(image);
  if (!match) throw new ApiError(400, '图片格式不支持，请使用 JPG、PNG 或 WebP');

  let buffer;
  try {
    buffer = Buffer.from(match[1], 'base64');
  } catch {
    throw new ApiError(400, '图片内容无法解析，请换一张照片');
  }
  if (!buffer.length) throw new ApiError(400, '图片内容为空，请换一张照片');
  if (buffer.length > 8 * 1024 * 1024) {
    throw new ApiError(413, '图片过大，请压缩后重试');
  }

  try {
    const normalized = await sharp(buffer, { animated: false })
      .rotate()
      .resize({ width: 1280, height: 1280, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    return `data:image/jpeg;base64,${normalized.toString('base64')}`;
  } catch {
    throw new ApiError(400, '图片无法解析，请换一张 JPG 或 PNG 照片');
  }
}

function validateImage(image) {
  if (typeof image !== 'string') throw new ApiError(400, '请上传食物照片');
  if (!/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(image)) {
    throw new ApiError(400, '图片格式不支持，请使用 JPG、PNG 或 WebP');
  }
  if (image.length > 10_500_000) {
    throw new ApiError(413, '图片过大，请压缩后重试');
  }
}

async function makeUsageThumbnail(image) {
  const match = /^data:image\/jpeg;base64,([\s\S]+)$/i.exec(image);
  if (!match) return null;
  const buffer = Buffer.from(match[1], 'base64');
  if (!buffer.length) return null;
  return sharp(buffer, { animated: false })
    .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 72 })
    .toBuffer();
}

// ── 用户数据校验 ─────────────────────────────────────────

function stringField(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
}

function timestampField(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function sanitizeTombstones(value) {
  const result = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return result;
  let count = 0;
  for (const [id, timestamp] of Object.entries(value)) {
    if (count >= 20_000) break;
    if (typeof id !== 'string' || !id || id.length > 80 || !Number.isFinite(Number(timestamp))) continue;
    result[id] = Number(timestamp);
    count += 1;
  }
  return result;
}

function validateAppData(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new ApiError(400, '同步数据格式不正确');
  }
  const profileInput = input.profile;
  if (!profileInput || typeof profileInput !== 'object' || Array.isArray(profileInput)) {
    throw new ApiError(400, '同步数据缺少个人资料');
  }
  const entriesInput = Array.isArray(input.entries) ? input.entries : [];
  const weightsInput = Array.isArray(input.weights) ? input.weights : [];
  if (entriesInput.length > 20_000 || weightsInput.length > 20_000) {
    throw new ApiError(413, '同步数据量过大');
  }

  const targetDate = stringField(profileInput.targetDate, 10);
  const profile = {
    name: stringField(profileInput.name, 30) || '小食',
    sex: ['female', 'male'].includes(profileInput.sex) ? profileInput.sex : 'female',
    age: Math.round(clampNumber(profileInput.age, 10, 100, 28)),
    heightCm: Math.round(clampNumber(profileInput.heightCm, 120, 220, 165)),
    startWeightKg: clampNumber(profileInput.startWeightKg, 25, 300, 60),
    targetWeightKg: clampNumber(profileInput.targetWeightKg, 25, 300, 55),
    activity: ['sedentary', 'light', 'moderate', 'active'].includes(profileInput.activity)
      ? profileInput.activity
      : 'light',
    goal: ['lose', 'recomp', 'maintain', 'gain'].includes(profileInput.goal)
      ? profileInput.goal
      : 'lose',
    weeklyPaceKg: clampNumber(profileInput.weeklyPaceKg, 0, 2, 0.5),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? { targetDate } : {}),
    createdAt: stringField(profileInput.createdAt, 10) || new Date().toISOString().slice(0, 10),
  };

  const entries = entriesInput
    .map((entry) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
      const id = stringField(entry.id, 80);
      const date = stringField(entry.date, 10);
      const name = stringField(entry.name, 40);
      if (!id || !date || !name) return null;
      const result = {
        id,
        date,
        meal: ['breakfast', 'lunch', 'dinner', 'snack'].includes(entry.meal) ? entry.meal : 'snack',
        name,
        emoji: stringField(entry.emoji, 8) || '🍽️',
        grams: Math.round(clampNumber(entry.grams, 1, 5000, 100)),
        kcal: Math.round(clampNumber(entry.kcal, 0, 20_000, 0)),
        protein: clampNumber(entry.protein, 0, 2000, 0),
        carbs: clampNumber(entry.carbs, 0, 2000, 0),
        fat: clampNumber(entry.fat, 0, 2000, 0),
        source: ['db', 'ai', 'manual'].includes(entry.source) ? entry.source : 'manual',
        createdAt: timestampField(entry.createdAt, Date.now()),
      };
      if (entry.foodId) result.foodId = stringField(entry.foodId, 80);
      if (Number.isFinite(Number(entry.updatedAt))) result.updatedAt = Number(entry.updatedAt);
      return result;
    })
    .filter(Boolean);

  const weights = weightsInput
    .map((weight) => {
      if (!weight || typeof weight !== 'object' || Array.isArray(weight)) return null;
      const id = stringField(weight.id, 80);
      const date = stringField(weight.date, 10);
      if (!id || !date) return null;
      const result = {
        id,
        date,
        kg: clampNumber(weight.kg, 20, 500, 60),
        createdAt: timestampField(weight.createdAt, Date.now()),
      };
      if (Number.isFinite(Number(weight.updatedAt))) result.updatedAt = Number(weight.updatedAt);
      return result;
    })
    .filter(Boolean);

  return {
    version: 1,
    onboarded: Boolean(input.onboarded),
    profile,
    profileUpdatedAt: timestampField(input.profileUpdatedAt, 0),
    entries,
    weights,
    deletedEntries: sanitizeTombstones(input.deletedEntries),
    deletedWeights: sanitizeTombstones(input.deletedWeights),
  };
}

// ── 路由 ─────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ ok: true, app: 'haohaochifan', mode: 'managed-ai', time: new Date().toISOString() });
});

app.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex');
  res.sendFile(path.join(__dirname, 'admin.html'));
});

app.post(
  '/api/device/register',
  wrap(async (req, res) => {
    const ip = clientIp(req);
    enforceRateLimit([
      { result: checkRateLimit(`register:${ip}`, 60, 60 * 60 * 1000) },
    ]);

    const deviceId = String(req.body?.deviceId || '').trim();
    if (!/^[A-Za-z0-9_-]{16,80}$/.test(deviceId)) {
      throw new ApiError(400, '设备标识不正确');
    }
    const platform = ['ios', 'android', 'web'].includes(req.body?.platform)
      ? req.body.platform
      : 'unknown';
    const appVersion = String(req.body?.appVersion || '').slice(0, 40);
    const syncCode = String(req.body?.syncCode || '').slice(0, 30);
    const deviceMeta = {
      platform,
      appVersion,
      manufacturer: stringField(req.body?.deviceManufacturer, 40),
      model: stringField(req.body?.deviceModel, 40),
      osVersion: stringField(req.body?.osVersion, 30),
      syncCode,
    };
    const ipHash = hashIp(ip);

    const registered = await users.registerDevice(deviceId, deviceMeta);
    const quota = await usage.registerDevice(deviceId, { ...deviceMeta, ipHash });
    const token = deviceAuth.issue(deviceId, registered.user.userId);

    res.json({
      token,
      deviceId,
      userId: registered.user.userId,
      syncCode: registered.user.syncCode,
      joined: registered.joined,
      hasData: registered.hasData,
      quota,
    });
  }),
);

app.get(
  '/api/ai/status',
  requireDevice,
  wrap(async (req, res) => {
    const config = await effectiveConfig();
    res.json({
      configured: Boolean(config),
      model: config?.model || '',
      source: config?.source || 'none',
      quota: usage.getQuota(req.deviceId, hashIp(clientIp(req))),
      ...imageRetentionInfo(),
      serverTime: new Date().toISOString(),
    });
  }),
);

app.post(
  '/api/ai/test',
  requireDevice,
  wrap(async (req, res) => {
    const ip = clientIp(req);
    enforceRateLimit([
      { result: checkRateLimit(`test:${req.deviceId}`, 3, 60 * 60 * 1000) },
      { result: checkRateLimit(`test-ip:${ip}`, 6, 60 * 60 * 1000) },
    ]);

    const config = await effectiveConfig();
    if (!config) throw new ApiError(400, '托管服务还没有配置视觉模型');

    const { text, elapsedMs } = await callChatCompletion(
      config,
      [
        {
          role: 'user',
          content: [
            { type: 'text', text: '这是一张测试图片。请只回复两个字：正常。' },
            { type: 'image_url', image_url: { url: TEST_IMAGE } },
          ],
        },
      ],
      { maxTokens: 160, temperature: 0, timeoutMs: 45_000 },
    );
    res.json({ message: shortMessage(text, 80), latencyMs: elapsedMs, model: config.model });
  }),
);

app.post(
  '/api/ai/recognize',
  requireDevice,
  wrap(async (req, res) => {
    const ip = clientIp(req);
    const ipHash = hashIp(ip);
    enforceRateLimit([
      { result: checkRateLimit(`recognize:${req.deviceId}`, 5, 2 * 60 * 1000) },
      { result: checkRateLimit(`recognize-ip:${ip}`, 12, 2 * 60 * 1000) },
    ]);

    validateImage(req.body?.image);
    const note = String(req.body?.note || '').trim().slice(0, 200);
    const config = await effectiveConfig();
    if (!config) throw new ApiError(503, '托管服务还没有配置视觉模型，请联系管理员');

    const quota = usage.getQuota(req.deviceId, ipHash);
    if (usage.isExhausted(quota)) {
      const message =
        quota.dailyRemaining <= 0
          ? '今天的免费识别次数已用完，明天再来或切换到自带 Key'
          : quota.monthlyRemaining <= 0
            ? '本月的免费识别次数已用完，下个月再来或切换到自带 Key'
            : '当前网络请求太频繁，请稍后再试';
      throw new ApiError(429, message, { quota });
    }

    const image = await normalizeImage(req.body.image);
    const storeUsageImage = usage.imagesEnabled && req.body?.usageImageAck === true;
    let usageThumbnail = null;
    if (storeUsageImage) {
      try {
        usageThumbnail = await makeUsageThumbnail(image);
      } catch (error) {
        console.warn('[usage] 生成识别缩略图失败：', error?.message || error);
      }
    }
    const userText = note
      ? `请识别这张食物照片。用户补充说明（仅作份量参考）：${note}`
      : '请识别这张食物照片，估算食物种类、份量和营养数据。';

    const startedAt = Date.now();
    try {
      const { text, model, elapsedMs } = await callChatCompletion(config, [
        { role: 'system', content: FOOD_PROMPT },
        {
          role: 'user',
          content: [
            { type: 'text', text: userText },
            { type: 'image_url', image_url: { url: image } },
          ],
        },
      ]);

      const parsed = extractJson(text);
      const result = sanitizeResult(parsed);
      await usage.record(req.deviceId, ipHash, {
        success: true,
        latencyMs: Date.now() - startedAt,
      });
      if (usageThumbnail) {
        await usage.storeImage(req.deviceId, usageThumbnail, { success: true, userId: req.userId });
      }

      res.json({
        ok: true,
        result,
        model,
        elapsedMs,
        quota: usage.getQuota(req.deviceId, ipHash),
      });
    } catch (error) {
      await usage.record(req.deviceId, ipHash, {
        success: false,
        latencyMs: Date.now() - startedAt,
      });
      if (usageThumbnail) {
        await usage.storeImage(req.deviceId, usageThumbnail, { success: false, userId: req.userId });
      }
      throw error;
    }
  }),
);

// ── 数据同步 ─────────────────────────────────────────────

app.get(
  '/api/sync',
  requireDevice,
  wrap(async (req, res) => {
    const remote = users.getData(req.userId);
    res.set('Cache-Control', 'no-store');
    res.json(remote);
  }),
);

app.put(
  '/api/sync',
  requireDevice,
  wrap(async (req, res) => {
    const ip = clientIp(req);
    enforceRateLimit([
      { result: checkRateLimit(`sync:${req.userId}`, 60, 60 * 1000) },
      { result: checkRateLimit(`sync-ip:${ip}`, 120, 60 * 1000) },
    ]);

    const data = validateAppData(req.body?.data);
    const replace = Boolean(req.body?.replace);
    const saved = await users.saveData(req.userId, data, { replace });
    res.set('Cache-Control', 'no-store');
    res.json(saved);
  }),
);

// ── 管理接口（根路径，不使用 /admin）──────────────────────

app.get('/users', requireAdmin, (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const userList = users.listUsers().map((user) => ({
    ...user,
    photos: usage.countUserImages(user.userId, user.deviceIds),
  }));
  res.json({
    users: userList,
    imagesEnabled: usage.imagesEnabled,
    ...imageRetentionInfo(),
    limits: {
      daily: FREE_DAILY_LIMIT,
      monthly: FREE_MONTHLY_LIMIT,
      ipDaily: IP_DAILY_LIMIT,
    },
  });
});

app.get(
  '/users/:userId',
  requireAdmin,
  wrap(async (req, res) => {
    const user = users.get(req.params.userId);
    const payload = users.getData(req.params.userId);
    res.set('Cache-Control', 'no-store');
    res.json({
      ...payload,
      devices: Array.isArray(user?.devices) ? [...user.devices] : [],
      photos: usage.listUserImages(req.params.userId, user?.devices || []),
      imagesEnabled: usage.imagesEnabled,
      ...imageRetentionInfo(),
    });
  }),
);

app.get(
  '/config',
  requireAdmin,
  wrap(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(publicConfig(await effectiveConfig()));
  }),
);

app.put(
  '/config',
  requireAdmin,
  wrap(async (req, res) => {
    const baseUrl = normalizeBaseUrl(req.body?.baseUrl);
    const model = normalizeModel(req.body?.model);
    const enteredKey = String(req.body?.apiKey || '').trim();
    const current = await readFileConfig();
    const fallbackKey = process.env.LLM_API_KEY?.trim() || '';
    const apiKey = enteredKey || current?.apiKey || fallbackKey;

    if (!apiKey) throw new ApiError(400, '请填写 API Key');
    if (apiKey.length > 400) throw new ApiError(400, 'API Key 格式不正确');

    await saveFileConfig({ baseUrl, model, apiKey });
    res.json(publicConfig(await effectiveConfig()));
  }),
);

app.delete(
  '/config',
  requireAdmin,
  wrap(async (_req, res) => {
    await fsp.rm(CONFIG_PATH, { force: true });
    res.json(publicConfig(await effectiveConfig()));
  }),
);

app.get('/usage', requireAdmin, (_req, res) => {
  res.set('Cache-Control', 'no-store');
  const devices = usage.listDevices().map((device) => ({
    ...device,
    account: users.describeDevice(device.id),
  }));
  res.json({
    ...usage.stats(),
    devices,
    imagesEnabled: usage.imagesEnabled,
    ...imageRetentionInfo(),
    limits: {
      daily: FREE_DAILY_LIMIT,
      monthly: FREE_MONTHLY_LIMIT,
      ipDaily: IP_DAILY_LIMIT,
    },
  });
});

app.put(
  '/usage/devices/:deviceId',
  requireAdmin,
  wrap(async (req, res) => {
    const remark = String(req.body?.remark || '').trim().slice(0, 60);
    const device = await usage.setDeviceRemark(req.params.deviceId, remark);
    if (!device) throw new ApiError(404, '设备记录不存在');
    res.set('Cache-Control', 'no-store');
    res.json({ ok: true, device });
  }),
);

app.delete(
  '/usage/devices/:deviceId',
  requireAdmin,
  wrap(async (req, res) => {
    const removed = await usage.deleteDevice(req.params.deviceId);
    if (!removed) throw new ApiError(404, '设备记录不存在');
    res.json({ ok: true });
  }),
);

app.get('/usage/images/:deviceId/:imageId', requireAdmin, (req, res) => {
  if (!usage.imagesEnabled) {
    res.status(404).json({ error: '识别缩略图留存未开启' });
    return;
  }
  const filePath = usage.imagePath(req.params.deviceId, req.params.imageId);
  if (!filePath) {
    res.status(404).json({ error: '图片不存在' });
    return;
  }
  res.set('Cache-Control', 'private, max-age=300');
  res.sendFile(filePath, (error) => {
    if (error && !res.headersSent) {
      res.status(404).json({ error: '图片不存在或已过期' });
    }
  });
});

app.use((_req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

app.use((error, _req, res, _next) => {
  const status =
    error instanceof ApiError
      ? error.status
      : error instanceof UserStoreError
        ? error.status
        : Number(error?.status || error?.statusCode) || 500;
  if (status >= 500 && !(error instanceof ApiError)) {
    console.error('[server]', error);
  }
  let message = error?.message || '服务器开小差了，请稍后重试';
  if (error?.type === 'entity.too.large') message = '请求内容过大';
  else if (error instanceof SyntaxError && status === 400) message = '请求内容格式不正确';
  const payload = { error: message };
  if (error instanceof ApiError && error.extra) Object.assign(payload, error.extra);
  res.status(status).json(payload);
});

app.listen(PORT, () => {
  console.log(`\n  🥗 好好吃饭 · 托管 AI API  http://localhost:${PORT}`);
  console.log('  API-only：不提供 Web 前端');
  console.log(`  数据目录：${DATA_DIR}（用户数据 users.json）`);
  console.log(
    `  免费额度：${FREE_DAILY_LIMIT}/天 · ${FREE_MONTHLY_LIMIT}/月 · IP ${IP_DAILY_LIMIT}/天`,
  );
  console.log(`  管理接口：${ADMIN_TOKEN ? '已启用（根路径 /）' : '未启用（请设置 ADMIN_TOKEN）'}`);
  console.log(`  模型配置：${process.env.LLM_API_KEY ? '环境变量已配置' : '等待 .env 或管理接口配置'}\n`);
});
