import { NextRequest, NextResponse } from 'next/server';
import { getPendingDueNotices, updateNoticeStatus } from '@/lib/db';
import { sendOneSignalNotification } from '@/lib/onesignal';

// =====================================================
// GET /api/cron
// Vercel Cron Jobs が 15分おきに呼び出す
// Authorization: Bearer <CRON_SECRET> で保護
// =====================================================
export async function GET(req: NextRequest) {
  // Vercel は自動で Authorization: Bearer {CRON_SECRET} を付与する
  const auth = req.headers.get('Authorization');
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  console.log(`[cron] 実行開始: ${new Date().toISOString()}`);

  // 配信待ちかつ予定時刻を過ぎた通知を取得
  const pendingNotices = await getPendingDueNotices();

  if (pendingNotices.length === 0) {
    console.log('[cron] 配信対象なし');
    return NextResponse.json({ processed: 0, results: [] });
  }

  const results: { id: string; title: string; status: string; error?: string }[] = [];

  for (const notice of pendingNotices) {
    try {
      await sendOneSignalNotification(notice.title, notice.message);
      await updateNoticeStatus(notice.id, '送信済み');
      console.log(`[cron] ✅ 送信成功: ${notice.title}`);
      results.push({ id: notice.id, title: notice.title, status: 'sent' });
    } catch (err) {
      await updateNoticeStatus(notice.id, 'エラー');
      console.error(`[cron] ❌ 送信エラー [${notice.title}]: ${err}`);
      results.push({ id: notice.id, title: notice.title, status: 'error', error: String(err) });
    }
  }

  console.log(`[cron] 終了: ${results.length}件処理`);
  return NextResponse.json({ processed: results.length, results });
}
