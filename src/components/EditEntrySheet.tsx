import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import type { MealKey } from '../types';
import { formatMonthDay } from '../lib/date';
import { useToast } from './Toast';
import { Sheet, SheetHeader } from './Sheet';
import { MealPicker } from './MealPicker';

interface EditEntrySheetProps {
  entryId: string | null;
  onClose: () => void;
}

export function EditEntrySheet({ entryId, onClose }: EditEntrySheetProps) {
  const { data, updateEntry, deleteEntry } = useApp();
  const { show } = useToast();
  const entry = entryId ? data.entries.find((item) => item.id === entryId) : null;
  const [grams, setGrams] = useState(100);
  const [meal, setMeal] = useState<MealKey>('breakfast');

  useEffect(() => {
    if (!entry) return;
    setGrams(entry.grams);
    setMeal(entry.meal);
  }, [entry?.id]);

  if (!entry) return null;

  const ratio = entry.grams > 0 ? grams / entry.grams : 1;
  const preview = {
    kcal: Math.round(entry.kcal * ratio),
    protein: Math.round(entry.protein * ratio * 10) / 10,
    carbs: Math.round(entry.carbs * ratio * 10) / 10,
    fat: Math.round(entry.fat * ratio * 10) / 10,
  };

  function save() {
    if (!entry) return;
    updateEntry(entry.id, { grams: Math.max(1, Math.round(grams)), meal });
    show('记录已更新', 'success');
    onClose();
  }

  function remove() {
    if (!entry) return;
    if (!window.confirm(`删除「${entry.name}」这条记录？`)) return;
    deleteEntry(entry.id);
    show('已删除这条记录', 'info');
    onClose();
  }

  return (
    <Sheet open={Boolean(entryId)} onClose={onClose} className="edit-entry-sheet">
      <SheetHeader title="编辑记录" subtitle={`${formatMonthDay(entry.date)} · ${mealName(entry.meal)}`} onClose={onClose} />
      <div className="sheet-scroll edit-entry-body">
        <div className="food-detail-hero">
          <span className="food-detail-emoji">{entry.emoji}</span>
          <div>
            <h2>{entry.name}</h2>
            <p>
              {entry.source === 'ai' ? 'AI 估算 · ' : ''}
              {entry.grams}g · {entry.kcal} 千卡
            </p>
          </div>
        </div>

        <div className="detail-block">
          <span className="input-label">调整份量</span>
          <div className="gram-control">
            <button type="button" onClick={() => setGrams((value) => Math.max(5, value - 10))} aria-label="减少10克">
              <Minus size={18} />
            </button>
            <label>
              <input
                type="number"
                min="1"
                max="5000"
                value={grams}
                onChange={(event) => setGrams(Math.max(1, Math.min(5000, Number(event.target.value) || 1)))}
                aria-label="份量克数"
              />
              <span>克</span>
            </label>
            <button type="button" onClick={() => setGrams((value) => Math.min(5000, value + 10))} aria-label="增加10克">
              <Plus size={18} />
            </button>
          </div>
        </div>

        <div className="nutrition-grid">
          <div className="kcal-cell">
            <span>热量</span>
            <strong>{preview.kcal}</strong>
            <small>千卡</small>
          </div>
          <div>
            <span>蛋白质</span>
            <strong>{preview.protein.toFixed(1)}</strong>
            <small>g</small>
          </div>
          <div>
            <span>碳水</span>
            <strong>{preview.carbs.toFixed(1)}</strong>
            <small>g</small>
          </div>
          <div>
            <span>脂肪</span>
            <strong>{preview.fat.toFixed(1)}</strong>
            <small>g</small>
          </div>
        </div>

        <MealPicker value={meal} onChange={setMeal} label="移动到" />
      </div>
      <div className="sheet-footer dual">
        <button type="button" className="danger-btn icon-only" onClick={remove} aria-label="删除记录">
          <Trash2 size={19} />
        </button>
        <button type="button" className="primary-btn" onClick={save}>
          保存修改
        </button>
      </div>
    </Sheet>
  );
}

function mealName(meal: MealKey): string {
  return { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' }[meal];
}
