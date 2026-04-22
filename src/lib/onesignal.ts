// OneSignal REST APIへの通知送信

export async function sendOneSignalNotification(
  title: string,
  message: string
): Promise<void> {
  const appId  = process.env.ONESIGNAL_APP_ID ?? process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
  const apiKey = process.env.ONESIGNAL_REST_API_KEY;

  if (!appId || !apiKey) {
    throw new Error('OneSignalの環境変数が設定されていません（ONESIGNAL_APP_ID, ONESIGNAL_REST_API_KEY）');
  }

  const payload = {
    app_id:            appId,
    included_segments: ['All'],
    headings:          { en: title,   ja: title   },
    contents:          { en: message, ja: message },
  };

  const res = await fetch('https://onesignal.com/api/v1/notifications', {
    method:  'POST',
    headers: {
      'Authorization': `Key ${apiKey}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify(payload),
  });

  const result = await res.json();

  if (result.errors && result.errors.length > 0) {
    throw new Error(`OneSignal APIエラー: ${JSON.stringify(result.errors)}`);
  }

  console.log(`✅ OneSignal送信成功 recipients=${result.recipients}`);
}
