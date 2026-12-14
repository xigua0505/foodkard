import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronRight,
  Image as ImageIcon,
  Info,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { AiFoodItem, AiResult, LlmConfigInfo, MealKey } from '../types';
import { useApp } from '../store/AppContext';
import { compressImage } from '../lib/image';
import { canUseNativeCamera, pickFoodImage } from '../lib/camera';
import { emptyLlmConfig, getLlmConfig, isNative, recognizeFood } from '../lib/llm';
import { mockRecognizeFood } from '../lib/mockAI';
import { MEAL_META, macroFromPer100g } from '../lib/nutrition';
import { dateLabel } from '../lib/date';
import { useToast } from './Toast';
import { MealPicker } from './MealPicker';

interface AISheetProps {
  open: boolean;
  date: string;
  initialMeal: MealKey;
  configVersion: number;
  onClose: () => void;
  onOpenConfig: () => void;
}

interface Photo {
  dataUrl: string;
  name: string;
  bytes: number;
}

type Step = 'capture' | 'loading' | 'result';

const STATUS_TEXTS = [
  '正在识别食物种类…',
  '估算每一份的重量…',
  '匹配营养数据…',
  '整理这一餐的结果…',
];

export function AISheet({
  open,
  date,
  initialMeal,
  configVersion,
  onClose,
  onOpenConfig,
}: AISheetProps) {
  const { addEntries } = useApp();
  const { show } = useToast();
  const [step, setStep] = useState<Step>('capture');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [note, setNote] = useState('');
  const [meal, setMeal] = useState<MealKey>(initialMeal);
  const [result, setResult] = useState<AiResult | null>(null);
  const [items, setItems] = useState<AiFoodItem[]>([]);
  const [error, setError] = useState('');
  const [config, setConfig] = useState<LlmConfigInfo | null>(null);
  const [configLoading, setConfigLoading] = useState(false);
  const [statusIndex, setStatusIndex] = useState(0);
  const [readingFile, setReadingFile] = useState(false);
  const galleryRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setStep('capture');
    setPhoto(null);
    setNote('');
    setMeal(initialMeal);
    setResult(null);
    setItems([]);
    setError('');
    setStatusIndex(0);
  }, [open, initialMeal]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setConfigLoading(true);
    getLlmConfig()
      .then((value) => {
        if (active) setConfig(value);
      })
      .catch(() => {
        if (active) setConfig(emptyLlmConfig());
      })
      .finally(() => {
        if (active) setConfigLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, configVersion]);

  useEffect(() => {
    if (step !== 'loading') return;
    const timer = window.setInterval(() => {
      setStatusIndex((index) => (index + 1) % STATUS_TEXTS.length);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const totals = useMemo(() => {
    return items.reduce(
      (sum, item) => {
        const macro = macroFromPer100g(item.per100g, item.grams);
        return {
          kcal: sum.kcal + macro.kcal,
          protein: sum.protein + macro.protein,
          carbs: sum.carbs + macro.carbs,
          fat: sum.fat + macro.fat,
        };
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }, [items]);

  const quotaExhausted =
    config?.mode === 'managed' &&
    Boolean(config.quota) &&
    ((config.quota?.dailyRemaining ?? 1) <= 0 || (config.quota?.monthlyRemaining ?? 1) <= 0);

  if (!open) return null;

  async function handlePick(source: 'camera' | 'photos') {
    setError('');
    if (canUseNativeCamera()) {
      try {
        const picked = await pickFoodImage(source);
        if (!picked) return;
        setPhoto({
          dataUrl: picked.dataUrl,
          name: source === 'camera' ? '相机照片' : '相册照片',
          bytes: Math.round((picked.dataUrl.length * 3) / 4),
        });
      } catch (pickError) {
        setError(pickError instanceof Error ? pickError.message : '无法获取照片');
      }
      return;
    }
    if (source === 'camera') cameraRef.current?.click();
    else galleryRef.current?.click();
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setReadingFile(true);
    setError('');
    try {
      const compressed = await compressImage(file);
      setPhoto({
        dataUrl: compressed.dataUrl,
        name: compressed.originalName,
        bytes: compressed.bytes,
      });
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : '图片读取失败');
    } finally {
      setReadingFile(false);
    }
  }

  async function analyze() {
    if (!photo) return;
    if (!config?.configured) {
      onOpenConfig();
      return;
    }
    setError('');
    setStep('loading');
    setStatusIndex(0);
    try {
      const aiResult = await recognizeFood(photo.dataUrl, note.trim());
      setResult(aiResult);
      setItems(aiResult.items);
      setStep('result');
      if (config?.mode === 'managed') {
        getLlmConfig()
          .then((next) => setConfig(next))
          .catch(() => undefined);
      }
    } catch (recognizeError) {
      setStep('capture');
      setError(recognizeError instanceof Error ? recognizeError.message : '识别失败，请重试');
    }
  }

  function useDemo() {
    const demo = mockRecognizeFood();
    setResult(demo);
    setItems(demo.items);
    setError('');
    setStep('result');
    show('已生成演示识别结果，可以先体验流程', 'info');
  }

  function updateGrams(index: number, grams: number) {
    setItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index ? { ...item, grams: Math.max(1, Math.min(5000, Math.round(grams))) } : item,
      ),
    );
  }

  function removeItem(index: number) {
    setItems((previous) => previous.filter((_, itemIndex) => itemIndex !== index));
  }

  function confirmAdd() {
    if (!items.length) return;
    addEntries(
      items.map((item) => {
        const macro = macroFromPer100g(item.per100g, item.grams);
        return {
          date,
          meal,
          name: item.name,
          emoji: item.emoji,
          grams: item.grams,
          kcal: macro.kcal,
          protein: macro.protein,
          carbs: macro.carbs,
          fat: macro.fat,
          source: 'ai' as const,
        };
      }),
    );
    show(`已把 ${items.length} 项加入${MEAL_META[meal].label}`, 'success');
    onClose();
  }

  return (
    <div className="ai-layer" role="dialog" aria-modal="true" aria-label="AI 拍照识别">
      <div className="ai-screen">
        <header className="ai-header">
          {step === 'result' ? (
            <button type="button" className="icon-btn" onClick={() => setStep('capture')} aria-label="返回照片">
              <ArrowLeft size={21} />
            </button>
          ) : (
            <span className="ai-header-spacer" />
          )}
          <div className="ai-title">
            <span className="ai-badge">
              <Sparkles size={12} />
              AI
            </span>
            <h1>{step === 'result' ? '识别结果' : '拍照识别'}</h1>
          </div>
          <div className="ai-header-actions">
            <button type="button" className="icon-btn" onClick={onOpenConfig} aria-label="AI 设置">
              <Settings2 size={19} />
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
              <X size={20} />
            </button>
          </div>
        </header>

        {step !== 'result' && (
          <div className="ai-scroll">
            <div className="ai-intro">
              <div className="ai-orbit" aria-hidden="true">
                <span className="orbit-core">
                  <Camera size={24} />
                </span>
                <i />
                <i />
                <i />
              </div>
              <div>
                <h2>拍一下，算清楚</h2>
                <p>识别食物种类、份量和营养，记录几秒钟完成。</p>
              </div>
            </div>

            <div className="ai-date-line">
              <span>
                记录到 {dateLabel(date)} · {MEAL_META[meal].label}
              </span>
              <MealPicker value={meal} onChange={setMeal} label="" />
            </div>

            {photo ? (
              <div className={`ai-photo-preview ${step === 'loading' ? 'scanning' : ''}`.trim()}>
                <img src={photo.dataUrl} alt="待识别的食物照片" />
                {step === 'loading' ? (
                  <>
                    <span className="scan-line" />
                    <span className="scan-shade" />
                    <span className="scan-status">
                      <Loader2 size={16} className="spin" />
                      {STATUS_TEXTS[statusIndex]}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="photo-selected">
                      <Check size={13} />
                      照片已选好
                    </span>
                    <button type="button" className="photo-remove" onClick={() => setPhoto(null)} aria-label="移除照片">
                      <X size={17} />
                    </button>
                    <div className="photo-change">
                      <button type="button" onClick={() => handlePick('camera')}>
                        <RefreshCw size={15} />
                        重拍
                      </button>
                      <button type="button" onClick={() => handlePick('photos')}>
                        <ImageIcon size={15} />
                        换一张
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="photo-zone">
                <div className="photo-zone-art" aria-hidden="true">
                  <span className="plate">
                    <span className="food food-a">🥑</span>
                    <span className="food food-b">🥦</span>
                    <span className="food food-c">🍗</span>
                    <span className="food food-d">🍅</span>
                  </span>
                  <span className="focus-corner tl" />
                  <span className="focus-corner tr" />
                  <span className="focus-corner bl" />
                  <span className="focus-corner br" />
                </div>
                <strong>把这一餐拍下来</strong>
                <p>尽量俯拍、光线充足，识别会更准</p>
                <div className="photo-actions">
                  <button type="button" className="photo-btn primary" onClick={() => handlePick('camera')} disabled={readingFile}>
                    <Camera size={18} />
                    拍照
                    <small>或上传</small>
                  </button>
                  <button type="button" className="photo-btn" onClick={() => handlePick('photos')} disabled={readingFile}>
                    <ImageIcon size={18} />
                    相册
                  </button>
                </div>
                {readingFile && (
                  <span className="reading-file">
                    <Loader2 size={14} className="spin" />
                    正在处理照片…
                  </span>
                )}
              </div>
            )}

            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="visually-hidden-input"
              onChange={handleFile}
              tabIndex={-1}
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              className="visually-hidden-input"
              onChange={handleFile}
              tabIndex={-1}
            />

            <label className="ai-note-field">
              <span>
                补充说明 <em>可选</em>
              </span>
              <input
                type="text"
                placeholder="例如：半份、少油、加了两个蛋"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={80}
              />
            </label>

            <div className={`ai-config-strip ${config?.configured ? 'ready' : ''}`.trim()}>
              <span className="ai-config-dot" />
              <div>
                {configLoading ? (
                  <strong>正在检查 AI 配置…</strong>
                ) : config?.configured ? (
                  config.mode === 'managed' ? (
                    <>
                      <strong>托管 AI 已就绪</strong>
                      <small>
                        {config.model}
                        {config.quota ? ` · 今日剩余 ${config.quota.dailyRemaining} 次` : ''}
                        {quotaExhausted ? ' · 额度已用完' : ''}
                      </small>
                    </>
                  ) : (
                    <>
                      <strong>自带 Key 已就绪</strong>
                      <small>{config.model}</small>
                    </>
                  )
                ) : (
                  <>
                    <strong>{config?.mode === 'managed' ? '托管服务未连接' : '还没有配置视觉模型'}</strong>
                    <small>
                      {config?.mode === 'managed'
                        ? config.managedMessage || '配置服务端地址后即可识别真实照片'
                        : '配置后识别真实照片，也可以先用演示数据体验'}
                    </small>
                  </>
                )}
              </div>
              {!configLoading && !config?.configured && (
                <button type="button" onClick={onOpenConfig}>
                  去配置
                  <ChevronRight size={14} />
                </button>
              )}
            </div>

            {error && (
              <div className="ai-error">
                <Info size={16} />
                <span>{error}</span>
              </div>
            )}

            <button type="button" className="demo-entry" onClick={useDemo}>
              <Sparkles size={15} />
              没有照片？用演示识别看看效果
            </button>
          </div>
        )}

        {step === 'result' && (
          <div className="ai-scroll result-scroll">
            <div className="result-summary">
              {photo ? (
                <img src={photo.dataUrl} alt="食物照片" />
              ) : (
                <span className="result-demo-art">🍽️</span>
              )}
              <div className="result-summary-text">
                <span className={`result-source ${result?.demo ? 'demo' : ''}`.trim()}>
                  {result?.demo ? '演示数据' : 'AI 识别'}
                </span>
                <h2>{result?.summary || '识别结果'}</h2>
                <p>{items.length} 项 · 约 {totals.kcal} 千卡</p>
              </div>
            </div>

            {result?.demo && (
              <div className="demo-banner">
                <Sparkles size={15} />
                这是演示结果。配置大模型后，AI 会分析你拍的真实照片。
              </div>
            )}

            <div className="result-meal-row">
              <span>
                记录到 {dateLabel(date)} · {MEAL_META[meal].label}
              </span>
              <MealPicker value={meal} onChange={setMeal} label="" />
            </div>

            <div className="ai-item-list">
              {items.map((item, index) => {
                const macro = macroFromPer100g(item.per100g, item.grams);
                return (
                  <div className="ai-item" key={`${item.name}-${index}`}>
                    <span className="ai-item-emoji">{item.emoji}</span>
                    <div className="ai-item-main">
                      <div className="ai-item-title">
                        <strong>{item.name}</strong>
                        <span className={`confidence ${item.confidence >= 0.8 ? 'high' : ''}`.trim()}>
                          {Math.round(item.confidence * 100)}%
                        </span>
                      </div>
                      <div className="ai-item-macros">
                        蛋白质 {macro.protein.toFixed(1)}g · 碳水 {macro.carbs.toFixed(1)}g · 脂肪 {macro.fat.toFixed(1)}g
                      </div>
                      <div className="ai-item-controls">
                        <div className="mini-stepper">
                          <button type="button" onClick={() => updateGrams(index, item.grams - 10)} aria-label="减少10克">
                            <Minus size={14} />
                          </button>
                          <label>
                            <input
                              type="number"
                              min="1"
                              max="5000"
                              value={item.grams}
                              onChange={(event) => updateGrams(index, Number(event.target.value) || 1)}
                              aria-label={`${item.name}克数`}
                            />
                            g
                          </label>
                          <button type="button" onClick={() => updateGrams(index, item.grams + 10)} aria-label="增加10克">
                            <Plus size={14} />
                          </button>
                        </div>
                        <span className="ai-item-kcal">
                          {macro.kcal}
                          <small>千卡</small>
                        </span>
                      </div>
                    </div>
                    <button type="button" className="ai-item-remove" onClick={() => removeItem(index)} aria-label={`删除${item.name}`}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })}
              {items.length === 0 && (
                <div className="ai-no-items">
                  <span>🫥</span>
                  <strong>AI 没有识别到食物</strong>
                  <p>换一张更清晰的照片，或手动添加食物。</p>
                </div>
              )}
            </div>

            {result?.notes && (
              <div className="ai-notes">
                <Info size={15} />
                <p>{result.notes}</p>
              </div>
            )}

            <div className="ai-total">
              <div>
                <span>这一餐合计</span>
                <strong>{totals.kcal}<small>千卡</small></strong>
              </div>
              <div className="ai-total-macros">
                <span>蛋白质 <b>{totals.protein.toFixed(0)}g</b></span>
                <span>碳水 <b>{totals.carbs.toFixed(0)}g</b></span>
                <span>脂肪 <b>{totals.fat.toFixed(0)}g</b></span>
              </div>
            </div>

            <button type="button" className="retry-link" onClick={() => setStep('capture')}>
              <RefreshCw size={14} />
              重新选择照片或修改说明
            </button>
            <p className="ai-disclaimer">营养值为 AI 估算，可在记录后点击食物手动调整份量。</p>
          </div>
        )}

        <div className="ai-footer">
          {step !== 'result' ? (
            <>
              <div className="ai-footer-note">
                {config?.mode === 'managed'
                  ? config.managedImageRetentionPermanent
                    ? '照片会上传到好好吃饭服务端，缩略图会永久保留用于排查'
                    : config.managedImageRetentionDays
                      ? `照片会上传到好好吃饭服务端，保留最近 ${config.managedImageRetentionDays} 天缩略图用于排查`
                      : '照片会上传到好好吃饭服务端，仅用于本次识别'
                  : isNative()
                    ? '照片在本机压缩后直接发送给你配置的模型'
                    : '照片仅用于本次识别，不会保存'}
              </div>
              <button
                type="button"
                className="primary-btn ai-primary"
                onClick={() => {
                  if (quotaExhausted || !config?.configured) onOpenConfig();
                  else analyze();
                }}
                disabled={
                  step === 'loading' ||
                  configLoading ||
                  readingFile ||
                  Boolean(config?.configured && !photo && !quotaExhausted)
                }
              >
                {step === 'loading' ? (
                  <>
                    <Loader2 size={17} className="spin" />
                    正在识别…
                  </>
                ) : quotaExhausted ? (
                  <>
                    <Settings2 size={17} />
                    额度用完 · 去设置
                  </>
                ) : !config?.configured ? (
                  <>
                    <Settings2 size={17} />
                    去配置 AI 识别
                  </>
                ) : (
                  <>
                    <Sparkles size={17} />
                    开始 AI 识别
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <div className="ai-footer-total">
                <span>合计</span>
                <strong>
                  {totals.kcal}
                  <small>千卡</small>
                </strong>
              </div>
              <button type="button" className="primary-btn ai-primary" onClick={confirmAdd} disabled={!items.length}>
                <Check size={18} />
                加入{MEAL_META[meal].label}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
