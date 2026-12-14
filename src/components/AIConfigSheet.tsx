import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AiMode, LlmConfigInfo } from '../types';
import {
  clearLlmConfig,
  getLlmConfig,
  isNative,
  saveAiSettings,
  saveLlmConfig,
  testLlmConfig,
} from '../lib/llm';
import { hasFixedServer } from '../lib/managedAI';
import { useApp } from '../store/AppContext';
import { Sheet, SheetHeader } from './Sheet';
import { useToast } from './Toast';

interface AIConfigSheetProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const PRESETS = [
  {
    name: 'OpenCode Go',
    baseUrl: 'https://opencode.ai/inference/go/openai/v1',
    model: 'deepseek-v4.1-flash',
  },
  { name: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  {
    name: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-vl-plus',
  },
  {
    name: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen2.5-VL-72B-Instruct',
  },
  {
    name: '智谱 AI',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4v-flash',
  },
];

type Busy = 'save' | 'test' | 'clear' | 'refresh' | null;

export function AIConfigSheet({ open, onClose, onSaved }: AIConfigSheetProps) {
  const { show } = useToast();
  const { sync } = useApp();
  const native = isNative();
  const fixed = hasFixedServer();
  const [info, setInfo] = useState<LlmConfigInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AiMode>('managed');
  const [serverUrl, setServerUrl] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://api.openai.com/v1');
  const [model, setModel] = useState('gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error' | 'info'; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setMessage(null);
    setApiKey('');
    setShowKey(false);
    setLoading(true);
    getLlmConfig()
      .then((value) => applyInfo(value))
      .catch((error: Error) => setMessage({ tone: 'error', text: error.message }))
      .finally(() => setLoading(false));
  }, [open]);

  function applyInfo(value: LlmConfigInfo, keepMode = false) {
    setInfo(value);
    if (!keepMode) setMode(fixed ? 'managed' : value.mode);
    setServerUrl(value.serverUrl);
    setBaseUrl(value.byokBaseUrl);
    setModel(value.byokModel);
  }

  function switchMode(next: AiMode) {
    if (fixed || (!native && next === 'byok')) return;
    setMode(next);
    setMessage(null);
  }

  async function saveManaged() {
    if (busy) return;
    setBusy('save');
    setMessage(null);
    try {
      const next = await saveAiSettings({ mode: 'managed', serverUrl });
      applyInfo(next, true);
      setMode('managed');
      if (next.managedConfigured) {
        setMessage({ tone: 'ok', text: `托管服务已连接：${next.managedModel || next.model}` });
        show('托管识别已就绪', 'success');
      } else if (next.managedAvailable) {
        setMessage({ tone: 'error', text: '服务端已连接，但还没有配置视觉模型，请联系管理员。' });
        show('服务端模型未配置', 'error');
      } else {
        setMessage({ tone: 'error', text: next.managedMessage || '无法连接服务端' });
        show('服务端连接失败', 'error');
      }
      onSaved();
      if (next.managedConfigured) {
        void sync.syncNow().catch(() => undefined);
      }
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : '保存失败' });
    } finally {
      setBusy(null);
    }
  }

  async function saveByok() {
    if (busy) return;
    setBusy('save');
    setMessage(null);
    try {
      const next = await saveLlmConfig({
        baseUrl,
        model,
        apiKey,
        keepExistingKey: Boolean(info?.byokConfigured && !apiKey.trim()),
      });
      applyInfo(next, true);
      setMode('byok');
      setApiKey('');
      setMessage({ tone: 'ok', text: 'Key 已保存，现在可以测试连接或直接去拍照识别。' });
      onSaved();
      show('AI 设置已保存', 'success');
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : '保存失败' });
    } finally {
      setBusy(null);
    }
  }

  async function test() {
    if (busy) return;
    if (mode !== info?.mode) {
      setMessage({ tone: 'info', text: '请先保存当前识别方式，再测试连接。' });
      return;
    }
    if (mode === 'managed' && serverUrl.trim().replace(/\/+$/, '') !== info?.serverUrl) {
      setMessage({ tone: 'info', text: '服务端地址有修改，请先点击「保存并连接」。' });
      return;
    }
    setBusy('test');
    setMessage(null);
    try {
      const result = await testLlmConfig();
      setMessage({
        tone: 'ok',
        text: `连接成功（${(result.latencyMs / 1000).toFixed(1)} 秒）：${result.message}`,
      });
      show(mode === 'managed' ? '托管服务连接成功' : '模型连接成功', 'success');
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : '连接失败' });
    } finally {
      setBusy(null);
    }
  }

  async function refresh() {
    if (busy) return;
    setBusy('refresh');
    setMessage(null);
    try {
      const next = await getLlmConfig(true);
      applyInfo(next, true);
      show('额度已刷新', 'info');
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : '刷新失败' });
    } finally {
      setBusy(null);
    }
  }

  async function resetByok() {
    if (!window.confirm('清除这台设备上保存的模型 Key？')) return;
    setBusy('clear');
    setMessage(null);
    try {
      const next = await clearLlmConfig();
      applyInfo(next, true);
      setApiKey('');
      setMessage({ tone: 'info', text: next.byokConfigured ? '已清除本机 Key。' : '已清除 AI 配置。' });
      onSaved();
      show('AI 配置已清除', 'info');
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : '清除失败' });
    } finally {
      setBusy(null);
    }
  }

  function applyPreset(preset: (typeof PRESETS)[number]) {
    setBaseUrl(preset.baseUrl);
    setModel(preset.model);
    setMessage({ tone: 'info', text: '已填入模板，API Key 请到对应平台控制台获取。' });
  }

  const keyPlaceholder = info?.byokConfigured ? '已保存，留空则沿用原 Key' : '粘贴你的 API Key';
  const quota = info?.quota;
  const dailyPercent = quota && quota.dailyLimit > 0
    ? Math.min(100, Math.round((quota.dailyUsed / quota.dailyLimit) * 100))
    : 0;
  const managedStatusTitle = loading
    ? '正在连接托管服务…'
    : info?.managedConfigured
      ? '托管 AI 已就绪'
      : info?.managedAvailable
        ? '服务端已连接，模型未配置'
        : '托管服务未连接';
  const managedStatusText = info?.managedConfigured
    ? `${info.managedModel || info.model} · 由服务端调用`
    : info?.managedMessage || (fixed ? '服务端暂时不可用，请稍后重试' : '填写你的好好吃饭服务端地址后即可使用');

  return (
    <Sheet open={open} onClose={onClose} className="ai-config-sheet">
      <SheetHeader
        title={fixed ? 'AI 识别' : 'AI 识别设置'}
        subtitle={fixed ? '服务端已内置，无需配置' : native ? '托管识别或自带模型 Key' : '服务端统一调用视觉模型'}
        onClose={onClose}
      />
      <div className="sheet-scroll ai-config-body">
        {native && !fixed && (
          <div className="config-tabs" role="tablist" aria-label="AI 识别方式">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'managed'}
              className={mode === 'managed' ? 'active' : ''}
              onClick={() => switchMode('managed')}
            >
              <Cloud size={14} />
              托管识别
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'byok'}
              className={mode === 'byok' ? 'active' : ''}
              onClick={() => switchMode('byok')}
            >
              <KeyRound size={14} />
              自带 Key
            </button>
          </div>
        )}

        {mode === 'managed' ? (
          <>
            <div className={`config-status ${info?.managedConfigured ? 'ready' : ''}`.trim()}>
              <span className="config-status-icon">
                {info?.managedConfigured ? (
                  <CheckCircle2 size={19} />
                ) : info?.managedAvailable ? (
                  <Cloud size={19} />
                ) : (
                  <CloudOff size={19} />
                )}
              </span>
              <div>
                <strong>{managedStatusTitle}</strong>
                <p>{managedStatusText}</p>
              </div>
            </div>

            {quota && (
              <div className="quota-card">
                <div className="quota-head">
                  <span>免费识别额度</span>
                  <button
                    type="button"
                    className="quota-refresh"
                    onClick={refresh}
                    disabled={Boolean(busy)}
                    aria-label="刷新额度"
                  >
                    <RefreshCw size={14} className={busy === 'refresh' ? 'spin' : ''} />
                  </button>
                </div>
                <div className="quota-grid">
                  <div>
                    <strong>{quota.dailyRemaining}</strong>
                    <span>今日剩余 / {quota.dailyLimit}</span>
                  </div>
                  <div>
                    <strong>{quota.monthlyRemaining}</strong>
                    <span>本月剩余 / {quota.monthlyLimit}</span>
                  </div>
                </div>
                <div className="quota-track">
                  <span style={{ width: `${dailyPercent}%` }} />
                </div>
                <p>每天 00:00（北京时间）重置，按成功识别扣减</p>
              </div>
            )}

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
                <span>{info?.serverUrl || '当前站点（同源接口）'}</span>
              </div>
            )}

            <p className="config-hint">
              {fixed
                ? '服务端地址已内置，无需填写。'
                : native
                  ? '填写你部署的好好吃饭服务端地址，必须支持 HTTPS。修改地址后会自动重新注册这台设备。'
                  : '网页版使用当前站点的托管接口，不需要填写模型 Key。'}
            </p>

            <div className="security-note">
              <ShieldCheck size={16} />
              <p>
                模型 API Key 只保存在服务端，不会下发到手机。
                {info?.managedImageRetentionPermanent
                  ? '照片会发送到你的服务端用于本次识别；服务端会永久保留识别缩略图，管理员可在对应用户的记录中查看，原图不会保存。'
                  : info?.managedImageRetentionDays
                    ? `照片会发送到你的服务端用于本次识别；服务端会保留最近 ${info.managedImageRetentionDays} 天的识别缩略图，管理员可在对应用户的记录中查看，原图不会保存。`
                    : '照片会发送到你的服务端用于本次识别，服务端默认不保存照片，只记录匿名设备 ID、机型、平台、次数、耗时和成功率。'}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className={`config-status ${info?.byokConfigured ? 'ready' : ''}`.trim()}>
              <span className="config-status-icon">
                {info?.byokConfigured ? <CheckCircle2 size={19} /> : <KeyRound size={19} />}
              </span>
              <div>
                <strong>{loading ? '正在读取配置…' : info?.byokConfigured ? '自带 Key 已就绪' : '自带 Key 尚未配置'}</strong>
                <p>
                  {info?.byokConfigured
                    ? `${info.byokModel} · 保存在这台设备`
                    : '照片会从手机直接发送给你配置的模型服务'}
                </p>
              </div>
            </div>

            <div className="preset-label">快速模板</div>
            <div className="preset-chips">
              {PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.name}
                  className={baseUrl === preset.baseUrl && model === preset.model ? 'active' : ''}
                  onClick={() => applyPreset(preset)}
                >
                  {preset.name}
                </button>
              ))}
            </div>

            <div className="config-form">
              <label className="form-field">
                <span>
                  <Server size={14} />
                  API 地址
                </span>
                <input
                  type="url"
                  inputMode="url"
                  value={baseUrl}
                  onChange={(event) => setBaseUrl(event.target.value)}
                  placeholder="https://api.openai.com/v1"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </label>
              <label className="form-field">
                <span>
                  <Sparkles size={14} />
                  视觉模型
                </span>
                <input
                  type="text"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  placeholder="gpt-4o-mini"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                />
              </label>
              <label className="form-field">
                <span>
                  <KeyRound size={14} />
                  API Key
                </span>
                <div className="password-field">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(event) => setApiKey(event.target.value)}
                    placeholder={keyPlaceholder}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((value) => !value)}
                    aria-label={showKey ? '隐藏 Key' : '显示 Key'}
                  >
                    {showKey ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
            </div>

            <div className="security-note">
              <ShieldCheck size={16} />
              <p>
                API Key 只保存在这台设备的 App 私有存储中，仅用于直接请求你配置的模型服务，
                不会上传到好好吃饭服务端。请使用自己的 Key，并留意账户额度。
              </p>
            </div>

            {info?.byokConfigured && (
              <button type="button" className="clear-config" onClick={resetByok} disabled={Boolean(busy)}>
                <Trash2 size={15} />
                清除本机模型 Key
              </button>
            )}
          </>
        )}

        {message && <div className={`config-message ${message.tone}`}>{message.text}</div>}

        <p className="config-hint">
          {fixed
            ? '说明：识别由好好吃饭服务端统一调用视觉模型，结果由 AI 估算，仅供参考。'
            : '说明：需要选择支持图片输入的模型。托管模式由好好吃饭服务端统一调用模型；自带 Key 模式适合高级用户，识别结果同样由 AI 估算，仅供参考。连接测试使用已保存的配置，修改后请先保存。'}
        </p>
      </div>

      <div className="sheet-footer config-footer">
        {mode === 'managed' ? (
          fixed ? (
            <button
              type="button"
              className="primary-btn"
              onClick={test}
              disabled={Boolean(busy) || loading || !info?.managedConfigured || info?.mode !== 'managed'}
            >
              {busy === 'test' ? '测试中…' : '测试连接'}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="secondary-btn"
                onClick={test}
                disabled={Boolean(busy) || loading || !info?.managedConfigured || info?.mode !== 'managed'}
              >
                {busy === 'test' ? '测试中…' : '测试连接'}
              </button>
              <button type="button" className="primary-btn" onClick={saveManaged} disabled={Boolean(busy) || loading}>
                {busy === 'save' ? '连接中…' : '保存并连接'}
              </button>
            </>
          )
        ) : (
          <>
            <button
              type="button"
              className="secondary-btn"
              onClick={test}
              disabled={Boolean(busy) || loading || !info?.byokConfigured || info?.mode !== 'byok'}
            >
              {busy === 'test' ? '测试中…' : '测试连接'}
            </button>
            <button type="button" className="primary-btn" onClick={saveByok} disabled={Boolean(busy) || loading}>
              {busy === 'save' ? '保存中…' : '保存设置'}
            </button>
          </>
        )}
      </div>
    </Sheet>
  );
}
