'use client';

import React, { useState } from 'react';

export type LightMode = 'NORMAL' | 'FLASHLIGHT' | 'UV';

interface FlashlightLayerProps {
  mode: LightMode;
  children: React.ReactNode;
  className?: string;
}

export function FlashlightLayer({
  mode,
  children,
  className = '',
}: FlashlightLayerProps) {
  const [pos, setPos] = useState({ x: 50, y: 50 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setPos({ x, y });
  };

  const getOverlayStyle = (): React.CSSProperties => {
    if (mode === 'FLASHLIGHT') {
      return {
        background: `radial-gradient(circle 160px at ${pos.x}% ${pos.y}%, rgba(255,244,214,0.08) 0%, rgba(2,6,23,0.92) 100%)`,
      };
    }
    if (mode === 'UV') {
      return {
        background: `radial-gradient(circle 145px at ${pos.x}% ${pos.y}%, rgba(168,85,247,0.28) 0%, rgba(15,10,35,0.93) 100%)`,
      };
    }
    return {};
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className={`relative overflow-hidden ${className}`}
    >
      {children}

      {mode !== 'NORMAL' && (
        <div
          className="pointer-events-none absolute inset-0 z-20 transition-[background] duration-75"
          style={getOverlayStyle()}
        />
      )}
    </div>
  );
}
