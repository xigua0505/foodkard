import { useId, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Flame, Plus, Sparkles, Target, TrendingDown } from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { Entry, GoalType, Macro } from '../types';
import { addDays, dateRange, formatMonthDayShort, formatMonthDay, todayISO, weekdayShortOf } from '../lib/date';
import { formatKcal, sumEntries } from '../lib/nutrition';
import { MacroBars } from '../components/MacroBars';

interface TrendsProps {
  onOpenWeight: () => void;
  onGoHome: () => void;
}

type Range = 7 | 30;

export function Trends({ onOpenWeight, onGoHome }: TrendsProps) {
  const { data, currentWeight, plan } = useApp();
  const [range, setRange] = useState<Range>(7);
  const today = todayISO();
  const days = useMemo(() => dateRange(today, range), [range, today]);
  const daySet = useMemo(() => new Set(days), [days]);

  const entriesInRange = useMemo(
    () => data.entries.filter((entry) => daySet.has(entry.date)),
    [data.entries, daySet],
  );

  const perDay = useMemo(
    () =>
      days.map((date) => {
        const items = entriesInRange.filter((entry) => entry.date === date);
        return { date, items, totals: sumEntries(items) };
      }),
    [days, entriesInRange],
  );
  const recordedDays = perDay.filter((day) => day.items.length > 0);
  const avgKcal = recordedDays.length
    ? Math.round(recordedDays.reduce((sum, day) => sum + day.totals.kcal, 0) / recordedDays.length)
    : 0;
  const avgMacros = useMemo(() => averageMacros(recordedDays), [recordedDays]);
  const targetDelta = avgKcal ? avgKcal - plan.dailyKcal : 0;

  const weightPoints = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const weight of [...data.weights].sort((a, b) => (a.date < b.date ? -1 : 1))) {
      byDate.set(weight.date, weight.kg);
    }
    return days
      .filter((date) => byDate.has(date))
      .map((date) => ({ date, kg: byDate.get(date) as number }));
  }, [data.weights, days]);

  const earliestWeight = weightPoints[0]?.kg ?? currentWeight;
  const latestWeightValue = weightPoints[weightPoints.length - 1]?.kg ?? currentWeight;
  const weightChange = latestWeightValue - earliestWeight;
  const goalRemaining = Math.abs(latestWeightValue - data.profile.targetWeightKg);

  const totalRecordedDates = useMemo(() => new Set(data.entries.map((entry) => entry.date)), [data.entries]);
  let streak = 0;
  let cursor = today;
  if (!totalRecordedDates.has(cursor)) cursor = addDays(cursor, -1);
  while (totalRecordedDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  const recordedRatio = Math.round((recordedDays.length / range) * 100);

  return (
    <div className="page trends-page">
      <header className="page-head">
        <div>
          <span className="eyebrow">INSIGHTS</span>
          <h1>趋势</h1>
        </div>
        <div className="segmented" role="tablist" aria-label="选择时间范围">
          <button
            type="button"
            role="tab"
            aria-selected={range === 7}
            className={range === 7 ? 'active' : ''}
            onClick={() => setRange(7)}
          >
            7天
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={range === 30}
            className={range === 30 ? 'active' : ''}
            onClick={() => setRange(30)}
          >
            30天
          </button>
        </div>
      </header>
      <p className="page-sub">看见身体一点点发生的变化。</p>

      <section className="card trend-card weight-trend-card">
        <div className="card-head">
          <div>
            <span className="eyebrow">BODY</span>
            <h2>体重趋势</h2>
          </div>
          <button type="button" className="mini-btn" onClick={onOpenWeight}>
            <Plus size={15} />
            记录
          </button>
        </div>
        <div className="trend-hero">
          <div>
            <div className="trend-big">
              {latestWeightValue.toFixed(1)}
              <span>kg</span>
            </div>
            <p className={`trend-delta ${weightChange < 0 ? 'down' : weightChange > 0 ? 'up' : ''}`.trim()}>
              {weightChange === 0 ? (
                '与周期起点持平'
              ) : (
                <>
                  {weightChange < 0 ? <ArrowDownRight size={14} /> : <ArrowUpRight size={14} />}
                  {Math.abs(weightChange).toFixed(1)} kg · 近{range}天
                </>
              )}
            </p>
          </div>
          <div className="goal-pill">
            <Target size={14} />
            目标 {data.profile.targetWeightKg} kg
          </div>
        </div>

        {weightPoints.length >= 1 ? (
          <WeightChart points={weightPoints} target={data.profile.targetWeightKg} days={days} />
        ) : (
          <EmptyChart
            title="还没有体重数据"
            subtitle="每天固定时间称重，趋势会更准确"
            action="记录体重"
            onAction={onOpenWeight}
          />
        )}

        <div className="trend-foot">
          <span>
            <i>距目标</i>
            {goalRemaining.toFixed(1)} kg
          </span>
          <span>
            <i>最近记录</i>
            {weightPoints.length ? formatMonthDay(weightPoints[weightPoints.length - 1].date) : '暂无'}
          </span>
          <span>
            <i>记录天数</i>
            {weightPoints.length} 天
          </span>
        </div>
      </section>

      <section className="card trend-card calorie-trend-card">
        <div className="card-head">
          <div>
            <span className="eyebrow">CALORIES</span>
            <h2>热量摄入</h2>
          </div>
          <div className="avg-kcal">
            <i>日均</i>
            {avgKcal ? formatKcal(avgKcal) : '--'}
            <small>千卡</small>
          </div>
        </div>

        {recordedDays.length ? (
          <>
            <CalorieChart days={perDay} target={plan.dailyKcal} />
            <div className="trend-foot calorie-foot">
              <span>
                <i>记录天数</i>
                {recordedDays.length}/{range} 天
              </span>
              <span>
                <i>达成进度</i>
                {recordedRatio}%
              </span>
              <span className={targetDelta > 0 ? 'over' : ''}>
                <i>对比目标</i>
                {targetDelta === 0 ? '持平' : `${targetDelta > 0 ? '+' : '−'}${formatKcal(Math.abs(targetDelta))} 千卡`}
              </span>
            </div>
          </>
        ) : (
          <EmptyChart
            title="这周还没有饮食记录"
            subtitle="记录一餐，就能看到热量趋势"
            action="去记录"
            onAction={onGoHome}
          />
        )}
      </section>

      <section className="card trend-card nutrition-trend-card">
        <div className="card-head">
          <div>
            <span className="eyebrow">NUTRITION</span>
            <h2>营养结构</h2>
          </div>
          <span className="soft-badge">日均</span>
        </div>
        {recordedDays.length ? (
          <>
            <MacroBars
              protein={avgMacros.protein}
              carbs={avgMacros.carbs}
              fat={avgMacros.fat}
              targets={{ protein: plan.protein, carbs: plan.carbs, fat: plan.fat }}
            />
            <MacroBalance macros={avgMacros} />
          </>
        ) : (
          <EmptyChart title="暂无营养数据" subtitle="记录后会显示蛋白质、碳水和脂肪的占比" />
        )}
      </section>

      <div className="trend-mini-grid">
        <div className="mini-stat-card">
          <span className="mini-stat-icon flame">
            <Flame size={18} />
          </span>
          <strong>{streak}</strong>
          <p>连续记录天数</p>
          <small>{streak > 0 ? '保持住这个节奏' : '今天就开始吧'}</small>
        </div>
        <div className="mini-stat-card">
          <span className="mini-stat-icon leaf">
            <TrendingDown size={18} />
          </span>
          <strong>
            {weightChange > 0 ? '+' : ''}
            {weightChange.toFixed(1)}
          </strong>
          <p>周期体重变化</p>
          <small>kg</small>
        </div>
      </div>

      <section className="insight-card trend-insight">
        <span className="insight-icon">
          <Sparkles size={18} />
        </span>
        <div>
          <strong>趋势小结</strong>
          <p>{buildTrendInsight(recordedDays.length, avgKcal, plan.dailyKcal, weightChange, data.profile.goal)}</p>
        </div>
      </section>
    </div>
  );
}

