// ============================================================
//  app.js — 主應用程式邏輯（資料、視圖切換、圖表）
// ============================================================

const App = (() => {
  let allRecords   = [];
  let fieldOptions = { types: [], categories: [], payments: [] };
  let currentView  = 'dashboard'; // dashboard | add | records | monthly
  let currentMonth = '';          // 'YYYY-MM'

  // ── 登入後初始化 ──────────────────────────────────────────
  async function onSignedIn() {
    UI.showLoading(true);
    UI.setLoginState(true);
    try {
      fieldOptions = await Sheets.fetchFieldOptions();
      allRecords   = await Sheets.fetchAllRecords();
      UI.populateSelects(fieldOptions);
      setCurrentMonth();
      renderView('dashboard');
    } catch (e) {
      UI.showError('載入資料失敗：' + e.message);
    } finally {
      UI.showLoading(false);
    }
  }

  function onSignedOut() {
    allRecords = [];
    UI.setLoginState(false);
    renderView('login');
  }

  function setCurrentMonth() {
    const now = new Date();
    currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  // ── 視圖渲染入口 ──────────────────────────────────────────
  function renderView(view) {
    currentView = view;
    UI.switchView(view);
    if (view === 'dashboard') renderDashboard();
    if (view === 'records')   renderRecords();
    if (view === 'monthly')   renderMonthly();
  }

  // ── Dashboard ─────────────────────────────────────────────
  function renderDashboard() {
    const monthRecords = getMonthRecords(currentMonth);
    const income  = monthRecords.filter(r => r.type === '收入').reduce((s, r) => s + r.amount, 0);
    const expense = monthRecords.filter(r => r.type === '支出').reduce((s, r) => s + r.amount, 0);
    const balance = income - expense;

    UI.updateSummaryCards({ income, expense, balance, month: currentMonth });
    renderCategoryChart(monthRecords);
    renderPaymentChart(monthRecords);
    renderRecentList(allRecords.slice(-5).reverse());
  }

  function renderCategoryChart(records) {
    const expense = records.filter(r => r.type === '支出');
    const map = {};
    expense.forEach(r => { map[r.category] = (map[r.category] || 0) + r.amount; });
    const labels = Object.keys(map);
    const data   = Object.values(map);

    const ctx = document.getElementById('categoryChart').getContext('2d');
    if (window._categoryChart) window._categoryChart.destroy();
    window._categoryChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: CHART_COLORS,
          borderColor: 'rgba(255,255,255,0.3)',
          borderWidth: 2,
        }],
      },
      options: chartOptions('支出分類'),
    });
  }

  function renderPaymentChart(records) {
    const map = {};
    records.filter(r => r.type === '支出').forEach(r => {
      const key = r.payment.split('(')[0].trim() || r.payment;
      map[key] = (map[key] || 0) + r.amount;
    });
    const labels = Object.keys(map);
    const data   = Object.values(map);

    const ctx = document.getElementById('paymentChart').getContext('2d');
    if (window._paymentChart) window._paymentChart.destroy();
    window._paymentChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: '金額',
          data,
          backgroundColor: CHART_COLORS.map(c => c + 'cc'),
          borderColor: CHART_COLORS,
          borderWidth: 2,
          borderRadius: 8,
        }],
      },
      options: {
        ...chartOptions('付款方式'),
        scales: {
          x: { ticks: { color: '#b8e0f7', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#b8e0f7', callback: v => '$' + v.toLocaleString() }, grid: { color: 'rgba(255,255,255,0.08)' } },
        },
      },
    });
  }

  // ── 所有紀錄列表 ──────────────────────────────────────────
  function renderRecords(filter = {}) {
    let records = [...allRecords].reverse();
    if (filter.month)    records = records.filter(r => r.date.startsWith(filter.month));
    if (filter.type)     records = records.filter(r => r.type === filter.type);
    if (filter.category) records = records.filter(r => r.category === filter.category);
    UI.renderRecordTable(records, deleteRecord);
  }

  async function deleteRecord(id) {
    if (!confirm('確定要刪除這筆紀錄嗎？')) return;
    UI.showLoading(true);
    try {
      await Sheets.deleteRecord(id);
      allRecords = allRecords.filter(r => r.id !== id);
      renderRecords();
      UI.showToast('已刪除紀錄');
    } catch (e) {
      UI.showError('刪除失敗：' + e.message);
    } finally {
      UI.showLoading(false);
    }
  }

  // ── 月報表 ────────────────────────────────────────────────
  function renderMonthly() {
    // 取得所有出現的月份
    const months = [...new Set(allRecords.map(r => r.date.slice(0, 7)))].sort().reverse();
    UI.renderMonthSelector(months, currentMonth, (m) => {
      currentMonth = m;
      renderMonthly();
    });

    const records = getMonthRecords(currentMonth);
    const income  = records.filter(r => r.type === '收入').reduce((s, r) => s + r.amount, 0);
    const expense = records.filter(r => r.type === '支出').reduce((s, r) => s + r.amount, 0);
    UI.renderMonthlyStats({ income, expense, records, month: currentMonth });
    renderMonthlyCategoryBreakdown(records);
  }

  function renderMonthlyCategoryBreakdown(records) {
    const cats = {};
    records.filter(r => r.type === '支出').forEach(r => {
      cats[r.category] = (cats[r.category] || 0) + r.amount;
    });
    const total = Object.values(cats).reduce((s, v) => s + v, 0);
    UI.renderCategoryBreakdown(cats, total);
  }

  // ── 新增記帳 ──────────────────────────────────────────────
  async function addRecord(formData) {
    UI.showLoading(true);
    try {
      const newRecord = await Sheets.appendRecord(formData);
      allRecords.push(newRecord);
      UI.showToast('✅ 記帳成功！');
      UI.resetForm();
      renderView('dashboard');
    } catch (e) {
      UI.showError('記帳失敗：' + e.message);
    } finally {
      UI.showLoading(false);
    }
  }

  // ── 工具函式 ──────────────────────────────────────────────
  function getMonthRecords(month) {
    return allRecords.filter(r => r.date.startsWith(month));
  }

  function chartOptions(title) {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#c8eafc', font: { size: 12 } } },
        title:  { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` $${ctx.parsed?.toLocaleString?.() ?? ctx.raw?.toLocaleString()}`,
          },
        },
      },
    };
  }

  function renderRecentList(records) {
    UI.renderRecentList(records);
  }

  return { onSignedIn, onSignedOut, renderView, addRecord, renderRecords, renderMonthly };
})();

// ── 圖表配色（玻璃感色系）────────────────────────────────────
const CHART_COLORS = [
  '#4dd9f0', '#7bc8f6', '#a8e6cf', '#88d8b0',
  '#ffd3a5', '#ffaaa5', '#c3b1e1', '#b5ead7',
];