// ============================================================
//  auth.js — Google OAuth 2.0 登入 / 登出
// ============================================================

const Auth = (() => {
  let tokenClient = null;
  let gapiInited = false;
  let gisInited = false;

  // ── 初始化 GAPI（Sheets API）──────────────────────────────
  async function initGapi() {
    await new Promise((resolve) => {
      gapi.load('client', resolve);
    });
    await gapi.client.init({
      discoveryDocs: CONFIG.DISCOVERY_DOCS,
    });
    gapiInited = true;
    maybeEnableButtons();
  }

  // ── 初始化 GIS（OAuth Token）─────────────────────────────
  function initGis() {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CONFIG.CLIENT_ID,
      scope: CONFIG.SCOPES,
      callback: handleTokenResponse,
    });
    gisInited = true;
    maybeEnableButtons();
  }

  function maybeEnableButtons() {
    if (gapiInited && gisInited) {
      UI.setAuthReady();
    }
  }

  // ── Token 回傳處理 ─────────────────────────────────────────
  async function handleTokenResponse(resp) {
    if (resp.error !== undefined) {
      console.error('Token error:', resp.error);
      return;
    }
    // 登入成功：讀取試算表資料
    await App.onSignedIn();
  }

  // ── 公開 API ──────────────────────────────────────────────
  function signIn() {
    if (gapi.client.getToken() === null) {
      tokenClient.requestAccessToken({ prompt: 'consent' });
    } else {
      tokenClient.requestAccessToken({ prompt: '' });
    }
  }

  function signOut() {
    const token = gapi.client.getToken();
    if (token !== null) {
      google.accounts.oauth2.revoke(token.access_token);
      gapi.client.setToken('');
    }
    App.onSignedOut();
  }

  function isSignedIn() {
    return gapi.client.getToken() !== null;
  }

  return { initGapi, initGis, signIn, signOut, isSignedIn };
})();

// ── 由 HTML script tag 的 onload 呼叫 ──────────────────────
function gapiLoaded() { Auth.initGapi(); }
function gisLoaded()  { Auth.initGis();  }