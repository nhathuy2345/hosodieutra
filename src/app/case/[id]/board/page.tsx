'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Network,
  RotateCcw,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { ClueLinkItem } from '@/lib/types';
import { findMatchingLink, getOrderedClues } from '@/lib/game-helpers';
import {
  BoardConnection,
  BoardNode,
  RedStringBoard,
} from '@/components/game/RedStringBoard';
import { GlassCard } from '@/components/ui/GlassCard';
import { loadProgress, saveProgress } from '@/lib/progress';

const FALLBACK_NODES: BoardNode[] = [
  {
    id: 'victim_le_minh',
    label: 'Nạn nhân: Lê Minh',
    sublabel: '42 tuổi • Quản lý kho',
    type: 'victim',
    image: '/images/suspects/le-minh.jpg',
  },
  {
    id: 'clue_watch',
    label: 'Đồng hồ bỏ túi vỡ',
    sublabel: 'Thời gian chết: 23:15',
    type: 'clue',
    image: '/images/clues/watch.jpg',
  },
  {
    id: 'suspect_tran_hung',
    label: 'Nghi phạm: Trần Hùng',
    sublabel: 'Kho trưởng • Nợ nần',
    type: 'suspect',
    image: '/images/suspects/tran-hung.jpg',
  },
  {
    id: 'clue_mud_print',
    label: 'Vết giày bùn',
    sublabel: 'Cỡ 42 tại hiện trường',
    type: 'clue',
    image: '/images/clues/mud-print.jpg',
  },
  {
    id: 'clue_shoes',
    label: 'Giày của Trần Hùng',
    sublabel: 'Có dính bùn bến cảng',
    type: 'clue',
    image: '/images/clues/shoes.jpg',
  },
];

const FALLBACK_VALID_LINKS: ClueLinkItem[] = [
  {
    id: 'link-1',
    case_id: 'VA-001',
    from_clue_id: 'clue_mud_print',
    to_clue_id: 'clue_shoes',
    link_label: 'Phát hiện mâu thuẫn!',
  },
  {
    id: 'link-2',
    case_id: 'VA-001',
    from_clue_id: 'clue_watch',
    to_clue_id: 'suspect_tran_hung',
    link_label: 'Trùng vân tay 98.6%',
  },
  {
    id: 'link-3',
    case_id: 'VA-001',
    from_clue_id: 'victim_le_minh',
    to_clue_id: 'clue_watch',
    link_label: 'Thời điểm giằng co',
  },
];

