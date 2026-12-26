'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Crosshair,
  Loader2,
  MapPin,
  Network,
  Pencil,
  Plus,
  Search,
  Save,
  Sparkles,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getForensicMethodLabel } from '@/lib/types';
import { ClueItem, ClueLinkItem, LocationItem } from '@/lib/types';
import { getOrderedClues } from '@/lib/game-helpers';
import { loadCaseArchiveData } from '@/lib/case-archive';
import { GlassCard } from '@/components/ui/GlassCard';
import { SurveillanceConfigEditor } from '@/components/admin/SurveillanceConfigEditor';
import {
  parseSurveillanceConfig,
  SurveillanceConfig,
} from '@/lib/surveillance';

interface TimelineEventRow {
  id: string;
  time_label: string;
  title: string;
  correct_order: number;
}

interface SuspectRow {
  id: string;
  name: string;
  role?: string | null;
  motive?: string | null;
  alibi?: string | null;
  avatar_url?: string | null;
  archive_conclusion?: string | null;
  is_culprit?: boolean;
}

interface ArchiveDraftResponse {
  archive_victim_name: string | null;
  archive_victim_description: string | null;
  archive_mystery: string | null;
  archive_solution: string | null;
  suspects: {
    id: string;
    archive_conclusion: string | null;
    is_culprit: boolean;
  }[];
}

function isArchiveDraftResponse(value: unknown): value is ArchiveDraftResponse {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const draft = value as Record<string, unknown>;
  const isOptionalText = (field: unknown) => field === null || typeof field === 'string';

  return (
    isOptionalText(draft.archive_victim_name) &&
    isOptionalText(draft.archive_victim_description) &&
    isOptionalText(draft.archive_mystery) &&
    isOptionalText(draft.archive_solution) &&
    Array.isArray(draft.suspects) &&
    draft.suspects.every(
      (suspect) =>
        Boolean(suspect) &&
        typeof suspect === 'object' &&
        !Array.isArray(suspect) &&
        typeof suspect.id === 'string' &&
        isOptionalText(suspect.archive_conclusion) &&
        typeof suspect.is_culprit === 'boolean',
    )
  );
}

