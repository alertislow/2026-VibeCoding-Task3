// ============================================================
//  ⚙️  請在這裡填入你的 Google 設定
// ============================================================

const CONFIG = {
  // 1. Google OAuth Client ID
  //    前往 https://console.cloud.google.com → APIs & Services → Credentials → 建立 OAuth 2.0 用戶端 ID
  CLIENT_ID: '451309826937-gggpu4hmn624kvr8bb9b691glq1mk70u.apps.googleusercontent.com',

  // 2. Google Sheets 試算表 ID
  //    從試算表網址中取得，例如：
  //    https://docs.google.com/spreadsheets/d/【這段就是 SPREADSHEET_ID】/edit
  SPREADSHEET_ID: '1PkZTGZp5WhV8RbP5qnxg-S1zytKe6mDS4vFHy9yJBig',

  // 3. 工作表名稱（如有更改請對應調整）
  SHEET_RECORD: '記帳紀錄',   // 記帳資料工作表
  SHEET_FIELDS: '欄位表',     // 欄位選項工作表

  // ── 以下不需要修改 ──────────────────────────────────────────
  SCOPES: 'https://www.googleapis.com/auth/spreadsheets',
  DISCOVERY_DOCS: ['https://sheets.googleapis.com/$discovery/rest?version=v4'],
};