import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { Device } from '@capacitor/device';
import { Preferences } from '@capacitor/preferences';
import type { AiMode, AiQuota, AiResult, AppData } from '../types';

export const APP_VERSION = '1.4.3';

const MODE_KEY = 'foodkard.ai.mode.v2';
const SERVER_KEY = 'foodkard.ai.server.v2';
const DEVICE_ID_KEY = 'foodkard.device.id.v1';
const TOKEN_KEY = 'foodkard.device.token.v1';
const USER_ID_KEY = 'foodkard.user.id.v1';
const SYNC_CODE_KEY = 'foodkard.sync.code.v1';
const DEVICE_META_VERSION_KEY = 'foodkard.device.meta.version.v1';
const BYOK_KEY = 'foodkard.llm.config.v1';
const BYOK_FALLBACK_KEY = 'foodkard.llm.config.fallback';
const ENV_SERVER = String(import.meta.env.VITE_API_BASE_URL || '').trim();

const memoryStore = new Map<string, string>();

function nativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

async function readStore(key: string): Promise<string | null> {
  if (nativePlatform()) {
    try {
      const { value } = await Preferences.get({ key });
      if (value != null) return value;
    } catch {
      // fall through to localStorage
    }
  }
  try {
    return localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

async function writeStore(key: string, value: string): Promise<void> {
  memoryStore.set(key, value);
  if (nativePlatform()) {
    try {
      await Preferences.set({ key, value });
      return;
    } catch {
      // fall through to localStorage
    }
  }
  try {
    localStorage.setItem(key, value);
  } catch {
    // memory only
  }
}

async function removeStore(key: string): Promise<void> {
  memoryStore.delete(key);
  if (nativePlatform()) {
    try {
      await Preferences.remove({ key });
    } catch {
      // ignore
    }
  }
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export class ManagedError extends Error {
  status: number;
  quota: AiQuota | null;

  constructor(status: number, message: string, quota: AiQuota | null = null) {
    super(message);
    this.name = 'ManagedError';
    this.status = status;
    this.quota = quota;
  }
}

export interface ManagedStatus {
  available: boolean;
  configured: boolean;
  model: string;
  message: string;
  quota: AiQuota | null;
  serverUrl: string;
  imageRetentionDays: number;
  imageRetentionPermanent: boolean;
}

let managedStatusCache: { at: number; value: ManagedStatus } | null = null;
let sessionPromise: Promise<DeviceSession> | null = null;
let registerBlockedUntil = 0;
let reportedDeviceMetaVersion = '';

export function invalidateManagedStatus(): void {
  managedStatusCache = null;
}

interface DeviceSession {
  token: string;
  deviceId: string;
  userId: string;
  syncCode: string;
  hasData: boolean;
  joined: boolean;
  quota?: AiQuota;
}

interface ErrorPayload {
  error?: string;
  message?: string;
  quota?: AiQuota;
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `fk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function hasFixedServer(): boolean {
  return Boolean(ENV_SERVER);
}

export function normalizeServerUrl(input: string): string {
  const value = String(input || '').trim().replace(/\/+$/, '');
  if (!value) return '';
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('服务端地址格式不正确，请填写 https:// 开头的地址');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('服务端地址仅支持 http/https');
  }
  if (nativePlatform() && url.protocol !== 'https:') {
    throw new Error('手机端托管地址必须使用 HTTPS');
  }
  return value;
}

export async function getServerUrl(): Promise<string> {
  if (ENV_SERVER) {
    try {
      return normalizeServerUrl(ENV_SERVER);
    } catch {
      return ENV_SERVER.replace(/\/+$/, '');
    }
  }
  const stored = (await readStore(SERVER_KEY))?.trim() || '';
  try {
    return normalizeServerUrl(stored);
  } catch {
    return stored.replace(/\/+$/, '');
  }
}

export async function saveServerUrl(input: string): Promise<string> {
  if (ENV_SERVER) {
    return getServerUrl();
  }
  const next = normalizeServerUrl(input);
  const previous = await getServerUrl();
  if (next !== previous) {
    await removeStore(TOKEN_KEY);
    await removeStore(USER_ID_KEY);
    await removeStore(SYNC_CODE_KEY);
  }
  managedStatusCache = null;
  registerBlockedUntil = 0;
  await writeStore(SERVER_KEY, next);
  return next;
}

async function hasByokConfig(): Promise<boolean> {
  const raw = (await readStore(BYOK_KEY)) || (await readStore(BYOK_FALLBACK_KEY));
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as { baseUrl?: unknown; model?: unknown; apiKey?: unknown };
    return Boolean(parsed.baseUrl && parsed.model && parsed.apiKey);
  } catch {
    return false;
  }
}

export async function getAiMode(): Promise<AiMode> {
  if (!nativePlatform()) return 'managed';
  if (ENV_SERVER) return 'managed';
  const stored = await readStore(MODE_KEY);
  if (stored === 'managed' || stored === 'byok') return stored;
  return (await hasByokConfig()) ? 'byok' : 'managed';
}

export async function setAiMode(mode: AiMode): Promise<void> {
  await writeStore(MODE_KEY, mode);
}

async function getDeviceId(): Promise<string> {
  const existing = await readStore(DEVICE_ID_KEY);
  if (existing) return existing;
  const id = makeUuid();
  await writeStore(DEVICE_ID_KEY, id);
  return id;
}

async function getDeviceToken(): Promise<string | null> {
  return readStore(TOKEN_KEY);
}

export async function getSyncCode(): Promise<string | null> {
  return readStore(SYNC_CODE_KEY);
}

export async function getUserId(): Promise<string | null> {
  return readStore(USER_ID_KEY);
}

interface DeviceMeta {
  manufacturer: string;
  model: string;
  osVersion: string;
}

function parseBrowserDevice(): DeviceMeta {
  if (typeof navigator === 'undefined') return { manufacturer: '', model: '', osVersion: '' };
  const ua = navigator.userAgent || '';
  const ios = /(iPhone|iPad|iPod).*?OS\s+([\d_]+)/i.exec(ua);
  if (ios) {
    return {
      manufacturer: 'Apple',
      model: ios[1] === 'iPad' ? 'iPad' : ios[1] === 'iPod' ? 'iPod touch' : 'iPhone',
      osVersion: ios[2].replace(/_/g, '.'),
    };
  }
  const android = /Android\s+([\d.]+);\s*(?:[a-z]{2}[-_][A-Za-z]{2};\s*)?([^;)]+?)(?:\s+Build\/|;|\))/i.exec(ua);
  if (android) {
    let model = android[2].trim();
    if (!model || /^(wv|mobile|tablet)$/i.test(model)) model = 'Android';
    return { manufacturer: '', model, osVersion: android[1] };
  }
  const windows = /Windows NT ([\d.]+)/i.exec(ua);
  if (windows) return { manufacturer: 'PC', model: 'Windows', osVersion: windows[1] };
  if (/Macintosh/i.test(ua)) return { manufacturer: 'Apple', model: 'Mac', osVersion: '' };
  return { manufacturer: '', model: '', osVersion: '' };
}

async function getDeviceMeta(): Promise<DeviceMeta> {
  let meta: DeviceMeta = { manufacturer: '', model: '', osVersion: '' };
  if (nativePlatform()) {
    try {
      const info = await Device.getInfo();
      meta = {
        manufacturer: info.manufacturer || '',
        model: info.model || '',
        osVersion: info.osVersion || '',
      };
    } catch {
      meta = parseBrowserDevice();
    }
  } else {
    meta = parseBrowserDevice();
  }
  return {
    manufacturer: meta.manufacturer.trim().slice(0, 40),
    model: meta.model.trim().slice(0, 40),
    osVersion: meta.osVersion.trim().slice(0, 30),
  };
}

async function registerDevice(syncCode = ''): Promise<DeviceSession> {
  if (nativePlatform() && !(await getServerUrl())) {
    throw new ManagedError(0, '尚未配置托管服务地址，请到 AI 设置里填写');
  }
  if (Date.now() < registerBlockedUntil) {
    throw new ManagedError(429, '注册服务暂时不可用，请稍后再试');
  }
  const deviceId = await getDeviceId();
  const deviceMeta = await getDeviceMeta();
  let payload: {
    token: string;
    deviceId: string;
    userId: string;
    syncCode: string;
    joined?: boolean;
    hasData?: boolean;
    quota?: AiQuota;
  };
  try {
    payload = await requestJson('/api/device/register', {
      method: 'POST',
      body: {
        deviceId,
        platform: Capacitor.getPlatform(),
        appVersion: APP_VERSION,
        deviceModel: deviceMeta.model || undefined,
        deviceManufacturer: deviceMeta.manufacturer || undefined,
        osVersion: deviceMeta.osVersion || undefined,
        syncCode: syncCode || undefined,
      },
      auth: false,
      retryAuth: false,
    });
  } catch (error) {
    if (error instanceof ManagedError && (error.status === 429 || error.status === 0 || error.status >= 500)) {
      registerBlockedUntil = Date.now() + 30_000;
    }
    throw error;
  }
  if (!payload?.token || !payload.userId) throw new ManagedError(500, '服务端没有返回用户令牌');
  registerBlockedUntil = 0;
  await writeStore(TOKEN_KEY, payload.token);
  await writeStore(USER_ID_KEY, payload.userId);
  await writeStore(SYNC_CODE_KEY, payload.syncCode || '');
  await writeStore(DEVICE_META_VERSION_KEY, APP_VERSION);
  reportedDeviceMetaVersion = APP_VERSION;
  return {
    token: payload.token,
    deviceId: payload.deviceId || deviceId,
    userId: payload.userId,
    syncCode: payload.syncCode || '',
    hasData: Boolean(payload.hasData),
    joined: Boolean(payload.joined),
    quota: payload.quota,
  };
}

export async function ensureManagedSession(): Promise<DeviceSession> {
  if (sessionPromise) return sessionPromise;
  sessionPromise = (async () => {
    const token = await getDeviceToken();
    const userId = await getUserId();
    if (token && userId) {
      const metaVersion = reportedDeviceMetaVersion || (await readStore(DEVICE_META_VERSION_KEY)) || '';
      if (metaVersion !== APP_VERSION) {
        try {
          return await registerDevice();
        } catch {
          // 设备信息上报失败不影响已有令牌，下次启动再试。
        }
      }
      return {
        token,
        deviceId: await getDeviceId(),
        userId,
        syncCode: (await getSyncCode()) || '',
        hasData: true,
        joined: false,
      };
    }
    return registerDevice();
  })();
  try {
    return await sessionPromise;
  } finally {
    sessionPromise = null;
  }
}

async function ensureSession(): Promise<DeviceSession> {
  return ensureManagedSession();
}

export async function joinWithSyncCode(code: string): Promise<DeviceSession> {
  const normalized = String(code || '').trim();
  if (!normalized) throw new ManagedError(400, '请输入同步码');
  return registerDevice(normalized);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  retryAuth?: boolean;
  timeoutMs?: number;
}

async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    auth = true,
    retryAuth = true,
    timeoutMs = 90_000,
  } = options;

  const serverUrl = await getServerUrl();
  if (nativePlatform() && !serverUrl) {
    throw new ManagedError(0, '尚未配置托管服务地址，请到 AI 设置里填写');
  }
  const url = `${serverUrl}${path}`;
  const token = auth ? await getDeviceToken() : null;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let status = 0;
  let payload: unknown = null;
  let networkError = '';

  try {
    if (nativePlatform()) {
      const response = await CapacitorHttp.request({
        url,
        method,
        headers,
        data: body === undefined ? undefined : JSON.stringify(body),
        connectTimeout: 8_000,
        readTimeout: timeoutMs,
      });
      status = response.status;
      payload = response.data;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch {
          // keep string
        }
      }
    } else {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        status = response.status;
        const raw = await response.text();
        try {
          payload = raw ? JSON.parse(raw) : null;
        } catch {
          payload = raw;
        }
      } finally {
        window.clearTimeout(timer);
      }
    }
  } catch (error) {
    networkError =
      error instanceof Error && error.name === 'AbortError'
        ? '请求超时，请检查网络或稍后再试'
        : '无法连接托管服务，请检查服务端地址和网络';
  }

  if (networkError) throw new ManagedError(0, networkError);

  if ((status === 401 || status === 403) && auth && retryAuth) {
    await removeStore(TOKEN_KEY);
    await ensureSession();
    return requestJson<T>(path, { ...options, retryAuth: false });
  }

  if (status < 200 || status >= 300) {
    const errorPayload = (payload || {}) as ErrorPayload;
    const message =
      errorPayload.error ||
      errorPayload.message ||
      (typeof payload === 'string' ? payload : '') ||
      `托管服务请求失败（${status}）`;
    throw new ManagedError(status, message, errorPayload.quota || null);
  }

  return payload as T;
}

export async function getManagedStatus(force = false): Promise<ManagedStatus> {
  if (!force && managedStatusCache && Date.now() - managedStatusCache.at < 1500) {
    return managedStatusCache.value;
  }
  const serverUrl = await getServerUrl();
  if (nativePlatform() && !serverUrl) {
    const value = {
      available: false,
      configured: false,
      model: '',
      message: '尚未配置托管服务地址，请填写你的服务端 HTTPS 地址',
      quota: null,
      serverUrl,
      imageRetentionDays: 0,
      imageRetentionPermanent: false,
    };
    managedStatusCache = { at: Date.now(), value };
    return value;
  }

  try {
    await ensureSession();
    const status = await requestJson<{
      configured: boolean;
      model: string;
      quota: AiQuota;
      imageRetentionDays?: number;
      imageRetentionPermanent?: boolean;
    }>('/api/ai/status');
    const value = {
      available: true,
      configured: Boolean(status.configured),
      model: status.model || '',
      message: status.configured ? '' : '服务端已连接，但还没有配置视觉模型',
      quota: status.quota || null,
      serverUrl,
      imageRetentionDays:
        Number.isFinite(Number(status.imageRetentionDays)) && Number(status.imageRetentionDays) > 0
          ? Math.round(Number(status.imageRetentionDays))
          : 0,
      imageRetentionPermanent: Boolean(status.imageRetentionPermanent),
    };
    managedStatusCache = { at: Date.now(), value };
    return value;
  } catch (error) {
    const value = {
      available: false,
      configured: false,
      model: '',
      message: error instanceof Error ? error.message : '无法连接托管服务',
      quota: null,
      serverUrl,
      imageRetentionDays: 0,
      imageRetentionPermanent: false,
    };
    managedStatusCache = { at: Date.now(), value };
    return value;
  }
}

export async function recognizeFoodManaged(image: string, note: string): Promise<AiResult> {
  const payload = await requestJson<{ result: AiResult; quota: AiQuota }>('/api/ai/recognize', {
    method: 'POST',
    body: { image, note, usageImageAck: true },
    timeoutMs: 95_000,
  });
  if (!payload?.result) throw new ManagedError(502, '托管服务没有返回识别结果');
  invalidateManagedStatus();
  return payload.result;
}

export async function testManagedConnection(): Promise<{ message: string; latencyMs: number }> {
  return requestJson('/api/ai/test', {
    method: 'POST',
    body: {},
    timeoutMs: 50_000,
  });
}

export async function refreshManagedQuota(): Promise<ManagedStatus> {
  return getManagedStatus(true);
}


export interface RemoteSyncData {
  userId: string;
  syncCode: string;
  revision: number;
  updatedAt: string | null;
  data: AppData | null;
}

export async function loadRemoteData(): Promise<RemoteSyncData> {
  await ensureManagedSession();
  return requestJson<RemoteSyncData>('/api/sync', { timeoutMs: 30_000 });
}

export async function saveRemoteData(
  data: AppData,
  options: { replace?: boolean } = {},
): Promise<{ data: AppData; revision: number; updatedAt: string }> {
  await ensureManagedSession();
  return requestJson('/api/sync', {
    method: 'PUT',
    body: { data, replace: Boolean(options.replace) },
    timeoutMs: 30_000,
  });
}
