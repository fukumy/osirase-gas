// =====================================================
// 鹿児島学童クラブ 入所申込リマインド通知システム
// =====================================================
// 【GASエディタへの配置方法】
//
// このファイル → 「コード.gs」に貼り付け
// AdminForm.html → GASエディタ左の「+」→「HTMLファイル」→名前を「AdminForm」で作成して貼り付け
// ParentPage.html → 同様に「ParentPage」という名前で作成して貼り付け
//
// 【初回セットアップ】
// 1. 下の設定値を変更する
// 2. setupTrigger() を一度だけ手動実行する
// 3. 「デプロイ」→「新しいデプロイ」→「ウェブアプリ」
//    - 次のユーザーとして実行: 自分
//    - アクセスできるユーザー: 全員（匿名ユーザーを含む）
//
// 【URL体系】
// 保護者ページ: https://script.google.com/macros/s/XXXXX/exec
// 管理者ページ: https://script.google.com/macros/s/XXXXX/exec?page=admin
// =====================================================

// =====================================================
// 設定値（GASエディタの「プロジェクトの設定」>「スクリプトプロパティ」で設定してください）
// =====================================================
var props = PropertiesService.getScriptProperties();
var SPREADSHEET_ID    = props.getProperty('SPREADSHEET_ID'); // スプレッドシートのID
var ADMIN_PASSCODE    = props.getProperty('ADMIN_PASSCODE'); // 管理者合言葉

// スプレッドシートのシート名（変更不要）
var SHEET_NAME = 'NoticeLogs';


// =====================================================
// ルーティング：URLパラメータでページを切り替える
// =====================================================
function doGet(e) {
  var page = (e && e.parameter && e.parameter.page) ? e.parameter.page : 'parent';

  if (page === 'admin') {
    return HtmlService.createTemplateFromFile('AdminForm')
      .evaluate()
      .setTitle('お知らせ管理 | 鹿児島学童クラブ')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  // デフォルト: 保護者向けページ
  var tmpl = HtmlService.createTemplateFromFile('ParentPage');
  return tmpl.evaluate()
      .setTitle('お知らせ | 鹿児島学童クラブ')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}


// =====================================================
// スプレッドシート操作
// =====================================================

function getSheet() {
  return SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
}

/** シートのヘッダー行を初期化（初回のみ実行） */
function initSheet() {
  var sheet = getSheet();
  if (!sheet) {
    // シートがなければ作成
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['ID', 'Status', 'ScheduledAt', 'TemplateType', 'Title', 'Message', 'StaffName', 'UpdatedAt']);
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, 8, 150);
    sheet.setColumnWidth(5, 220);
    sheet.setColumnWidth(6, 300);
  }
}

/** 管理者の合言葉を確認する */
function checkPasscode(entered) {
  return entered === ADMIN_PASSCODE;
}

/** お知らせを新規追加する（管理者フォームから呼び出し） */
function addNotice(data) {
  try {
    initSheet();
    var sheet = getSheet();
    var id  = Utilities.getUuid();
    var now = new Date();

    var scheduledAt = data.sendImmediately ? now : new Date(data.scheduledAt);

    sheet.appendRow([
      id,
      data.sendImmediately ? '公開済み' : '公開待ち',
      scheduledAt,
      data.templateType || '',
      data.title,
      data.message,
      data.staffName || '',
      now
    ]);

    if (data.sendImmediately) {
      return { success: true, sent: true };
    }

    return { success: true, sent: false };

  } catch (e) {
    Logger.log('addNotice Error: ' + e.toString());
    return { success: false, error: e.toString() };
  }
}

/** お知らせを削除する */
function deleteNotice(id) {
  var sheet = getSheet();
  var data  = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === id) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false, error: '指定されたIDが見つかりません' };
}

/** 全お知らせログを取得（管理者用） */
function getAllNotices() {
  try {
    var sheet   = getSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];

    var data = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
    return data.map(function(row) {
      return {
        id:           String(row[0]),
        status:       String(row[1]),
        scheduledAt:  row[2] ? Utilities.formatDate(new Date(row[2]), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm') : '',
        templateType: String(row[3]),
        title:        String(row[4]),
        message:      String(row[5]),
        staffName:    String(row[6]),
        updatedAt:    row[7] ? Utilities.formatDate(new Date(row[7]), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm') : ''
      };
    }).reverse(); // 新しい順
  } catch(e) {
    Logger.log('getAllNotices Error: ' + e.toString());
    return [];
  }
}

/** 公開済みのお知らせを取得（保護者ページ用） */
function getSentNotices() {
  try {
    var sheet   = getSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return [];

    var data    = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
    var results = [];
    data.forEach(function(row) {
      if (row[1] === '公開済み' || row[1] === '送信済み') {
        results.push({
          id:      String(row[0]),
          title:   String(row[4]),
          message: String(row[5]),
          sentAt:  row[7] ? Utilities.formatDate(new Date(row[7]), 'Asia/Tokyo', 'yyyy/MM/dd HH:mm') : ''
        });
      }
    });
    return results.reverse(); // 新しい順
  } catch(e) {
    Logger.log('getSentNotices Error: ' + e.toString());
    return [];
  }
}


// =====================================================
// ⏰ 15分おきに自動実行 --- 予約公開エンジン
// =====================================================
function processScheduledNotices() {
  var sheet   = getSheet();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;

  var data = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  var now  = new Date();
  var published = 0;

  for (var i = 0; i < data.length; i++) {
    var status      = data[i][1];
    var scheduledAt = data[i][2] ? new Date(data[i][2]) : null;
    var rowNum      = i + 2;

    if (status === '公開待ち' && scheduledAt && scheduledAt <= now) {
      sheet.getRange(rowNum, 2).setValue('公開済み');
      sheet.getRange(rowNum, 8).setValue(new Date());
      published++;
    }
  }
  if (published > 0) Logger.log(published + '件を公開しました');
}


// =====================================================
// 📣 OneSignal API 呼び出し
// =====================================================
function sendOneSignalNotification(title, message) {
  var payload = JSON.stringify({
    app_id:            ONESIGNAL_APP_ID,
    included_segments: ['All'],
    headings:          { en: title,   ja: title   },
    contents:          { en: message, ja: message }
  });

  var opts = {
    method:           'POST',
    headers: {
      'Authorization': 'Key ' + ONESIGNAL_API_KEY,
      'Content-Type':  'application/json'
    },
    payload:          payload,
    muteHttpExceptions: true
  };

  var res    = UrlFetchApp.fetch('https://onesignal.com/api/v1/notifications', opts);
  var result = JSON.parse(res.getContentText());

  if (result.errors && result.errors.length > 0) {
    throw new Error('OneSignal APIエラー: ' + JSON.stringify(result.errors));
  }
  Logger.log('OneSignal 送信成功 recipients=' + result.recipients);
  return result;
}


// =====================================================
// ⚙️ 初回セットアップ用（一度だけ手動実行）
// =====================================================
function setupTrigger() {
  // 重複トリガーを削除
  ScriptApp.getProjectTriggers().forEach(function(t) {
    var fn = t.getHandlerFunction();
    if (fn === 'processScheduledNotices' || fn === 'processScheduledNotifications') {
      ScriptApp.deleteTrigger(t);
    }
  });

  // 15分おきのトリガーを作成
  ScriptApp.newTrigger('processScheduledNotices')
    .timeBased()
    .everyMinutes(15)
    .create();

  initSheet();
  Logger.log('✅ セットアップ完了！15分おきの予約公開トリガーを設定しました。');
}
