'use client';

import { useEffect, useState, useRef } from 'react';

interface Notice {
  id: string;
  title: string;
  message: string;
  status: string;
  sentAt?: string;
  updatedAt: string;
}


export default function ParentPage() {
  const [notices, setNotices]             = useState<Notice[]>([]);
  const [loading, setLoading]             = useState(true);
  const [toast, setToast]                 = useState<{ msg: string; type: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // =====================================================
  // トースト表示
  // =====================================================
  const showToast = (msg: string, type: 'success' | 'error' | 'info') => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, type: `toast-${type}` });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  };


  // =====================================================
  // お知らせ一覧を取得
  // =====================================================
  useEffect(() => {
    fetch('/api/notices')
      .then((r) => r.json())
      .then((data: Notice[]) => setNotices(data))
      .catch(() => showToast('お知らせの読み込みに失敗しました', 'error'))
      .finally(() => setLoading(false));
  }, []);

  // =====================================================
  // 日時フォーマット
  // =====================================================
  const fmt = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('ja-JP', {
        month: 'numeric', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
      });
    } catch { return iso; }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      {/* トースト */}
      {toast && (
        <div className={`toast show ${toast.type}`}>{toast.msg}</div>
      )}

      {/* ヒーロー */}
      <div className="hero">
        <div className="hero-icon">🏫</div>
        <h1>鹿児島学童クラブ</h1>
        <p>入所申込お知らせ配信サービス</p>
      </div>

      <div className="container">


        {/* お知らせ一覧 */}
        <div className="section-label">お知らせ履歴</div>

        {loading ? (
          <div className="empty"><span>🔄</span>読み込み中...</div>
        ) : notices.length === 0 ? (
          <div className="empty"><span>📭</span>現在、お知らせはありません</div>
        ) : (
          <div className="notice-list">
            {notices.map((n) => (
              <div key={n.id} className="notice-card">
                <h3>{n.title}</h3>
                <p>{n.message}</p>
                <span className="notice-date">📅 {fmt(n.updatedAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <footer>© 鹿児島学童クラブ</footer>
    </div>
  );
}
