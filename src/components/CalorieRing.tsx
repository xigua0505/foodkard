import { useId, type ReactNode } from 'react';
import { clamp } from '../lib/nutrition';

interface CalorieRingProps {
  progress: number;
  size?: number;
  stroke?: number;
  over?: boolean;
  children: ReactNode;
}

export function CalorieRing({ progress, size = 148, stroke = 12, over = false, children }: CalorieRingProps) {
  const gradientId = useId().replace(/:/g, '');
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ratio = clamp(progress, 0, 1);
  const offset = circumference * (1 - ratio);

  return (
    <div className="calorie-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={`ring-${gradientId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            {over ? (
              <>
                <stop offset="0%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#f97316" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#86e5ae" />
                <stop offset="55%" stopColor="#3fca7f" />
                <stop offset="100%" stopColor="#16a45f" />
              </>
            )}
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(20, 60, 40, 0.07)"
          strokeWidth={stroke}
        />
        <circle
          className="ring-progress"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#ring-${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="calorie-ring-content">{children}</div>
    </div>
  );
}
