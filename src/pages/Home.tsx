import {
  ArrowRight,
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  Leaf,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Target,
} from 'lucide-react';
import type { Entry, MealKey } from '../types';
import { useApp } from '../store/AppContext';
import {
  MEAL_META,
  MEAL_ORDER,
  currentMealByHour,
  formatKcal,
  latestWeight,
  progressOf,
  sumEntries,
  targetForMeal,
} from '../lib/nutrition';
import {
  addDays,
  dateLabel,
  daysBetween,
  formatMonthDay,
  fullDateLabel,
  greetingByHour,
  isToday,
  todayISO,
} from '../lib/date';
import { CalorieRing } from '../components/CalorieRing';
import { MacroBars } from '../components/MacroBars';
import { WeightSparkline } from '../components/WeightSparkline';

interface HomeProps {
  date: string;
  onDateChange: (date: string) => void;
  onOpenAI: () => void;
  onAddFood: (meal: MealKey) => void;
  onEditEntry: (id: string) => void;
  onOpenWeight: () => void;
  onGoProfile: () => void;
  onEditPlan: () => void;
}

export function Home({
  date,
  onDateChange,
  onOpenAI,
  onAddFood,
  onEditEntry,
  onOpenWeight,
  onGoProfile,
  onEditPlan,
}: HomeProps) {
  const { data, plan, currentWeight, entriesForDate } = useApp();
  const entries = entriesForDate(date);
  const totals = sumEntries(entries);
  const remaining = plan.dailyKcal - totals.kcal;
  const over = remaining < 0;
  const progress = progressOf(totals.kcal, plan.dailyKcal);
  const percent = Math.round(progress * 100);
  const isCurrentDay = isToday(date);
  const greeting = isCurrentDay ? greetingByHour() : '回顾一下';
  const planDay = Math.max(1, daysBetween(data.profile.createdAt, todayISO()) + 1);
  const weights = [...data.weights].sort((a, b) => (a.date < b.date ? -1 : 1));
  const recentWeights = weights.slice(-10).map((item) => item.kg);
  const latest = weights[weights.length - 1];
  const startWeight = data.profile.startWeightKg;
  const targetWeight = data.profile.targetWeightKg;
  const weightDelta = latestWeight(data.weights, startWeight) - startWeight;
  const weightToGoal = Math.abs(currentWeight - targetWeight);
  const goalProgress = calculateGoalProgress(startWeight, currentWeight, targetWeight, data.profile.goal);
  const recordedDates = new Set(data.entries.map((entry) => entry.date));
  let streak = 0;
  let streakCursor = todayISO();
  if (!recordedDates.has(streakCursor)) streakCursor = addDays(streakCursor, -1);
  while (recordedDates.has(streakCursor)) {
    streak += 1;
    streakCursor = addDays(streakCursor, -1);
  }
  const insight = buildInsight(totals, plan, entries.length, streak);

  return (
    <div className="page home-page">
      <header className="home-header">
        <button type="button" className="avatar" onClick={onGoProfile} aria-label="打开我的页面">
          <span>{data.profile.name.slice(0, 1) || '食'}</span>
          <i />
        </button>
        <div className="home-greeting">
          <h1>
            {greeting}，{data.profile.name || '朋友'}
          </h1>
          <p>
            {data.profile.goal === 'maintain' ? '保持计划' : data.profile.goal === 'gain' ? '增肌计划' : '减脂计划'}
            <span> · </span>第 {planDay} 天
          </p>
        </div>
        <button type="button" className="icon-btn glass" onClick={onGoProfile} aria-label="设置">
          <Settings2 size={20} />
        </button>
      </header>

      <div className="date-nav">
        <button
          type="button"
          className="date-arrow"
          onClick={() => onDateChange(addDays(date, -1))}
          aria-label="前一天"
        >
          <ChevronLeft size={19} />
        </button>
        <button
          type="button"
          className="date-pill"
          onClick={() => onDateChange(todayISO())}
          title="回到今天"
        >
          <CalendarDays size={15} />
          <span>
            {dateLabel(date)}
            <em>{fullDateLabel(date)}</em>
          </span>
        </button>
        <button
          type="button"
          className="date-arrow"
          disabled={isCurrentDay}
          onClick={() => onDateChange(addDays(date, 1))}
          aria-label="后一天"
        >
          <ChevronRight size={19} />
        </button>
      </div>
      {!isCurrentDay && (
        <button type="button" className="back-today" onClick={() => onDateChange(todayISO())}>
          回到今天
        </button>
      )}

      <div className="search-pill">
        <button type="button" className="search-main" onClick={() => onAddFood(currentMealByHour())}>
          <Search size={19} />
          <span>搜索食物，记录这一餐</span>
        </button>
        <span className="search-sep" />
        <button type="button" className="search-camera" onClick={onOpenAI} aria-label="拍照识别食物">
          <Camera size={20} />
        </button>
      </div>

      <section className="card energy-card">
        <div className="card-head">
          <div>
            <span className="eyebrow">TODAY&apos;S ENERGY</span>
            <h2>今日能量</h2>
          </div>
          <button type="button" className="goal-chip" onClick={onEditPlan}>
            <Target size={14} />
            {data.profile.goal === 'lose' ? '减脂中' : data.profile.goal === 'gain' ? '增肌中' : '保持中'}
          </button>
        </div>

        <div className="energy-main">
          <CalorieRing progress={progress} over={over}>
            <span className="ring-caption">已摄入</span>
            <strong className="ring-value">{formatKcal(totals.kcal)}</strong>
            <span className="ring-unit">千卡</span>
          </CalorieRing>
          <div className="energy-side">
            <span className={`energy-side-label ${over ? 'over' : ''}`.trim()}>
              {over ? '已超出预算' : '还可吃'}
            </span>
            <div className={`energy-remaining ${over ? 'over' : ''}`.trim()}>
              {formatKcal(Math.abs(remaining))}
              <small>千卡</small>
            </div>
            <div className="energy-meta">
              <span>目标 {formatKcal(plan.dailyKcal)}</span>
              <span className={`energy-percent ${over ? 'over' : ''}`.trim()}>{percent}%</span>
            </div>
            <div className="energy-track">
              <span
                className={over ? 'over' : ''}
                style={{ width: `${Math.min(100, percent)}%` }}
              />
            </div>
            <p className="energy-hint">
              {over ? '别焦虑，下一餐清淡一点就好' : `再吃 ${Math.max(0, Math.round(plan.protein - totals.protein))}g 蛋白质更达标`}
            </p>
          </div>
        </div>

        <MacroBars
          protein={totals.protein}
          carbs={totals.carbs}
          fat={totals.fat}
          targets={{ protein: plan.protein, carbs: plan.carbs, fat: plan.fat }}
        />

        <button type="button" className="ai-cta" onClick={onOpenAI}>
          <span className="ai-cta-icon">
            <Camera size={20} strokeWidth={2.2} />
          </span>
          <span className="ai-cta-text">
            <strong>AI 拍照记一餐</strong>
            <small>拍张照片，自动识别食物和热量</small>
          </span>
          <span className="ai-cta-spark">
            <Sparkles size={15} />
          </span>
          <ArrowRight size={18} className="ai-cta-arrow" />
        </button>
      </section>

      <section className="card meals-card">
        <div className="card-head">
          <div>
            <span className="eyebrow">MEAL LOG</span>
            <h2>今日饮食</h2>
          </div>
          <span className="meal-total">
            {entries.length} 项 · {formatKcal(totals.kcal)} 千卡
          </span>
        </div>
        <div className="meal-list">
          {MEAL_ORDER.map((meal) => (
            <MealSection
              key={meal}
              meal={meal}
              entries={entries.filter((entry) => entry.meal === meal)}
              targetKcal={targetForMeal(plan.dailyKcal, meal)}
              onAdd={() => onAddFood(meal)}
              onEdit={onEditEntry}
            />
          ))}
        </div>
      </section>

      <section className="card weight-card">
        <div className="card-head">
          <div>
            <span className="eyebrow">WEIGHT</span>
            <h2>体重记录</h2>
          </div>
          <button type="button" className="mini-btn" onClick={onOpenWeight}>
            <Plus size={15} />
            记录
          </button>
        </div>
        <button type="button" className="weight-main" onClick={onOpenWeight}>
          <div className="weight-number">
            <div>
              <strong>{currentWeight.toFixed(1)}</strong>
              <span>kg</span>
            </div>
            <small className={weightDelta < 0 ? 'down' : weightDelta > 0 ? 'up' : ''}>
              {latest ? (weightDelta === 0 ? '与初始持平' : `较初始 ${weightDelta > 0 ? '+' : ''}${weightDelta.toFixed(1)} kg`) : '记录第一次体重'}
            </small>
          </div>
          <WeightSparkline values={recentWeights} />
        </button>
        <div className="goal-progress-row">
          <span>目标 {targetWeight} kg</span>
          <div className="goal-progress-track">
            <span style={{ width: `${goalProgress}%` }} />
          </div>
          <span>{Math.round(goalProgress)}%</span>
        </div>
        <p className="weight-foot">
          {weightToGoal < 0.05
            ? '目标已达成，接下来好好保持 🎉'
            : `距目标还差 ${weightToGoal.toFixed(1)} kg${latest ? ` · ${formatMonthDay(latest.date)}记录` : ''}`}
        </p>
      </section>

      <section className="insight-card">
        <span className="insight-icon">
          <Leaf size={18} />
        </span>
        <div>
          <strong>今天的小建议</strong>
          <p>{insight}</p>
        </div>
        {streak > 0 && (
          <span className="streak-badge">
            <Sparkles size={12} />
            {streak}天连记
          </span>
        )}
      </section>

      <p className="brand-foot">好好吃饭 · 每一餐都算数</p>
    </div>
  );
}

