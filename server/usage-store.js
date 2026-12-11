import fsp from 'node:fs/promises';
import path from 'node:path';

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
 * 单实例匿名用量存储。数据只包含随机设备 ID、平台、次数和耗时，
 * 不保存照片、备注、食物名称或任何账号信息。
 * 多实例部署时应替换为 Postgres/Redis。
 */
export class UsageStore {
  constructor({ filePath, dailyLimit, monthlyLimit, ipDailyLimit }) {
    this.filePath = filePath;
    this.dailyLimit = dailyLimit;
    this.monthlyLimit = monthlyLimit;
    this.ipDailyLimit = ipDailyLimit;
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
        daily: {},
        monthly: {},
        totals: emptyCounts(),
      };
      this.data.devices[deviceId] = device;
    }
    return device;
  }

  async registerDevice(deviceId, meta = {}) {
    const device = this.ensureDevice(deviceId);
    device.lastSeenAt = new Date().toISOString();
    if (meta.platform) device.platform = String(meta.platform).slice(0, 20);
    if (meta.appVersion) device.appVersion = String(meta.appVersion).slice(0, 40);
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

  listDevices() {
    const day = quotaDateKey();
    const month = day.slice(0, 7);
    const avgLatency = (counts) =>
      counts?.latencyCount > 0 ? Math.round(counts.latencyTotal / counts.latencyCount) : 0;

    return Object.entries(this.data.devices)
      .map(([id, device]) => {
        const daily = device.daily?.[day] || emptyCounts();
        const monthly = device.monthly?.[month] || emptyCounts();
        return {
          id,
          platform: device.platform || 'unknown',
          appVersion: device.appVersion || '',
          firstSeenAt: device.firstSeenAt || '',
          lastSeenAt: device.lastSeenAt || '',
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
      if (device.lastSeenAt && device.lastSeenAt < deviceCutoff) {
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
