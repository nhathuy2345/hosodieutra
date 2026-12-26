'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FileSearch, Skull, UserX } from 'lucide-react';

export interface BoardNode {
  id: string;
  label: string;
  sublabel?: string;
  type?: 'victim' | 'suspect' | 'clue';
  image?: string;
}

export interface BoardConnection {
  from: string;
  to: string;
  label?: string | null;
  supportingClueId?: string;
}

interface RedStringBoardProps {
  nodes: BoardNode[];
  connections: BoardConnection[];
  selectedNodeId: string | null;
  onSelectNode: (id: string) => void;
}

const ROTATIONS = ['-rotate-2', 'rotate-1', 'rotate-2', '-rotate-1', 'rotate-1'];

const TYPE_META = {
  victim: {
    badge: 'NẠN NHÂN',
    badgeClass: 'bg-rose-600 text-white',
    icon: Skull,
  },
  suspect: {
    badge: 'NGHI PHẠM',
    badgeClass: 'bg-amber-600 text-white',
    icon: UserX,
  },
  clue: {
    badge: 'VẬT CHỨNG',
    badgeClass: 'bg-slate-800 text-amber-300',
    icon: FileSearch,
  },
};

export function RedStringBoard({
  nodes,
  connections,
  selectedNodeId,
  onSelectNode,
}: RedStringBoardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      setContainerWidth(entry.contentRect.width);
    });
    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  const columns =
    containerWidth > 0 && containerWidth < 480
      ? 1
      : containerWidth > 0 && containerWidth < 760
        ? 2
        : 4;
  const rows = Math.max(1, Math.ceil(nodes.length / columns));
  const boardHeight = Math.max(560, rows * 230 + 40);
  const positionedNodes = nodes.map((node, index) => ({
    ...node,
    x: (((index % columns) + 0.5) / columns) * 100,
    y: ((Math.floor(index / columns) + 0.5) / rows) * 100,
  }));
  const getNode = (id: string) => positionedNodes.find((n) => n.id === id);

  return (
    <div ref={containerRef} className="w-full overflow-hidden rounded-2xl">
      <div
        className="relative w-full overflow-hidden rounded-2xl border-[10px] border-[#2a1c12] bg-[#3a2517] shadow-[inset_0_0_90px_rgba(0,0,0,0.85),0_20px_50px_rgba(0,0,0,0.6)]"
        style={{
          height: `${boardHeight}px`,
          backgroundImage:
            "radial-gradient(circle at 50% 45%, rgba(255,214,153,0.14) 0%, rgba(18,11,7,0.82) 100%), url('/images/corkboard-bg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
      {/* Lớp SVG vẽ sợi chỉ đỏ cong + bóng đổ */}
      <svg
        className="pointer-events-none absolute inset-0 z-10 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {connections.map((conn, idx) => {
          const from = getNode(conn.from);
          const to = getNode(conn.to);
          if (!from || !to) return null;

          const midX = (from.x + to.x) / 2;
          const midY = (from.y + to.y) / 2 + 5;

          return (
            <g key={`${conn.from}-${conn.to}-${idx}`}>
              {/* Bóng đổ của dây */}
              <path
                d={`M ${from.x} ${from.y - 7} Q ${midX} ${midY - 5} ${to.x} ${to.y - 7}`}
                fill="none"
                stroke="rgba(0,0,0,0.55)"
                strokeWidth="0.7"
                transform="translate(0, 0.8)"
              />
              {/* Sợi dây đỏ chính */}
              <path
                d={`M ${from.x} ${from.y - 7} Q ${midX} ${midY - 5} ${to.x} ${to.y - 7}`}
                fill="none"
                stroke="#dc2626"
                strokeWidth="0.55"
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </svg>

      {/* Nhãn mẩu giấy note vàng dán giữa dây */}
      {connections.map((conn, idx) => {
        const from = getNode(conn.from);
        const to = getNode(conn.to);
        if (!from || !to || !conn.label) return null;

        const midX = (from.x + to.x) / 2;
        const midY = (from.y + to.y) / 2 - 4;
        const supportingClue = conn.supportingClueId
          ? getNode(conn.supportingClueId)
          : undefined;

        return (
          <div
            key={`label-${conn.from}-${conn.to}-${idx}`}
            style={{
              left: `${midX}%`,
              top: `${midY}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className="pointer-events-none absolute z-30 -rotate-2 rounded-sm border border-amber-400/70 bg-[#fef3c7] px-2.5 py-1 text-[11px] font-bold text-slate-900 shadow-lg"
          >
            {conn.label}
            {supportingClue && (
              <span className="mt-1 block border-t border-amber-900/20 pt-1 text-[9px] font-semibold">
                Vật chứng: {supportingClue.label}
              </span>
            )}
          </div>
        );
      })}

      {/* Các thẻ Polaroid ghim trên bảng */}
      {positionedNodes.map((node, idx) => {
        const isSelected = selectedNodeId === node.id;
        const meta = TYPE_META[node.type || 'clue'];
        const Icon = meta.icon;
        const rotation = ROTATIONS[idx % ROTATIONS.length];

        return (
          <button
            key={node.id}
            type="button"
            onClick={() => onSelectNode(node.id)}
            style={{
              left: `${node.x}%`,
              top: `${node.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`group absolute z-20 w-[min(11rem,calc(100%-1rem))] rounded-sm bg-[#f5f0e6] p-2 pb-3 text-left shadow-[0_12px_28px_rgba(0,0,0,0.65)] transition-all duration-200 ${rotation} hover:z-40 hover:scale-105 hover:rotate-0 ${
              isSelected
                ? 'z-40 scale-105 ring-4 ring-amber-400'
                : 'ring-1 ring-black/20'
            }`}
          >
            {/* Đinh ghim đỏ 3D */}
            <span className="absolute -top-2.5 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border border-rose-900 bg-gradient-to-br from-rose-400 via-red-600 to-red-900 shadow-[0_3px_6px_rgba(0,0,0,0.6)]" />

            {/* Khung ảnh Polaroid / fallback icon */}
            <div className="relative mb-2 h-20 w-full overflow-hidden rounded-[2px] border border-black/15 bg-slate-800">
              {node.image ? (
                <img
                  src={node.image}
                  alt={node.label}
                  className="h-full w-full object-cover sepia-[0.2] contrast-110"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 text-slate-400">
                  <Icon className="h-8 w-8 opacity-70" />
                </div>
              )}
              <span
                className={`absolute bottom-1 left-1 rounded-sm px-1.5 py-0.5 text-[9px] font-black tracking-wider shadow ${meta.badgeClass}`}
              >
                {meta.badge}
              </span>
            </div>

            {/* Tiêu đề & mô tả */}
            <div className="px-0.5">
              <div className="line-clamp-2 text-[11px] font-black uppercase leading-tight text-slate-900">
                {node.label}
              </div>
              {node.sublabel && (
                <div className="mt-0.5 text-[10px] font-medium text-slate-600">
                  {node.sublabel}
                </div>
              )}
            </div>
          </button>
        );
      })}
      </div>
    </div>
  );
}
