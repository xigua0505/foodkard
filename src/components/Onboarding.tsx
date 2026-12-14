import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Dumbbell, Leaf, Sparkles, X } from 'lucide-react';
import type { ActivityKey, GoalType, Profile, Sex } from '../types';
import { useApp } from '../store/AppContext';
import {
  ACTIVITY_META,
  GOAL_META,
  calcPlan,
  defaultPeriodWeeks,
  defaultTargetWeight,
} from '../lib/nutrition';
import { addDays, daysBetween, formatMonthDay, todayISO } from '../lib/date';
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
  weeks: string;
}

const STEP_TITLES = ['先认识一下你', '你想去哪里？', '你的专属方案'];

function periodLabel(weeks: number): string {
  if (weeks <= 0) return '—';
  if (weeks < 8) return `${weeks} 周`;
  const months = Math.round((weeks / 4.345) * 10) / 10;
  return `约 ${months} 个月`;
}

function periodWeeksFor(goal: GoalType, baseWeight: number, targetWeight: number): string {
  if (goal !== 'lose' && goal !== 'gain' && goal !== 'recomp') return '0';
  // 减脂默认 0.75% 体重/周；减脂+增肌和增肌用更稳的 0.6% / 0.5%。
  const ratio = goal === 'recomp' ? 0.006 : goal === 'gain' ? 0.005 : 0;
  const defaultPace = ratio > 0 ? Math.max(0.2, baseWeight * ratio) : 0;
  return String(defaultPeriodWeeks(baseWeight, targetWeight, defaultPace));
}

function weeksUntil(targetDate?: string): number {
  if (!targetDate) return 0;
  const days = daysBetween(todayISO(), targetDate);
  if (days < 7) return 0;
  return Math.min(104, Math.max(1, Math.ceil(days / 7)));
}

