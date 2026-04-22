import { kv } from '@vercel/kv';
import { v4 as uuidv4 } from 'uuid';

// =====================================================
// 型定義
// =====================================================
export type NoticeStatus = '配信待ち' | '送信済み' | 'エラー';

export interface Notice {
  id: string;
  status: NoticeStatus;
  scheduledAt: string; // ISO 8601
  templateType: string;
  title: string;
  message: string;
  staffName: string;
  createdAt: string;
  updatedAt: string;
}

// =====================================================
// 新規通知を作成
// =====================================================
export async function createNotice(data: {
  title: string;
  message: string;
  templateType: string;
  staffName: string;
  scheduledAt: string;
}): Promise<Notice> {
  const id = uuidv4();
  const now = new Date().toISOString();

  const notice: Notice = {
    id,
    status: '配信待ち',
    scheduledAt: data.scheduledAt,
    templateType: data.templateType,
    title: data.title,
    message: data.message,
    staffName: data.staffName,
    createdAt: now,
    updatedAt: now,
  };

  // 通知データを保存
  await kv.set(`notice:${id}`, JSON.stringify(notice));

  // スケジュール用ソート済みセットに追加（スコア = UnixTime ms）
  await kv.zadd('notice:ids', {
    score: new Date(data.scheduledAt).getTime(),
    member: id,
  });

  return notice;
}

// =====================================================
// 全通知を取得（管理者用・新しい順）
// =====================================================
export async function getAllNotices(): Promise<Notice[]> {
  const ids = (await kv.zrange('notice:ids', 0, -1, { rev: true })) as string[];
  if (!ids.length) return [];

  const notices = await Promise.all(
    ids.map(async (id) => {
      const raw = await kv.get(`notice:${id}`);
      return raw ? (JSON.parse(raw as string) as Notice) : null;
    })
  );

  return notices.filter(Boolean) as Notice[];
}

// =====================================================
// 送信済み通知のみ取得（保護者ページ用・新しい順）
// =====================================================
export async function getSentNotices(): Promise<Notice[]> {
  const all = await getAllNotices();
  return all.filter((n) => n.status === '送信済み');
}

// =====================================================
// 配信待ちかつ予定時刻を過ぎた通知を取得（Cron用）
// =====================================================
export async function getPendingDueNotices(): Promise<Notice[]> {
  const now = Date.now();

  // スコア（予定時刻）が now 以下のidを取得
  const ids = (await kv.zrange('notice:ids', 0, now, { byScore: true })) as string[];
  if (!ids.length) return [];

  const notices = await Promise.all(
    ids.map(async (id) => {
      const raw = await kv.get(`notice:${id}`);
      return raw ? (JSON.parse(raw as string) as Notice) : null;
    })
  );

  return (notices.filter(Boolean) as Notice[]).filter((n) => n.status === '配信待ち');
}

// =====================================================
// 通知のステータスを更新
// =====================================================
export async function updateNoticeStatus(
  id: string,
  status: '送信済み' | 'エラー'
): Promise<void> {
  const raw = await kv.get(`notice:${id}`);
  if (!raw) return;

  const notice = JSON.parse(raw as string) as Notice;
  notice.status = status;
  notice.updatedAt = new Date().toISOString();

  await kv.set(`notice:${id}`, JSON.stringify(notice));
}

// =====================================================
// 通知を削除
// =====================================================
export async function deleteNotice(id: string): Promise<void> {
  await kv.del(`notice:${id}`);
  await kv.zrem('notice:ids', id);
}