function MealSection({
  meal,
  entries,
  targetKcal,
  onAdd,
  onEdit,
}: {
  meal: MealKey;
  entries: Entry[];
  targetKcal: number;
  onAdd: () => void;
  onEdit: (id: string) => void;
}) {
  const meta = MEAL_META[meal];
  const kcal = entries.reduce((sum, entry) => sum + entry.kcal, 0);
  return (
    <div className="meal-section">
      <div className="meal-head">
        <span className="meal-emoji" style={{ background: meta.soft }}>
          {meta.emoji}
        </span>
        <div className="meal-title">
          <strong>{meta.label}</strong>
          <span>建议 {targetKcal} 千卡</span>
        </div>
        <div className="meal-action">
          {kcal > 0 && <span className="meal-kcal">{formatKcal(kcal)} 千卡</span>}
          <button type="button" className="add-circle" onClick={onAdd} aria-label={`添加${meta.label}`}>
            <Plus size={18} />
          </button>
        </div>
      </div>
      {entries.length === 0 ? (
        <button type="button" className="meal-empty" onClick={onAdd}>
          <span>还没有记录</span>
          <em>点击添加</em>
        </button>
      ) : (
        <div className="meal-entries">
          {entries.map((entry) => (
            <button type="button" className="entry-row" key={entry.id} onClick={() => onEdit(entry.id)}>
              <span className="entry-emoji">{entry.emoji}</span>
              <span className="entry-name">
                {entry.name}
                <small>
                  {entry.grams}g
                  {entry.source === 'ai' && <i className="entry-ai">AI</i>}
                </small>
              </span>
              <span className="entry-kcal">{formatKcal(entry.kcal)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function calculateGoalProgress(
  start: number,
  current: number,
  target: number,
  goal: 'lose' | 'maintain' | 'gain',
): number {
  if (goal === 'maintain') return 100;
  const total = Math.abs(start - target);
  if (total < 0.01) return 100;
  const done = goal === 'lose' ? start - current : current - start;
  return Math.max(0, Math.min(100, (done / total) * 100));
}

function buildInsight(
  totals: { kcal: number; protein: number; carbs: number; fat: number },
  plan: { dailyKcal: number; protein: number; fat: number },
  entryCount: number,
  streak: number,
): string {
  if (entryCount === 0) {
    return streak > 0
      ? `已经连续记录 ${streak} 天啦，把今天这一餐也记下来吧。`
      : '从记录第一餐开始，你会更了解自己的身体。可以试试 AI 拍照识别。';
  }
  if (totals.kcal > plan.dailyKcal * 1.08) {
    return `今天比预算多了 ${Math.round(totals.kcal - plan.dailyKcal)} 千卡。不用苛责自己，明天回归节奏就好。`;
  }
  if (totals.protein < plan.protein * 0.65) {
    return `蛋白质还差约 ${Math.round(plan.protein - totals.protein)}g，下一餐可以加一份鸡胸肉、鸡蛋或豆腐。`;
  }
  if (totals.fat > plan.fat * 1.1) {
    return '今天的脂肪稍微超了一点，下一餐试试清蒸、白灼或少油的做法。';
  }
  if (totals.kcal < plan.dailyKcal * 0.55) {
    return '吃得有点少。长期低于基础代谢容易掉肌肉，记得给身体足够的能量。';
  }
  return '今天的三餐搭配不错，蛋白质和热量都走在节奏上，继续保持。';
}
