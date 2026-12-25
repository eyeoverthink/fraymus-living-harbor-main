import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripHorizontal } from 'lucide-react';

interface DraggableBoxProps {
  id: string;
  title: string;
  defaultPosition?: { x: number; y: number };
  /** Start folded to its title bar, so on a phone the city shows first. */
  startFolded?: boolean;
  children: React.ReactNode;
  className?: string;
  testId?: string;
}

/** A card that moves with a mouse, a finger or a pen, and folds to its title bar. */
export function DraggableBox({
  id,
  title,
  defaultPosition = { x: 20, y: 80 },
  startFolded = false,
  children,
  className = '',
  testId,
}: DraggableBoxProps) {
  const [position, setPosition] = useState(defaultPosition);
  const [folded, setFolded] = useState(startFolded);
  const grab = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  const move = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    setPosition({
      x: Math.max(8, Math.min(window.innerWidth - 100, g.left + e.clientX - g.x)),
      y: Math.max(8, Math.min(window.innerHeight - 60, g.top + e.clientY - g.y)),
    });
  };
  const drop = () => {
    grab.current = null;
  };

  return (
    <div
      id={id}
      data-testid={testId}
      style={{ left: `${position.x}px`, top: `${position.y}px`, maxHeight: `calc(100dvh - ${position.y + 12}px)` }}
      className={`fixed z-30 pointer-events-auto flex flex-col w-[360px] max-w-[calc(100vw-2rem)] bg-[#0a0d17]/96 backdrop-blur-md border border-white/20 rounded-2xl shadow-2xl overflow-hidden ${className}`}
    >
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          grab.current = { x: e.clientX, y: e.clientY, left: position.x, top: position.y };
        }}
        onPointerMove={move}
        onPointerUp={drop}
        onPointerCancel={drop}
        className="flex shrink-0 items-center justify-between px-3.5 py-2.5 bg-white/5 border-b border-white/10 cursor-grab active:cursor-grabbing select-none touch-none"
      >
        <div className="flex items-center gap-2 text-xs font-display font-bold text-white">
          <GripHorizontal className="w-4 h-4 text-slate-400" />
          <span>{title}</span>
        </div>
        <button
          type="button"
          data-testid={testId ? `${testId}-fold` : undefined}
          aria-expanded={!folded}
          aria-label={folded ? `Open ${title}` : `Fold ${title}`}
          onClick={() => setFolded((f) => !f)}
          className="p-1.5 rounded text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
        >
          {folded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>
      {!folded && <div className="p-3.5 min-h-0 overflow-y-auto">{children}</div>}
    </div>
  );
}
