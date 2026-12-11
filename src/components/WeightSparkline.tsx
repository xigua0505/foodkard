import { useId } from 'react';

interface WeightSparklineProps {
  values: number[];
  width?: number;
  height?: number;
}

export function WeightSparkline({ values, width = 128, height = 46 }: WeightSparklineProps) {
  const id = useId().replace(/:/g, '');
  if (values.length < 2) {
    return (
      <div className="sparkline-empty" style={{ width, height }}>
        <span />
        <span />
        <span />
      </div>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = Math.max(0.2, (max - min) * 0.25);
  const low = min - pad;
  const high = max + pad;
  const points = values.map((value, index) => {
    const x = 3 + (index / (values.length - 1)) * (width - 6);
    const y = 3 + ((high - value) / (high - low)) * (height - 6);
    return { x, y };
  });
  const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const area = `${line} L${points[points.length - 1].x.toFixed(1)} ${height} L${points[0].x.toFixed(1)} ${height} Z`;
  const last = points[points.length - 1];

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="sparkline">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#45c986" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#45c986" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${id})`} />
      <path d={line} fill="none" stroke="#35b977" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="3.5" fill="#fff" stroke="#22a35f" strokeWidth="2" />
    </svg>
  );
}
