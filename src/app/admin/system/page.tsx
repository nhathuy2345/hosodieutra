'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  FolderPlus,
  Music2,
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

const MODULE_STATE_KEY = '__ADMIN_MODULE_STATE__';
const MODULE_STATE_ID_PREFIX = '__admin_module_state__';
const MODULE_STATE_TYPE = 'module_visibility';

function isModuleStateEntry(entry: SystemEntry) {
  return (
    entry.module_key === MODULE_STATE_KEY &&
    entry.meta?.record_type === MODULE_STATE_TYPE
  );
}

function getModuleStateKey(entry: SystemEntry) {
  const key = entry.meta?.module_key;
  return isModuleStateEntry(entry) && typeof key === 'string' ? key : null;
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
  { key: 'AUDIO', label: 'Âm thanh' },
];

const MODULE_GROUPS = [
  { label: 'Nội dung & hỗ trợ', keys: ['MAIL', 'NEWS', 'FAQ'] },
  { label: 'Nhiệm vụ & phần thưởng', keys: ['ACHIEVEMENT', 'DAILY_QUEST', 'GIFTCODE'] },
  { label: 'Cửa hàng & sự kiện', keys: ['SHOP', 'EVENT', 'AVATAR'] },
  { label: 'Cài đặt & tùy chỉnh', keys: ['AUDIO'] },
];

interface ModuleFormConfig {
  description: string;
  titleLabel: string;
  subtitleLabel: string;
  descriptionLabel: string;
  showImage: boolean;
  showRewards: boolean;
  showPrice: boolean;
  metaLabel: string;
  metaPlaceholder: string;
}

const MODULE_FORM_CONFIG: Record<string, ModuleFormConfig> = {
  MAIL: {
    description: 'Soạn thư hiển thị trong hộp thư của người chơi.',
    titleLabel: 'Tiêu đề thư',
    subtitleLabel: 'Người gửi / nhãn thư',
    descriptionLabel: 'Nội dung thư',
    showImage: true,
    showRewards: true,
    showPrice: false,
    metaLabel: 'Thông tin đính kèm',
    metaPlaceholder: '{"attachment":"..."}',
  },
  ACHIEVEMENT: {
    description: 'Tạo thành tựu và phần thưởng người chơi nhận được.',
    titleLabel: 'Tên thành tựu',
    subtitleLabel: 'Mô tả ngắn',
    descriptionLabel: 'Điều kiện / mô tả chi tiết',
    showImage: true,
    showRewards: true,
    showPrice: false,
    metaLabel: 'Điều kiện mở khóa',
    metaPlaceholder: '{"target":10}',
  },
  SHOP: {
    description: 'Tạo vật phẩm và đặt giá bán bằng Xu.',
    titleLabel: 'Tên vật phẩm',
    subtitleLabel: 'Loại / nhãn vật phẩm',
    descriptionLabel: 'Mô tả vật phẩm',
    showImage: true,
    showRewards: false,
    showPrice: true,
    metaLabel: 'Thuộc tính vật phẩm',
    metaPlaceholder: '{"item_type":"..."}',
  },
  EVENT: {
    description: 'Đăng sự kiện và thông tin thời gian trong phần nâng cao.',
    titleLabel: 'Tên sự kiện',
    subtitleLabel: 'Thời gian / nhãn ngắn',
    descriptionLabel: 'Nội dung sự kiện',
    showImage: true,
    showRewards: true,
    showPrice: false,
    metaLabel: 'Lịch và thiết lập sự kiện',
    metaPlaceholder: '{"starts_at":"...","ends_at":"..."}',
  },
  DAILY_QUEST: {
    description: 'Tạo nhiệm vụ ngày và phần thưởng hoàn thành.',
    titleLabel: 'Tên nhiệm vụ',
    subtitleLabel: 'Mô tả ngắn',
    descriptionLabel: 'Yêu cầu hoàn thành',
    showImage: false,
    showRewards: true,
    showPrice: false,
    metaLabel: 'Mục tiêu nhiệm vụ',
    metaPlaceholder: '{"target":3}',
  },
  GIFTCODE: {
    description: 'Tạo mã quà tặng và giá trị người chơi nhận được.',
    titleLabel: 'Tên chương trình',
    subtitleLabel: 'Mã giftcode',
    descriptionLabel: 'Nội dung / hướng dẫn đổi mã',
    showImage: false,
    showRewards: true,
    showPrice: false,
    metaLabel: 'Giới hạn và thời hạn mã',
    metaPlaceholder: '{"max_uses":100,"expires_at":"..."}',
  },
  NEWS: {
    description: 'Đăng tin tức hoặc thông báo cho người chơi.',
    titleLabel: 'Tiêu đề tin',
    subtitleLabel: 'Nhãn / ngày đăng',
    descriptionLabel: 'Nội dung thông báo',
    showImage: true,
    showRewards: false,
    showPrice: false,
    metaLabel: 'Thông tin hiển thị thêm',
    metaPlaceholder: '{"pinned":true}',
  },
  AVATAR: {
    description: 'Thêm avatar hoặc khung ảnh đại diện, có thể đặt giá bán.',
    titleLabel: 'Tên avatar / khung',
    subtitleLabel: 'Loại vật phẩm',
    descriptionLabel: 'Mô tả',
    showImage: true,
    showRewards: false,
    showPrice: true,
    metaLabel: 'Thiết lập avatar / khung',
    metaPlaceholder: '{"item_type":"avatar"}',
  },
  FAQ: {
    description: 'Thêm câu hỏi thường gặp và câu trả lời tương ứng.',
    titleLabel: 'Câu hỏi',
    subtitleLabel: 'Chủ đề',
    descriptionLabel: 'Câu trả lời',
    showImage: false,
    showRewards: false,
    showPrice: false,
    metaLabel: 'Thông tin hiển thị thêm',
    metaPlaceholder: '{}',
  },
};