export default function EvidenceBoardPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const caseId = params?.id || 'VA-001';

  const [nodes, setNodes] = useState<BoardNode[]>([]);
  const [validLinks, setValidLinks] = useState<ClueLinkItem[]>([]);
  const [connections, setConnections] = useState<BoardConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingLink, setPendingLink] = useState<{
    from: string;
    to: string;
    expectedLabel: string;
    options: string[];
    supportingClueIds: string[];
  } | null>(null);
  const [selectedLinkLabel, setSelectedLinkLabel] = useState('');
  const [boardCompleted, setBoardCompleted] = useState(false);
  const [incorrectAttempts, setIncorrectAttempts] = useState(0);
  const [boardFilter, setBoardFilter] = useState<'all' | 'unlinked' | 'linked'>('all');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    async function initBoard() {
      setLoading(true);
      setLoadError('');

      const [
        { data: linkData, error: linkError },
        { data: clueData, error: clueError },
        { data: suspectData, error: suspectError },
        p,
      ] = await Promise.all([
          supabase.from('clue_links').select('*').eq('case_id', caseId),
          supabase.from('clues').select('*').eq('case_id', caseId),
          supabase.from('suspects').select('*').eq('case_id', caseId),
          loadProgress(caseId),
        ]);

      const queryError = linkError || clueError || suspectError;
      if (queryError) {
        setLoadError(`Không tải được dữ liệu bảng manh mối: ${queryError.message}`);
        setLoading(false);
        return;
      }

      const activeLinks =
        linkData && linkData.length > 0
          ? linkData
          : caseId === 'VA-001'
            ? FALLBACK_VALID_LINKS
            : [];
      setValidLinks(activeLinks);

      // Dựng danh sách node động từ suspects + clues của Supabase
      const builtNodes: BoardNode[] = [];
      (suspectData || []).forEach((s: any, idx: number) => {
        builtNodes.push({
          id: s.id,
          label: s.name || `Nghi phạm ${idx + 1}`,
          sublabel: s.role || s.motive || 'Nghi phạm',
          type: 'suspect',
          image: s.avatar_url || undefined,
        });
      });

      getOrderedClues(clueData || []).forEach((c: any, clueIndex: number) => {
        builtNodes.push({
          id: c.id,
          label: `#${clueIndex + 1} ${c.name || 'Chứng cứ'}`,
          sublabel: c.description?.slice(0, 32) || 'Vật chứng thu thập',
          type: 'clue',
          image: c.image_url || undefined,
        });
      });

      setNodes(
        builtNodes.length > 0
          ? builtNodes
          : caseId === 'VA-001'
            ? FALLBACK_NODES
            : []
      );

      if (p.board_links && p.board_links.length > 0) {
        const mapped = p.board_links.map((l) => {
          const match = findMatchingLink(l.from, l.to, activeLinks);
          return {
            from: l.from,
            to: l.to,
            label: l.label || match?.link_label,
            supportingClueId: l.supporting_clue_id,
          };
        });
        setConnections(mapped);
        if (mapped.length >= activeLinks.length) {
          setBoardCompleted(true);
        }
      }
      setLoading(false);
    }

    initBoard();
  }, [caseId]);

  const handleSelectNode = async (id: string) => {
    if (pendingLink) return;
    if (!selectedId) {
      setSelectedId(id);
      setFeedback(null);
      return;
    }

    if (selectedId === id) {
      setSelectedId(null);
      return;
    }

    const match = findMatchingLink(selectedId, id, validLinks);
    if (match) {
      const exists = connections.some(
        (c) =>
          (c.from === selectedId && c.to === id) ||
          (c.from === id && c.to === selectedId)
      );

      if (exists) {
        setFeedback({ type: 'success', text: 'Mối liên hệ này đã được xác nhận.' });
        setSelectedId(null);
        return;
      }

      const expectedLabel = match.link_label || 'Mối liên hệ được xác nhận';
      const distractors = validLinks
        .map((link) => link.link_label)
        .filter((label): label is string => Boolean(label) && label !== expectedLabel);
      const options = [...new Set([expectedLabel, ...distractors])];
      const fallbackOptions = ['Trùng hợp ngẫu nhiên', 'Không đủ dữ kiện để kết luận'];
      for (const option of fallbackOptions) {
        if (options.length >= 3) break;
        if (!options.includes(option)) options.push(option);
      }
      for (let i = options.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [options[i], options[j]] = [options[j], options[i]];
      }
      setPendingLink({
        from: selectedId,
        to: id,
        expectedLabel,
        options,
        supportingClueIds: [selectedId, id].filter((nodeId) =>
          nodes.some((node) => node.id === nodeId && node.type === 'clue')
        ),
      });
      setSelectedLinkLabel('');
      setFeedback(null);
    } else {
      setFeedback({
        type: 'error',
        text: 'Chưa tìm thấy mối liên hệ trực tiếp. So sánh lại dấu vết và lời khai.',
      });
    }

    setSelectedId(null);
  };

  const handleConfirmLink = async (selectedLabel: string) => {
    if (!pendingLink) return;
    if (selectedLabel !== pendingLink.expectedLabel) {
      setSelectedLinkLabel('');
      setIncorrectAttempts((attempts) => attempts + 1);
      setFeedback({
        type: 'error',
        text: 'Giả thuyết chưa được chứng cứ xác nhận. Hãy đối chiếu dữ kiện rồi thử cách giải thích khác.',
      });
      return;
    }
    setSelectedLinkLabel(selectedLabel);
  };

  const handleConfirmEvidence = async (supportingClueId: string) => {
    if (
      !pendingLink ||
      selectedLinkLabel !== pendingLink.expectedLabel ||
      !pendingLink.supportingClueIds.includes(supportingClueId)
    ) return;

    const updated: BoardConnection[] = [
      ...connections,
      {
        from: pendingLink.from,
        to: pendingLink.to,
        label: selectedLinkLabel,
        supportingClueId,
      },
    ];
    setConnections(updated);
    setPendingLink(null);
    setSelectedLinkLabel('');
    localStorage.setItem(`board_${caseId}`, JSON.stringify(updated));

    await saveProgress(caseId, {
      board_links: updated.map(({ from, to, label, supportingClueId }) => ({
        from,
        to,
        label: label || undefined,
        supporting_clue_id: supportingClueId,
      })),
    });

    if (updated.length >= validLinks.length) {
      setBoardCompleted(true);
      await saveProgress(caseId, { board_done: true } as any);
      setFeedback({
        type: 'success',
        text: 'Đã xác nhận toàn bộ mối liên hệ! Đang chuyển sang phòng Thẩm vấn...',
      });
      setTimeout(() => {
        router.push(`/case/${caseId}/interrogate`);
      }, 1500);
      return;
    }

    setFeedback({
      type: 'success',
      text: `Đã xác nhận: ${pendingLink.expectedLabel}`,
    });
  };

  const handleReset = async () => {
    setConnections([]);
    setSelectedId(null);
    setPendingLink(null);
    setSelectedLinkLabel('');
    setBoardCompleted(false);
    setIncorrectAttempts(0);
    setFeedback(null);
    localStorage.removeItem(`board_${caseId}`);

    await saveProgress(caseId, { board_links: [], board_done: false } as any);
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-400">
        Đang tải manh mối của vụ án {caseId}...
      </div>
    );
  }

  if (loadError) {
    return (
      <GlassCard className="border-rose-500/40 p-5 text-sm text-rose-300">
        <span role="alert">{loadError}</span>
      </GlassCard>
    );
  }

  const linkedNodeIds = new Set<string>();
  connections.forEach((c) => {
    linkedNodeIds.add(c.from);
    linkedNodeIds.add(c.to);
  });

  const filteredNodes = nodes.filter((node) => {
    if (boardFilter === 'linked') return linkedNodeIds.has(node.id);
    if (boardFilter === 'unlinked') return !linkedNodeIds.has(node.id);
    return true;
  });

  const activeNode =
    nodes.find((n) => n.id === selectedId) || nodes[0] || null;
  const activeNodeConnections = activeNode
    ? connections.filter(
        (c) => c.from === activeNode.id || c.to === activeNode.id
      )
    : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-black uppercase tracking-wide text-white sm:text-2xl">
            <Network className="h-6 w-6 text-amber-400" />
            <span>BẢNG MANH MỐI - VỤ ÁN {caseId}</span>
          </h1>
          <p className="text-xs text-slate-400">
            Đã xác nhận: {connections.length}/{validLinks.length} mối liên hệ · Giả thuyết sai: {incorrectAttempts}
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Xóa dây nối</span>
        </button>
      </div>

      {boardCompleted && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/60 bg-emerald-950/50 px-4 py-3 text-sm font-bold text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5" />
            <span>
              Đã xâu chuỗi toàn bộ manh mối! Đang chuyển sang phòng Thẩm vấn...
            </span>
          </div>
          <button
            type="button"
            onClick={() => router.push(`/case/${caseId}/interrogate`)}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
          >
            <span>Đi ngay</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Bố cục 3 cột giống thiết kế Bảng Manh Mối */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Cột trái: DANH MỤC CHỨNG CỨ */}
        <GlassCard className="flex flex-col gap-3 p-4 lg:col-span-3">
          <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
            DANH MỤC CHỨNG CỨ
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-950/80 p-1 text-[11px]">
            {(
              [
                { key: 'all', label: 'Tất cả' },
                { key: 'unlinked', label: 'Chưa nối' },
                { key: 'linked', label: 'Đã nối' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setBoardFilter(tab.key)}
                className={`rounded-md py-1.5 font-semibold transition ${
                  boardFilter === tab.key
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-2">
              <div className="text-slate-400">Vật chứng</div>
              <div className="font-bold text-slate-100">
                {nodes.filter((n) => n.type === 'clue').length}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-2">
              <div className="text-slate-400">Liên kết</div>
              <div className="font-bold text-amber-400">
                {connections.length}/{validLinks.length}
              </div>
            </div>
          </div>

          <div className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
            {filteredNodes.map((node) => {
              const isSelected = selectedId === node.id;
              const isLinked = linkedNodeIds.has(node.id);
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => handleSelectNode(node.id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate font-bold">{node.label}</div>
                    <div className="truncate text-[10px] text-slate-400">
                      {node.type === 'suspect'
                        ? 'Nghi phạm'
                        : node.type === 'victim'
                        ? 'Nạn nhân'
                        : 'Vật chứng'}
                    </div>
                  </div>
                  {isLinked && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>
        </GlassCard>

        {/* Cột giữa: BẢNG GHIM SỢI CHỈ ĐỎ */}
        <div className="lg:col-span-6">
          <RedStringBoard
            nodes={nodes}
            connections={connections}
            selectedNodeId={selectedId}
            onSelectNode={handleSelectNode}
          />
        </div>

        {/* Cột phải: CHI TIẾT MANH MỐI */}
        <GlassCard className="flex flex-col justify-between gap-4 p-4 lg:col-span-3">
          {activeNode ? (
            <div className="space-y-3">
              <div className="border-b border-slate-800 pb-2 text-xs font-black uppercase tracking-widest text-amber-400">
                CHI TIẾT MANH MỐI
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950">
                <img
                  src={activeNode.image || '/images/case-harbor.jpg'}
                  alt={activeNode.label}
                  className="h-36 w-full object-cover"
                />
              </div>

              <div>
                <h3 className="text-sm font-black uppercase text-white">
                  {activeNode.label}
                </h3>
                {activeNode.sublabel && (
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    • {activeNode.sublabel}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-2">
                <div className="text-[11px] font-bold uppercase text-slate-400">
                  Mối liên hệ đã xác nhận ({activeNodeConnections.length})
                </div>
                {activeNodeConnections.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Chưa có dây nối đỏ nào gắn với thẻ này.
                  </p>
                ) : (
                  <div className="space-y-1">
                    {activeNodeConnections.map((conn, idx) => {
                      const otherId =
                        conn.from === activeNode.id ? conn.to : conn.from;
                      const otherNode = nodes.find((n) => n.id === otherId);
                      return (
                        <div
                          key={`${conn.from}-${conn.to}-${idx}`}
                          className="rounded-lg border border-rose-500/30 bg-rose-950/20 px-2.5 py-1.5 text-[11px] text-rose-200"
                        >
                          ↔ {otherNode?.label || otherId}: {conn.label}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400">
              Chọn một thẻ trên bảng để xem chi tiết.
            </div>
          )}

          <div className="space-y-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => {
                if (activeNode) setSelectedId(activeNode.id);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:brightness-110"
            >
              <Network className="h-4 w-4" />
              <span>KẾT NỐI MANH MỐI</span>
            </button>
            <button
              type="button"
              onClick={() => router.push(`/case/${caseId}/lab`)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300"
            >
              <span>PHÂN TÍCH CHỨNG CỨ</span>
            </button>
          </div>
        </GlassCard>
      </div>

      {pendingLink && (
        <GlassCard className="space-y-3 border-amber-500/50 p-3 sm:p-4">
          <div className="text-xs font-black uppercase tracking-wider text-amber-300">
            Chọn lời giải thích cho dây nối đỏ
          </div>
          <p className="text-sm text-slate-200">
            {nodes.find((node) => node.id === pendingLink.from)?.label} ↔{' '}
            {nodes.find((node) => node.id === pendingLink.to)?.label}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {pendingLink.options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => handleConfirmLink(option)}
                className={`rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition ${
                  selectedLinkLabel === option
                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                    : 'border-slate-700 bg-slate-950/80 text-slate-200 hover:border-amber-400 hover:bg-amber-500/10'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          {selectedLinkLabel === pendingLink.expectedLabel && (
            <div className="space-y-2 border-t border-slate-700 pt-3">
              <div className="text-xs font-bold text-slate-200">
                Vật chứng nào trực tiếp hỗ trợ mối liên hệ này?
              </div>
              <div className="flex flex-wrap gap-2">
                {pendingLink.supportingClueIds.map((clueId) => (
                  <button
                    key={clueId}
                    type="button"
                    onClick={() => handleConfirmEvidence(clueId)}
                    className="min-h-11 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 py-2 text-left text-xs font-semibold text-cyan-100 transition hover:border-cyan-300"
                  >
                    {nodes.find((node) => node.id === clueId)?.label || clueId}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setPendingLink(null);
              setSelectedLinkLabel('');
            }}
            className="text-xs font-semibold text-slate-400 underline underline-offset-2 hover:text-white"
          >
            Hủy suy luận
          </button>
        </GlassCard>
      )}

      {feedback && (
        <GlassCard
          className={`flex items-center gap-3 p-4 text-sm font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 text-emerald-300'
              : 'border-rose-500/40 text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </GlassCard>
      )}
    </div>
  );
}