export function Onboarding({ mode, onComplete, onCancel }: OnboardingProps) {
  const { data, currentWeight } = useApp();
  const { show } = useToast();
  const [step, setStep] = useState(0);
  const [error, setError] = useState('');
  const initial = data.profile;
  const initialWeight = mode === 'edit' ? currentWeight : initial.startWeightKg;
  const initialTargetWeight =
    mode === 'edit'
      ? initial.targetWeightKg
      : defaultTargetWeight(initial.goal, initial.startWeightKg, initial.heightCm);
  const initialWeeks =
    initial.goal === 'lose' || initial.goal === 'gain' || initial.goal === 'recomp'
      ? weeksUntil(mode === 'edit' ? initial.targetDate : undefined) ||
        (mode === 'edit' && initial.weeklyPaceKg > 0
          ? defaultPeriodWeeks(initialWeight, initialTargetWeight, initial.weeklyPaceKg)
          : Number(periodWeeksFor(initial.goal, initialWeight, initialTargetWeight)))
      : 0;
  const [form, setForm] = useState<FormState>({
    name: mode === 'edit' ? initial.name : '',
    sex: initial.sex,
    age: String(initial.age),
    heightCm: String(initial.heightCm),
    weight: String(initialWeight),
    targetWeight: String(initialTargetWeight),
    activity: initial.activity,
    goal: initial.goal,
    weeks: String(initialWeeks),
  });
  const [targetCustomized, setTargetCustomized] = useState(mode === 'edit');
  const [periodCustomized, setPeriodCustomized] = useState(mode === 'edit');

  const planWeight = mode === 'edit' ? currentWeight : Number(form.weight) || 60;
  const previewProfile = useMemo<Profile>(() => {
    const targetWeight =
      Number(form.targetWeight) ||
      defaultTargetWeight(form.goal, planWeight, Number(form.heightCm));
    const weeks = Number(form.weeks) || 0;
    const weeklyPaceKg =
      (form.goal === 'lose' || form.goal === 'gain' || form.goal === 'recomp') && weeks > 0
        ? Math.abs(targetWeight - planWeight) / weeks
        : 0;
    return {
      name: form.name.trim() || '小食',
      sex: form.sex,
      age: Number(form.age) || 28,
      heightCm: Number(form.heightCm) || 165,
      startWeightKg: planWeight,
      targetWeightKg: targetWeight,
      activity: form.activity,
      goal: form.goal,
      weeklyPaceKg,
      targetDate:
        (form.goal === 'lose' || form.goal === 'gain' || form.goal === 'recomp') &&
        weeks > 0
          ? addDays(todayISO(), weeks * 7)
          : undefined,
      createdAt: mode === 'edit' ? initial.createdAt : todayISO(),
    };
  }, [form, planWeight, mode, initial.createdAt]);
  const plan = useMemo(() => calcPlan(previewProfile, planWeight), [previewProfile, planWeight]);
  const estimatedDate = plan.goalDate;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setError('');
  }

  function updateWeight(value: string) {
    setForm((previous) => {
      const next = { ...previous, weight: value };
      const base = Number(value) || DEFAULT_PROFILE.startWeightKg;
      const target = targetCustomized
        ? Number(previous.targetWeight) ||
          defaultTargetWeight(previous.goal, base, Number(previous.heightCm))
        : defaultTargetWeight(previous.goal, base, Number(previous.heightCm));
      if (!targetCustomized) next.targetWeight = String(target);
      if (!periodCustomized) next.weeks = periodWeeksFor(previous.goal, base, target);
      return next;
    });
    setError('');
  }

  function updateHeight(value: string) {
    setForm((previous) => {
      const next = { ...previous, heightCm: value };
      const base = Number(previous.weight) || DEFAULT_PROFILE.startWeightKg;
      const target = targetCustomized
        ? Number(previous.targetWeight) ||
          defaultTargetWeight(previous.goal, base, Number(value))
        : defaultTargetWeight(previous.goal, base, Number(value));
      if (!targetCustomized) next.targetWeight = String(target);
      if (!periodCustomized) next.weeks = periodWeeksFor(previous.goal, base, target);
      return next;
    });
    setError('');
  }

  function updateTarget(value: string) {
    setTargetCustomized(true);
    setForm((previous) => {
      const next = { ...previous, targetWeight: value };
      if (!periodCustomized) {
        const base = Number(previous.weight) || DEFAULT_PROFILE.startWeightKg;
        const target = Number(value) || Number(previous.targetWeight) || base;
        next.weeks = periodWeeksFor(previous.goal, base, target);
      }
      return next;
    });
    setError('');
  }

  function selectPeriod(weeks: number) {
    setPeriodCustomized(true);
    update('weeks', String(weeks));
  }

  function changeGoal(goal: GoalType) {
    const base = Number(form.weight) || 60;
    const target = defaultTargetWeight(goal, base, Number(form.heightCm));
    setTargetCustomized(false);
    setPeriodCustomized(false);
    setForm((previous) => ({
      ...previous,
      goal,
      targetWeight: String(target),
      weeks: periodWeeksFor(goal, base, target),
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
      const weeks = Number(form.weeks);
      if (
        (form.goal === 'lose' || form.goal === 'gain' || form.goal === 'recomp') &&
        (!Number.isFinite(weeks) || weeks < 1 || weeks > 104)
      ) {
        return '请选择 1–104 周的目标周期';
      }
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
    const weeks =
      Number(form.weeks) ||
      Number(periodWeeksFor(form.goal, startWeight, targetWeight));
    const profile: Profile = {
      ...DEFAULT_PROFILE,
      startWeightKg: startWeight,
      targetWeightKg: targetWeight,
      goal: form.goal,
      weeklyPaceKg:
        (form.goal === 'lose' || form.goal === 'gain' || form.goal === 'recomp') &&
        weeks > 0
          ? Math.abs(targetWeight - startWeight) / weeks
          : 0,
      targetDate:
        (form.goal === 'lose' || form.goal === 'gain' || form.goal === 'recomp') &&
        weeks > 0
          ? addDays(todayISO(), weeks * 7)
          : undefined,
      createdAt: todayISO(),
    };
    onComplete(profile);
  }

  const weightForTarget = planWeight;
  const targetWeightValue = Number(form.targetWeight) || weightForTarget;
  const targetGap = Math.abs(weightForTarget - targetWeightValue);
  const selectedWeeks = Number(form.weeks) || 0;
  const actualWeeks = plan.goalDate
    ? Math.max(1, Math.ceil(daysBetween(todayISO(), plan.goalDate) / 7))
    : 0;
  const periodTooTight =
    selectedWeeks > 0 && actualWeeks > selectedWeeks + 1;
  const periodRatios =
    form.goal === 'lose' || form.goal === 'gain'
      ? [0.005, 0.0075, 0.01]
      : [0.004, 0.006, 0.008];
  const periodOptions =
    (form.goal === 'lose' || form.goal === 'gain' || form.goal === 'recomp') &&
    targetGap >= 0.1
      ? [
          { key: 'steady', title: '稳健', ratio: periodRatios[0] },
          { key: 'standard', title: '标准', ratio: periodRatios[1] },
          { key: 'challenge', title: '挑战', ratio: periodRatios[2] },
        ].map((option) => {
          const nominalPace = Math.max(0.2, weightForTarget * option.ratio);
          const weeks = Math.max(1, Math.ceil(targetGap / nominalPace));
          const pace = targetGap / weeks;
          return { ...option, weeks, pace };
        })
      : [];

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

                {form.goal === 'recomp' && targetGap >= 5 && (
                  <p className="goal-hint">
                    减脂+增肌会用适度缺口，速度通常比纯减脂略慢，但更利于保留肌肉；想更快可以改选减脂。
                  </p>
                )}

                {(form.goal === 'lose' ||
                  form.goal === 'gain' ||
                  form.goal === 'recomp') && (
                  <div className="ob-block">
                    <span className="input-label">
                      目标周期
                      {selectedWeeks > 0 ? ` · 当前约 ${selectedWeeks} 周` : ''}
                    </span>
                    <div className="pace-list">
                      {periodOptions.map((option) => {
                        const active = selectedWeeks === option.weeks;
                        return (
                          <button
                            type="button"
                            key={option.key}
                            className={active ? 'active' : ''}
                            onClick={() => selectPeriod(option.weeks)}
                          >
                            <span>
                              <strong>
                                {option.title} · {periodLabel(option.weeks)}
                              </strong>
                              <small>
                                每周约 {option.pace.toFixed(2)} kg · 按目标差距反推热量差
                              </small>
                            </span>
                            <i>{active && <Check size={14} />}</i>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {estimatedDate && (
                  <div className="eta-banner">
                    <span className="eta-icon">{periodTooTight ? '⚠️' : '🗓️'}</span>
                    <p>
                      {periodTooTight ? (
                        <>
                          这个周期偏紧，按安全上限平均每天约{' '}
                          <strong>{Math.abs(plan.calorieDelta)} 千卡</strong>热量差，
                          预计需要约 <strong>{actualWeeks} 周</strong>，在{' '}
                          <strong>{formatMonthDay(estimatedDate)}</strong> 左右接近目标。
                        </>
                      ) : (
                        <>
                          按这个周期，平均每天约{' '}
                          <strong>{Math.abs(plan.calorieDelta)} 千卡</strong>热量差，
                          预计在 <strong>{formatMonthDay(estimatedDate)}</strong> 左右接近目标。
                        </>
                      )}{' '}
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
                    <span>预计周期</span>
                    <strong>
                      {form.goal === 'maintain'
                        ? '保持当前'
                        : actualWeeks > 0 || selectedWeeks > 0
                          ? `${actualWeeks || selectedWeeks} 周 · ${periodLabel(actualWeeks || selectedWeeks)}`
                          : '—'}
                    </strong>
                  </div>
                  <div>
                    <span>每日热量差</span>
                    <strong>
                      {plan.calorieDelta === 0
                        ? '维持消耗'
                        : `${plan.calorieDelta < 0 ? '缺口' : '盈余'}约 ${Math.abs(plan.calorieDelta)} 千卡`}
                    </strong>
                  </div>
                  <div>
                    <span>每周节奏</span>
                    <strong>
                      {form.goal === 'maintain'
                        ? '保持当前'
                        : `约 ${Math.abs(plan.weeklyDelta).toFixed(2)} kg`}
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
                    热量差按当前体重、目标体重和目标周期反推，并设置安全上限，未考虑疾病、孕期等特殊情况。
                    目标体重默认按身高和健康 BMI 估算，可随时手动调整。App 会随体重变化自动更新方案。
                    {form.goal === 'recomp' &&
                      ' 减脂+增肌使用适度缺口，建议配合力量训练；体重变化不是唯一指标。'}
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
