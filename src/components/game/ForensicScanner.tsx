'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Dna,
  Fingerprint,
  FlaskConical,
  ScanLine,
} from 'lucide-react';

interface ForensicScannerProps {
  mode?: 'fingerprint' | 'dna' | 'chemical';
  sampleName: string;
  targetName: string;
  matchPercent: number;
  alreadyDone?: boolean;
  onComplete: () => void;
}

export function ForensicScanner({
  mode = 'fingerprint',
  sampleName,
  targetName,
  matchPercent,
  alreadyDone = false,
  onComplete,
}: ForensicScannerProps) {
  const [scanning, setScanning] = useState(false);
  const [done, setDone] = useState(alreadyDone);

  const ScanIcon =
    mode === 'dna'
      ? Dna
      : mode === 'chemical'
        ? FlaskConical
        : Fingerprint;

  const scanningText =
    mode === 'dna'
      ? 'Đang giải trình tự chuỗi ADN...'
      : mode === 'chemical'
        ? 'Đang phân tích thành phần hóa học...'
        : 'Đang quét các điểm đặc trưng vân tay...';

  const handleScan = () => {
    if (scanning || done) return;
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      setDone(true);
      onComplete();
    }, 2000);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Mẫu thu thập từ hiện trường */}
        <div className="relative overflow-hidden rounded-xl border border-slate-600/60 bg-slate-950/80 p-6 text-center">
          <div className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-400">
            Mẫu thu thập: {sampleName}
          </div>
          <div className="relative mx-auto flex h-48 w-40 items-center justify-center rounded-lg border border-cyan-500/30 bg-slate-900">
            <ScanIcon className="h-32 w-32 text-cyan-400/80" />
            {scanning && (
              <div className="absolute inset-x-0 top-0 h-1 animate-bounce bg-cyan-400 shadow-[0_0_16px_#22d3ee]" />
            )}
          </div>
        </div>

        {/* Hồ sơ đối chiếu */}
        <div className="relative overflow-hidden rounded-xl border border-slate-600/60 bg-slate-950/80 p-6 text-center">
          <div className="mb-3 text-xs font-bold uppercase tracking-widest text-slate-400">
            Hồ sơ đối chiếu: {targetName}
          </div>
          <div className="relative mx-auto flex h-48 w-40 items-center justify-center rounded-lg border border-emerald-500/30 bg-slate-900">
            <ScanIcon
              className={`h-32 w-32 transition ${
                done ? 'text-emerald-400' : 'text-slate-600'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Kết quả & nút quét */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-slate-600/50 bg-slate-900/80 p-4 md:flex-row">
        {done ? (
          <div className="flex items-center gap-3 text-emerald-400">
            <CheckCircle2 className="h-6 w-6" />
            <div>
              <div className="text-sm font-black uppercase">
                Độ trùng khớp: {matchPercent}% — TRÙNG KHỚP HOÀN TOÀN
              </div>
              <div className="text-xs text-slate-300">
                Kết quả đã khớp với đối tượng {targetName}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <ScanLine className="h-5 w-5 text-cyan-400" />
            <span>
              {scanning ? scanningText : 'Sẵn sàng đối chiếu mẫu vật chứng'}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={handleScan}
          disabled={scanning || done}
          className="rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 px-6 py-2.5 text-xs font-black uppercase tracking-wider text-slate-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {done ? 'ĐÃ LƯU HỒ SƠ' : scanning ? 'ĐANG QUÉT...' : 'BẮT ĐẦU PHÂN TÍCH'}
        </button>
      </div>
    </div>
  );
}
