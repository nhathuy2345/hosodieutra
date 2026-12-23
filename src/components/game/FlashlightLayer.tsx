'use client';

import React, { useState } from 'react';

export type LightMode = 'NORMAL' | 'FLASHLIGHT' | 'UV';

export interface LightPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FlashlightLayerProps {
  mode: LightMode;
  children: React.ReactNode;
  className?: string;
  onLightPositionChange?: (position: LightPosition) => void;
}

export function FlashlightLayer({
  mode,
  children,
  className = '',
  onLightPositionChange,
}: FlashlightLayerProps) {
  const [pos, setPos] = useState({ x: 50, y: 50 });

  const updateLightPosition = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const position = {
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
    };
    setPos(position);
    onLightPositionChange?.({
      ...position,
      width: rect.width,
      height: rect.height,
    });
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
      onPointerMove={updateLightPosition}
      onPointerDown={updateLightPosition}
      className={`relative overflow-hidden ${mode === 'NORMAL' ? 'touch-pan-y' : 'touch-none'} ${className}`}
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
