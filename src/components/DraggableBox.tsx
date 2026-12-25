import React, { useState, useRef, useEffect } from 'react';
import { GripHorizontal, Minimize2, Pin, PinOff } from 'lucide-react';

interface DraggableBoxProps {
  id: string;
  title: string;
  defaultPosition?: { x: number; y: number };
  dockedPosition?: string; // CSS classes or side
  children: React.ReactNode;
  className?: string;
  testId?: string;
}

export function DraggableBox({
  id,
  title,
  defaultPosition = { x: 20, y: 80 },
  children,
  className = '',
  testId,
}: DraggableBoxProps) {
  const [position, setPosition] = useState(defaultPosition);
  const [isDocked, setIsDocked] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; posX: number; posY: number }>({
    startX: 0,
    startY: 0,
    posX: position.x,
    posY: position.y,
  });

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPosition({
        x: Math.max(10, Math.min(window.innerWidth - 100, dragRef.current.posX + dx)),
        y: Math.max(10, Math.min(window.innerHeight - 100, dragRef.current.posY + dy)),
      });
    };

    const onMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDragging]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (isDocked) return;
    setIsDragging(true);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      posX: position.x,
      posY: position.y,
    };
  };

  if (isDocked) {
    return (
      <div
        data-testid={testId ? `${testId}-docked` : undefined}
        className={`pointer-events-auto bg-[#0a0d17]/94 backdrop-blur-md border border-white/16 rounded-2xl p-3 shadow-xl ${className}`}
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
          <span className="font-display text-xs font-bold text-white">{title}</span>
          <button
            type="button"
            onClick={() => setIsDocked(false)}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            title="Undock / Float box"
          >
            <PinOff className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="mt-2">{children}</div>
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      className={`fixed z-30 pointer-events-auto w-[360px] max-w-[calc(100vw-2rem)] bg-[#0a0d17]/96 backdrop-blur-md border border-white/20 rounded-2xl shadow-2xl overflow-hidden ${className}`}
    >
      <div
        onMouseDown={handleMouseDown}
        className="flex items-center justify-between px-3.5 py-2.5 bg-white/5 border-b border-white/10 cursor-grab active:cursor-grabbing select-none"
      >
        <div className="flex items-center gap-2 text-xs font-display font-bold text-white">
          <GripHorizontal className="w-4 h-4 text-slate-400" />
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsDocked(true)}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            title="Dock box to side"
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="p-3.5 max-h-[70vh] overflow-y-auto">{children}</div>
    </div>
  );
}
