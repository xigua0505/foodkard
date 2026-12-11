import { useEffect, type ReactNode } from 'react';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  showHandle?: boolean;
}

export function Sheet({ open, onClose, children, className = '', showHandle = true }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="sheet-layer" role="dialog" aria-modal="true">
      <div className="sheet-backdrop" onClick={onClose} />
      <div className={`sheet ${className}`.trim()}>
        {showHandle && <div className="sheet-grabber" aria-hidden="true" />}
        {children}
      </div>
    </div>
  );
}

export function SheetHeader({
  title,
  onClose,
  onBack,
  right,
  subtitle,
}: {
  title: string;
  onClose?: () => void;
  onBack?: () => void;
  right?: ReactNode;
  subtitle?: string;
}) {
  return (
    <div className="sheet-header">
      {onBack ? (
        <button type="button" className="icon-btn soft" onClick={onBack} aria-label="返回">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : (
        <span className="sheet-head-spacer" />
      )}
      <div className="sheet-title-wrap">
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {onClose ? (
        <button type="button" className="icon-btn soft" onClick={onClose} aria-label="关闭">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </button>
      ) : (
        <span className="sheet-head-spacer">{right}</span>
      )}
    </div>
  );
}
