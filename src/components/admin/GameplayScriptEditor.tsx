'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Save } from 'lucide-react';
import { GlassCard } from '@/components/ui/GlassCard';

interface GameplayScriptRecord {
  public_script: unknown;
  solution: unknown;
}

export function GameplayScriptEditor({ caseId }: { caseId: string }) {
  const [publicScriptJson, setPublicScriptJson] = useState('');
  const [solutionJson, setSolutionJson] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/gameplay-script?caseId=${encodeURIComponent(caseId)}`, {
      cache: 'no-store',
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error || 'Không thể tải kịch bản vụ án.');
        }
        return result as GameplayScriptRecord;
      })
      .then((result) => {
        if (!active) return;
        setPublicScriptJson(JSON.stringify(result.public_script, null, 2));
        setSolutionJson(JSON.stringify(result.solution, null, 2));
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Không thể tải kịch bản vụ án.'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [caseId]);

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSaved(false);

    let publicScript: unknown;
    let solution: unknown;
    try {
      publicScript = JSON.parse(publicScriptJson);
      solution = JSON.parse(solutionJson);
    } catch {
      setError('JSON không hợp lệ. Hãy kiểm tra dấu ngoặc và dấu phẩy.');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/admin/gameplay-script', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseId, publicScript, solution }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Không thể lưu kịch bản vụ án.');
      }
      setSaved(true);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Không thể lưu kịch bản vụ án.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0b111a] p-4 text-slate-100 md:p-8">
      <div className="mx-auto max-w-6xl space-y-5">
        <header>
          <Link
            href={`/admin/cases/${caseId}`}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Quay lại hồ sơ {caseId}
          </Link>
          <h1 className="text-2xl font-black text-white">
            Chỉnh sửa thẩm vấn & kết luận
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Soạn các nhánh lời khai và đáp án cho từng vụ án. Kịch bản công khai
            không chứa đáp án; phần đáp án chỉ được đọc trên server khi chấm kết luận.
          </p>
        </header>

        <GlassCard className="p-5">
          {loading ? (
            <p className="text-sm text-slate-400">Đang tải kịch bản từ Supabase...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <label className="block space-y-2">
                <span className="text-sm font-bold text-amber-200">
                  Kịch bản công khai (JSON)
                </span>
                <span className="block text-xs text-slate-400">
                  Gồm intro, interrogations[] với suspect_id, intro và questions[].
                  Mỗi câu hỏi có id, prompt, response, required_clue_ids và
                  unlocks_after để tạo nhánh.
                </span>
                <textarea
                  value={publicScriptJson}
                  onChange={(event) => {
                    setPublicScriptJson(event.target.value);
                    setSaved(false);
                  }}
                  rows={24}
                  spellCheck={false}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 focus:border-amber-400 focus:outline-none"
                />
              </label>

              <label className="block space-y-2">
                <span className="text-sm font-bold text-rose-200">
                  Đáp án và các kết thúc (JSON riêng tư)
                </span>
                <span className="block text-xs text-slate-400">
                  culprit_suspect_id, key_clue_ids, required_links,
                  required_interrogation_ids và endings: wrong, incomplete, proven.
                </span>
                <textarea
                  value={solutionJson}
                  onChange={(event) => {
                    setSolutionJson(event.target.value);
                    setSaved(false);
                  }}
                  rows={22}
                  spellCheck={false}
                  className="w-full rounded-lg border border-rose-900/70 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-slate-100 focus:border-rose-400 focus:outline-none"
                />
              </label>

              {error && (
                <p role="alert" className="text-sm text-rose-300">
                  {error}
                </p>
              )}
              {saved && (
                <p role="status" className="text-sm text-emerald-300">
                  Đã lưu kịch bản vào Supabase.
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Đang lưu...' : 'Lưu kịch bản'}
              </button>
            </form>
          )}
        </GlassCard>
      </div>
    </main>
  );
}
