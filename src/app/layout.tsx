import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '鹿児島学童クラブ お知らせ',
  description: '入所申込に関する大切なお知らせをプッシュ通知でお届けします。',
  manifest: '/manifest.json',
  themeColor: '#ff9e79',
  other: {
    'mobile-web-app-capable':      'yes',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'default',
    'apple-mobile-web-app-title':  '学童お知らせ',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body>{children}</body>
    </html>
  );
}
