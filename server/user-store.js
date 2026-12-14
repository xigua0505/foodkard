import fsp from 'node:fs/promises';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 12;

function emptyData() {
  return { version: 1, users: {}, devices: {}, codes: {} };
}

function nowISO() {
  return new Date().toISOString();
}

function toTime(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function normalizeCodes(value) {
  if (!value || typeof value !== 'object') return {};
  const result = {};
  for (const [key, timestamp] of Object.entries(value)) {
    if (typeof key === 'string' && key.length <= 64 && Number.isFinite(Number(timestamp))) {
      result[key] = Math.max(result[key] || 0, Number(timestamp));
    }
  }
  return result;
}

function newSyncCode() {
  const bytes = randomBytes(CODE_LENGTH);
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

export function normalizeSyncCode(value) {
  const code = String(value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  return code.length >= 8 && code.length <= 20 ? code : '';
}

export class UserStoreError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * 服务端用户数据存储。当前是单实例 JSON 文件，适合个人 / 小规模部署。
 * 多实例部署时应替换为 PostgreSQL，并把 device、user、data 拆表。
 */
export class UserStore {
  constructor({ filePath }) {
    this.filePath = filePath;
    this.data = emptyData();
    this.writeChain = Promise.resolve();
  }

  async init() {
    try {
      const raw = await fsp.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.users && parsed.devices) {
        this.data = { ...emptyData(), ...parsed };
        this.data.codes = this.data.codes || {};
        this.rebuildCodeIndex();
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        console.warn('[users] 读取用户数据失败，将从空数据开始：', error?.message || error);
      }
    }
    await this.save();
  }

  rebuildCodeIndex() {
    this.data.codes = {};
    for (const user of Object.values(this.data.users)) {
      if (user?.syncCode) this.data.codes[user.syncCode] = user.userId;
    }
  }

  createUser(deviceId) {
    let userId = randomUUID();
    while (this.data.users[userId]) userId = randomUUID();
    let syncCode = newSyncCode();
    while (this.data.codes[syncCode]) syncCode = newSyncCode();

    const user = {
      userId,
      syncCode,
      createdAt: nowISO(),
      lastSeenAt: nowISO(),
      devices: [deviceId],
      revision: 0,
      dataUpdatedAt: null,
      data: null,
    };
    this.data.users[userId] = user;
    this.data.devices[deviceId] = userId;
    this.data.codes[syncCode] = userId;
    return user;
  }

  async registerDevice(deviceId, meta = {}) {
    const requestedCode = normalizeSyncCode(meta.syncCode);
    let user = null;
    let joined = false;

    if (requestedCode) {
      const userId = this.data.codes[requestedCode];
      if (!userId || !this.data.users[userId]) {
        throw new UserStoreError(404, '同步码不正确或已失效');
      }
      user = this.data.users[userId];
      const previousUserId = this.data.devices[deviceId];
      if (previousUserId && previousUserId !== userId) {
        const previous = this.data.users[previousUserId];
        if (previous) {
          previous.devices = (previous.devices || []).filter((id) => id !== deviceId);
        }
      }
      if (!user.devices.includes(deviceId)) user.devices.push(deviceId);
      this.data.devices[deviceId] = userId;
      joined = true;
    } else {
      const currentUserId = this.data.devices[deviceId];
      if (currentUserId && this.data.users[currentUserId]) {
        user = this.data.users[currentUserId];
      } else {
        user = this.createUser(deviceId);
      }
    }

    user.lastSeenAt = nowISO();
    if (meta.platform) user.platform = String(meta.platform).slice(0, 20);
    if (meta.appVersion) user.appVersion = String(meta.appVersion).slice(0, 40);
    if (meta.manufacturer) user.deviceManufacturer = String(meta.manufacturer).slice(0, 40);
    if (meta.model) user.deviceModel = String(meta.model).slice(0, 40);
    if (meta.osVersion) user.osVersion = String(meta.osVersion).slice(0, 30);
    await this.save();

    return {
      user,
      joined,
      hasData: Boolean(user.data),
    };
  }

  getByDevice(deviceId) {
    const userId = this.data.devices[deviceId];
    return userId ? this.data.users[userId] || null : null;
  }

  describeDevice(deviceId) {
    const userId = this.data.devices[deviceId];
    const user = userId ? this.data.users[userId] : null;
    if (!user) return null;
    return {
      userId,
      syncCode: user.syncCode,
      name: user.data?.profile?.name || '',
      onboarded: Boolean(user.data?.onboarded),
    };
  }

  get(userId) {
    return this.data.users[userId] || null;
  }

  getAnyDeviceForUser(userId) {
    const user = this.get(userId);
    return user?.devices?.[0] || null;
  }

  listUsers() {
    return Object.values(this.data.users)
      .map((user) => ({
        userId: user.userId,
        syncCode: user.syncCode,
        name: user.data?.profile?.name || '',
        createdAt: user.createdAt,
        lastSeenAt: user.lastSeenAt,
        devices: user.devices?.length || 0,
        deviceIds: Array.isArray(user.devices) ? [...user.devices] : [],
        platform: user.platform || 'unknown',
        appVersion: user.appVersion || '',
        deviceManufacturer: user.deviceManufacturer || '',
        deviceModel: user.deviceModel || '',
        osVersion: user.osVersion || '',
        onboarded: Boolean(user.data?.onboarded),
        revision: user.revision || 0,
        dataUpdatedAt: user.dataUpdatedAt,
        entries: Array.isArray(user.data?.entries) ? user.data.entries.length : 0,
        weights: Array.isArray(user.data?.weights) ? user.data.weights.length : 0,
      }))
      .sort((left, right) => String(right.lastSeenAt).localeCompare(String(left.lastSeenAt)));
  }

  getData(userId) {
    const user = this.get(userId);
    if (!user) throw new UserStoreError(404, '用户不存在');
    return {
      userId: user.userId,
      syncCode: user.syncCode,
      revision: user.revision || 0,
      updatedAt: user.dataUpdatedAt,
      data: user.data,
    };
  }

  mergeData(current, incoming) {
    if (!current) return incoming;

    const entryMap = new Map();
    const weightMap = new Map();

    const addEntry = (entry) => {
      if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id) return;
      const timestamp = Math.max(toTime(entry.updatedAt), toTime(entry.createdAt));
      const previous = entryMap.get(entry.id);
      const previousTimestamp = previous
        ? Math.max(toTime(previous.updatedAt), toTime(previous.createdAt))
        : -1;
      if (!previous || timestamp >= previousTimestamp) entryMap.set(entry.id, entry);
    };
    const addWeight = (weight) => {
      if (!weight || typeof weight !== 'object' || typeof weight.id !== 'string' || !weight.id) return;
      const timestamp = Math.max(toTime(weight.updatedAt), toTime(weight.createdAt));
      const previous = weightMap.get(weight.id);
      const previousTimestamp = previous
        ? Math.max(toTime(previous.updatedAt), toTime(previous.createdAt))
        : -1;
      if (!previous || timestamp >= previousTimestamp) weightMap.set(weight.id, weight);
    };

    for (const entry of Array.isArray(current.entries) ? current.entries : []) addEntry(entry);
    for (const entry of Array.isArray(incoming.entries) ? incoming.entries : []) addEntry(entry);
    for (const weight of Array.isArray(current.weights) ? current.weights : []) addWeight(weight);
    for (const weight of Array.isArray(incoming.weights) ? incoming.weights : []) addWeight(weight);

    const deletedEntries = normalizeCodes({
      ...(current.deletedEntries || {}),
      ...(incoming.deletedEntries || {}),
    });
    const deletedWeights = normalizeCodes({
      ...(current.deletedWeights || {}),
      ...(incoming.deletedWeights || {}),
    });

    for (const [id, deletedAt] of Object.entries(deletedEntries)) {
      const entry = entryMap.get(id);
      const timestamp = entry ? Math.max(toTime(entry.updatedAt), toTime(entry.createdAt)) : 0;
      if (entry && deletedAt >= timestamp) entryMap.delete(id);
    }
    for (const [id, deletedAt] of Object.entries(deletedWeights)) {
      const weight = weightMap.get(id);
      const timestamp = weight ? Math.max(toTime(weight.updatedAt), toTime(weight.createdAt)) : 0;
      if (weight && deletedAt >= timestamp) weightMap.delete(id);
    }

    const currentProfileAt = toTime(current.profileUpdatedAt);
    const incomingProfileAt = toTime(incoming.profileUpdatedAt);
    const profile = incomingProfileAt >= currentProfileAt ? incoming.profile : current.profile;

    return {
      version: 1,
      onboarded: Boolean(current.onboarded || incoming.onboarded),
      profile,
      profileUpdatedAt: Math.max(currentProfileAt, incomingProfileAt),
      entries: [...entryMap.values()],
      weights: [...weightMap.values()],
      deletedEntries,
      deletedWeights,
    };
  }

  async saveData(userId, incoming, options = {}) {
    const user = this.get(userId);
    if (!user) throw new UserStoreError(404, '用户不存在');
    const replace = Boolean(options.replace);
    user.data = replace ? incoming : this.mergeData(user.data, incoming);
    user.revision = (user.revision || 0) + 1;
    user.dataUpdatedAt = nowISO();
    user.lastSeenAt = nowISO();
    await this.save();
    return {
      data: user.data,
      revision: user.revision,
      updatedAt: user.dataUpdatedAt,
    };
  }

  save() {
    const task = this.writeChain.then(async () => {
      await fsp.mkdir(path.dirname(this.filePath), { recursive: true, mode: 0o700 });
      const tmp = `${this.filePath}.${process.pid}.tmp`;
      await fsp.writeFile(tmp, JSON.stringify(this.data, null, 2), { mode: 0o600 });
      await fsp.rename(tmp, this.filePath);
    });
    // 调用方需要知道本次落盘是否失败；同时让后续写入继续排队，避免一次失败
    // 让整条写入链永久拒绝。
    this.writeChain = task.catch((error) => {
      console.error('[users] 保存用户数据失败：', error?.message || error);
    });
    return task;
  }
}