export default function AdminSystemDataPage() {
  const [entries, setEntries] = useState<SystemEntry[]>([]);
  const [activeModule, setActiveModule] = useState('MAIL');
  const [customModuleInput, setCustomModuleInput] = useState('');
  const [moduleError, setModuleError] = useState('');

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

  const moduleStateEntries = entries.filter(isModuleStateEntry);
  const dataEntries = entries.filter((entry) => !isModuleStateEntry(entry));
  const hiddenModuleKeys = new Set(
    moduleStateEntries
      .filter((entry) => entry.meta.hidden === true)
      .map(getModuleStateKey)
      .filter((key): key is string => key !== null)
  );

  // Gộp danh sách chức năng mặc định + các chức năng tự tạo có trong DB
  const dbModuleKeys = Array.from(
    new Set([...dataEntries.map((entry) => entry.module_key), ...hiddenModuleKeys])
  );
  const allModules = [
    ...DEFAULT_MODULES,
    ...dbModuleKeys
      .filter((k) => !DEFAULT_MODULES.some((d) => d.key === k))
      .map((k) => ({ key: k, label: k })),
  ];
  const visibleModules = allModules.filter(
    (module) => !hiddenModuleKeys.has(module.key)
  );
  const hiddenModules = allModules.filter((module) =>
    hiddenModuleKeys.has(module.key)
  );
  const customModules = allModules.filter(
    (module) =>
      !DEFAULT_MODULES.some((defaultModule) => defaultModule.key === module.key)
  );
  const groupedModules = [
    ...MODULE_GROUPS.map((group) => ({
      label: group.label,
      modules: allModules.filter((module) => group.keys.includes(module.key)),
    })).filter((group) => group.modules.length > 0),
    ...(customModules.length > 0
      ? [{ label: 'Chức năng tự tạo', modules: customModules }]
      : []),
  ];
  const visibleGroupedModules = groupedModules
    .map((group) => ({
      ...group,
      modules: group.modules.filter(
        (module) => !hiddenModuleKeys.has(module.key)
      ),
    }))
    .filter((group) => group.modules.length > 0);
  const activeModuleConfig = MODULE_FORM_CONFIG[activeModule] || {
    description: 'Dữ liệu của chức năng tự tạo.',
    titleLabel: 'Tên / tiêu đề',
    subtitleLabel: 'Nhãn ngắn',
    descriptionLabel: 'Nội dung chi tiết',
    showImage: true,
    showRewards: true,
    showPrice: true,
    metaLabel: 'Dữ liệu mở rộng',
    metaPlaceholder: '{"key":"value"}',
  };

  useEffect(() => {
    if (activeModule && hiddenModuleKeys.has(activeModule)) {
      setActiveModule(visibleModules[0]?.key || '');
    }
  }, [activeModule, entries]);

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
      image_url: activeModuleConfig.showImage ? form.image_url.trim() : '',
      reward_coins: activeModuleConfig.showRewards
        ? Number(form.reward_coins) || 0
        : 0,
      reward_stars: activeModuleConfig.showRewards
        ? Number(form.reward_stars) || 0
        : 0,
      price_coins: activeModuleConfig.showPrice
        ? Number(form.price_coins) || 0
        : 0,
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
    if (key === MODULE_STATE_KEY) {
      setModuleError('Tên chức năng này được dành riêng cho hệ thống.');
      return;
    }
    if (hiddenModuleKeys.has(key)) {
      setModuleError('Chức năng này đang bị ẩn. Hãy khôi phục trước khi mở lại.');
      return;
    }
    setModuleError('');
    setActiveModule(key);
    setCustomModuleInput('');
  };

  const setModuleVisibility = async (moduleKey: string, hidden: boolean) => {
    setModuleError('');
    const marker = moduleStateEntries.find(
      (entry) => getModuleStateKey(entry) === moduleKey
    );
    const stateData = {
      record_type: MODULE_STATE_TYPE,
      module_key: moduleKey,
      hidden,
    };
    const { error } = marker
      ? await supabase
          .from('system_entries')
          .update({ meta: stateData })
          .eq('id', marker.id)
      : await supabase.from('system_entries').insert({
          id: `${MODULE_STATE_ID_PREFIX}_${moduleKey}`,
          module_key: MODULE_STATE_KEY,
          title: moduleKey,
          subtitle: '',
          description: '',
          image_url: '',
          reward_coins: 0,
          reward_stars: 0,
          price_coins: 0,
          is_active: false,
          sort_order: 0,
          meta: stateData,
        });

    if (error) {
      setModuleError(
        `Không thể ${hidden ? 'ẩn' : 'khôi phục'} chức năng: ${error.message}`
      );
      return;
    }

    if (hidden && activeModule === moduleKey) {
      setActiveModule(
        visibleModules.find((module) => module.key !== moduleKey)?.key || ''
      );
    } else if (!hidden) {
      setActiveModule(moduleKey);
    }
    await loadData();
  };

  const hideModule = async (moduleKey: string) => {
    const confirmed = window.confirm(
      `Ẩn chức năng ${moduleKey} khỏi danh sách? Dữ liệu trong Supabase sẽ được giữ nguyên và có thể khôi phục.`
    );
    if (confirmed) await setModuleVisibility(moduleKey, true);
  };

  const filtered = dataEntries.filter((e) => e.module_key === activeModule);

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
              Quản lý dữ liệu theo chức năng
            </h1>
            <p className="text-xs text-slate-400">
              Chọn đúng nhóm để xem trường dữ liệu phù hợp. Mỗi nhóm chỉ hiển thị thông tin cần cho chức năng đó.
            </p>
          </div>
        </div>

        {/* Chia chức năng theo nhóm thay vì gom chung một hàng */}
        <GlassCard className="space-y-3 p-4">
          <div className="space-y-4">
            {visibleGroupedModules.map((group) => (
              <section key={group.label} className="space-y-2">
                <h2 className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                  {group.label}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {group.modules.map((module) => {
                    const count = dataEntries.filter(
                      (entry) => entry.module_key === module.key
                    ).length;
                    const active = activeModule === module.key;
                    return (
                      <button
                        key={module.key}
                        type="button"
                        onClick={() => {
                          setModuleError('');
                          setActiveModule(module.key);
                        }}
                        aria-pressed={active}
                        className={`min-h-10 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {module.label} ({count})
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {hiddenModules.length > 0 && (
            <details className="border-t border-slate-800 pt-3">
              <summary className="cursor-pointer text-xs font-bold text-slate-400">
                Chức năng đã xóa khỏi danh sách ({hiddenModules.length}) · dữ liệu vẫn được giữ
              </summary>
              <div className="mt-3 flex flex-wrap gap-2">
                {hiddenModules.map((module) => (
                  <div
                    key={module.key}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5"
                  >
                    <span className="text-xs text-slate-300">
                      {module.label} ({dataEntries.filter((entry) => entry.module_key === module.key).length})
                    </span>
                    <button
                      type="button"
                      onClick={() => void setModuleVisibility(module.key, false)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md px-2 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/10"
                    >
                      <Eye className="h-3.5 w-3.5" /> Khôi phục
                    </button>
                  </div>
                ))}
              </div>
            </details>
          )}

          <details className="border-t border-slate-800 pt-3">
            <summary className="cursor-pointer text-xs font-bold text-amber-300">
              Tạo nhóm chức năng riêng
            </summary>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <label className="sr-only" htmlFor="new-system-module">
                Tên nhóm chức năng mới
              </label>
              <input
                id="new-system-module"
                placeholder="Tên nhóm (VD: LEADERBOARD_SEASON)"
                value={customModuleInput}
                onChange={(e) => setCustomModuleInput(e.target.value)}
                className="min-h-11 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleAddCustomModule}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-slate-700"
              >
                <FolderPlus className="h-3.5 w-3.5" /> Mở nhóm mới
              </button>
            </div>
          </details>
        </GlassCard>

        {moduleError && (
          <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-200">
            {moduleError}
          </p>
        )}

        {!activeModule ? (
          <GlassCard className="p-5 text-sm text-slate-300">
            Tất cả chức năng đang được ẩn. Khôi phục một chức năng ở danh sách phía trên để tiếp tục.
          </GlassCard>
        ) : activeModule === 'AUDIO' ? (
          <GlassCard className="space-y-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
              <Music2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <h2 className="text-sm font-black uppercase text-white">
                  Cài đặt nhạc nền và hiệu ứng
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Âm thanh có trang quản lý riêng để chỉnh nguồn nhạc, âm lượng và trạng thái phát.
                </p>
                <Link
                  href="/admin/music"
                  className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-amber-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
                >
                  Mở quản lý âm thanh <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              </div>
              <button
                type="button"
                onClick={() => void hideModule(activeModule)}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/10"
              >
                <Trash2 className="h-4 w-4" /> Xóa chức năng
              </button>
            </div>
          </GlassCard>
        ) : (
        <GlassCard className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-black uppercase text-amber-300">
                {allModules.find((module) => module.key === activeModule)?.label || activeModule}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {activeModuleConfig.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void hideModule(activeModule)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/10"
            >
              <Trash2 className="h-4 w-4" /> Xóa chức năng
            </button>
          </div>

          <form onSubmit={handleCreate} className="space-y-3 text-xs">
            <section className="space-y-3 rounded-xl border border-slate-700/80 bg-slate-950/40 p-4">
              <div>
                <h3 className="font-black uppercase tracking-wide text-slate-200">
                  Nội dung chính
                </h3>
                <p className="mt-1 text-[11px] text-slate-500">
                  Thông tin người chơi sẽ đọc trong chức năng này.
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="space-y-1.5 font-semibold text-slate-300">
                  {activeModuleConfig.titleLabel}
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1.5 font-semibold text-slate-300">
                  {activeModuleConfig.subtitleLabel}
                  <input
                    value={form.subtitle}
                    onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                    className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1.5 font-semibold text-slate-300 md:col-span-2">
                  {activeModuleConfig.descriptionLabel}
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                  />
                </label>
                {activeModuleConfig.showImage && (
                  <label className="space-y-1.5 font-semibold text-slate-300 md:col-span-2">
                    Link ảnh minh họa
                    <input
                      type="url"
                      placeholder="https://..."
                      value={form.image_url}
                      onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                      className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </label>
                )}
              </div>
            </section>

            {(activeModuleConfig.showRewards || activeModuleConfig.showPrice) && (
              <section className="space-y-3 rounded-xl border border-slate-700/80 bg-slate-950/40 p-4">
                <div>
                  <h3 className="font-black uppercase tracking-wide text-slate-200">
                    {activeModuleConfig.showPrice ? 'Giá và phần thưởng' : 'Phần thưởng'}
                  </h3>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {activeModuleConfig.showPrice
                      ? 'Nhập giá bán hoặc phần thưởng áp dụng cho mục này.'
                      : 'Nhập số lượng người chơi nhận được; để 0 nếu không có.'}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {activeModuleConfig.showRewards && (
                    <>
                      <label className="space-y-1.5 font-semibold text-slate-300">
                        Thưởng Xu
                        <input
                          type="number"
                          min="0"
                          value={form.reward_coins}
                          onChange={(e) => setForm({ ...form, reward_coins: Number(e.target.value) })}
                          className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                        />
                      </label>
                      <label className="space-y-1.5 font-semibold text-slate-300">
                        Thưởng Sao
                        <input
                          type="number"
                          min="0"
                          value={form.reward_stars}
                          onChange={(e) => setForm({ ...form, reward_stars: Number(e.target.value) })}
                          className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                        />
                      </label>
                    </>
                  )}
                  {activeModuleConfig.showPrice && (
                    <label className="space-y-1.5 font-semibold text-slate-300">
                      Giá bán (Xu)
                      <input
                        type="number"
                        min="0"
                        value={form.price_coins}
                        onChange={(e) => setForm({ ...form, price_coins: Number(e.target.value) })}
                        className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                      />
                    </label>
                  )}
                </div>
              </section>
            )}

            <details className="rounded-xl border border-slate-700/80 bg-slate-950/40 p-4">
              <summary className="cursor-pointer font-black uppercase tracking-wide text-slate-300">
                Thiết lập nâng cao
              </summary>
              <label className="mt-3 block space-y-1.5 font-semibold text-slate-300">
                {activeModuleConfig.metaLabel} (JSON)
                <input
                  placeholder={activeModuleConfig.metaPlaceholder}
                  value={form.meta_json}
                  onChange={(e) => setForm({ ...form, meta_json: e.target.value })}
                  className="min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
                />
                <span className="block font-normal text-slate-500">
                  Để <code>{'{}'}</code> nếu không cần cài đặt thêm. Nội dung phải đúng định dạng JSON.
                </span>
              </label>
            </details>

            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-2 font-black uppercase text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" /> Thêm vào {activeModule}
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
                Chưa có dữ liệu nào trong mục này.
              </div>
            )}
          </div>
        </GlassCard>
        )}
      </div>
    </div>
  );
}
