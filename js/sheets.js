// ============================================================
//  sheets.js — 所有 Google Sheets 讀寫操作
// ============================================================

const Sheets = (() => {

  // ── 讀取欄位選項（Type / Category / Payment）──────────────
  async function fetchFieldOptions() {
    const res = await gapi.client.sheets.spreadsheets.values.get({
      spreadsheetId: CONFIG.SPREADSHEET_ID,
      range: `${CONFIG.SHEET_FIELDS}!A2:C20`,
    });
    const rows = res.result.values || [];
    const types = [], categories = [], payments = [];
    rows.forEach(row => {
      if (row[0]) types.push(row[0].trim());
      if (row[1]) categories.push(row[1].trim());
      if (row[2]) payments.push(row[2].trim());
    });
    return {
      types:      [...new Set(types)],
      categories: [...new Set(categories)],
      payments:   [...new Set(payments)],
    };
  }

  // ── 讀取全部記帳紀錄 ──────────────────────────────────────
  async function fetchAllRecords() {
    const res = await gapi.client.sheets.spreadsheets.values.get({
      spreadsheetId: CONFIG.SPREADSHEET_ID,
      range: `${CONFIG.SHEET_RECORD}!A2:G10000`,
    });
    const rows = res.result.values || [];
    return rows.map(row => ({
      id:          row[0] || '',
      date:        row[1] || '',
      type:        row[2] || '',
      category:    row[3] || '',
      amount:      parseFloat(row[4]) || 0,
      description: row[5] || '',
      payment:     row[6] || '',
    }));
  }

  // ── 新增一筆記帳 ──────────────────────────────────────────
  async function appendRecord(record) {
    const id = Date.now().toString();
    const values = [[
      id,
      record.date,
      record.type,
      record.category,
      record.amount,
      record.description,
      record.payment,
    ]];
    await gapi.client.sheets.spreadsheets.values.append({
      spreadsheetId: CONFIG.SPREADSHEET_ID,
      range: `${CONFIG.SHEET_RECORD}!A:G`,
      valueInputOption: 'USER_ENTERED',
      resource: { values },
    });
    return { id, ...record };
  }

  // ── 刪除一筆紀錄（依 ID 找到列號後刪除）──────────────────
  async function deleteRecord(id) {
    // 先取得試算表 meta 找到 sheetId
    const meta = await gapi.client.sheets.spreadsheets.get({
      spreadsheetId: CONFIG.SPREADSHEET_ID,
    });
    const sheet = meta.result.sheets.find(
      s => s.properties.title === CONFIG.SHEET_RECORD
    );
    if (!sheet) throw new Error('找不到工作表');
    const sheetId = sheet.properties.sheetId;

    // 找到對應列號（0-indexed，第 0 列是 header）
    const res = await gapi.client.sheets.spreadsheets.values.get({
      spreadsheetId: CONFIG.SPREADSHEET_ID,
      range: `${CONFIG.SHEET_RECORD}!A:A`,
    });
    const ids = (res.result.values || []).flat();
    const rowIndex = ids.indexOf(id);
    if (rowIndex < 1) throw new Error('找不到此筆紀錄');

    // 刪除該列
    await gapi.client.sheets.spreadsheets.batchUpdate({
      spreadsheetId: CONFIG.SPREADSHEET_ID,
      resource: {
        requests: [{
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowIndex,
              endIndex:   rowIndex + 1,
            },
          },
        }],
      },
    });
  }

  return { fetchFieldOptions, fetchAllRecords, appendRecord, deleteRecord };
})();