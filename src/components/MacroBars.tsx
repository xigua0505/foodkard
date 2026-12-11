import { clamp } from '../lib/nutrition';

interface MacroBarsProps {
  protein: number;
  carbs: number;
  fat: number;
  targets: { protein: number; carbs: number; fat: number };
  compact?: boolean;
}

export function MacroBars({ protein, carbs, fat, targets, compact = false }: MacroBarsProps) {
  const items = [
    { key: 'protein', label: '蛋白质', value: protein, target: targets.protein, color: '#34b878' },
    { key: 'carbs', label: '碳水', value: carbs, target: targets.carbs, color: '#f0b429' },
    { key: 'fat', label: '脂肪', value: fat, target: targets.fat, color: '#f08a5d' },
  ];

  return (
    <div className={`macro-bars ${compact ? 'compact' : ''}`.trim()}>
      {items.map((item) => (
        <div className="macro-bar" key={item.key}>
          <div className="macro-bar-top">
            <span className="macro-name">
              <i style={{ background: item.color }} />
              {item.label}
            </span>
            <span className="macro-value">
              {Math.round(item.value)}
              <em>/{Math.round(item.target)}g</em>
            </span>
          </div>
          <div className="macro-track">
            <span
              style={{
                width: `${clamp(item.value / Math.max(1, item.target), 0, 1) * 100}%`,
                background: item.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