export default function AdminCaseDetailPage() {
  const params = useParams<{ id: string }>();
  const caseId = params?.id || 'VA-001';

  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [clues, setClues] = useState<ClueItem[]>([]);
  const [suspects, setSuspects] = useState<SuspectRow[]>([]);
  const [links, setLinks] = useState<ClueLinkItem[]>([]);
  const [timelineEvents, setTimelineEvents] = useState<TimelineEventRow[]>([]);
  const [timelineLoadError, setTimelineLoadError] = useState('');
  const [briefingSummary, setBriefingSummary] = useState('');
  const [briefingGuide, setBriefingGuide] = useState('');
  const [surveillanceConfig, setSurveillanceConfig] =
    useState<SurveillanceConfig | null>(null);
  const [archiveSubtitle, setArchiveSubtitle] = useState('');
  const [archiveCoverImage, setArchiveCoverImage] = useState('');
  const [archiveVictimName, setArchiveVictimName] = useState('');
  const [archiveVictimDescription, setArchiveVictimDescription] = useState('');
  const [archiveMystery, setArchiveMystery] = useState('');
  const [archiveSolution, setArchiveSolution] = useState('');
  const [archiveSaveError, setArchiveSaveError] = useState('');
  const [archiveSaved, setArchiveSaved] = useState('');
  const [savingArchive, setSavingArchive] = useState(false);
  const [generatingArchive, setGeneratingArchive] = useState(false);
  const [archiveAiError, setArchiveAiError] = useState('');
  const [archiveAiNotice, setArchiveAiNotice] = useState('');
  const [caseTitle, setCaseTitle] = useState('');
  const [caseDifficulty, setCaseDifficulty] = useState(3);
  const [difficultyReason, setDifficultyReason] = useState('');
  const [difficultyError, setDifficultyError] = useState('');
  const [assessingDifficulty, setAssessingDifficulty] = useState(false);
  const [briefingError, setBriefingError] = useState('');
  const [briefingSaved, setBriefingSaved] = useState('');
  const [savingBriefing, setSavingBriefing] = useState(false);
  const [surveillanceError, setSurveillanceError] = useState('');
  const [surveillanceSaved, setSurveillanceSaved] = useState('');
  const [savingSurveillance, setSavingSurveillance] = useState(false);

  // Form thêm địa điểm
  const [locForm, setLocForm] = useState({
    id: '',
    name: '',
    description: '',
    map_x: 50,
    map_y: 50,
    energy_cost: 10,
    scene_bg_url: '/images/scenes/kho-so-4.jpg',
  });

  // Form thêm manh mối
  const [clueForm, setClueForm] = useState({
    id: '',
    location_id: '',
    name: '',
    description: '',
    image_url: '',
    hotspot_x: 50,
    hotspot_y: 50,
    requires_uv: false,
    forensic_method: '',
    forensic_hint: '',
  });

  // State sửa nhanh ảnh & mô tả cho manh mối đã có
  const [editingClueId, setEditingClueId] = useState<string | null>(null);
  const [editClueUrl, setEditClueUrl] = useState('');
  const [editClueDesc, setEditClueDesc] = useState('');
  const [editClueMethod, setEditClueMethod] = useState('');
  const [editClueHint, setEditClueHint] = useState('');

  // Form thêm nghi phạm
  const [suspectForm, setSuspectForm] = useState({
    id: '',
    name: '',
    role: '',
    motive: '',
    alibi: '',
    avatar_url: '',
  });

  // Form thêm dây đỏ (clue_links)
  const [linkForm, setLinkForm] = useState({
    from_clue_id: '',
    to_clue_id: '',
    link_label: '',
  });

  // Form thêm sự kiện trục thời gian (timeline_events)
  const [eventForm, setEventForm] = useState({
    time_label: '',
    title: '',
    correct_order: 0,
  });

  const loadData = async () => {
    const [
      { data: caseData, error: caseError },
      { data: locs },
      { data: cls },
      { data: sps },
      { data: lnks },
      { data: evs, error: timelineError },
    ] = await Promise.all([
      supabase.from('cases').select('*').eq('id', caseId).maybeSingle(),
      supabase.from('locations').select('*').eq('case_id', caseId),
      supabase.from('clues').select('*').eq('case_id', caseId),
      supabase.from('suspects').select('*').eq('case_id', caseId),
      supabase.from('clue_links').select('*').eq('case_id', caseId),
      supabase
        .from('timeline_events')
        .select('*')
        .eq('case_id', caseId)
        .order('correct_order', { ascending: true }),
    ]);
    if (caseError) {
      setBriefingError(`Lỗi tải hồ sơ vụ án: ${caseError.message}`);
    } else if (caseData) {
      setCaseTitle(caseData.title || caseId);
      setCaseDifficulty(Number(caseData.difficulty) || 3);
      setDifficultyReason(caseData.difficulty_reason || '');
      setBriefingSummary(caseData.briefing_summary || '');
      setBriefingGuide(caseData.briefing_guide || '');
      const surveillance = caseData.surveillance_config;
      const parsedSurveillance = surveillance
        ? parseSurveillanceConfig(surveillance)
        : null;
      setSurveillanceConfig(parsedSurveillance);
      setSurveillanceError(
        surveillance && !parsedSurveillance
          ? 'Cấu hình CCTV hiện tại sai định dạng. Hãy chỉnh lại trước khi lưu.'
          : ''
      );
      setArchiveSubtitle(caseData.subtitle || '');
      setArchiveCoverImage(caseData.cover_image_url || '');
      setArchiveVictimName(caseData.archive_victim_name || '');
      setArchiveVictimDescription(caseData.archive_victim_description || '');
      setArchiveMystery(caseData.archive_mystery || '');
      setArchiveSolution(caseData.archive_solution || '');
      setBriefingError('');
    }
    if (locs) setLocations(locs);
    if (cls) setClues(cls);
    if (sps) setSuspects(sps);
    if (lnks) setLinks(lnks);
    if (timelineError) {
      setTimelineEvents([]);
      setTimelineLoadError(`Không tải được timeline từ Supabase: ${timelineError.message}`);
    } else {
      setTimelineEvents(evs || []);
      setTimelineLoadError('');
    }
  };

  useEffect(() => {
    loadData();
  }, [caseId]);

  const handleSaveBriefing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBriefing(true);
    setBriefingError('');
    setBriefingSaved('');

    const { error } = await supabase
      .from('cases')
      .update({
        briefing_summary: briefingSummary.trim() || null,
        briefing_guide: briefingGuide.trim() || null,
        cover_image_url: archiveCoverImage.trim() || null,
      })
      .eq('id', caseId);

    setSavingBriefing(false);
    if (error) {
      setBriefingError(
        `Không lưu được hồ sơ: ${error.message}. Hãy đảm bảo migration thêm các trường briefing_summary và briefing_guide đã được áp dụng trong Supabase.`
      );
      return;
    }
    setBriefingSaved('Đã lưu nội dung hồ sơ nhập môn lên Supabase.');
  };

  const handleSaveSurveillance = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSurveillance(true);
    setSurveillanceError('');
    setSurveillanceSaved('');

    const parsedConfig = surveillanceConfig
      ? parseSurveillanceConfig(surveillanceConfig)
      : null;
    if (surveillanceConfig && !parsedConfig) {
      setSurveillanceError('Hãy điền mã, tên, vị trí camera và đầy đủ thông tin các khung hình.');
      setSavingSurveillance(false);
      return;
    }
    const clueIds = new Set(clues.map(({ id }) => id));
    if (
      parsedConfig?.cameras.some((camera) =>
        camera.frames.some(
          (frame) => frame.clue_id !== null && !clueIds.has(frame.clue_id)
        )
      )
    ) {
      setSurveillanceError('Một khung hình đang trỏ tới manh mối không thuộc vụ án này.');
      setSavingSurveillance(false);
      return;
    }

    const { error } = await supabase
      .from('cases')
      .update({ surveillance_config: parsedConfig })
      .eq('id', caseId);

    setSavingSurveillance(false);
    if (error) {
      setSurveillanceError(
        `Không lưu được cấu hình CCTV: ${error.message}. Hãy chạy supabase/case_surveillance.sql trong Supabase SQL Editor rồi thử lại.`
      );
      return;
    }
    setSurveillanceSaved('Đã lưu cấu hình CCTV cho vụ án.');
  };

  const handleSaveArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingArchive(true);
    setArchiveSaveError('');
    setArchiveSaved('');

    const { error } = await supabase
      .from('cases')
      .update({
        title: caseTitle.trim() || caseId,
        subtitle: archiveSubtitle.trim() || null,
        cover_image_url: archiveCoverImage.trim() || null,
        difficulty: Math.max(1, Math.min(5, caseDifficulty)),
        archive_victim_name: archiveVictimName.trim() || null,
        archive_victim_description: archiveVictimDescription.trim() || null,
        archive_mystery: archiveMystery.trim() || null,
        archive_solution: archiveSolution.trim() || null,
      })
      .eq('id', caseId);

    setSavingArchive(false);
    if (error) {
      setArchiveSaveError(
        `Không lưu được nội dung sách: ${error.message}. Hãy chạy supabase/case_archive_fields.sql trong Supabase SQL Editor rồi thử lại.`,
      );
      return;
    }
    setArchiveSaved('Đã lưu nội dung Sách hồ sơ đóng lại.');
  };

  const handleGenerateArchive = async () => {
    setGeneratingArchive(true);
    setArchiveAiError('');
    setArchiveAiNotice('');

    try {
      const currentCaseData = await loadCaseArchiveData(caseId);
      const response = await fetch('/api/admin/generate-archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ caseData: currentCaseData }),
      });

      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === 'object' && 'error' in result &&
          typeof result.error === 'string'
            ? result.error
            : 'Không thể tạo bản nháp sách bằng AI.';
        throw new Error(message);
      }

      if (
        !result ||
        typeof result !== 'object' ||
        !('archive' in result) ||
        !isArchiveDraftResponse(result.archive)
      ) {
        throw new Error('Dữ liệu sách AI trả về không hợp lệ.');
      }

      const generatedDraft = result.archive;
      const existingText = (value: unknown) =>
        typeof value === 'string' ? value : null;
      const draft: ArchiveDraftResponse = {
        ...generatedDraft,
        archive_victim_name:
          generatedDraft.archive_victim_name ??
          existingText(currentCaseData.archive_victim_name),
        archive_victim_description:
          generatedDraft.archive_victim_description ??
          existingText(currentCaseData.archive_victim_description),
        archive_mystery:
          generatedDraft.archive_mystery ?? existingText(currentCaseData.archive_mystery),
        archive_solution:
          generatedDraft.archive_solution ?? existingText(currentCaseData.archive_solution),
        suspects: generatedDraft.suspects.map((suspect) => {
          const existing = currentCaseData.suspects?.find(
            (item) => item.id === suspect.id,
          );
          return {
            ...suspect,
            archive_conclusion:
              suspect.archive_conclusion ??
              (typeof existing?.archive_conclusion === 'string'
                ? existing.archive_conclusion
                : null),
            is_culprit: suspect.is_culprit || existing?.is_culprit === true,
          };
        }),
      };
      setArchiveVictimName(draft.archive_victim_name || '');
      setArchiveVictimDescription(draft.archive_victim_description || '');
      setArchiveMystery(draft.archive_mystery || '');
      setArchiveSolution(draft.archive_solution || '');
      setSuspects((current) =>
        current.map((suspect) => {
          const generated = draft.suspects.find((item) => item.id === suspect.id);
          return generated
            ? {
                ...suspect,
                archive_conclusion: generated.archive_conclusion,
                is_culprit: generated.is_culprit,
              }
            : suspect;
        }),
      );

      const [caseWrite, suspectWrites] = await Promise.all([
        supabase
          .from('cases')
          .update({
            archive_victim_name: draft.archive_victim_name,
            archive_victim_description: draft.archive_victim_description,
            archive_mystery: draft.archive_mystery,
            archive_solution: draft.archive_solution,
          })
          .eq('id', caseId)
          .select('id')
          .maybeSingle(),
        Promise.all(
          draft.suspects.map(async (suspect) => ({
            suspectId: suspect.id,
            result: await supabase
              .from('suspects')
              .update({
                archive_conclusion: suspect.archive_conclusion,
                is_culprit: suspect.is_culprit,
              })
              .eq('id', suspect.id)
              .eq('case_id', caseId)
              .select('id')
              .maybeSingle(),
          })),
        ),
      ]);

      const writeErrors: string[] = [];
      if (caseWrite.error) {
        writeErrors.push(`nội dung vụ án: ${caseWrite.error.message}`);
      } else if (!caseWrite.data) {
        writeErrors.push('không tìm thấy hồ sơ vụ án để lưu');
      }
      for (const { suspectId, result: suspectWrite } of suspectWrites) {
        if (suspectWrite.error) {
          writeErrors.push(`${suspectId}: ${suspectWrite.error.message}`);
        } else if (!suspectWrite.data) {
          writeErrors.push(`${suspectId}: không tìm thấy nghi phạm để lưu`);
        }
      }
      if (writeErrors.length) {
        throw new Error(
          `AI đã soạn xong nhưng việc ghi hồ sơ chưa hoàn tất: ${writeErrors.join('; ')}. Bản nháp vẫn còn trên biểu mẫu để kiểm tra và lưu lại.`,
        );
      }

      setArchiveSaved('AI đã đọc dữ liệu vụ án hiện có và ghi nội dung vào Sách hồ sơ đóng lại.');
      setArchiveAiNotice(
        'Nội dung AI đã được lưu. Hãy đọc lại và chỉnh sửa nếu cần; thay đổi thủ công tiếp theo vẫn cần bấm nút lưu tương ứng.',
      );
    } catch (error) {
      setArchiveAiError(
        error instanceof Error ? error.message : 'Lỗi tạo bản nháp sách bằng AI.',
      );
    } finally {
      setGeneratingArchive(false);
    }
  };

  const handleAssessDifficulty = async () => {
    setAssessingDifficulty(true);
    setDifficultyError('');

    try {
      const response = await fetch('/api/admin/assess-difficulty', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caseData: {
            id: caseId,
            title: caseTitle || caseId,
            summary: briefingSummary,
            guide: briefingGuide,
            locations: locations.map(({ name, description }) => ({ name, description })),
            clues: clues.map(
              ({
                id,
                location_id,
                name,
                description,
                requires_uv,
                forensic_match_target,
                forensic_match_percent,
                forensic_method,
                forensic_hint,
              }) => ({
                id,
                location_id,
                name,
                description,
                requires_uv,
                forensic_match_target,
                forensic_match_percent,
                forensic_method,
                forensic_hint,
              })
            ),
            suspects: suspects.map(({ name, role, motive, alibi }) => ({
              name,
              role,
              motive,
              alibi,
            })),
            clueLinks: links.map(
              ({ from_clue_id, to_clue_id, link_label }) => ({
                from_clue_id,
                to_clue_id,
                link_label,
              })
            ),
            timeline: timelineEvents.map(({ time_label, title, correct_order }) => ({
              time_label,
              title,
              correct_order,
            })),
          },
        }),
      });
      const assessment = await response.json();
      if (!response.ok) {
        throw new Error(assessment.error || 'Không thể đánh giá độ khó.');
      }

      const { error } = await supabase
        .from('cases')
        .update({
          difficulty: assessment.difficulty,
          difficulty_reason: assessment.reason,
        })
        .eq('id', caseId);
      if (error) {
        throw new Error(`AI đã đánh giá nhưng không lưu được: ${error.message}`);
      }

      setCaseDifficulty(assessment.difficulty);
      setDifficultyReason(assessment.reason);
    } catch (error) {
      setDifficultyError(
        error instanceof Error ? error.message : 'Lỗi đánh giá độ khó bằng AI.'
      );
    } finally {
      setAssessingDifficulty(false);
    }
  };

  /** Tính tọa độ X, Y (%) khi click trực tiếp lên ảnh */
  const getClickPercent = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    return {
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
    };
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locForm.id.trim() || !locForm.name.trim()) return;
    await supabase.from('locations').insert({
      ...locForm,
      case_id: caseId,
      unlock_clue_id: null,
    });
    setLocForm({
      id: '',
      name: '',
      description: '',
      map_x: 50,
      map_y: 50,
      energy_cost: 10,
      scene_bg_url: '/images/scenes/kho-so-4.jpg',
    });
    loadData();
  };

  const handleDeleteLocation = async (id: string) => {
    await supabase.from('locations').delete().eq('id', id);
    loadData();
  };

  const handleAddClue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clueForm.id.trim() || !clueForm.name.trim()) return;
    const { error } = await supabase.from('clues').insert({
      id: clueForm.id.trim(),
      case_id: caseId,
      location_id: clueForm.location_id || null,
      name: clueForm.name.trim(),
      description: clueForm.description.trim() || null,
      image_url: clueForm.image_url.trim() || null,
      hotspot_x: clueForm.hotspot_x,
      hotspot_y: clueForm.hotspot_y,
      requires_uv: clueForm.requires_uv,
      forensic_method: clueForm.forensic_method || null,
      forensic_hint: clueForm.forensic_hint.trim() || null,
      forensic_match_target: null,
      forensic_match_percent: null,
    });
    if (error) {
      alert(`Lỗi thêm manh mối: ${error.message}`);
      return;
    }
    setClueForm({
      id: '',
      location_id: clueForm.location_id,
      name: '',
      description: '',
      image_url: '',
      hotspot_x: 50,
      hotspot_y: 50,
      requires_uv: false,
      forensic_method: '',
      forensic_hint: '',
    });
    loadData();
  };

  const handleDeleteClue = async (id: string) => {
    await supabase.from('clues').delete().eq('id', id);
    loadData();
  };

  const handleStartEditClue = (clue: any) => {
    setEditingClueId(clue.id);
    setEditClueUrl(clue.image_url || '');
    setEditClueDesc(clue.description || '');
    setEditClueMethod(clue.forensic_method || '');
    setEditClueHint(clue.forensic_hint || '');
  };

  const handleSaveEditClue = async (id: string) => {
    const { error } = await supabase
      .from('clues')
      .update({
        image_url: editClueUrl.trim() || null,
        description: editClueDesc.trim() || null,
        forensic_method: editClueMethod || null,
        forensic_hint: editClueHint.trim() || null,
      })
      .eq('id', id);

    if (error) {
      alert(`Lỗi cập nhật manh mối: ${error.message}`);
      return;
    }
    setEditingClueId(null);
    loadData();
  };

  const handleAddSuspect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspectForm.id.trim() || !suspectForm.name.trim()) return;
    const { error } = await supabase.from('suspects').insert({
      id: suspectForm.id.trim(),
      case_id: caseId,
      name: suspectForm.name.trim(),
      role: suspectForm.role.trim() || null,
      motive: suspectForm.motive.trim() || null,
      alibi: suspectForm.alibi.trim() || null,
      avatar_url: suspectForm.avatar_url.trim() || null,
    });
    if (error) {
      const missingField = ['alibi', 'avatar_url'].find((field) =>
        error.message.includes(`'${field}'`)
      );
      alert(
        missingField
          ? `Lỗi thêm nghi phạm: Supabase chưa có cột ${missingField}. Hãy chạy migration 20261221163500_add_suspect_interrogation_fields.sql trong Supabase SQL Editor rồi thử lại.`
          : `Lỗi thêm nghi phạm: ${error.message}`
      );
      return;
    }
    setSuspectForm({
      id: '',
      name: '',
      role: '',
      motive: '',
      alibi: '',
      avatar_url: '',
    });
    loadData();
  };

  const handleDeleteSuspect = async (id: string) => {
    await supabase.from('suspects').delete().eq('id', id);
    loadData();
  };

  const handleSaveSuspectArchive = async (suspect: SuspectRow) => {
    const { error } = await supabase
      .from('suspects')
      .update({
        name: suspect.name.trim(),
        role: suspect.role?.trim() || null,
        motive: suspect.motive?.trim() || null,
        alibi: suspect.alibi?.trim() || null,
        avatar_url: suspect.avatar_url?.trim() || null,
        archive_conclusion: suspect.archive_conclusion?.trim() || null,
        is_culprit: Boolean(suspect.is_culprit),
      })
      .eq('id', suspect.id)
      .eq('case_id', caseId);

    if (error) {
      alert(
        `Không lưu được kết luận nghi phạm: ${error.message}. Hãy chạy supabase/case_archive_fields.sql trong Supabase SQL Editor rồi thử lại.`,
      );
      return;
    }
    loadData();
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !linkForm.from_clue_id ||
      !linkForm.to_clue_id ||
      linkForm.from_clue_id === linkForm.to_clue_id
    ) {
      return;
    }
    await supabase.from('clue_links').insert({
      id: `link-${crypto.randomUUID().slice(0, 8)}`,
      case_id: caseId,
      from_clue_id: linkForm.from_clue_id,
      to_clue_id: linkForm.to_clue_id,
      link_label: linkForm.link_label.trim() || 'Có mối liên hệ',
    });
    setLinkForm({ from_clue_id: '', to_clue_id: '', link_label: '' });
    loadData();
  };

  const handleDeleteLink = async (id: string) => {
    await supabase.from('clue_links').delete().eq('id', id);
    loadData();
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventForm.time_label.trim() || !eventForm.title.trim()) return;
    await supabase.from('timeline_events').insert({
      id: `ev-${crypto.randomUUID().slice(0, 8)}`,
      case_id: caseId,
      time_label: eventForm.time_label.trim(),
      title: eventForm.title.trim(),
      correct_order: Number(eventForm.correct_order),
    });
    setEventForm({
      time_label: '',
      title: '',
      correct_order: timelineEvents.length + 1,
    });
    loadData();
  };

  const handleDeleteEvent = async (id: string) => {
    await supabase.from('timeline_events').delete().eq('id', id);
    loadData();
  };

  const selectedClueLocation = locations.find(
    (l) => l.id === clueForm.location_id
  );
  const cluePreviewBg =
    selectedClueLocation?.scene_bg_url || '/images/scenes/kho-so-4.jpg';

  const linkableNodes = [
    ...clues.map((c) => ({ id: c.id, label: `[Vật chứng] ${c.name}` })),
    ...suspects.map((s) => ({ id: s.id, label: `[Nghi phạm] ${s.name}` })),
  ];

  return (
    <div className="min-h-screen bg-[#0b111a] p-6 text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Link
              href="/admin"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Quay lại Admin CMS
            </Link>
            <h1 className="text-2xl font-black uppercase text-white">
              Quản lý nội dung vụ án • {caseId}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/case/${caseId}/map`}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
            >
              Chơi thử vụ án
            </Link>
            {surveillanceConfig && (
              <Link
                href={`/case/${caseId}/scene?view=cctv`}
                className="rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-4 py-2 text-xs font-black uppercase text-cyan-100 hover:bg-cyan-500/20"
              >
                Xem thử CCTV
              </Link>
            )}
          </div>
        </div>

        <GlassCard className="border-amber-500/30 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Pencil className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <h2 className="text-sm font-black uppercase text-amber-300">
                  Thẩm vấn & lời khai
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Chỉnh sửa lời mở đầu, câu hỏi và phản hồi của nghi phạm trong hồ sơ {caseId}.
                </p>
              </div>
            </div>
            <Link
              href={`/admin/cases/${caseId}/gameplay`}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400"
            >
              <Pencil className="h-4 w-4" />
              Sửa thẩm vấn
            </Link>
          </div>
        </GlassCard>

        <GlassCard className="space-y-4 border-amber-500/30 p-5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-black uppercase text-amber-300">
                Hồ sơ nhập môn trên trang Home
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                Nội dung này hiển thị trong nút “Đọc hồ sơ & cách phá án” của vụ án {caseId}.
                Để trống phần tóm lược sẽ dùng nội dung dự phòng.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveBriefing} className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Tóm lược vụ án</span>
              <textarea
                rows={4}
                value={briefingSummary}
                onChange={(e) => setBriefingSummary(e.target.value)}
                placeholder="Bối cảnh, nạn nhân, tình huống mở đầu và câu hỏi điều tra — tránh tiết lộ lời giải."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Ghi chú / hướng dẫn riêng cho vụ án</span>
              <textarea
                rows={3}
                value={briefingGuide}
                onChange={(e) => setBriefingGuide(e.target.value)}
                placeholder="Gợi ý người chơi cần chú ý điều gì hoặc cách tiếp cận hồ sơ này."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Ảnh bìa vụ án</span>
                <input
                  value={archiveCoverImage}
                  onChange={(event) => setArchiveCoverImage(event.target.value)}
                  placeholder="/images/case-harbor.jpg hoặc https://..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </label>
              <div className="h-28 overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
                {archiveCoverImage ? (
                  <img
                    src={archiveCoverImage}
                    alt={`Ảnh bìa ${caseTitle || caseId}`}
                    className="h-full w-full object-cover"
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-3 text-center text-[11px] text-slate-500">
                    Chưa có ảnh bìa
                  </div>
                )}
              </div>
            </div>

            {briefingError && (
              <p role="alert" className="text-xs font-semibold text-rose-300">
                {briefingError}
              </p>
            )}
            {briefingSaved && (
              <p role="status" className="text-xs font-semibold text-emerald-300">
                {briefingSaved}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingBriefing}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-amber-400 disabled:cursor-wait disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingBriefing ? 'Đang lưu...' : 'Lưu hồ sơ nhập môn'}
              </button>
            </div>
          </form>
        </GlassCard>

        <GlassCard className="space-y-4 border-cyan-500/30 p-4 sm:p-5">
          <form onSubmit={handleSaveSurveillance} className="space-y-4">
            <SurveillanceConfigEditor
              config={surveillanceConfig}
              clues={clues.map(({ id, name }) => ({ id, name }))}
              onChange={(config) => {
                setSurveillanceConfig(config);
                setSurveillanceSaved('');
              }}
            />
            {surveillanceError && (
              <p role="alert" className="text-xs font-semibold text-rose-300">
                {surveillanceError}
              </p>
            )}
            {surveillanceSaved && (
              <p role="status" className="text-xs font-semibold text-emerald-300">
                {surveillanceSaved}
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingSurveillance}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2.5 text-xs font-black uppercase text-slate-950 transition hover:bg-cyan-300 disabled:cursor-wait disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingSurveillance ? 'Đang lưu...' : 'Lưu cấu hình CCTV'}
              </button>
            </div>
          </form>
        </GlassCard>

        <GlassCard className="space-y-4 border-rose-500/30 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-rose-300" />
              <div>
                <h2 className="text-sm font-black uppercase text-rose-200">
                  Nội dung Sách hồ sơ đóng lại
                </h2>
                <p className="mt-1 text-[11px] text-slate-400">
                  AI đọc dữ liệu đã lưu của vụ án và tự ghi phần tổng kết vào sách sau khi tạo.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleGenerateArchive}
              disabled={generatingArchive}
              className="inline-flex items-center gap-2 rounded-lg border border-violet-400/40 bg-violet-500/15 px-3 py-2 text-xs font-black text-violet-200 transition hover:bg-violet-500/25 disabled:cursor-wait disabled:opacity-60"
            >
              {generatingArchive ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {generatingArchive ? 'AI đang đọc & viết...' : 'AI viết & lưu'}
            </button>
          </div>

          {archiveAiError && (
            <p role="alert" className="text-xs font-semibold text-rose-300">
              {archiveAiError}
            </p>
          )}
          {archiveAiNotice && (
            <p role="status" className="rounded-lg border border-violet-400/20 bg-violet-500/10 p-3 text-xs text-violet-200">
              {archiveAiNotice}
            </p>
          )}

          <form onSubmit={handleSaveArchive} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Tên vụ án</span>
                <input
                  value={caseTitle}
                  onChange={(event) => setCaseTitle(event.target.value)}
                  placeholder="Tên hiển thị trên bìa"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Phụ đề hồ sơ</span>
                <input
                  value={archiveSubtitle}
                  onChange={(event) => setArchiveSubtitle(event.target.value)}
                  placeholder="Phụ đề (không bắt buộc)"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">URL ảnh bìa</span>
                <input
                  value={archiveCoverImage}
                  onChange={(event) => setArchiveCoverImage(event.target.value)}
                  placeholder="https://... hoặc /images/..."
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-200">Độ khó (1–5 sao)</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={caseDifficulty}
                  onChange={(event) =>
                    setCaseDifficulty(Math.max(1, Math.min(5, Number(event.target.value) || 1)))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-rose-400 focus:outline-none"
                />
              </label>
            </div>

            {archiveCoverImage && (
              <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
                <img
                  src={archiveCoverImage}
                  alt={`Xem trước ảnh bìa ${caseTitle || caseId}`}
                  className="h-44 w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Tên nạn nhân</span>
              <input
                value={archiveVictimName}
                onChange={(event) => setArchiveVictimName(event.target.value)}
                placeholder="Tên nạn nhân (nếu có)"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Thông tin nạn nhân</span>
              <textarea
                rows={3}
                value={archiveVictimDescription}
                onChange={(event) => setArchiveVictimDescription(event.target.value)}
                placeholder="Vai trò, hoàn cảnh hoặc thông tin liên quan đến nạn nhân."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Bí ẩn trung tâm</span>
              <textarea
                rows={3}
                value={archiveMystery}
                onChange={(event) => setArchiveMystery(event.target.value)}
                placeholder="Câu hỏi hoặc bí ẩn chính mà vụ án cần giải đáp."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-bold text-slate-200">Lời giải / tường thuật kết thúc</span>
              <textarea
                rows={7}
                value={archiveSolution}
                onChange={(event) => setArchiveSolution(event.target.value)}
                placeholder="Viết đầy đủ diễn biến được hé lộ, cách chứng cứ kết nối và kết luận cuối cùng."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-rose-400 focus:outline-none"
              />
            </label>

            {archiveSaveError && (
              <p role="alert" className="text-xs font-semibold text-rose-300">
                {archiveSaveError}
              </p>
            )}
            {archiveSaved && (
              <p role="status" className="text-xs font-semibold text-emerald-300">
                {archiveSaved}
              </p>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingArchive}
                className="inline-flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2.5 text-xs font-black uppercase text-white transition hover:bg-rose-400 disabled:cursor-wait disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingArchive ? 'Đang lưu...' : 'Lưu nội dung sách'}
              </button>
            </div>
          </form>
        </GlassCard>

        <GlassCard className="space-y-4 border-violet-500/30 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-black uppercase text-violet-300">
                <Sparkles className="h-4 w-4" />
                AI đánh giá độ khó
              </h2>
              <p className="mt-1 text-[11px] text-slate-400">
                AI xem tổng thể địa điểm, manh mối, nghi phạm, liên kết và timeline; kết quả sẽ cập nhật lên hồ sơ vụ án.
              </p>
            </div>
            <button
              type="button"
              onClick={handleAssessDifficulty}
              disabled={assessingDifficulty}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-violet-500 px-4 py-2.5 text-xs font-black uppercase text-white transition hover:bg-violet-400 disabled:cursor-wait disabled:opacity-60"
            >
              {assessingDifficulty ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {assessingDifficulty ? 'Đang đánh giá...' : 'Đánh giá lại'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
            <div className="flex items-center gap-1" aria-label={`Độ khó ${caseDifficulty} trên 5`}>
              {Array.from({ length: 5 }, (_, index) => (
                <Star
                  key={index}
                  className={`h-5 w-5 ${
                    index < caseDifficulty
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
            <span className="text-xs font-black text-white">
              {caseDifficulty}/5 • {['Rất dễ', 'Dễ', 'Trung bình', 'Khó', 'Rất khó'][caseDifficulty - 1]}
            </span>
            {difficultyReason && (
              <p className="w-full text-xs leading-relaxed text-slate-300">
                {difficultyReason}
              </p>
            )}
          </div>

          {difficultyError && (
            <p role="alert" className="text-xs font-semibold text-rose-300">
              {difficultyError}
            </p>
          )}
        </GlassCard>

        {/* PHẦN 1: ĐỊA ĐIỂM + CHỌN TỌA ĐỘ TRÊN BẢN ĐỒ */}
        <GlassCard className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase text-amber-300">
              <MapPin className="h-4 w-4" /> Địa điểm / Hiện trường ({locations.length})
            </h2>
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <Crosshair className="h-3.5 w-3.5 text-amber-400" />
              Click lên ảnh bản đồ để lấy tọa độ ({locForm.map_x}%, {locForm.map_y}%)
            </span>
          </div>

          <div
            onClick={(e) => {
              const { x, y } = getClickPercent(e);
              setLocForm((prev) => ({ ...prev, map_x: x, map_y: y }));
            }}
            className="relative h-64 w-full cursor-crosshair overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
          >
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: "url('/images/city-map.jpg')" }}
            />
            <div className="absolute inset-0 bg-slate-950/25" />
            <div
              style={{
                left: `${locForm.map_x}%`,
                top: `${locForm.map_y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-none absolute flex items-center gap-1 rounded-full border-2 border-amber-400 bg-slate-950/90 px-2.5 py-1 text-[10px] font-bold text-amber-300 shadow-lg"
            >
              <MapPin className="h-3 w-3" />
              <span>
                {locForm.map_x}%, {locForm.map_y}%
              </span>
            </div>
          </div>

          <form onSubmit={handleAddLocation} className="grid grid-cols-1 gap-3 md:grid-cols-6">
            <input
              placeholder="Mã (vd: loc-bank)"
              value={locForm.id}
              onChange={(e) => setLocForm({ ...locForm, id: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              placeholder="Tên địa điểm"
              value={locForm.name}
              onChange={(e) => setLocForm({ ...locForm, name: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
            />
            <input
              placeholder="URL ảnh nền (/images/scenes/...)"
              value={locForm.scene_bg_url}
              onChange={(e) => setLocForm({ ...locForm, scene_bg_url: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" /> Thêm
            </button>
          </form>

          <div className="space-y-2">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-bold text-amber-300">{loc.id}</span> —{' '}
                  <span className="font-semibold text-white">{loc.name}</span>{' '}
                  <span className="text-slate-400">
                    ({loc.map_x}%, {loc.map_y}%) • {loc.scene_bg_url}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteLocation(loc.id)}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* PHẦN 2: MANH MỐI + ẢNH RIÊNG + SỬA NHANH */}
        <GlassCard className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-black uppercase text-amber-300">
              <Search className="h-4 w-4" /> Manh mối hiện trường ({clues.length})
            </h2>
            <span className="flex items-center gap-1 text-[11px] text-slate-400">
              <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
              Click lên ảnh hiện trường để lấy tọa độ ({clueForm.hotspot_x}%, {clueForm.hotspot_y}%)
            </span>
          </div>

          <div
            onClick={(e) => {
              const { x, y } = getClickPercent(e);
              setClueForm((prev) => ({ ...prev, hotspot_x: x, hotspot_y: y }));
            }}
            className="relative h-64 w-full cursor-crosshair overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
          >
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url('${cluePreviewBg}')` }}
            />
            <div
              style={{
                left: `${clueForm.hotspot_x}%`,
                top: `${clueForm.hotspot_y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="pointer-events-none absolute flex items-center gap-1 rounded-full border-2 border-cyan-400 bg-slate-950/90 px-2.5 py-1 text-[10px] font-bold text-cyan-300 shadow-lg"
            >
              <Crosshair className="h-3 w-3" />
              <span>
                {clueForm.hotspot_x}%, {clueForm.hotspot_y}%
              </span>
            </div>
          </div>

          <form onSubmit={handleAddClue} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <input
                placeholder="Mã (vd: clue_note)"
                value={clueForm.id}
                onChange={(e) => setClueForm({ ...clueForm, id: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="Tên vật chứng"
                value={clueForm.name}
                onChange={(e) => setClueForm({ ...clueForm, name: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <select
                value={clueForm.location_id}
                onChange={(e) => setClueForm({ ...clueForm, location_id: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="">-- Chọn địa điểm --</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="X %"
                value={clueForm.hotspot_x}
                onChange={(e) => setClueForm({ ...clueForm, hotspot_x: Number(e.target.value) })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                type="number"
                placeholder="Y %"
                value={clueForm.hotspot_y}
                onChange={(e) => setClueForm({ ...clueForm, hotspot_y: Number(e.target.value) })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-purple-300">
                <input
                  type="checkbox"
                  checked={clueForm.requires_uv}
                  onChange={(e) =>
                    setClueForm({ ...clueForm, requires_uv: e.target.checked })
                  }
                />
                <span>Cần đèn UV</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <input
                placeholder="Mô tả vật chứng"
                value={clueForm.description}
                onChange={(e) =>
                  setClueForm({ ...clueForm, description: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-3"
              />
              <input
                placeholder="URL ảnh thẻ Polaroid (/images/clues/...)"
                value={clueForm.image_url}
                onChange={(e) =>
                  setClueForm({ ...clueForm, image_url: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <select
                aria-label="Loại xét nghiệm pháp y"
                value={clueForm.forensic_method}
                onChange={(e) =>
                  setClueForm({ ...clueForm, forensic_method: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              >
                <option value="">-- Chưa xác định xét nghiệm --</option>
                <option value="fingerprint">Đối chiếu dấu vân tay</option>
                <option value="dna">Xét nghiệm ADN</option>
                <option value="chemical">Phân tích thành phần hóa học</option>
              </select>
              <input
                placeholder="Gợi ý: đặc điểm mẫu cần phân tích"
                value={clueForm.forensic_hint}
                onChange={(e) =>
                  setClueForm({ ...clueForm, forensic_hint: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-amber-400"
              >
                <Plus className="h-4 w-4" /> Thêm
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {getOrderedClues(clues).map((clue: any, clueIndex: number) => {
              const isEditing = editingClueId === clue.id;
              return (
                <div
                  key={clue.id}
                  className="flex flex-col gap-2 rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {clue.image_url && (
                        <img
                          src={clue.image_url}
                          alt={clue.name}
                          className="h-9 w-9 rounded object-cover"
                        />
                      )}
                      <div>
                        <span className="font-bold text-amber-300">#{clueIndex + 1} {clue.id}</span> —{' '}
                        <span className="font-semibold text-white">{clue.name}</span>{' '}
                        <span className="text-slate-400">
                          (Vị trí: {clue.hotspot_x}%, {clue.hotspot_y}%)
                          {clue.requires_uv ? ' • UV' : ''}
                        </span>
                        {!isEditing && clue.description && (
                          <div className="text-[11px] text-slate-400">
                            {clue.description}
                          </div>
                        )}
                        {!isEditing && (clue.forensic_method || clue.forensic_hint) && (
                          <div className="text-[11px] text-cyan-300">
                            Pháp y: {getForensicMethodLabel(clue.forensic_method) || 'chưa chọn phương pháp'}
                            {clue.forensic_hint ? ` — ${clue.forensic_hint}` : ''}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isEditing ? (
                        <button
                          type="button"
                          onClick={() => handleStartEditClue(clue)}
                          title="Sửa ảnh, mô tả & hướng dẫn pháp y"
                          className="rounded p-1 text-amber-400 hover:bg-slate-800 hover:text-amber-300"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSaveEditClue(clue.id)}
                            title="Lưu"
                            className="rounded p-1 text-emerald-400 hover:bg-slate-800"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClueId(null)}
                            title="Hủy"
                            className="rounded p-1 text-slate-400 hover:bg-slate-800"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteClue(clue.id)}
                        className="rounded p-1 text-rose-400 hover:bg-slate-800 hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="grid grid-cols-1 gap-2 border-t border-slate-800 pt-2 md:grid-cols-2">
                      <input
                        placeholder="URL ảnh thẻ Polaroid (https://... hoặc /images/clues/...)"
                        value={editClueUrl}
                        onChange={(e) => setEditClueUrl(e.target.value)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                      <input
                        placeholder="Mô tả vật chứng"
                        value={editClueDesc}
                        onChange={(e) => setEditClueDesc(e.target.value)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                      <select
                        aria-label="Loại xét nghiệm pháp y"
                        value={editClueMethod}
                        onChange={(e) => setEditClueMethod(e.target.value)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                      >
                        <option value="">-- Chưa xác định xét nghiệm --</option>
                        <option value="fingerprint">Đối chiếu dấu vân tay</option>
                        <option value="dna">Xét nghiệm ADN</option>
                        <option value="chemical">Phân tích thành phần hóa học</option>
                      </select>
                      <input
                        placeholder="Gợi ý pháp y (đặc điểm mẫu cần phân tích)"
                        value={editClueHint}
                        onChange={(e) => setEditClueHint(e.target.value)}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* PHẦN 3: NGHI PHẠM (SUSPECTS) */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase text-cyan-300">
            <User className="h-4 w-4" /> Nghi phạm ({suspects.length})
          </h2>

          <form onSubmit={handleAddSuspect} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <input
                placeholder="Mã (vd: suspect_a)"
                value={suspectForm.id}
                onChange={(e) => setSuspectForm({ ...suspectForm, id: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="Tên nghi phạm"
                value={suspectForm.name}
                onChange={(e) => setSuspectForm({ ...suspectForm, name: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="Vai trò"
                value={suspectForm.role}
                onChange={(e) => setSuspectForm({ ...suspectForm, role: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="Động cơ"
                value={suspectForm.motive}
                onChange={(e) => setSuspectForm({ ...suspectForm, motive: e.target.value })}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                placeholder="URL ảnh đại diện"
                value={suspectForm.avatar_url}
                onChange={(e) =>
                  setSuspectForm({ ...suspectForm, avatar_url: e.target.value })
                }
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-1 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-4 w-4" /> Thêm
              </button>
            </div>
            <input
              placeholder="Lời khai ngoại phạm ban đầu (alibi)"
              value={suspectForm.alibi}
              onChange={(e) => setSuspectForm({ ...suspectForm, alibi: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />
          </form>

          <div className="space-y-2">
            {suspects.map((s) => (
              <div
                key={s.id}
                className="space-y-3 rounded-lg border border-slate-700/70 bg-slate-950/60 p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {s.avatar_url && (
                      <img
                        src={s.avatar_url}
                        alt={s.name}
                        className="h-10 w-10 shrink-0 rounded object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <div>
                        <span className="font-bold text-cyan-300">{s.id}</span> —{' '}
                        <span className="font-semibold text-white">{s.name}</span>
                      </div>
                      <p className="mt-1 text-slate-400">
                        {s.role ? `${s.role} · ` : ''}
                        {s.motive ? `Động cơ: ${s.motive}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSuspect(s.id)}
                    aria-label={`Xóa nghi phạm ${s.name}`}
                    className="shrink-0 text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    aria-label={`Tên nghi phạm ${s.id}`}
                    value={s.name}
                    onChange={(event) =>
                      setSuspects((current) =>
                        current.map((suspect) =>
                          suspect.id === s.id ? { ...suspect, name: event.target.value } : suspect,
                        ),
                      )
                    }
                    placeholder="Tên"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                  />
                  <input
                    aria-label={`Vai trò nghi phạm ${s.id}`}
                    value={s.role || ''}
                    onChange={(event) =>
                      setSuspects((current) =>
                        current.map((suspect) =>
                          suspect.id === s.id ? { ...suspect, role: event.target.value } : suspect,
                        ),
                      )
                    }
                    placeholder="Vai trò"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                  />
                  <input
                    aria-label={`Động cơ nghi phạm ${s.id}`}
                    value={s.motive || ''}
                    onChange={(event) =>
                      setSuspects((current) =>
                        current.map((suspect) =>
                          suspect.id === s.id ? { ...suspect, motive: event.target.value } : suspect,
                        ),
                      )
                    }
                    placeholder="Động cơ"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                  />
                  <input
                    aria-label={`URL ảnh nghi phạm ${s.id}`}
                    value={s.avatar_url || ''}
                    onChange={(event) =>
                      setSuspects((current) =>
                        current.map((suspect) =>
                          suspect.id === s.id
                            ? { ...suspect, avatar_url: event.target.value }
                            : suspect,
                        ),
                      )
                    }
                    placeholder="URL ảnh đại diện"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                  />
                  <textarea
                    aria-label={`Lời khai ban đầu của ${s.name}`}
                    rows={2}
                    value={s.alibi || ''}
                    onChange={(event) =>
                      setSuspects((current) =>
                        current.map((suspect) =>
                          suspect.id === s.id ? { ...suspect, alibi: event.target.value } : suspect,
                        ),
                      )
                    }
                    placeholder="Lời khai ban đầu / ngoại phạm"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 sm:col-span-2 lg:col-span-4"
                  />
                </div>
                <label className="block space-y-1.5">
                  <span className="font-bold text-slate-300">Kết luận sự thật về nghi phạm</span>
                  <textarea
                    rows={3}
                    value={s.archive_conclusion || ''}
                    onChange={(event) =>
                      setSuspects((current) =>
                        current.map((suspect) =>
                          suspect.id === s.id
                            ? { ...suspect, archive_conclusion: event.target.value }
                            : suspect,
                        ),
                      )
                    }
                    placeholder="Kết cục, lời thú nhận hoặc điều tra xác nhận được."
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 font-semibold text-rose-200">
                    <input
                      type="checkbox"
                      checked={Boolean(s.is_culprit)}
                      onChange={(event) =>
                        setSuspects((current) =>
                          current.map((suspect) =>
                            suspect.id === s.id
                              ? { ...suspect, is_culprit: event.target.checked }
                              : suspect,
                          ),
                        )
                      }
                      className="h-4 w-4 accent-rose-500"
                    />
                    Đánh dấu là hung thủ
                  </label>
                  <button
                    type="button"
                    onClick={() => handleSaveSuspectArchive(s)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 font-bold text-cyan-200 transition hover:bg-cyan-500/20"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Lưu kết luận
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* PHẦN 4: LIÊN KẾT DÂY ĐỎ (CLUE LINKS) */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase text-rose-400">
            <Network className="h-4 w-4" /> Liên kết Dây đỏ ({links.length})
          </h2>

          <form onSubmit={handleAddLink} className="grid grid-cols-1 gap-3 md:grid-cols-6">
            <select
              value={linkForm.from_clue_id}
              onChange={(e) => setLinkForm({ ...linkForm, from_clue_id: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
            >
              <option value="">-- Thẻ thứ 1 (Manh mối / Nghi phạm) --</option>
              {linkableNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} ({n.id})
                </option>
              ))}
            </select>

            <select
              value={linkForm.to_clue_id}
              onChange={(e) => setLinkForm({ ...linkForm, to_clue_id: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-2"
            >
              <option value="">-- Thẻ thứ 2 (Manh mối / Nghi phạm) --</option>
              {linkableNodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} ({n.id})
                </option>
              ))}
            </select>

            <input
              placeholder="Nhãn kết nối (vd: Trùng vân tay)"
              value={linkForm.link_label}
              onChange={(e) => setLinkForm({ ...linkForm, link_label: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-lg bg-rose-500 px-3 py-2 text-xs font-black uppercase text-white hover:bg-rose-400"
            >
              <Plus className="h-4 w-4" /> Thêm
            </button>
          </form>

          <div className="space-y-2">
            {links.map((lnk) => (
              <div
                key={lnk.id}
                className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-amber-300">{lnk.from_clue_id}</span>
                  <span className="text-rose-400">↔</span>
                  <span className="font-bold text-amber-300">{lnk.to_clue_id}</span>
                  <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                    {lnk.link_label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteLink(lnk.id)}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>

        {/* PHẦN 5: TRỤC THỜI GIAN (TIMELINE EVENTS) */}
        <GlassCard className="space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-sm font-black uppercase text-emerald-400">
            <Clock className="h-4 w-4" /> Sự kiện Trục thời gian (
            {timelineLoadError ? 'lỗi tải' : timelineEvents.length})
          </h2>
          {timelineLoadError && (
            <p role="alert" className="text-xs font-semibold text-rose-300">
              {timelineLoadError}
            </p>
          )}

          <form onSubmit={handleAddEvent} className="grid grid-cols-1 gap-3 md:grid-cols-6">
            <input
              placeholder="Giờ (vd: 22:45)"
              value={eventForm.time_label}
              onChange={(e) => setEventForm({ ...eventForm, time_label: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />
            <input
              placeholder="Nội dung sự kiện"
              value={eventForm.title}
              onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs md:col-span-3"
            />
            <input
              type="number"
              placeholder="Thứ tự đúng (0,1,2...)"
              value={eventForm.correct_order}
              onChange={(e) =>
                setEventForm({ ...eventForm, correct_order: Number(e.target.value) })
              }
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-black uppercase text-slate-950 hover:bg-emerald-400"
            >
              <Plus className="h-4 w-4" /> Thêm
            </button>
          </form>

          <div className="space-y-2">
            {timelineEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-950/60 px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-bold text-amber-300">
                    #{ev.correct_order}
                  </span>
                  <span className="font-bold text-emerald-300">{ev.time_label}</span>
                  <span className="text-slate-200">{ev.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(ev.id)}
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
