// ============================================================
//  ui.js — DOM 操作、渲染輔助函式
// ============================================================

const UI = (() => {

  // ── 元素快取 ──────────────────────────────────────────────
  const $ = id => document.getElementById(id);

  // ── Auth 狀態 ──────────────────────────────────────────────
  function setAuthReady() {
    $('btn-signin').removeAttribute('disabled');
  }

  function setLoginState(loggedIn) {
    $('view-login').classList.toggle('active', !loggedIn);
    $('nav').style.display = loggedIn ? 'flex' : 'none';
    $('topbar-user').style.display = loggedIn ? 'flex' : 'none';
    if (!loggedIn) {
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      $('view-login').classList.add('active');
    }
  }

  // ── 視圖切換 ──────────────────────────────────────────────
  function switchView(view) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const el = $(`view-${view}`);
    if (el) el.classList.add('active');
    // 更新底部 nav
    document.querySelectorAll('.nav-item').forEach(n => {
      n.classList.toggle('active', n.dataset.view === view);
    });
  }

  // ── Select 填充 ────────────────────────────────────────────
  function populateSelects({ categories, payments }) {
    const catSel = $('form-category');
    const paySel = $('form-payment');
    const filterCat = $('filter-category');
    catSel.innerHTML = '<option value="">選擇分類</option>';
    paySel.innerHTML = '<option value="">選擇付款方式</option>';
    filterCat.innerHTML = '<option value="">所有分類</option>';
    categories.forEach(c => {
      catSel.insertAdjacentHTML('beforeend', `<option value="${c}">${c}</option>`);
      filterCat.insertAdjacentHTML('beforeend', `<option value="${c}">${c}</option>`);
    });
    payments.forEach(p => {
      paySel.insertAdjacentHTML('beforeend', `<option value="${p}">${p}</option>`);
    });
  }

  // ── 摘要卡片 ──────────────────────────────────────────────
  function updateSummaryCards({ income, expense, balance, month }) {
    $('sum-income').textContent  = '$' + income.toLocaleString();
    $('sum-expense').textContent = '$' + expense.toLocaleString();
    $('sum-balance').textContent = (balance >= 0 ? '+$' : '-$') + Math.abs(balance).toLocaleString();
    document.querySelectorAll('.summary-month').forEach(el => el.textContent = month);
  }

  // ── 最近紀錄 ──────────────────────────────────────────────
  function renderRecentList(records) {
    const container = $('recent-list');
    if (!records.length) {
      container.innerHTML = '<div class="empty-state"><div class="empty-icon">📭</div>本月尚無記帳紀錄</div>';
      return;
    }
    container.innerHTML = records.map(r => recordItemHtml(r, true)).join('');
    // 刪除按鈕事件
    container.querySelectorAll('.record-delete').forEach(btn => {
      btn.onclick = () => App.deleteRecord?.(btn.dataset.id) ?? alert('請至記錄頁刪除');
    });
  }

  // ── 完整記錄表格 ──────────────────────────────────────────
  function renderRecordTable(records, onDelete) {
    const wrap = $('records-table-body');
    if (!records.length) {
      wrap.innerHTML = '<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">🔍</div>沒有符合條件的記錄</div></td></tr>';
      return;
    }
    wrap.innerHTML = records.map(r => `
      <tr>
        <td>${r.date}</td>
        <td><span style="color:${r.type==='收入'?'var(--green-aero)':'var(--red-aero)'};font-weight:700">${r.type}</span></td>
        <td>${r.category}</td>
        <td style="text-align:right;font-family:var(--font-title);font-weight:700;color:${r.type==='收入'?'var(--green-aero)':'var(--red-aero)'}">
          ${r.type==='收入'?'+':'-'}$${r.amount.toLocaleString()}
        </td>
        <td>${r.description}</td>
        <td style="color:var(--text-muted);font-size:0.82rem">${r.payment.split('(')[0].trim()}</td>
        <td>
          <button class="btn btn-danger" style="padding:5px 12px;font-size:0.8rem" onclick="App.renderRecords?.() || void 0" data-id="${r.id}">刪除</button>
        </td>
      </tr>
    `).join('');
    // 刪除事件
    wrap.querySelectorAll('button[data-id]').forEach(btn => {
      btn.onclick = () => onDelete(btn.dataset.id);
    });
  }

  // ── 月選擇器 ──────────────────────────────────────────────
  function renderMonthSelector(months, current, onChange) {
    const bar = $('month-selector-bar');
    bar.innerHTML = months.map(m => `
      <button class="month-chip ${m===current?'active':''}" data-month="${m}">${m}</button>
    `).join('');
    bar.querySelectorAll('.month-chip').forEach(chip => {
      chip.onclick = () => onChange(chip.dataset.month);
    });
  }

  // ── 月報表統計 ────────────────────────────────────────────
  function renderMonthlyStats({ income, expense, records, month }) {
    $('monthly-income').textContent  = '$' + income.toLocaleString();
    $('monthly-expense').textContent = '$' + expense.toLocaleString();
    $('monthly-balance').textContent = '$' + (income - expense).toLocaleString();
    $('monthly-title').textContent   = month + ' 月報表';
    // 明細清單
    const list = $('monthly-record-list');
    if (!records.length) {
      list.innerHTML = '<div class="empty-state"><div class="empty-icon">📭</div>本月無記錄</div>';
    } else {
      list.innerHTML = records.slice().reverse().map(r => recordItemHtml(r, false)).join('');
    }
  }

  // ── 分類佔比 ──────────────────────────────────────────────
  function renderCategoryBreakdown(cats, total) {
    const grid = $('breakdown-grid');
    if (!Object.keys(cats).length) {
      grid.innerHTML = '<div class="empty-state">本月無支出記錄</div>';
      return;
    }
    const sorted = Object.entries(cats).sort((a,b) => b[1]-a[1]);
    const colors = ['#4dd9f0','#7bc8f6','#a8e6cf','#88d8b0','#ffd3a5','#ffaaa5','#c3b1e1'];
    grid.innerHTML = sorted.map(([cat, amt], i) => {
      const pct = total ? Math.round(amt/total*100) : 0;
      const color = colors[i % colors.length];
      return `
        <div class="breakdown-item glass">
          <div class="breakdown-row">
            <span class="breakdown-label">${cat}</span>
            <span class="breakdown-pct">${pct}%</span>
          </div>
          <div class="breakdown-bar-track">
            <div class="breakdown-bar-fill" style="width:${pct}%;background:linear-gradient(90deg,${color},${color}88)"></div>
          </div>
          <div class="breakdown-row">
            <span class="breakdown-amount">$${amt.toLocaleString()}</span>
          </div>
        </div>
      `;
    }).join('');
    // 觸發 bar 動畫
    requestAnimationFrame(() => {
      grid.querySelectorAll('.breakdown-bar-fill').forEach(bar => {
        const w = bar.style.width;
        bar.style.width = '0';
        requestAnimationFrame(() => { bar.style.width = w; });
      });
    });
  }

  // ── 通用 record item HTML ─────────────────────────────────
  function recordItemHtml(r, showDelete) {
    const isIncome = r.type === '收入';
    const icons = { '餐飲食品':'🍱','交通運輸':'🚌','居家生活':'🏠','休閒娛樂':'🎮',
                    '學習成長':'📚','醫療保健':'💊','購物服飾':'👕','其他雜項':'📦','收入':'💰' };
    const icon = isIncome ? '💰' : (icons[r.category] || '💸');
    return `
      <div class="record-item glass">
        <div class="record-icon ${isIncome?'income':'expense'}">${icon}</div>
        <div class="record-body">
          <div class="record-desc">${r.description || r.category}</div>
          <div class="record-meta">${r.date} · ${r.category} · ${r.payment.split('(')[0].trim()}</div>
        </div>
        <div class="record-amount ${isIncome?'income':'expense'}">
          ${isIncome?'+':'-'}$${r.amount.toLocaleString()}
        </div>
        ${showDelete ? `<button class="record-delete" data-id="${r.id}" title="刪除">🗑</button>` : ''}
      </div>
    `;
  }

  // ── 表單 Reset ─────────────────────────────────────────────
  function resetForm() {
    $('form-date').value        = new Date().toISOString().slice(0,10);
    $('form-amount').value      = '';
    $('form-description').value = '';
    $('form-category').value    = '';
    $('form-payment').value     = '';
    // 重設 type 為 支出
    document.querySelectorAll('.type-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.type === '支出');
      if (b.dataset.type === '支出') b.classList.add('expense');
    });
    $('selected-type').value = '支出';
  }

  // ── Loading ────────────────────────────────────────────────
  function showLoading(show) {
    $('loading-overlay').classList.toggle('show', show);
  }

  // ── Toast ──────────────────────────────────────────────────
  function showToast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2800);
  }

  // ── Error ──────────────────────────────────────────────────
  function showError(msg) {
    const el = $('error-msg');
    el.textContent = msg;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 5000);
  }

  return {
    setAuthReady, setLoginState, switchView, populateSelects,
    updateSummaryCards, renderRecentList, renderRecordTable,
    renderMonthSelector, renderMonthlyStats, renderCategoryBreakdown,
    resetForm, showLoading, showToast, showError,
  };
})();