function averageMacros(days: Array<{ totals: Macro }>): Macro {
  if (!days.length) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  return days.reduce(
    (sum, day) => ({
      kcal: sum.kcal + day.totals.kcal / days.length,
      protein: sum.protein + day.totals.protein / days.length,
      carbs: sum.carbs + day.totals.carbs / days.length,
      fat: sum.fat + day.totals.fat / days.length,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

function buildTrendInsight(
  recorded: number,
  avgKcal: number,
  target: number,
  weightChange: number,
  goal: GoalType,
): string {
  if (recorded === 0) return '从今天的一餐开始记录，几周后你就能看到自己的饮食规律。';
  if (goal === 'recomp') {
    if (avgKcal > target * 1.1) {
      return `减脂+增肌阶段，日均摄入比目标高约 ${Math.round(avgKcal - target)} 千卡。可以优先减少饮料、酱料和精制零食，别急着大幅砍主食。`;
    }
    if (avgKcal < target * 0.75) {
      return '减脂+增肌需要足够能量支持训练，长期吃太少不利于保留肌肉。先把日均摄入拉回目标附近。';
    }
    return `减脂+增肌阶段，体重变化不是唯一指标。保持高蛋白和力量训练，日均 ${avgKcal} 千卡在节奏上，继续关注围度和力量变化。`;
  }
  if (goal === 'lose' && weightChange > 0.3) {
    return `这段时间体重上升了 ${weightChange.toFixed(1)} kg。先检查记录是否完整，再关注一周的平均摄入，而不是单天波动。`;
  }
  if (avgKcal > target * 1.1) {
    return `日均摄入比目标高约 ${Math.round(avgKcal - target)} 千卡。可以从饮料、酱料和外卖份量开始微调。`;
  }
  if (avgKcal < target * 0.75) {
    return '平均摄入偏低。长期吃太少会影响代谢和训练状态，记得吃够基础能量。';
  }
  return `这段时间的记录很稳定，日均 ${avgKcal} 千卡，和目标节奏接近。继续保持规律记录，比追求完美更重要。`;
}

function EmptyChart({
  title,
  subtitle,
  action,
  onAction,
}: {
  title: string;
  subtitle: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="chart-empty">
      <div className="empty-bars" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <strong>{title}</strong>
      <p>{subtitle}</p>
      {action && onAction && (
        <button type="button" className="ghost-btn small" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

function WeightChart({
  points,
  target,
  days,
}: {
  points: Array<{ date: string; kg: number }>;
  target: number;
  days: string[];
}) {
  const gradientId = useId().replace(/:/g, '');
  const width = 360;
  const height = 176;
  const left = 33;
  const right = 15;
  const top = 16;
  const bottom = 28;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const kgs = points.map((point) => point.kg);
  // 以实际体重范围为主，避免目标差距大时把折线压成一条直线
  const dataLow = Math.min(...kgs);
  const dataHigh = Math.max(...kgs);
  const spread = Math.max(0.8, dataHigh - dataLow);
  const low = dataLow - spread * 0.22;
  const high = dataHigh + spread * 0.22;
  const showGoal = target >= low && target <= high;
  const xFor = (date: string) => {
    const index = Math.max(0, days.indexOf(date));
    return left + (index / Math.max(1, days.length - 1)) * plotW;
  };
  const yFor = (kg: number) => top + ((high - kg) / (high - low)) * plotH;
  const coords = points.map((point) => ({ ...point, x: xFor(point.date), y: yFor(point.kg) }));
  let path = '';
  coords.forEach((point, index) => {
    if (index === 0) {
      path = `M${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    } else {
      const previous = coords[index - 1];
      const controlX = (previous.x + point.x) / 2;
      path += ` C${controlX.toFixed(1)} ${previous.y.toFixed(1)}, ${controlX.toFixed(1)} ${point.y.toFixed(1)}, ${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
    }
  });
  const area = `${path} L${coords[coords.length - 1].x.toFixed(1)} ${top + plotH} L${coords[0].x.toFixed(1)} ${top + plotH} Z`;
  const goalY = yFor(target);
  const tickValues = [high, (high + low) / 2, low];
  const xLabels = [days[0], days[Math.floor(days.length / 2)], days[days.length - 1]];
  const last = coords[coords.length - 1];

  return (
    <svg className="weight-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="体重趋势折线图">
      <defs>
        <linearGradient id={`weight-area-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#41c982" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#41c982" stopOpacity="0" />
        </linearGradient>
      </defs>
      {tickValues.map((tick) => (
        <g key={tick}>
          <line x1={left} x2={width - right} y1={yFor(tick)} y2={yFor(tick)} stroke="#e9efe9" strokeWidth="1" />
          <text x={left - 8} y={yFor(tick) + 3.5} textAnchor="end" className="chart-tick">
            {tick.toFixed(1)}
          </text>
        </g>
      ))}
      {showGoal && (
        <>
          <line
            x1={left}
            x2={width - right}
            y1={goalY}
            y2={goalY}
            stroke="#f4b23f"
            strokeWidth="1.4"
            strokeDasharray="4 5"
            opacity="0.8"
          />
          <text x={width - right} y={goalY - 6} textAnchor="end" className="chart-goal-label">
            目标 {target}kg
          </text>
        </>
      )}
      {coords.length >= 2 && (
        <>
          <path d={area} fill={`url(#weight-area-${gradientId})`} />
          <path d={path} fill="none" stroke="#30b574" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {coords.map((point) => (
        <circle
          key={point.date}
          cx={point.x}
          cy={point.y}
          r={point.date === last.date ? 4.5 : 2.8}
          fill={point.date === last.date ? '#fff' : '#30b574'}
          stroke="#30b574"
          strokeWidth={point.date === last.date ? 2.2 : 0}
        />
      ))}
      <text x={left} y={height - 7} className="chart-x-label" textAnchor="start">
        {formatMonthDayShort(xLabels[0])}
      </text>
      <text x={left + plotW / 2} y={height - 7} className="chart-x-label" textAnchor="middle">
        {formatMonthDayShort(xLabels[1])}
      </text>
      <text x={width - right} y={height - 7} className="chart-x-label" textAnchor="end">
        {formatMonthDayShort(xLabels[2])}
      </text>
    </svg>
  );
}

function CalorieChart({
  days,
  target,
}: {
  days: Array<{ date: string; items: Entry[]; totals: Macro }>;
  target: number;
}) {
  const max = Math.max(target * 1.15, ...days.map((day) => day.totals.kcal), 1);
  const targetPercent = (target / max) * 100;
  return (
    <div className="calorie-chart-wrap">
      <div className="calorie-chart">
        <div className="calorie-target-line" style={{ bottom: `${targetPercent}%` }}>
          <span>目标 {formatKcal(target)}</span>
        </div>
        {days.map((day) => {
          const height = day.totals.kcal ? Math.max(4, (day.totals.kcal / max) * 100) : 2;
          const over = day.totals.kcal > target;
          return (
            <div
              className="calorie-bar-col"
              key={day.date}
              title={`${formatMonthDay(day.date)} · ${day.totals.kcal ? `${formatKcal(day.totals.kcal)} 千卡` : '未记录'}`}
            >
              <span
                className={`calorie-bar ${over ? 'over' : ''} ${day.totals.kcal ? '' : 'empty'} ${day.date === todayISO() ? 'today' : ''}`.trim()}
                style={{ height: `${height}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="calorie-axis">
        {days.map((day, index) => {
          const show = days.length <= 7 || index === 0 || index === days.length - 1 || index === Math.floor(days.length / 2);
          return (
            <span key={day.date} className={day.date === todayISO() ? 'today' : ''}>
              {show ? (days.length <= 7 ? weekdayShortOf(day.date) : formatMonthDayShort(day.date)) : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function MacroBalance({ macros }: { macros: Macro }) {
  const proteinKcal = macros.protein * 4;
  const carbsKcal = macros.carbs * 4;
  const fatKcal = macros.fat * 9;
  const total = Math.max(1, proteinKcal + carbsKcal + fatKcal);
  const p = (proteinKcal / total) * 100;
  const c = (carbsKcal / total) * 100;
  const f = (fatKcal / total) * 100;
  return (
    <div className="macro-balance">
      <div className="balance-bar" aria-hidden="true">
        <span style={{ width: `${p}%`, background: '#34b878' }} />
        <span style={{ width: `${c}%`, background: '#f0b429' }} />
        <span style={{ width: `${f}%`, background: '#f08a5d' }} />
      </div>
      <div className="balance-legend">
        <span>
          <i style={{ background: '#34b878' }} />
          蛋白质 {Math.round(p)}%
        </span>
        <span>
          <i style={{ background: '#f0b429' }} />
          碳水 {Math.round(c)}%
        </span>
        <span>
          <i style={{ background: '#f08a5d' }} />
          脂肪 {Math.round(f)}%
        </span>
      </div>
    </div>
  );
}
