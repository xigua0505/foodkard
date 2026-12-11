import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { getServerUrl, hasFixedServer, saveServerUrl } from '../lib/managedAI';
import { isNative } from '../lib/llm';
import { Sheet, SheetHeader } from './Sheet';
import { useToast } from './Toast';

interface SyncSheetProps {
  open: boolean;
  onClose: () => void;
}

type Busy = 'save' | 'sync' | 'join' | null;

function formatCode(code: string): string {
  return code.replace(/(.{4})/g, '$1 ').trim();
}

function formatTime(value: string | null): string {
  if (!value) return '还没有同步记录';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', { hour12: false });
}

export function SyncSheet({ open, onClose }: SyncSheetProps) {
  const { sync } = useApp();
  const { show } = useToast();
  const native = isNative();
  const fixed = hasFixedServer();
  const [serverUrl, setServerUrl] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setJoinCode('');
    getServerUrl()
      .then(setServerUrl)
      .catch(() => setServerUrl(''));
  }, [open]);

  const ready = sync.status === 'synced' || sync.status === 'syncing';
  const statusTitle =
    sync.status === 'checking'
      ? '正在连接服务端…'
      : sync.status === 'syncing'
        ? '正在同步…'
        : sync.status === 'synced'
          ? '已同步到服务端'
          : sync.status === 'local'
            ? '仅保存在本机'
            : '同步失败';

  async function saveAndSync() {
    if (busy) return;
    setBusy('save');
    setError('');
    try {
      await saveServerUrl(serverUrl);
      await sync.syncNow();
      if (sync.status === 'error') {
        setError(sync.message);
      } else {
        show('服务端已连接，数据已同步', 'success');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '保存服务端地址失败';
      setError(message);
      show(message, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function syncNow() {
    if (busy) return;
    setBusy('sync');
    setError('');
    try {
      await sync.syncNow();
      show('同步完成', 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : '同步失败';
      setError(message);
      show(message, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function join() {
    if (busy || !joinCode.trim()) return;
    if (
      !window.confirm(
        '加入同步码后，本机数据会与服务端账号合并；如果该账号已有数据，会以服务端数据为准。确定继续吗？',
      )
    ) {
      return;
    }
    setBusy('join');
    setError('');
    try {
      await sync.joinSync(joinCode.trim());
      show('已加入同步码，数据已同步', 'success');
      setJoinCode('');
    } catch (err) {
      const message = err instanceof Error ? err.message : '加入同步码失败';
      setError(message);
      show(message, 'error');
    } finally {
      setBusy(null);
    }
  }

  async function copyCode() {
    if (!sync.code) return;
    try {
      await navigator.clipboard.writeText(sync.code);
      show('同步码已复制', 'success');
    } catch {
      show('复制失败，请手动记录同步码', 'error');
    }
  }

  return (
    <Sheet open={open} onClose={onClose} className="sync-sheet">
      <SheetHeader title="数据同步" subtitle="数据保存在服务端，多设备共享" onClose={onClose} />
      <div className="sheet-scroll sync-sheet-body">
        <div className={`config-status ${ready ? 'ready' : ''}`.trim()}>
          <span className="config-status-icon">
            {sync.status === 'synced' ? (
              <CheckCircle2 size={19} />
            ) : sync.status === 'syncing' || sync.status === 'checking' ? (
              <Cloud size={19} />
            ) : (
              <CloudOff size={19} />
            )}
          </span>
          <div>
            <strong>{statusTitle}</strong>
            <p>{sync.message}</p>
          </div>
        </div>

        {sync.code ? (
          <div className="sync-code-card">
            <div className="sync-code-head">
              <span>
                <KeyRound size={14} />
                本机同步码
              </span>
              <button type="button" onClick={copyCode} aria-label="复制同步码">
                <Copy size={14} />
                复制
              </button>
            </div>
            <code>{formatCode(sync.code)}</code>
            <p>在另一台设备输入此同步码，即可读取同一份服务端数据。请勿泄露给他人。</p>
          </div>
        ) : (
          <div className="sync-code-card empty">
            <div className="sync-code-head">
              <span>
                <KeyRound size={14} />
                同步码
              </span>
            </div>
            <p>连接服务端后会自动生成同步码。</p>
          </div>
        )}

        <div className="sync-last">
          <RefreshCw size={14} />
          <span>最近同步：{formatTime(sync.lastSyncedAt)}</span>
        </div>

        {fixed ? (
          <div className="server-origin">
            <Server size={15} />
            <span>服务端由 App 内置，无需配置</span>
          </div>
        ) : native ? (
          <label className="form-field">
            <span>
              <Server size={14} />
              服务端地址
            </span>
            <input
              type="url"
              inputMode="url"
              value={serverUrl}
              onChange={(event) => setServerUrl(event.target.value)}
              placeholder="https://foodkard.example.com"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </label>
        ) : (
          <div className="server-origin">
            <Server size={15} />
            <span>{serverUrl || '当前站点（同源接口）'}</span>
          </div>
        )}

        <p className="config-hint">
          {fixed
            ? '服务端地址已内置，数据会自动同步，不需要填写。'
            : native
              ? '填写部署好的食刻服务端 HTTPS 地址。修改地址后会自动重新注册这台设备。'
              : '当前页面使用同源服务端接口。'}
        </p>

        <div className="sync-join">
          <div className="sync-join-head">
            <Link2 size={15} />
            <strong>加入另一台设备的同步</strong>
          </div>
          <div className="sync-join-row">
            <input
              type="text"
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
              placeholder="输入 12 位同步码"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={20}
            />
            <button type="button" onClick={join} disabled={Boolean(busy) || !joinCode.trim()}>
              {busy === 'join' ? <Loader2 size={15} className="spin" /> : '加入'}
            </button>
          </div>
        </div>

        {error && <div className="config-message error">{error}</div>}

        <div className="security-note">
          <ShieldCheck size={16} />
          <p>
            饮食、体重和方案会同步保存到你的食刻服务端；离线时本机会保留缓存。
            服务端管理员可以查看所有用户数据，请只在可信的服务端使用，并妥善保管同步码。
          </p>
        </div>
      </div>

      <div className="sheet-footer config-footer">
        {fixed ? (
          <button type="button" className="primary-btn" onClick={syncNow} disabled={Boolean(busy)}>
            {busy === 'sync' ? '同步中…' : '立即同步'}
          </button>
        ) : (
          <>
            <button type="button" className="secondary-btn" onClick={syncNow} disabled={Boolean(busy)}>
              {busy === 'sync' ? '同步中…' : '立即同步'}
            </button>
            <button type="button" className="primary-btn" onClick={saveAndSync} disabled={Boolean(busy)}>
              {busy === 'save' ? '连接中…' : native ? '保存并同步' : '同步'}
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
