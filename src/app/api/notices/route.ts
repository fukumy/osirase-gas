import { NextRequest, NextResponse } from 'next/server';
import {
  createNotice,
  getAllNotices,
  getSentNotices,
  deleteNotice,
  updateNoticeStatus,
} from '@/lib/db';
import { sendOneSignalNotification } from '@/lib/onesignal';

// 管理者認証チェック
function isAdmin(req: NextRequest): boolean {
  const auth = req.headers.get('Authorization');
  return auth === `Bearer ${process.env.ADMIN_PASSWORD}`;
}

// =====================================================
// GET /api/notices          → 保護者用（送信済みのみ）
// GET /api/notices?admin=1  → 管理者用（全件）
// =====================================================
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const isAdminMode = searchParams.get('admin') === '1';

  if (isAdminMode) {
    if (!isAdmin(req)) {
      return NextResponse.json({ error: '認証エラー' }, { status: 401 });
    }
    const notices = await getAllNotices();
    return NextResponse.json(notices);
  }

  // 保護者用: 送信済みのみ公開
  const notices = await getSentNotices();
  return NextResponse.json(notices);
}

// =====================================================
// POST /api/notices → 通知を予約 or 今すぐ送信
// =====================================================
export async function POST(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: '認証エラー' }, { status: 401 });
  }

  const body = await req.json();
  const { title, message, templateType, staffName, sendImmediately, scheduledAt } = body;

  if (!title?.trim() || !message?.trim()) {
    return NextResponse.json({ error: 'タイトルと本文は必須です' }, { status: 400 });
  }

  const now = new Date();
  const scheduled = sendImmediately ? now.toISOString() : scheduledAt;

  if (!scheduled) {
    return NextResponse.json({ error: '配信日時が指定されていません' }, { status: 400 });
  }

  // 通知を作成（まず「配信待ち」で保存）
  const notice = await createNotice({
    title:        title.trim(),
    message:      message.trim(),
    templateType: templateType || '',
    staffName:    staffName?.trim() || '',
    scheduledAt:  scheduled,
  });

  // 今すぐ送信の場合
  if (sendImmediately) {
    try {
      await sendOneSignalNotification(notice.title, notice.message);
      await updateNoticeStatus(notice.id, '送信済み');
      return NextResponse.json({ ...notice, status: '送信済み', sent: true });
    } catch (err) {
      await updateNoticeStatus(notice.id, 'エラー');
      return NextResponse.json(
        { error: `OneSignal送信エラー: ${String(err)}` },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ ...notice, sent: false });
}

// =====================================================
// DELETE /api/notices?id=xxx → 通知を削除
// =====================================================
export async function DELETE(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ error: '認証エラー' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'idが必要です' }, { status: 400 });
  }

  await deleteNotice(id);
  return NextResponse.json({ ok: true });
}
