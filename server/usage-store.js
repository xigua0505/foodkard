import fsp from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

const DAY_MS = 24 * 60 * 60 * 1000;

function emptyData() {
  return { version: 1, devices: {}, ips: {} };
}

function emptyCounts() {
  return { total: 0, success: 0, error: 0, latencyTotal: 0, latencyCount: 0 };
}

function timeZone() {
  return process.env.QUOTA_TIME_ZONE || 'Asia/Shanghai';
}

export function quotaDateKey(date = new Date()) {
  // sv-SE 的日期格式稳定为 YYYY-MM-DD
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: timeZone(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addCounts(target, outcome) {
  target.total += 1;
  if (outcome.success) target.success += 1;
  else target.error += 1;
  if (Number.isFinite(outcome.latencyMs) && outcome.latencyMs >= 0) {
    target.latencyTotal += outcome.latencyMs;
    target.latencyCount += 1;
  }
}

/**
 * 单实例设备用量存储，保存随机设备 ID、机型、平台、次数、耗时和管理员备注。
 * 不保存食物名称或任何账号信息。
 *
 * 如果显式配置 imageDir，会额外保存识别照片的小尺寸缩略图，用于管理员
 * 排查异常调用。缩略图默认永久保留，不限制数量，仅管理员可读。
 * 多实例部署时应替换为 Postgres/Redis + 对象存储。
 */
export class UsageStore {
  constructor({
    filePath,
    dailyLimit,
    monthlyLimit,
    ipDailyLimit,
    imageDir = '',
    imageRetentionDays = 0,
  }) {
    this.filePath = filePath;
    this.dailyLimit = dailyLimit;
    this.monthlyLimit = monthlyLimit;
    this.ipDailyLimit = ipDailyLimit;
    this.imageDir = imageDir ? path.resolve(imageDir) : '';
    this.imagesEnabled = Boolean(this.imageDir);
    // 0 表示永久保留；正数表示保留天数。
    const retention = Number(imageRetentionDays);
    this.imageRetentionDays = Number.isFinite(retention) && retention > 0
      ? Math.min(30, Math.max(1, Math.round(retention)))
      : 0;
    this.data = emptyData();
    this.writeChain = Promise.resolve();
  }

  async init() {
    try {
      const raw = await fsp.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.devices && parsed.ips) {
        this.data = { ...emptyData(), ...parsed };
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        console.warn('[usage] 读取用量文件失败，将从空数据开始：', error?.message || error);
      }
    }
    this.prune();
    await this.save();
  }

  ensureDevice(deviceId) {
    const now = new Date().toISOString();
    let device = this.data.devices[deviceId];
    if (!device) {
      device = {
        firstSeenAt: now,
        lastSeenAt: now,
        platform: 'unknown',
        appVersion: '',
        manufacturer: '',
        model: '',
        osVersion: '',
        remark: '',
        images: [],
        daily: {},
        monthly: {},
        totals: emptyCounts(),
      };
      this.data.devices[deviceId] = device;
    }
    if (!Array.isArray(device.images)) device.images = [];
    return device;
  }

  async registerDevice(deviceId, meta = {}) {
    const device = this.ensureDevice(deviceId);
    device.lastSeenAt = new Date().toISOString();
    if (meta.platform) device.platform = String(meta.platform).slice(0, 20);
    if (meta.appVersion) device.appVersion = String(meta.appVersion).slice(0, 40);
    if (meta.manufacturer) device.manufacturer = String(meta.manufacturer).slice(0, 40);
    if (meta.model) device.model = String(meta.model).slice(0, 40);
    if (meta.osVersion) device.osVersion = String(meta.osVersion).slice(0, 30);
    await this.save();
    return this.getQuota(deviceId, meta.ipHash || 'unknown');
  }

  getQuota(deviceId, ipHash) {
    const day = quotaDateKey();
    const month = day.slice(0, 7);
    const device = this.data.devices[deviceId];
    const dailyUsed = device?.daily?.[day]?.success || 0;
    const monthlyUsed = device?.monthly?.[month]?.success || 0;
    const ipDailyUsed = this.data.ips?.[day]?.[ipHash]?.success || 0;

    return {
      date: day,
      month,
      dailyLimit: this.dailyLimit,
      dailyUsed,
      dailyRemaining: Math.max(0, this.dailyLimit - dailyUsed),
      monthlyLimit: this.monthlyLimit,
      monthlyUsed,
      monthlyRemaining: Math.max(0, this.monthlyLimit - monthlyUsed),
      ipDailyLimit: this.ipDailyLimit,
      ipDailyUsed,
      ipDailyRemaining: Math.max(0, this.ipDailyLimit - ipDailyUsed),
    };
  }

  isExhausted(quota) {
    return quota.dailyRemaining <= 0 || quota.monthlyRemaining <= 0 || quota.ipDailyRemaining <= 0;
  }

  async record(deviceId, ipHash, outcome) {
    const day = quotaDateKey();
    const month = day.slice(0, 7);
    const device = this.ensureDevice(deviceId);
    device.lastSeenAt = new Date().toISOString();

    if (!device.daily[day]) device.daily[day] = emptyCounts();
    if (!device.monthly[month]) device.monthly[month] = emptyCounts();
    addCounts(device.daily[day], outcome);
    addCounts(device.monthly[month], outcome);
    addCounts(device.totals, outcome);

    if (!this.data.ips[day]) this.data.ips[day] = {};
    if (!this.data.ips[day][ipHash]) this.data.ips[day][ipHash] = emptyCounts();
    addCounts(this.data.ips[day][ipHash], outcome);

    this.prune();
    await this.save();
  }

  imagePath(deviceId, imageId) {
    if (!/^[A-Za-z0-9_-]{16,80}$/.test(String(deviceId || ''))) return null;
    if (!/^\d{13}-[a-f0-9]{12}$/.test(String(imageId || ''))) return null;
    const base = path.resolve(this.imageDir || path.join(path.dirname(this.filePath), 'usage-images'));
    const file = path.resolve(base, deviceId, `${imageId}.webp`);
    return file.startsWith(`${base}${path.sep}`) ? file : null;
  }

  removeImageFile(deviceId, imageId) {
    const file = this.imagePath(deviceId, imageId);
    if (!file) return;
    void fsp.rm(file, { force: true }).catch(() => {});
  }

  trimImages(deviceId, device) {
    if (!this.imagesEnabled) {
      for (const image of Array.isArray(device.images) ? device.images : []) {
        this.removeImageFile(deviceId, image?.id);
      }
      device.images = [];
      return;
    }
    if (!Array.isArray(device.images)) device.images = [];
    // 永久保留时不需要每次识别都复制和排序全部图片。
    if (this.imageRetentionDays === 0) return;
    const cutoff = Date.now() - this.imageRetentionDays * DAY_MS;
    const kept = [];
    for (const image of Array.isArray(device.images) ? device.images : []) {
      const at = Date.parse(image?.at || '');
      if (this.imageRetentionDays > 0 && (!Number.isFinite(at) || at < cutoff)) {
        this.removeImageFile(deviceId, image?.id);
        continue;
      }
      kept.push(image);
    }
    kept.sort((left, right) => String(left.at).localeCompare(String(right.at)));
    device.images = kept;
  }

  async storeImage(deviceId, buffer, outcome = {}) {
    if (!this.imagesEnabled || !Buffer.isBuffer(buffer) || !buffer.length) return null;
    const device = this.ensureDevice(deviceId);
    const at = new Date().toISOString();
    const id = `${Date.now()}-${randomBytes(6).toString('hex')}`;
    const dir = path.join(this.imageDir, deviceId);
    try {
      await fsp.mkdir(dir, { recursive: true, mode: 0o700 });
      await fsp.writeFile(path.join(dir, `${id}.webp`), buffer, { mode: 0o600 });
    } catch (error) {
      console.warn('[usage] 保存识别缩略图失败：', error?.message || error);
      return null;
    }

    const image = { id, at, success: Boolean(outcome.success) };
    const userId = typeof outcome.userId === 'string' ? outcome.userId.slice(0, 80) : '';
    if (userId) image.userId = userId;
    device.images.push(image);
    this.trimImages(deviceId, device);
    await this.save();
    return image;
  }

  /**
   * 按用户汇总识别照片。新照片记录拍摄时的 userId；旧照片没有 userId 时，
   * 回退到设备当前所属用户，保证升级前的图片也能正确归到用户下。
   */
  listUserImages(userId, deviceIds = []) {
    if (!this.imagesEnabled || !userId) return [];
    const deviceSet = new Set(Array.isArray(deviceIds) ? deviceIds : []);
    const images = [];
    for (const [deviceId, device] of Object.entries(this.data.devices)) {
      const ownedByDevice = deviceSet.has(deviceId);
      for (const image of Array.isArray(device.images) ? device.images : []) {
        const imageUserId = image?.userId || (ownedByDevice ? userId : '');
        if (imageUserId !== userId) continue;
        images.push({
          deviceId,
          id: image.id,
          at: image.at,
          success: Boolean(image.success),
        });
      }
    }
    images.sort((left, right) => String(right.at).localeCompare(String(left.at)));
    return images;
  }

  countUserImages(userId, deviceIds = []) {
    if (!this.imagesEnabled || !userId) return 0;
    const deviceSet = new Set(Array.isArray(deviceIds) ? deviceIds : []);
    let count = 0;
    for (const [deviceId, device] of Object.entries(this.data.devices)) {
      const ownedByDevice = deviceSet.has(deviceId);
      for (const image of Array.isArray(device.images) ? device.images : []) {
        if ((image?.userId || (ownedByDevice ? userId : '')) === userId) count += 1;
      }
    }
    return count;
  }

  async setDeviceRemark(deviceId, remark) {
    const device = this.data.devices[deviceId];
    if (!device) return null;
    device.remark = String(remark || '').trim().slice(0, 60);
    await this.save();
    return this.listDevices().find((item) => item.id === deviceId) || null;
  }

  async deleteDevice(deviceId) {
    const device = this.data.devices[deviceId];
    if (!device) return false;
    for (const image of Array.isArray(device.images) ? device.images : []) {
      this.removeImageFile(deviceId, image?.id);
    }
    delete this.data.devices[deviceId];
    if (this.imagesEnabled && /^[A-Za-z0-9_-]{16,80}$/.test(String(deviceId))) {
      void fsp
        .rm(path.join(this.imageDir, deviceId), { recursive: true, force: true })
        .catch(() => undefined);
    }
    await this.save();
    return true;
  }

  listDevices() {
    const day = quotaDateKey();
    const month = day.slice(0, 7);
    const avgLatency = (counts) =>
      counts?.latencyCount > 0 ? Math.round(counts.latencyTotal / counts.latencyCount) : 0;

    return Object.entries(this.data.devices)
      .map(([id, device]) => {
        const daily = device.daily?.[day] || emptyCounts();
        const monthly = device.monthly?.[month] || emptyCounts();
        const images = this.imagesEnabled && Array.isArray(device.images)
          ? [...device.images]
              .sort((left, right) => String(right.at).localeCompare(String(left.at)))
              .slice(0, 6)
          : [];
        return {
          id,
          platform: device.platform || 'unknown',
          appVersion: device.appVersion || '',
          manufacturer: device.manufacturer || '',
          model: device.model || '',
          osVersion: device.osVersion || '',
          remark: device.remark || '',
          firstSeenAt: device.firstSeenAt || '',
          lastSeenAt: device.lastSeenAt || '',
          images,
          imageCount: this.imagesEnabled ? (device.images || []).length : 0,
          daily: {
            total: daily.total || 0,
            success: daily.success || 0,
            error: daily.error || 0,
            avgLatencyMs: avgLatency(daily),
          },
          monthly: {
            total: monthly.total || 0,
            success: monthly.success || 0,
            error: monthly.error || 0,
            avgLatencyMs: avgLatency(monthly),
          },
          totals: {
            total: device.totals?.total || 0,
            success: device.totals?.success || 0,
            error: device.totals?.error || 0,
            avgLatencyMs: avgLatency(device.totals),
          },
          dailyLimit: this.dailyLimit,
          dailyRemaining: Math.max(0, this.dailyLimit - (daily.success || 0)),
          monthlyLimit: this.monthlyLimit,
          monthlyRemaining: Math.max(0, this.monthlyLimit - (monthly.success || 0)),
        };
      })
      .sort((a, b) => String(b.lastSeenAt).localeCompare(String(a.lastSeenAt)));
  }

  stats() {
    const day = quotaDateKey();
    const month = day.slice(0, 7);
    const totals = {
      devices: Object.keys(this.data.devices).length,
      activeDevicesToday: 0,
      recognitionsToday: 0,
      successToday: 0,
      errorToday: 0,
      latencyTotalToday: 0,
      latencyCountToday: 0,
      recognitionsMonth: 0,
      successMonth: 0,
      errorMonth: 0,
    };

    for (const device of Object.values(this.data.devices)) {
      const daily = device.daily?.[day];
      if (daily?.total) totals.activeDevicesToday += 1;
      if (daily) {
        totals.recognitionsToday += daily.total;
        totals.successToday += daily.success;
        totals.errorToday += daily.error;
        totals.latencyTotalToday += daily.latencyTotal || 0;
        totals.latencyCountToday += daily.latencyCount || 0;
      }
      const monthly = device.monthly?.[month];
      if (monthly) {
        totals.recognitionsMonth += monthly.total;
        totals.successMonth += monthly.success;
        totals.errorMonth += monthly.error;
      }
    }

    return {
      date: day,
      month,
      timeZone: timeZone(),
      limits: {
        daily: this.dailyLimit,
        monthly: this.monthlyLimit,
        ipDaily: this.ipDailyLimit,
      },
      ...totals,
      avgLatencyMsToday:
        totals.latencyCountToday > 0 ? Math.round(totals.latencyTotalToday / totals.latencyCountToday) : 0,
    };
  }

  prune() {
    const now = Date.now();
    const dailyCutoff = quotaDateKey(new Date(now - 60 * DAY_MS));
    const ipCutoff = quotaDateKey(new Date(now - 3 * DAY_MS));
    const monthlyCutoff = quotaDateKey(new Date(now - 14 * 31 * DAY_MS)).slice(0, 7);
    const deviceCutoff = new Date(now - 365 * DAY_MS).toISOString();

    for (const [deviceId, device] of Object.entries(this.data.devices)) {
      this.trimImages(deviceId, device);
      const hasImages = Array.isArray(device.images) && device.images.length > 0;
      // 永久保留照片时，即使设备长期不活跃，也要保留照片及其归属信息。
      if (device.lastSeenAt && device.lastSeenAt < deviceCutoff && !hasImages) {
        delete this.data.devices[deviceId];
        continue;
      }
      for (const day of Object.keys(device.daily || {})) {
        if (day < dailyCutoff) delete device.daily[day];
      }
      for (const month of Object.keys(device.monthly || {})) {
        if (month < monthlyCutoff) delete device.monthly[month];
      }
    }

    for (const day of Object.keys(this.data.ips || {})) {
      if (day < ipCutoff) delete this.data.ips[day];
    }
  }

  save() {
    this.writeChain = this.writeChain
      .then(async () => {
        await fsp.mkdir(path.dirname(this.filePath), { recursive: true, mode: 0o700 });
        const tmp = `${this.filePath}.${process.pid}.tmp`;
        await fsp.writeFile(tmp, JSON.stringify(this.data, null, 2), { mode: 0o600 });
        await fsp.rename(tmp, this.filePath);
      })
      .catch((error) => {
        console.error('[usage] 保存用量文件失败：', error?.message || error);
      });
    return this.writeChain;
  }
}
