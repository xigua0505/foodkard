import { CalendarDays, Camera, Search, TrendingUp, User } from 'lucide-react';

export type TabKey = 'home' | 'trends' | 'library' | 'profile';

interface BottomNavProps {
  active: TabKey;
  onChange: (tab: TabKey) => void;
  onOpenAI: () => void;
}

const ITEMS: Array<{ key: TabKey; label: string; icon: typeof CalendarDays }> = [
  { key: 'home', label: '记录', icon: CalendarDays },
  { key: 'trends', label: '趋势', icon: TrendingUp },
  { key: 'library', label: '食物库', icon: Search },
  { key: 'profile', label: '我的', icon: User },
];

export function BottomNav({ active, onChange, onOpenAI }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="主导航">
      <div className="bottom-nav-inner">
        {ITEMS.slice(0, 2).map((item) => (
          <NavButton key={item.key} item={item} active={active === item.key} onClick={() => onChange(item.key)} />
        ))}
        <button type="button" className="nav-ai" onClick={onOpenAI} aria-label="AI 拍照识别">
          <span className="nav-ai-bubble">
            <Camera size={23} strokeWidth={2.3} />
            <i>AI</i>
          </span>
          <span className="nav-ai-label">拍照识别</span>
        </button>
        {ITEMS.slice(2).map((item) => (
          <NavButton key={item.key} item={item} active={active === item.key} onClick={() => onChange(item.key)} />
        ))}
      </div>
    </nav>
  );
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: { key: TabKey; label: string; icon: typeof CalendarDays };
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      className={`nav-item ${active ? 'active' : ''}`.trim()}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
    >
      <span className="nav-icon">
        <Icon size={22} strokeWidth={active ? 2.4 : 2} />
      </span>
      <span>{item.label}</span>
    </button>
  );
}
