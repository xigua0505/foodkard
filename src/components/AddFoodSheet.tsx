import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, Search, Sparkles, X } from 'lucide-react';
import type { Food, FoodCategory, MealKey } from '../types';
import { CATEGORIES, FOOD_MAP, searchFoods } from '../data/foods';
import { macroFromPer100g } from '../lib/nutrition';
import { useApp } from '../store/AppContext';
import { useToast } from './Toast';
import { Sheet, SheetHeader } from './Sheet';
import { MealPicker } from './MealPicker';

interface AddFoodSheetProps {
  open: boolean;
  date: string;
  initialMeal: MealKey;
  initialFoodId?: string | null;
  onClose: () => void;
}

interface ManualForm {
  name: string;
  grams: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
}

const EMPTY_MANUAL: ManualForm = { name: '', grams: '100', kcal: '', protein: '', carbs: '', fat: '' };

export function AddFoodSheet({ open, date, initialMeal, initialFoodId, onClose }: AddFoodSheetProps) {
  const { addEntry } = useApp();
  const { show } = useToast();
  const [view, setView] = useState<'search' | 'detail' | 'manual'>('search');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'全部' | FoodCategory>('全部');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [grams, setGrams] = useState(100);
  const [meal, setMeal] = useState<MealKey>(initialMeal);
  const [manual, setManual] = useState<ManualForm>(EMPTY_MANUAL);
  const [error, setError] = useState('');

  const results = useMemo(() => searchFoods(query, category), [query, category]);
  const selected = selectedId ? FOOD_MAP.get(selectedId) || null : null;
  const macro = selected ? macroFromPer100g(selected.per100g, Math.max(1, grams)) : null;

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setCategory('全部');
    setMeal(initialMeal);
    setError('');
    setManual(EMPTY_MANUAL);
    const initial = initialFoodId ? FOOD_MAP.get(initialFoodId) : null;
    if (initial) {
      setSelectedId(initial.id);
      setGrams(initial.servings[initial.defaultServing]?.grams ?? 100);
      setView('detail');
    } else {
      setSelectedId(null);
      setView('search');
    }
  }, [open, initialMeal, initialFoodId]);

  function openFood(food: Food) {
    setSelectedId(food.id);
    setGrams(food.servings[food.defaultServing]?.grams ?? 100);
    setError('');
    setView('detail');
  }

  function goBack() {
    setError('');
    if (view === 'manual') {
      setView('search');
      return;
    }
    setView('search');
    setSelectedId(null);
  }

  function addSelected() {
    if (!selected) return;
    const safeGrams = Math.max(1, Math.min(5000, Math.round(grams)));
    addEntry({ ...foodToEntry({ food: selected, grams: safeGrams, meal, date }) });
    show(`已加入${mealLabel(meal)} · ${selected.name}`, 'success');
    onClose();
  }

  function addManual() {
    const name = manual.name.trim();
    const gramsValue = Number(manual.grams);
    const kcal = Number(manual.kcal);
    if (!name) {
      setError('给这个食物起个名字吧');
      return;
    }
    if (!Number.isFinite(gramsValue) || gramsValue <= 0) {
      setError('请填写有效的份量克数');
      return;
    }
    if (!Number.isFinite(kcal) || kcal < 0) {
      setError('请填写有效的热量');
      return;
    }
    addEntry({
      date,
      meal,
      name,
      emoji: '🍽️',
      grams: Math.round(gramsValue),
      kcal: Math.round(kcal),
      protein: Math.max(0, Number(manual.protein) || 0),
      carbs: Math.max(0, Number(manual.carbs) || 0),
      fat: Math.max(0, Number(manual.fat) || 0),
      source: 'manual',
    });
    show(`已加入${mealLabel(meal)}`, 'success');
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} className={`food-sheet ${view === 'search' ? 'tall' : 'compact'}`}>
      {view === 'search' && (
        <>
          <SheetHeader title="添加食物" subtitle={`记录到 ${totalLabel(date)}`} onClose={onClose} />
          <div className="food-search-row">
            <Search size={18} />
            <input
              type="search"
              placeholder="搜索食物，如：米饭、鸡蛋…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoFocus
              aria-label="搜索食物"
            />
            {query && (
              <button type="button" className="clear-input" onClick={() => setQuery('')} aria-label="清空">
                <X size={15} />
              </button>
            )}
          </div>
          <div className="category-scroll compact">
            {CATEGORIES.map((item) => (
              <button
                type="button"
                key={item}
                className={`category-chip ${category === item ? 'active' : ''}`.trim()}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="sheet-scroll food-pick-list">
            {results.map((food) => {
              const defaultServing = food.servings[food.defaultServing] || food.servings[0];
              return (
                <button type="button" className="food-pick-row" key={food.id} onClick={() => openFood(food)}>
                  <span className="food-pick-emoji">{food.emoji}</span>
                  <span className="food-pick-info">
                    <strong>{food.name}</strong>
                    <small>
                      {food.per100g.kcal} 千卡/100g · {defaultServing.label}约 {Math.round((food.per100g.kcal * defaultServing.grams) / 100)} 千卡
                    </small>
                  </span>
                  <span className="food-pick-plus">
                    <Plus size={17} />
                  </span>
                </button>
              );
            })}
            {results.length === 0 && (
              <div className="sheet-inline-empty">
                <span>🍽️</span>
                <p>没有找到「{query}」</p>
                <button type="button" className="ghost-btn small" onClick={() => setView('manual')}>
                  手动记录
                </button>
              </div>
            )}
          </div>
          <div className="sheet-footer food-sheet-footer">
            <button type="button" className="manual-link" onClick={() => setView('manual')}>
              <span>
                <Sparkles size={15} />
              </span>
              找不到？手动记录热量
            </button>
          </div>
        </>
      )}

      {view === 'detail' && selected && (
        <>
          <SheetHeader title={selected.category} onBack={goBack} onClose={onClose} />
          <div className="sheet-scroll food-detail">
            <div className="food-detail-hero">
              <span className="food-detail-emoji">{selected.emoji}</span>
              <div>
                <h2>{selected.name}</h2>
                <p>
                  每 100g {selected.per100g.kcal} 千卡
                  {selected.tags?.length ? ` · ${selected.tags.join(' / ')}` : ''}
                </p>
              </div>
            </div>

            <div className="detail-block">
              <span className="input-label">选择份量</span>
              <div className="serving-chips">
                {selected.servings.map((serving, index) => (
                  <button
                    type="button"
                    key={`${serving.label}-${serving.grams}`}
                    className={grams === serving.grams ? 'active' : ''}
                    onClick={() => setGrams(serving.grams)}
                  >
                    <strong>{serving.label}</strong>
                    <small>{serving.grams}g</small>
                    {index === selected.defaultServing && <i>常用</i>}
                  </button>
                ))}
              </div>
            </div>

            <div className="gram-control">
              <button type="button" onClick={() => setGrams((value) => Math.max(5, value - 10))} aria-label="减少10克">
                <Minus size={18} />
              </button>
              <label>
                <input
                  type="number"
                  min="1"
                  max="5000"
                  step="5"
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

            {macro && (
              <div className="nutrition-grid">
                <div className="kcal-cell">
                  <span>热量</span>
                  <strong>{macro.kcal}</strong>
                  <small>千卡</small>
                </div>
                <div>
                  <span>蛋白质</span>
                  <strong>{macro.protein.toFixed(1)}</strong>
                  <small>g</small>
                </div>
                <div>
                  <span>碳水</span>
                  <strong>{macro.carbs.toFixed(1)}</strong>
                  <small>g</small>
                </div>
                <div>
                  <span>脂肪</span>
                  <strong>{macro.fat.toFixed(1)}</strong>
                  <small>g</small>
                </div>
              </div>
            )}

            <MealPicker value={meal} onChange={setMeal} />
          </div>
          <div className="sheet-footer">
            <button type="button" className="primary-btn" onClick={addSelected}>
              加入{mealLabel(meal)} · {macro?.kcal ?? 0} 千卡
            </button>
          </div>
        </>
      )}

      {view === 'manual' && (
        <>
          <SheetHeader title="手动记录" subtitle="包装食品可以看营养表" onBack={goBack} onClose={onClose} />
          <div className="sheet-scroll manual-form">
            <label className="form-field">
              <span>食物名称</span>
              <input
                type="text"
                placeholder="例如：妈妈做的红烧排骨"
                value={manual.name}
                onChange={(event) => setManual({ ...manual, name: event.target.value })}
                maxLength={30}
              />
            </label>
            <div className="form-grid">
              <label className="form-field">
                <span>份量（克）</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={manual.grams}
                  onChange={(event) => setManual({ ...manual, grams: event.target.value })}
                />
              </label>
              <label className="form-field">
                <span>热量（千卡）</span>
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="必填"
                  value={manual.kcal}
                  onChange={(event) => setManual({ ...manual, kcal: event.target.value })}
                />
              </label>
            </div>
            <p className="form-tip">下面三项可选，不填按 0 计算。</p>
            <div className="form-grid three">
              <label className="form-field">
                <span>蛋白质 g</span>
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="0"
                  value={manual.protein}
                  onChange={(event) => setManual({ ...manual, protein: event.target.value })}
                />
              </label>
              <label className="form-field">
                <span>碳水 g</span>
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="0"
                  value={manual.carbs}
                  onChange={(event) => setManual({ ...manual, carbs: event.target.value })}
                />
              </label>
              <label className="form-field">
                <span>脂肪 g</span>
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="0"
                  value={manual.fat}
                  onChange={(event) => setManual({ ...manual, fat: event.target.value })}
                />
              </label>
            </div>
            <MealPicker value={meal} onChange={setMeal} />
            {error && <p className="form-error">{error}</p>}
          </div>
          <div className="sheet-footer">
            <button type="button" className="primary-btn" onClick={addManual}>
              加入{mealLabel(meal)}
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}

function foodToEntry({
  food,
  grams,
  meal,
  date,
}: {
  food: Food;
  grams: number;
  meal: MealKey;
  date: string;
}) {
  const macro = macroFromPer100g(food.per100g, grams);
  return {
    date,
    meal,
    name: food.name,
    emoji: food.emoji,
    grams,
    kcal: macro.kcal,
    protein: macro.protein,
    carbs: macro.carbs,
    fat: macro.fat,
    source: 'db' as const,
    foodId: food.id,
  };
}

function mealLabel(meal: MealKey): string {
  return { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '加餐' }[meal];
}

function totalLabel(date: string): string {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (date === today) return '今天';
  const [, month, day] = date.split('-');
  return `${Number(month)}月${Number(day)}日`;
}
