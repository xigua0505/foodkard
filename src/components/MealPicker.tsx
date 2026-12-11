import type { MealKey } from '../types';
import { MEAL_META, MEAL_ORDER } from '../lib/nutrition';

interface MealPickerProps {
  value: MealKey;
  onChange: (meal: MealKey) => void;
  label?: string;
}

export function MealPicker({ value, onChange, label = '记录到' }: MealPickerProps) {
  return (
    <div className="meal-picker-wrap">
      <span className="input-label">{label}</span>
      <div className="meal-picker">
        {MEAL_ORDER.map((meal) => {
          const meta = MEAL_META[meal];
          return (
            <button
              type="button"
              key={meal}
              className={value === meal ? 'active' : ''}
              onClick={() => onChange(meal)}
            >
              <span>{meta.emoji}</span>
              {meta.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
