'use client';

import { useEffect, useState, useRef } from 'react';

// =====================================================
// 型定義
// =====================================================
interface Notice {
  id: string;
  status: '公開待ち' | '公開済み' | 'エラー';
  scheduledAt: string;
  templateType: string;
  title: string;
  message: string;
  staffName: string;
  createdAt: string;
  updatedAt: string;
}

// =====================================================
// テンプレート定義
// =====================================================
const TEMPLATES = [
  { key: '', label: '（テンプレートを選択）', title: '', message: '' },
  {
    key: 'plan',
    label: '【案内】受付日のお知らせ',
    title: '【お知らせ】受付日のご案内',
    message: '〇月〇日（〇）は入所申込の受付日です。\n受付時間は〇時〜〇時となっております。\nご不明な点はお気軽にお問い合わせください。',
  },
  {
    key: 'remind',
    label: '【前日】受付リマインド',
    title: '【リマインド】明日は受付日です',
    message: '明日〇月〇日（〇）は入所申込の受付日です。\n受付時間をご確認の上、お越しください。',
  },
  {
    key: 'start',
    label: '【当日】受付開始のお知らせ',
    title: '【受付開始】ただいまより受付を開始します',
    message: 'ただいまより入所申込の受付を開始いたします。\n受付場所にお越しください。',
  },
  {
    key: 'absent',
    label: '【追記】来られなかった方へ',
    title: '【ご案内】来られなかった方へ',
    message: '本日の受付にお越しいただけなかった方は、\nお電話にてご連絡ください。',
  },
];

// 時・分の選択肢
const HOURS   = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '15', '30', '45'];

