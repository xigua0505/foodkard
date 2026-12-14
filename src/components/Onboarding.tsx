import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Dumbbell, Leaf, Sparkles, X } from 'lucide-react';
import type { ActivityKey, GoalType, Profile, Sex } from '../types';
import { useApp } from '../store/AppContext';
import { ACTIVITY_META, GOAL_META, calcPlan, defaultTargetWeight } from '../lib/nutrition';
import { formatMonthDay, todayISO } from '../lib/date';
import { DEFAULT_PROFILE } from '../lib/storage';
import { useToast } from './Toast';

interface OnboardingProps {
  mode: 'create' | 'edit';
  onComplete: (profile: Profile) => void;
  onCancel?: () => void;
}

interface FormState {
  name: string;
  sex: Sex;
  age: string;
  heightCm: string;
  weight: string;
  targetWeight: string;
  activity: ActivityKey;
  goal: GoalType;
  pace: string;
}

const STEP_TITLES = ['先认识一下你', '你想去哪里？', '你的专属方案'];

export function Onboarding({ mode, onComplete, onCancel }: OnboardingProps) {
  const { data, currentWeight } = useApp();
  const { show } = useToast();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const initial = data.profile;
  const [form, setForm] = useState<FormState>({
    name: mode === 'edit' ? initial.name : '',
    sex: initial.sex,
    age: String(initial.age),
    heightCm: String(initial.heightCm),
    weight: String(mode === 'edit' ? currentWeight : initial.startWeightKg),
    targetWeight: String(
      mode === 'edit'
        ? initial.targetWeightKg
        : defaultTargetWeight(initial.goal, initial.startWeightKg, initial.heightCm),
    ),
    activity: initial.activity,
    goal: initial.goal,
    pace:
      initial.weeklyPaceKg > 0
        ? String(initial.weeklyPaceKg)
        : initial.goal === 'lose' || initial.goal === 'gain'
          ? '0.5'
          : '0',
  });
  const [targetCustomized, setTargetCustomized] = useState(mode === 'edit');

  const planWeight = mode === 'edit' ? currentWeight : Number(form.weight) || 60;
  const previewProfile = useMemo<Profile>(
    () => ({
      name: form.name.trim() || '小食',
      sex: form.sex,
      age: Number(form.age) || 28,
      heightCm: Number(form.heightCm) || 165,
      startWeightKg: planWeight,
      targetWeightKg:
        Number(form.targetWeight) ||
        defaultTargetWeight(form.goal, planWeight, Number(form.heightCm)),
      activity: form.activity,
      goal: form.goal,
      weeklyPaceKg:
        Number(form.pace) || (form.goal === 'lose' || form.goal === 'gain' ? 0.5 : 0),
      createdAt: mode === 'edit' ? initial.createdAt : todayISO(),
    }),
    [form, planWeight, mode, initial.createdAt],
  );
  const plan = useMemo(() => calcPlan(previewProfile, planWeight), [previewProfile, planWeight]);
  const estimatedDate = plan.goalDate;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setError('');
  }

  function updateWeight(value: string) {
    setForm((previous) => {
      const next = { ...previous, weight: value };
      if (!targetCustomized) {
        const base = Number(value) || DEFAULT_PROFILE.startWeightKg;
        next.targetWeight = String(
          defaultTargetWeight(previous.goal, base, Number(previous.heightCm)),
        );
      }
      return next;
    });
    setError('');
  }

  function updateHeight(value: string) {
    setForm((previous) => {
      const next = { ...previous, heightCm: value };
      if (!targetCustomized) {
        const base = Number(previous.weight) || DEFAULT_PROFILE.startWeightKg;
        next.targetWeight = String(
          defaultTargetWeight(previous.goal, base, Number(value)),
        );
      }
      return next;
    });
    setError('');
  }

  function updateTarget(value: string) {
    setTargetCustomized(true);
    update('targetWeight', value);
  }

  function changeGoal(goal: GoalType) {
    const base = Number(form.weight) || 60;
    const target = defaultTargetWeight(goal, base, Number(form.heightCm));
    setTargetCustomized(false);
    setForm((previous) => ({
      ...previous,
      goal,
      targetWeight: String(target),
      pace: goal === 'maintain' || goal === 'recomp' ? '0' : previous.pace === '0' ? '0.5' : previous.pace,
    }));
    setError('');
  }

  function validateCurrentStep(): string | null {
    if (step === 0) {
      const age = Number(form.age);
      const height = Number(form.heightCm);
      const weight = mode === 'edit' ? currentWeight : Number(form.weight);
      if (!form.name.trim()) return '先告诉我怎么称呼你吧';
      if (!Number.isFinite(age) || age < 10 || age > 100) return '请输入 10–100 岁之间的年龄';
      if (!Number.isFinite(height) || height < 120 || height > 220) return '请输入 120–220 cm 之间的身高';
      if (!Number.isFinite(weight) || weight < 25 || weight > 300) return '请输入 25–300 kg 之间的体重';
      return null;
    }
    if (step === 1) {
      const target = Number(form.targetWeight);
      const base = mode === 'edit' ? currentWeight : Number(form.weight);
      if (!Number.isFinite(target) || target < 25 || target > 300) return '请输入 25–300 kg 之间的目标体重';
      if (form.goal === 'lose' && target >= base) return '减脂的目标体重需要低于当前体重';
      if (form.goal === 'recomp' && target >= base) return '减脂+增肌的目标体重需要略低于当前体重';
      if (form.goal === 'gain' && target <= base) return '增肌的目标体重需要高于当前体重';
      return null;
    }
    return null;
  }

  function next() {
    const validationError = validateCurrentStep();
    if (validationError) {
      setError(validationError);
      show(validationError, 'error');
      return;
    }
    if (step < 2) {
      setStep((value) => value + 1);
      setError('');
      return;
    }
    finish();
  }

  function finish() {
    const profile: Profile = {
      ...previewProfile,
      name: previewProfile.name.trim() || '小食',
      createdAt: mode === 'edit' ? initial.createdAt : todayISO(),
    };
    onComplete(profile);
  }

  function skip() {
    const startWeight = Number(form.weight) || DEFAULT_PROFILE.startWeightKg;
    const targetWeight =
      Number(form.targetWeight) ||
      defaultTargetWeight(form.goal, startWeight, Number(form.heightCm));
    const profile: Profile = {
      ...DEFAULT_PROFILE,
      startWeightKg: startWeight,
      targetWeightKg: targetWeight,
      goal: form.goal,
      createdAt: todayISO(),
    };
    onComplete(profile);
  }

  const weightForTarget = mode === 'edit' ? currentWeight : Number(form.weight) || 60;
  const targetGap = Math.abs(weightForTarget - (Number(form.targetWeight) || weightForTarget));

  return (
    <div className="onboarding-layer" role="dialog" aria-modal="true" aria-label={mode === 'edit' ? '编辑方案' : '设置你的方案'}>
      <div className="onboarding-bg" aria-hidden="true">
        <i className="blob blob-a" />
        <i className="blob blob-b" />
        <i className="blob blob-c" />
      </div>
      <div className="onboarding-screen">
        <header className="onboarding-header">
          <div className="brand-lockup">
            <span className="brand-mark">
              <Leaf size={18} />
            </span>
            <span>
              好好吃饭
              <small>EAT WELL</small>
            </span>
          </div>
          {mode === 'edit' && onCancel && (
            <button type="button" className="icon-btn soft" onClick={onCancel} aria-label="关闭">
              <X size={20} />
            </button>
          )}
        </header>

        <div className="step-progress" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <span key={index} className={index <= step ? 'active' : ''} />
          ))}
        </div>

        <div className="onboarding-scroll">
          <div className="step-content" key={step}>
            {step === 0 && (
              <>
                <div className="onboarding-hero">
                  <span className="hero-kicker">
                    <Sparkles size={13} />
                    3 步生成你的热量方案
                  </span>
                  <h1>{mode === 'edit' ? '更新你的身体信息' : STEP_TITLES[0]}</h1>
                  <p>{mode === 'edit' ? '身体在变化，方案也可以随时调整。' : '用几个简单信息，算出适合你的每日能量。'}</p>
                </div>

                <label className="ob-field">
                  <span>怎么称呼你</span>
                  <input
                    type="text"
                    placeholder="例如：小林"
                    value={form.name}
                    onChange={(event) => update('name', event.target.value)}
                    maxLength={12}
                    autoFocus
                  />
                </label>

                <div className="ob-block">
                  <span className="input-label">性别</span>
                  <div className="sex-toggle">
                    <button
                      type="button"
                      className={form.sex === 'female' ? 'active' : ''}
                      onClick={() => update('sex', 'female')}
                    >
                      <span>👩🏻</span>
                      女性
                    </button>
                    <button
                      type="button"
                      className={form.sex === 'male' ? 'active' : ''}
                      onClick={() => update('sex', 'male')}
                    >
                      <span>👨🏻</span>
                      男性
                    </button>
                  </div>
                </div>

                <div className="ob-grid">
                  <label className="ob-field with-unit">
                    <span>年龄</span>
                    <div>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={form.age}
                        onChange={(event) => update('age', event.target.value)}
                        min={10}
                        max={100}
                      />
                      <em>岁</em>
                    </div>
                  </label>
                  <label className="ob-field with-unit">
                    <span>身高</span>
                    <div>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={form.heightCm}
                        onChange={(event) => updateHeight(event.target.value)}
                        min={120}
                        max={220}
                      />
                      <em>cm</em>
                    </div>
                  </label>
                </div>

                {mode === 'edit' ? (
                  <div className="ob-readonly">
                    <span>当前体重</span>
                    <strong>{currentWeight.toFixed(1)} kg</strong>
                    <small>在「记录」页的体重卡中修改</small>
                  </div>
                ) : (
                  <label className="ob-field with-unit">
                    <span>当前体重</span>
                    <div>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        value={form.weight}
                        onChange={(event) => updateWeight(event.target.value)}
                        min={25}
                        max={300}
                      />
                      <em>kg</em>
                    </div>
                  </label>
                )}

                <div className="ob-block">
                  <span className="input-label">日常活动量</span>
                  <div className="activity-grid">
                    {(Object.keys(ACTIVITY_META) as ActivityKey[]).map((key) => {
                      const meta = ACTIVITY_META[key];
                      return (
                        <button
                          type="button"
                          key={key}
                          className={form.activity === key ? 'active' : ''}
                          onClick={() => update('activity', key)}
                        >
                          <span className="activity-icon">
                            {key === 'sedentary' ? '🪑' : key === 'light' ? '🚶' : key === 'moderate' ? '🏃' : '🏋️'}
                          </span>
                          <strong>{meta.label}</strong>
                          <small>{meta.hint}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <div className="onboarding-hero">
                  <span className="hero-kicker">
                    <Leaf size={13} />
                    没有好坏，只有适合
                  </span>
                  <h1>{STEP_TITLES[1]}</h1>
                  <p>不管想变轻、变强、塑形还是保持，我们都会给出温和的节奏。</p>
                </div>

                <div className="goal-grid">
                  {(Object.keys(GOAL_META) as GoalType[]).map((key) => {
                    const meta = GOAL_META[key];
                    return (
                      <button
                        type="button"
                        key={key}
                        className={form.goal === key ? 'active' : ''}
                        onClick={() => changeGoal(key)}
                      >
                        <span>{meta.emoji}</span>
                        <strong>{meta.label}</strong>
                        <small>{meta.hint}</small>
                      </button>
                    );
                  })}
                </div>

                <div className="target-weight-card">
                  <div>
                    <span>我的目标体重</span>
                    <p>
                      当前 {weightForTarget.toFixed(1)} kg，
                      {form.goal === 'maintain'
                        ? '保持就好'
                        : form.goal === 'recomp'
                          ? `体重仅作参考，还差 ${targetGap.toFixed(1)} kg`
                          : `还差 ${targetGap.toFixed(1)} kg`}
                    </p>
                  </div>
                  <label>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      value={form.targetWeight}
                      onChange={(event) => updateTarget(event.target.value)}
                      min={25}
                      max={300}
                    />
                    <span>kg</span>
                  </label>
                </div>

                {(form.goal === 'lose' || form.goal === 'gain') && (
                  <div className="ob-block">
                    <span className="input-label">{form.goal === 'gain' ? '增重节奏' : '减重节奏'}</span>
                    <div className="pace-list">
                      {[
                        { value: '0.25', title: '轻松', hint: '每周 0.25 kg · 容易坚持' },
                        { value: '0.5', title: '标准', hint: '每周 0.5 kg · 多数人推荐' },
                        { value: '0.75', title: '积极', hint: '每周 0.75 kg · 需要更自律' },
                      ].map((option) => (
                        <button
                          type="button"
                          key={option.value}
                          className={form.pace === option.value ? 'active' : ''}
                          onClick={() => update('pace', option.value)}
                        >
                          <span>
                            <strong>{option.title}</strong>
                            <small>{option.hint}</small>
                          </span>
                          <i>{form.pace === option.value && <Check size={14} />}</i>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {estimatedDate && (
                  <div className="eta-banner">
                    <span className="eta-icon">🗓️</span>
                    <p>
                      按这个节奏，预计在 <strong>{formatMonthDay(estimatedDate)}</strong> 左右接近目标。
                      每周称重看趋势，不追求每天的变化。
                    </p>
                  </div>
                )}
              </>
            )}

            {step === 2 && (
              <>
                <div className="onboarding-hero compact">
                  <span className="hero-kicker">
                    <Sparkles size={13} />
                    根据你的信息计算
                  </span>
                  <h1>{STEP_TITLES[2]}</h1>
                  <p>别把它当成限制，这是一个参考坐标，随时可以调整。</p>
                </div>

                <div className="plan-hero">
                  <span className="plan-hero-label">每日建议摄入</span>
                  <div className="plan-hero-value">
                    {plan.dailyKcal.toLocaleString('zh-CN')}
                    <small>千卡</small>
                  </div>
                  <div className="plan-hero-meta">
                    <span>基础代谢 {plan.bmr} 千卡</span>
                    <i />
                    <span>日常消耗 {plan.tdee} 千卡</span>
                  </div>
                  <div className="plan-orbit" aria-hidden="true" />
                </div>

                <div className="plan-macros">
                  {[
                    { label: '蛋白质', value: plan.protein, color: '#34b878', hint: '修护肌肉，更有饱腹感' },
                    { label: '碳水', value: plan.carbs, color: '#f0b429', hint: '提供日常能量' },
                    { label: '脂肪', value: plan.fat, color: '#f08a5d', hint: '维持激素与吸收' },
                  ].map((item) => (
                    <div key={item.label}>
                      <span className="plan-macro-dot" style={{ background: item.color }} />
                      <small>{item.label}</small>
                      <strong>{item.value}<em>g</em></strong>
                      <p>{item.hint}</p>
                    </div>
                  ))}
                </div>

                <div className="plan-summary">
                  <div>
                    <span>目标</span>
                    <strong>
                      {GOAL_META[form.goal].emoji} {GOAL_META[form.goal].label}
                    </strong>
                  </div>
                  <div>
                    <span>目标体重</span>
                    <strong>{previewProfile.targetWeightKg} kg</strong>
                  </div>
                  <div>
                    <span>节奏</span>
                    <strong>
                      {form.goal === 'maintain'
                        ? '保持当前'
                        : form.goal === 'recomp'
                          ? '温和热量缺口 · 高蛋白'
                          : `每周约 ${Math.abs(plan.weeklyDelta).toFixed(1)} kg`}
                    </strong>
                  </div>
                  <div>
                    <span>预计达成</span>
                    <strong>
                      {estimatedDate
                        ? formatMonthDay(estimatedDate)
                        : form.goal === 'recomp'
                          ? '体态改善中'
                          : '长期保持'}
                    </strong>
                  </div>
                </div>

                <div className="plan-note">
                  <Dumbbell size={16} />
                  <p>
                    热量基于 Mifflin-St Jeor 公式估算，并对减脂/增肌幅度做了温和上限，未考虑疾病、孕期等特殊情况。
                    目标体重默认按身高和健康 BMI 估算，可随时手动调整。App 会随体重变化自动更新方案。
                    {form.goal === 'recomp' && ' 减脂+增肌建议配合力量训练，体重变化不是唯一指标。'}
                  </p>
                </div>
              </>
            )}

            {error && <p className="form-error onboarding-error">{error}</p>}
          </div>
        </div>

        <footer className="onboarding-footer">
          {step > 0 ? (
            <button type="button" className="back-step" onClick={() => setStep((value) => value - 1)}>
              <ArrowLeft size={17} />
              上一步
            </button>
          ) : (
            <span />
          )}
          <div className="onboarding-actions">
            {step === 0 && mode === 'create' && (
              <button type="button" className="skip-link" onClick={skip}>
                先用默认方案
              </button>
            )}
            <button type="button" className="primary-btn onb-next" onClick={next}>
              {step === 2 ? (mode === 'edit' ? '保存方案' : '开始好好吃饭') : '继续'}
              {step === 2 ? <Check size={18} /> : <ArrowRight size={18} />}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
