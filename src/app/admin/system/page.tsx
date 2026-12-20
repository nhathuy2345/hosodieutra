'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FolderPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { GlassCard } from '@/components/ui/GlassCard';

interface SystemEntry {
  id: string;
  module_key: string;
  title: string;
  subtitle: string;
  description: string;
  image_url: string;
  reward_coins: number;
  reward_stars: number;
  price_coins: number;
  is_active: boolean;
  sort_order: number;
  meta: Record<string, unknown>;
}

const DEFAULT_MODULES = [
  { key: 'MAIL', label: 'Hộp thư' },
  { key: 'ACHIEVEMENT', label: 'Thành tựu' },
  { key: 'SHOP', label: 'Cửa hàng' },
  { key: 'EVENT', label: 'Sự kiện' },
  { key: 'DAILY_QUEST', label: 'Nhiệm vụ ngày' },
  { key: 'GIFTCODE', label: 'Giftcode' },
  { key: 'NEWS', label: 'Tin tức / Thông báo' },
  { key: 'AVATAR', label: 'Avatar / Khung' },
  { key: 'FAQ', label: 'Hướng dẫn / FAQ' },
];

export default function AdminSystemDataPage() {
  const [entries, setEntries] = useState<SystemEntry[]>([]);
  const [activeModule, setActiveModule] = useState('MAIL');
  const [customModuleInput, setCustomModuleInput] = useState('');

  const [form, setForm] = useState({
    title: '',
    subtitle: '',
    description: '',
    image_url: '',
    reward_coins: 0,
    reward_stars: 0,
    price_coins: 0,
    sort_order: 0,
    meta_json: '{}',
  });

  const loadData = async () => {
    const { data } = await supabase
      .from('system_entries')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (data) setEntries(data as SystemEntry[]);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Gộp danh sách module mặc định + các module tự tạo có trong DB
  const dbModuleKeys = Array.from(new Set(entries.map((e) => e.module_key)));
  const allModules = [
    ...DEFAULT_MODULES,
    ...dbModuleKeys
      .filter((k) => !DEFAULT_MODULES.some((d) => d.key === k))
      .map((k) => ({ key: k, label: k })),
  ];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;

    let parsedMeta: Record<string, unknown> = {};
    try {
      parsedMeta = JSON.parse(form.meta_json || '{}');
    } catch {
      alert('Ô Dữ liệu mở rộng (JSON) bị sai cú pháp. Ví dụ đúng: {"code":"TET2027"}');
      return;
    }

    await supabase.from('system_entries').insert({
      id: `${activeModule.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`,
      module_key: activeModule,
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      description: form.description.trim(),
      image_url: form.image_url.trim(),
      reward_coins: Number(form.reward_coins) || 0,
      reward_stars: Number(form.reward_stars) || 0,
      price_coins: Number(form.price_coins) || 0,
      sort_order: Number(form.sort_order) || 0,
      is_active: true,
      meta: parsedMeta,
    });

    setForm({
      title: '',
      subtitle: '',
      description: '',
      image_url: '',
      reward_coins: 0,
      reward_stars: 0,
      price_coins: 0,
      sort_order: 0,
      meta_json: '{}',
    });
    loadData();
  };

  const toggleActive = async (item: SystemEntry) => {
    await supabase
      .from('system_entries')
      .update({ is_active: !item.is_active })
      .eq('id', item.id);
    loadData();
  };

  const removeItem = async (id: string) => {
    await supabase.from('system_entries').delete().eq('id', id);
    loadData();
  };

  const handleAddCustomModule = () => {
    const key = customModuleInput.trim().toUpperCase().replace(/\s+/g, '_');
    if (!key) return;
    setActiveModule(key);
    setCustomModuleInput('');
  };

  const filtered = entries.filter((e) => e.module_key === activeModule);

  return (
    <div className="min-h-screen bg-[#0b111a] p-6 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Admin CMS
            </Link>
            <h1 className="text-2xl font-black uppercase text-white">
              Quản lý toàn bộ dữ liệu ngoài màn chơi
            </h1>
            <p className="text-xs text-slate-400">
              1 bảng động duy nhất — quản lý không giới hạn các nút: Hộp thư, Thành tựu, Cửa hàng, Sự kiện, Nhiệm vụ, Giftcode...
            </p>
          </div>
        </div>

        {/* Thanh chọn Module + Tự tạo Module mới */}
        <GlassCard className="space-y-3 p-4">
          <div className="flex flex-wrap gap-2">
            {allModules.map((m) => {
              const count = entries.filter((e) => e.module_key === m.key).length;
              const active = activeModule === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setActiveModule(m.key)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {m.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 border-t border-slate-800 pt-3">
            <input
              placeholder="Tự tạo mục mới (VD: LEADERBOARD_SEASON, VIP, PATCH_NOTES)"
              value={customModuleInput}
              onChange={(e) => setCustomModuleInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleAddCustomModule}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-slate-700"
            >
              <FolderPlus className="h-3.5 w-3.5" /> Mở mục mới
            </button>
          </div>
        </GlassCard>

        {/* Form thêm dữ liệu cho mục đang chọn */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="text-sm font-black uppercase text-amber-300">
            Thêm dữ liệu vào mục: <span className="text-white">{activeModule}</span>
          </h2>

          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 text-xs md:grid-cols-6">
            <input
              required
              placeholder="Tiêu đề chính"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 md:col-span-2"
            />
            <input
              placeholder="Phụ đề / Nhãn ngắn"
              value={form.subtitle}
              onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 md:col-span-2"
            />
            <input
              placeholder="Link ảnh (https://...)"
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 md:col-span-2"
            />

            <textarea
              rows={2}
              placeholder="Mô tả chi tiết / nội dung..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 md:col-span-6"
            />

            <input
              type="number"
              placeholder="Thưởng Xu"
              value={form.reward_coins}
              onChange={(e) => setForm({ ...form, reward_coins: Number(e.target.value) })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            />
            <input
              type="number"
              placeholder="Thưởng Sao"
              value={form.reward_stars}
              onChange={(e) => setForm({ ...form, reward_stars: Number(e.target.value) })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            />
            <input
              type="number"
              placeholder="Giá bán (Xu)"
              value={form.price_coins}
              onChange={(e) => setForm({ ...form, price_coins: Number(e.target.value) })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            />
            <input
              placeholder='JSON phụ (VD: {"code":"TET2027"})'
              value={form.meta_json}
              onChange={(e) => setForm({ ...form, meta_json: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 md:col-span-2"
            />

            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-2 font-black uppercase text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" /> Thêm
            </button>
          </form>

          {/* Danh sách dữ liệu của mục đang chọn */}
          <div className="space-y-2 pt-2 text-xs">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{item.title}</span>
                    {!item.is_active && (
                      <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">
                        Đang ẩn
                      </span>
                    )}
                    {item.reward_coins > 0 && (
                      <span className="text-amber-300">+{item.reward_coins} Xu</span>
                    )}
                    {item.reward_stars > 0 && (
                      <span className="text-emerald-300">+{item.reward_stars} Sao</span>
                    )}
                    {item.price_coins > 0 && (
                      <span className="text-cyan-300">Giá: {item.price_coins} Xu</span>
                    )}
                  </div>
                  {item.description && (
                    <div className="truncate text-slate-400">{item.description}</div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleActive(item)}
                    className="rounded border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800"
                    title="Ẩn / Hiện"
                  >
                    {item.is_active ? (
                      <Eye className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="rounded border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/15"
                    title="Xóa"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="py-4 text-center text-slate-400">
                Chưa có dữ liệu nào trong mục {activeModule}.
              </div>
            )}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
