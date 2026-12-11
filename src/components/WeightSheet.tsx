import { useEffect, useState } from 'react';
import { Minus, Plus, Scale } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { bmiLabel, bmiOf } from '../lib/nutrition';
import { formatMonthDay, todayISO } from '../lib/date';
import { useToast } from './Toast';
import { Sheet, SheetHeader } from './Sheet';

interface WeightSheetProps {
  open: boolean;
  initialDate: string;
  onClose: () => void;
}

export function WeightSheet({ open, initialDate, onClose }: WeightSheetProps) {
  const { data, currentWeight, logWeight } = useApp();
  const { show } = useToast();
  const [date, setDate] = useState(initialDate);
  const [kg, setKg] = useState(currentWeight);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const existing = data.weights.find((item) => item.date === initialDate);
    setDate(initialDate);
    setKg(existing?.kg ?? currentWeight);
    setError('');
  }, [open, initialDate, currentWeight, data.weights]);

  function changeDate(value: string) {
    setDate(value);
    const existing = data.weights.find((item) => item.date === value);
    if (existing) setKg(existing.kg);
  }

  function save() {
    if (!Number.isFinite(kg) || kg < 25 || kg > 300) {
      setError('请输入 25–300 kg 之间的体重');
      return;
    }
    logWeight(date, Math.round(kg * 10) / 10);
    show('体重已记录，坚持就是胜利', 'success');
    onClose();
  }

  const bmi = bmiOf(kg, data.profile.heightCm);
  const recent = [...data.weights].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3);

  return (
    <Sheet open={open} onClose={onClose} className="weight-sheet">
      <SheetHeader title="记录体重" subtitle="晨起空腹称重，数据更稳定" onClose={onClose} />
      <div className="sheet-scroll weight-sheet-body">
        <div className="weight-date-row">
          <label>
            <span>记录日期</span>
            <input
              type="date"
              value={date}
              max={todayISO()}
              onChange={(event) => changeDate(event.target.value)}
            />
          </label>
          <span className="bmi-inline">
            BMI {bmi} · {bmiLabel(bmi)}
          </span>
        </div>

        <div className="weight-big-control">
          <button type="button" onClick={() => setKg((value) => Math.round((value - 0.1) * 10) / 10)} aria-label="减少0.1公斤">
            <Minus size={22} />
          </button>
          <label>
            <input
              type="number"
              step="0.1"
              min="25"
              max="300"
              value={kg}
              onChange={(event) => setKg(Number(event.target.value) || 0)}
              autoFocus
              aria-label="体重公斤数"
            />
            <span>kg</span>
          </label>
          <button type="button" onClick={() => setKg((value) => Math.round((value + 0.1) * 10) / 10)} aria-label="增加0.1公斤">
            <Plus size={22} />
          </button>
        </div>

        <p className="weight-context">
          初始 {data.profile.startWeightKg.toFixed(1)} kg · 目标 {data.profile.targetWeightKg.toFixed(1)} kg
        </p>

        {recent.length > 0 && (
          <div className="recent-weights">
            <div className="recent-head">
              <Scale size={16} />
              最近记录
            </div>
            {recent.map((item) => (
              <div className="recent-weight-row" key={item.id}>
                <span>{formatMonthDay(item.date)}</span>
                <strong>{item.kg.toFixed(1)} kg</strong>
              </div>
            ))}
          </div>
        )}

        {error && <p className="form-error">{error}</p>}
        <p className="weight-tip">小提示：体重每天会有 0.5–1 kg 的正常波动，关注一周趋势更有意义。</p>
      </div>
      <div className="sheet-footer">
        <button type="button" className="primary-btn" onClick={save}>
          保存体重
        </button>
      </div>
    </Sheet>
  );
}
