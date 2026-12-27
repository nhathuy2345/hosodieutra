import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { supabase } from '@/lib/supabase';

export interface FeedbackItem {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: 'pending' | 'resolved';
  created_at: string;
}

const DATA_FILE = path.join(process.cwd(), 'data', 'feedback.json');

async function readLocalFeedback(): Promise<FeedbackItem[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalFeedback(items: FeedbackItem[]) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(items, null, 2), 'utf8');
}

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('feedback')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      return NextResponse.json({ items: data, source: 'supabase' });
    }
  } catch {
    // Fallback to local file
  }

  const localItems = await readLocalFeedback();
  return NextResponse.json({ items: localItems, source: 'local' });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      return NextResponse.json(
        { error: 'Vui lòng nhập nội dung góp ý.' },
        { status: 400 },
      );
    }

    const newItem: FeedbackItem = {
      id: crypto.randomUUID(),
      name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : 'Ẩn danh',
      email: typeof body.email === 'string' ? body.email.trim() : '',
      topic: typeof body.topic === 'string' && body.topic.trim() ? body.topic.trim() : 'Góp ý gameplay',
      message,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    try {
      const { error } = await supabase.from('feedback').insert([newItem]);
      if (!error) {
        return NextResponse.json({ item: newItem, saved: 'supabase' }, { status: 201 });
      }
    } catch {
      // Fallback to local file
    }

    const existing = await readLocalFeedback();
    await writeLocalFeedback([newItem, ...existing]);
    return NextResponse.json({ item: newItem, saved: 'local' }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Không thể gửi phản hồi lúc này.' },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const id = typeof body.id === 'string' ? body.id : '';
    const status: FeedbackItem['status'] =
      body.status === 'resolved' ? 'resolved' : 'pending';

    if (!id) {
      return NextResponse.json({ error: 'Thiếu ID phản hồi.' }, { status: 400 });
    }

    try {
      const { error } = await supabase
        .from('feedback')
        .update({ status })
        .eq('id', id);
      if (!error) {
        return NextResponse.json({ ok: true });
      }
    } catch {
      // Fallback to local file
    }

    const items = await readLocalFeedback();
    const updated = items.map((item) =>
      item.id === id ? { ...item, status } : item,
    );
    await writeLocalFeedback(updated);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Không thể cập nhật.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id') || '';

    if (!id) {
      return NextResponse.json({ error: 'Thiếu ID phản hồi.' }, { status: 400 });
    }

    try {
      const { error } = await supabase.from('feedback').delete().eq('id', id);
      if (!error) {
        return NextResponse.json({ ok: true });
      }
    } catch {
      // Fallback to local file
    }

    const items = await readLocalFeedback();
    await writeLocalFeedback(items.filter((item) => item.id !== id));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Không thể xóa.' }, { status: 500 });
  }
}