export default function AdminPage() {
  // 認証
  const [authed,    setAuthed]    = useState(false);
  const [password,  setPassword]  = useState('');
  const [authError, setAuthError] = useState('');

  // フォーム
  const [template,   setTemplate]   = useState('');
  const [title,      setTitle]      = useState('');
  const [message,    setMessage]    = useState('');
  const [staffName,  setStaffName]  = useState('');
  const [sendNow,    setSendNow]    = useState(false);
  const [schedDate,  setSchedDate]  = useState('');
  const [schedHour,  setSchedHour]  = useState('09');
  const [schedMin,   setSchedMin]   = useState('00');

  // 一覧
  const [notices,  setNotices]  = useState<Notice[]>([]);
  const [loading,  setLoading]  = useState(false);
  const [sending,  setSending]  = useState(false);

  // トースト
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ msg, type: `toast-${type}` });
    timer.current = setTimeout(() => setToast(null), 3500);
  };

  // =====================================================
  // 認証チェック（sessionStorage）
  // =====================================================
  useEffect(() => {
    const saved = sessionStorage.getItem('adminPw');
    if (saved) {
      setPassword(saved);
      setAuthed(true);
    }
  }, []);

  // 認証済みになったら一覧を読み込む
  useEffect(() => {
    if (authed) loadNotices();
  }, [authed]); // eslint-disable-line react-hooks/exhaustive-deps

  // =====================================================
  // パスワード認証
  // =====================================================
  const handleLogin = async () => {
    setAuthError('');
    const res = await fetch('/api/auth', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ password }),
    });
    if (res.ok) {
      sessionStorage.setItem('adminPw', password);
      setAuthed(true);
    } else {
      setAuthError('パスワードが違います');
    }
  };

  // =====================================================
  // 一覧取得
  // =====================================================
  const loadNotices = async () => {
    setLoading(true);
    try {
      const res  = await fetch('/api/notices?admin=1', {
        headers: { Authorization: `Bearer ${password}` },
      });
      const data = await res.json();
      setNotices(data);
    } catch {
      showToast('一覧の読み込みに失敗しました', 'error');
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // テンプレート選択
  // =====================================================
  const handleTemplate = (key: string) => {
    setTemplate(key);
    const t = TEMPLATES.find((t) => t.key === key);
    if (t) { setTitle(t.title); setMessage(t.message); }
  };

  // =====================================================
  // 通知送信・予約
  // =====================================================
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      showToast('タイトルと本文を入力してください', 'error');
      return;
    }
    if (!sendNow && !schedDate) {
      showToast('配信日を選択してください', 'error');
      return;
    }

    setSending(true);
    const scheduledAt = sendNow
      ? new Date().toISOString()
      : new Date(`${schedDate}T${schedHour}:${schedMin}:00`).toISOString();

    try {
      const res = await fetch('/api/notices', {
        method:  'POST',
        headers: {
          'Content-Type':  'application/json',
          'Authorization': `Bearer ${password}`,
        },
        body: JSON.stringify({
          title, message, templateType: template,
          staffName, sendImmediately: sendNow, scheduledAt,
        }),
      });

      const data = await res.json();
      if (!res.ok) { showToast(data.error || '送信エラー', 'error'); return; }

      showToast(sendNow ? '✅ 公開しました！' : '📅 予約しました！', 'success');

      // フォームリセット
      setTemplate(''); setTitle(''); setMessage('');
      setStaffName(''); setSendNow(false); setSchedDate('');
      setSchedHour('09'); setSchedMin('00');

      await loadNotices();
    } catch {
      showToast('通信エラーが発生しました', 'error');
    } finally {
      setSending(false);
    }
  };

  // =====================================================
  // 削除
  // =====================================================
  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`「${title}」を削除していいですか？`)) return;
    const res = await fetch(`/api/notices?id=${id}`, {
      method:  'DELETE',
      headers: { Authorization: `Bearer ${password}` },
    });
    if (res.ok) {
      showToast('削除しました', 'info');
      setNotices((prev) => prev.filter((n) => n.id !== id));
    } else {
      showToast('削除に失敗しました', 'error');
    }
  };

  // =====================================================
  // 日時フォーマット
  // =====================================================
  const fmtDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('ja-JP', {
        month: 'numeric', day: 'numeric',
        hour: '2-digit', minute: '2-digit',
      });
    } catch { return iso; }
  };

  const todayStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dy = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${dy}`;
  };

  // =====================================================
  // ログイン画面
  // =====================================================
  if (!authed) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
        {toast && <div className={`toast show ${toast.type}`}>{toast.msg}</div>}

        <div className="header">
          <h1>🔧 スタッフ専用 管理画面</h1>
          <p>鹿児島学童クラブ</p>
        </div>

        <div className="login-screen">
          <div className="login-card">
            <div className="lock-icon">🔑</div>
            <h2>パスワードでログイン</h2>
            <p>スタッフ専用のパスコードを入力してください</p>

            <div className="form-group">
              <input
                type="password"
                placeholder="パスワードを入力"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
                style={{ marginBottom: 8 }}
              />
              {authError && (
                <p style={{ color: '#e53935', fontSize: '0.82rem', textAlign: 'center' }}>
                  {authError}
                </p>
              )}
            </div>

            <button className="btn-primary" onClick={handleLogin}>
              ログイン →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // 管理者メイン画面
  // =====================================================
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      {toast && <div className={`toast show ${toast.type}`}>{toast.msg}</div>}
      {sending && (
        <div className="loading-overlay">
          <div className="spinner" />
          <p>送信中...</p>
        </div>
      )}

      {/* ヘッダー */}
      <div className="header">
        <h1>🔧 スタッフ管理画面</h1>
        <p>鹿児島学童クラブ</p>
      </div>

      <div className="container">

        {/* 通知作成フォーム */}
        <form onSubmit={handleSubmit}>
          <div className="card">
            <div className="card-title">📝 お知らせを投稿する</div>

            {/* テンプレート */}
            <div className="form-group">
              <label className="lbl">テンプレート（省略可）</label>
              <select value={template} onChange={(e) => handleTemplate(e.target.value)}>
                {TEMPLATES.map((t) => (
                  <option key={t.key} value={t.key}>{t.label}</option>
                ))}
              </select>
            </div>

            <div className="divider">または手入力</div>

            {/* タイトル */}
            <div className="form-group">
              <label className="lbl lbl-req">タイトル</label>
              <input
                type="text"
                placeholder="例：受付日のお知らせ"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={80}
              />
            </div>

            {/* 本文 */}
            <div className="form-group">
              <label className="lbl lbl-req">本文</label>
              <textarea
                placeholder="お知らせの内容を入力してください"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>

            {/* 担当者名 */}
            <div className="form-group">
              <label className="lbl">担当者名（省略可）</label>
              <input
                type="text"
                placeholder="例：田中"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                maxLength={20}
              />
            </div>

            {/* 今すぐ送信チェック */}
            <div className="form-group">
              <div className="imm-box">
                <input
                  type="checkbox"
                  id="sendNow"
                  checked={sendNow}
                  onChange={(e) => setSendNow(e.target.checked)}
                />
                <label htmlFor="sendNow">⚡ 今すぐ公開する（予約せず即時公開）</label>
              </div>
            </div>

            {/* 予約日時（今すぐ送信でない場合） */}
            {!sendNow && (
              <div className="form-group">
                <label className="lbl lbl-req">公開日時</label>
                <div className="dt-row">
                  <input
                    type="date"
                    value={schedDate}
                    min={todayStr()}
                    onChange={(e) => setSchedDate(e.target.value)}
                  />
                  <div className="tm-wrap">
                    <select value={schedHour} onChange={(e) => setSchedHour(e.target.value)}>
                      {HOURS.map((h) => <option key={h}>{h}</option>)}
                    </select>
                    <span>時</span>
                    <select value={schedMin} onChange={(e) => setSchedMin(e.target.value)}>
                      {MINUTES.map((m) => <option key={m}>{m}</option>)}
                    </select>
                    <span>分</span>
                  </div>
                </div>
              </div>
            )}

            <button type="submit" className="btn-primary" disabled={sending}>
              {sendNow ? '⚡ 今すぐ公開する' : '📅 予約する'}
            </button>
          </div>
        </form>

        {/* 通知一覧 */}
        <div className="card">
          <div className="card-title">
            📋 お知らせ一覧（履歴）
            <button
              onClick={loadNotices}
              style={{
                marginLeft: 'auto', background: 'none', border: '1px solid #ddd',
                borderRadius: 8, padding: '3px 10px', fontSize: '0.78rem',
                cursor: 'pointer', color: '#888',
              }}
            >
              🔄 更新
            </button>
          </div>

          {loading ? (
            <div className="empty"><span>🔄</span>読み込み中...</div>
          ) : notices.length === 0 ? (
            <div className="empty"><span>📭</span>まだお知らせがありません</div>
          ) : (
            <div className="notice-list">
              {notices.map((n) => (
                <div key={n.id} className="notice-item">
                  <div className="notice-head">
                    <span className="notice-ttl">{n.title}</span>
                    <span className={`badge badge-${(n.status === '公開済み' || n.status === '送信済み') ? 'sent' : n.status === 'エラー' ? 'error' : 'pending'}`}>
                      {n.status}
                    </span>
                  </div>
                  <p className="notice-msg">{n.message}</p>
                  <div className="notice-meta">
                    <span className="notice-time">
                      {n.status === '公開待ち' || n.status === '配信待ち' ? `📅 ${fmtDate(n.scheduledAt)}` : `✅ ${fmtDate(n.updatedAt)}`}
                    </span>
                    {n.staffName && <span className="notice-staff">👤 {n.staffName}</span>}
                    {(n.status === '公開待ち' || n.status === '配信待ち') && (
                      <button
                        className="btn-del"
                        onClick={() => handleDelete(n.id, n.title)}
                        style={{ marginLeft: 'auto' }}
                      >
                        🗑 削除
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>

      <footer>
        © 鹿児島学童クラブ｜
        <button
          onClick={() => { sessionStorage.removeItem('adminPw'); setAuthed(false); setPassword(''); }}
          style={{ background: 'none', border: 'none', color: '#ccc', cursor: 'pointer', fontSize: 'inherit' }}
        >
          ログアウト
        </button>
      </footer>
    </div>
  );
}
