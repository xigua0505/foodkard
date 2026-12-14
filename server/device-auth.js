import crypto from 'node:crypto';

const TOKEN_VERSION = 2;
const TOKEN_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

function hmac(secret, value) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}

export function createDeviceAuth(secret) {
  if (!secret) throw new Error('device auth secret is required');

  function issue(deviceId, userId) {
    const payload = Buffer.from(
      JSON.stringify({ v: TOKEN_VERSION, deviceId, userId, iat: Date.now() }),
      'utf8',
    ).toString('base64url');
    return `${payload}.${hmac(secret, payload)}`;
  }

  function verify(token) {
    if (typeof token !== 'string') return null;
    const dot = token.lastIndexOf('.');
    if (dot <= 0) return null;
    const payload = token.slice(0, dot);
    const signature = token.slice(dot + 1);
    const expected = hmac(secret, payload);
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;

    let data;
    try {
      data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
    if (!data || data.v !== TOKEN_VERSION || typeof data.deviceId !== 'string' || typeof data.userId !== 'string') return null;
    if (!Number.isFinite(data.iat) || Date.now() - data.iat > TOKEN_MAX_AGE_MS) return null;
    return data;
  }

  return { issue, verify };
}

export function safeTokenEqual(left, right) {
  if (!left || !right) return false;
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
