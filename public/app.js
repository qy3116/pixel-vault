/**
 * PixelVault V2.0 Production Frontend Controller (A+B Full Fusion)
 * Combines:
 * - Edition A: 4 curated themes, SVG optical liquid glass refraction, specular pointer glow,
 *   living animated pixel pets (unclipped fixed overlay FX), ZzFX 8-bit SFX, pixel square confetti,
 *   drag-to-reorder FLIP roster, and 3D holographic pixel pass cards.
 * - Edition B: Pure-offline RFC-6238 2FA TOTP authenticator + QR scan/export, burn-after-reading
 *   clipboard countdown, boss-key privacy shield, offline security audit radar & 2-year Google
 *   keep-alive reminders, and 365-day annual pixel dashboard with redacted PNG poster export.
 * - All V1.0 features preserved 100% (proportional rem scaling, bound phone, recovery codes,
 *   AES-256-GCM disk encryption, .pvault backup/restore, undo delete, strict focus isolation).
 */
(function () {
  'use strict';

  const {
    AVATAR_META,
    renderPixelAvatar,
    renderLivingAvatar,
    renderMiniIcon,
    getAvatarTone,
    getAvatarLabel,
    getAvatarQuotes,
    getAvatarTint
  } = window.PixelArt;
  const Storage = window.StorageClient;
  const Sound = window.PVSound;
  const Confetti = window.PVConfetti;
  const PetFx = window.PVPetFx;
  const Totp = window.PVTotp;
  const Audit = window.PVAudit;

  /* ------------------------------------------------------------------------
     1. Constants & Dynamic Date Utilities
     ------------------------------------------------------------------------ */
  const PURPOSE_OPTIONS = [
    { tag: 'API调试', icon: 'bolt', cls: 'pt-api' },
    { tag: '查邮件', icon: 'mail', cls: 'pt-mail' },
    { tag: 'Colab实验', icon: 'flask', cls: 'pt-colab' },
    { tag: '云盘同步', icon: 'cloud', cls: 'pt-drive' },
    { tag: '账单订阅', icon: 'card', cls: 'pt-bill' },
    { tag: '其他', icon: 'note', cls: 'pt-other' },
    { tag: '登录失败', icon: 'alert', cls: 'pt-fail', isFail: true }
  ];

  const DEFAULT_CATEGORIES = ['自建号', '购入号', '他人号', '其他'];
  const CATEGORY_TONES = {
    '自建号': 'cat-self',
    '购入号': 'cat-bought',
    '他人号': 'cat-shared'
  };
  const EXTRA_CAT_TONES = ['cat-custom-1', 'cat-custom-2', 'cat-custom-3', 'cat-self', 'cat-bought', 'cat-shared'];

  const STATUS_CYCLE = ['active', 'cooldown', 'attention'];
  const STATUS_META = {
    active: { label: '活跃', pillCls: 'status-active', ledCls: 'led-active' },
    cooldown: { label: '冷却中', pillCls: 'status-cooldown', ledCls: 'led-cooldown' },
    attention: { label: '需验证', pillCls: 'status-attention', ledCls: 'led-attention' }
  };

  const VALID_THEMES = ['light', 'dark', 'matcha', 'sakura', 'espresso', 'cyber'];
  const LIGHT_THEMES = new Set(['light', 'matcha', 'sakura']);
  const DARK_THEMES = new Set(['dark', 'espresso', 'cyber']);
  const VALID_THEME_MODES = ['auto', 'system', 'manual'];
  const THEME_NAMES = {
    light: '暖石液态玻璃',
    dark: '暮光星夜',
    matcha: '抹茶和纸',
    sakura: '樱花汽水',
    espresso: '焦糖拿铁暗黑',
    cyber: '像素霓虹夜'
  };
  const THEME_DOT_STYLES = {
    light: 'linear-gradient(135deg,#f7f4ee,#d6bfa4)',
    matcha: 'linear-gradient(135deg,#d8f0dc,#1d7a4f)',
    sakura: 'linear-gradient(135deg,#fde2ee,#be2c68)',
    dark: 'linear-gradient(135deg,#171c2b,#34d399)',
    espresso: 'linear-gradient(135deg,#2a1b14,#f5b352)',
    cyber: 'linear-gradient(135deg,#071316,#24f5a7)'
  };
  const ZOOM_CYCLE = ['auto', '85', '100', '115', '130'];
  const CLIP_CLEAR_CYCLE = [30, 60, 15, 0];
  const MONTH_EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const MAX_VISIBLE_TOASTS = 2;

  const pad2 = (n) => String(n).padStart(2, '0');

  function getTodayKey() {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }

  function getCurrentTimestampStr() {
    const now = new Date();
    return `${getTodayKey()} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  }

  function getCurrentDateTimeLocal() {
    const now = new Date();
    return `${getTodayKey()}T${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  }

  function getLast28Days() {
    const days = [];
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    for (let i = 27; i >= 0; i--) {
      const dt = new Date(base);
      dt.setDate(base.getDate() - i);
      const key = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
      days.push({ key, short: key.slice(5), isToday: i === 0 });
    }
    return days;
  }

  function formatShortLoginTime(ts) {
    if (!ts) return '尚无记录';
    const parts = ts.split(' ');
    return parts[0] === getTodayKey()
      ? `今天 ${parts[1] || ''}`.trim()
      : `${parts[0].slice(5)} ${parts[1] || ''}`.trim();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function maskPhone(phone) {
    const s = String(phone || '').trim();
    if (!s) return '未绑定';
    if (s.length <= 6) return '••••••';
    return s.slice(0, Math.min(6, s.length - 4)) + '****' + s.slice(-4);
  }

  function maskRecoveryCode(code) {
    const s = String(code || '').trim();
    if (!s) return '•••• ••••';
    return s.replace(/[A-Za-z0-9]/g, '•');
  }

  function parseRecoveryCodesText(text, existingCodes) {
    const prevByCode = new Map();
    if (Array.isArray(existingCodes)) {
      existingCodes.forEach((c) => {
        if (c && c.code) prevByCode.set(String(c.code).trim(), c);
      });
    }

    const rawTokens = [];
    for (const chunk of String(text || '').split(/[\r\n\t,;，；]+/)) {
      const trimmed = chunk.trim();
      if (!trimmed) continue;
      const subParts = trimmed.split(/\s{2,}/).map((s) => s.trim()).filter(Boolean);
      for (const part of subParts) rawTokens.push(part);
    }

    return rawTokens
      .map((line) => {
        const used = /[\[（(]\s*(?:used|已用|已使用)\s*[\]）)]|已使用|已用|^x\s+/i.test(line);
        const cleaned = line
          .replace(/[\[（(]\s*(?:used|已用|已使用)\s*[\]）)]/gi, '')
          .replace(/已使用|已用|^x\s+/gi, '')
          .replace(/^\d+[\.\)、]\s*/, '')
          .trim();
        if (!cleaned) return null;
        const prev = prevByCode.get(cleaned);
        return {
          code: cleaned,
          used,
          usedAt: used ? (prev && prev.usedAt ? prev.usedAt : getCurrentTimestampStr()) : null
        };
      })
      .filter(Boolean);
  }

  function formatRecoveryCodesText(codes) {
    if (!Array.isArray(codes) || !codes.length) return '';
    return codes.map((c) => (c.used ? `${c.code} (已用)` : c.code)).join('\n');
  }

  /* ------------------------------------------------------------------------
     2. Application State & Serialized Disk Persistence Queue
     ------------------------------------------------------------------------ */
  const state = {
    mode: Storage.getMode(),
    status: { encrypted: false, locked: false, dataDir: '', backupCount: 0, isDemo: false },
    isDemo: false,
    demoBannerDismissed: false,
    view: 'accounts',
    theme: 'light',
    themeMode: 'auto',
    lightTheme: 'light',
    darkTheme: 'dark',
    refract: true,
    sfx: true,
    clipClearSec: 30,
    zoomMode: 'auto',
    computedScalePct: 100,
    filter: 'all',
    statusFilter: 'all',
    categories: [...DEFAULT_CATEGORIES],
    editingCategoryIdx: null,
    tagFilter: '',
    search: '',
    selectedId: null,
    revealedPwd: false,
    revealedPhone: false,
    codesOpen: false,
    revealedCodes: false,
    editingCodes: false,
    noteOpen: false,
    editingNote: false,
    editingLogId: null,
    checkinDraft: '',
    selectedPurpose: 'API调试',
    timePickerOpen: false,
    customTimeValue: getCurrentDateTimeLocal(),
    modalAvatar: 'cat',
    avatarOnlyUnused: false,
    justAddedLogId: null,
    popKpi: false,
    popHeatDay: null,
    pendingImportMode: 'merge',
    dragId: null,
    holoFlipped: false,
    editingTotpAccId: null,
    batchTotpItems: [],
    batchTotpBatches: {},
    exportSelectedIds: [],
    exportDensity: 5,
    exportPageIdx: 0,
    exportBatches: [],
    lastSelectedDetailId: null,
    lastTotpStep: Math.floor(Date.now() / 30000),
    selectedYearDay: null,
    clipTimer: null,
    clipRemaining: 0,
    clipLastSecret: '',
    clipLastLabel: '',
    accounts: []
  };

  let saveQueue = Promise.resolve();
  let saveStatusTimer = null;

  function setSaveState(text, isBusy) {
    const el = $('saveStateText');
    if (el) {
      el.textContent = text;
      el.style.color = isBusy ? 'var(--accent-mint)' : '';
    }
  }

  function persistVault() {
    const snapshot = {
      schemaVersion: 3,
      isDemo: state.isDemo,
      prefs: {
        theme: state.theme,
        themeMode: state.themeMode,
        lightTheme: state.lightTheme,
        darkTheme: state.darkTheme,
        zoomMode: state.zoomMode,
        refract: state.refract,
        sfx: state.sfx,
        clipClearSec: state.clipClearSec,
        categories: state.categories
      },
      accounts: state.accounts
    };

    setSaveState('正在写入本地磁盘...', true);
    saveQueue = saveQueue
      .then(async () => {
        const res = await Storage.saveVault(snapshot);
        if (res && res.status) state.status = res.status;
        clearTimeout(saveStatusTimer);
        setSaveState('已安全保存至本地', true);
        saveStatusTimer = setTimeout(() => {
          setSaveState(state.status.encrypted ? 'AES-256-GCM 磁盘加密已启用' : '本地实时持久化就绪', false);
        }, 1600);
        updateVaultModalStatusUI();
      })
      .catch((err) => {
        setSaveState(`保存失败: ${err.message}`, false);
        showToast(`保存失败：${err.message}`);
      });
    return saveQueue;
  }

  /* ------------------------------------------------------------------------
     3. Proportional Window Scaling Engine
     ------------------------------------------------------------------------ */
  function applyProportionalScale() {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 820;
    let scale;
    if (state.zoomMode === 'auto') {
      if (w < 720) {
        scale = Math.max(0.82, Math.min(0.95, w / 720));
      } else {
        const raw = Math.min(w / 1280, h / 780);
        scale = Math.max(0.80, Math.min(1.42, raw));
      }
    } else {
      scale = Number(state.zoomMode) / 100;
    }

    const rootPx = (16 * scale).toFixed(2);
    document.documentElement.style.fontSize = `${rootPx}px`;
    state.computedScalePct = Math.round(scale * 100);
    renderScaleButton();
  }

  function renderScaleButton() {
    const btn = $('scaleToggleBtn');
    if (!btn) return;
    const label = state.zoomMode === 'auto' ? `AUTO ${state.computedScalePct}%` : `FIX ${state.zoomMode}%`;
    btn.innerHTML = `${renderMiniIcon('scale')}<span>${label}</span>`;
    btn.title = `当前比例：${label}（点击切换自动同比例适配 / 固定比例）`;
  }

  /* ------------------------------------------------------------------------
     4. DOM References, Focus Isolation, Clipboard Burn-After-Reading & Helpers
     ------------------------------------------------------------------------ */
  const $ = (id) => document.getElementById(id);
  const appShell = $('appShell');
  const appContent = $('appContent');
  const demoBanner = $('demoBanner');
  const searchInput = $('searchInput');
  const searchClearBtn = $('searchClearBtn');
  const refractToggleBtn = $('refractToggleBtn');
  const sfxToggleBtn = $('sfxToggleBtn');
  const privacyToggleBtn = $('privacyToggleBtn');
  const vaultCenterBtn = $('vaultCenterBtn');
  const quickLockBtn = $('quickLockBtn');
  const statusFilterBarEl = $('statusFilterBar');
  const filterTabsEl = $('filterTabs');
  const activeTagBanner = $('activeTagBanner');
  const activeTagText = $('activeTagText');
  const rosterCountBadge = $('rosterCountBadge');
  const rosterListEl = $('rosterList');
  const detailPaneEl = $('detailPane');
  const totpWallPaneEl = $('totpWallPane');
  const dashboardPaneEl = $('dashboardPane');
  const accountsWorkspace = $('accountsWorkspace');
  const totpWallWorkspace = $('totpWallWorkspace');
  const dashboardWorkspace = $('dashboardWorkspace');
  const appearanceToggleBtn = $('appearanceToggleBtn');
  const appearancePopover = $('appearancePopover');
  const footerStatsEl = $('footerStats');
  const runtimeBadgeEl = $('runtimeBadge');
  const accountModalBackdrop = $('accountModalBackdrop');
  const accountForm = $('accountForm');
  const avatarPickerEl = $('avatarPicker');
  const categoryModalBackdrop = $('categoryModalBackdrop');
  const vaultModalBackdrop = $('vaultModalBackdrop');
  const holoModalBackdrop = $('holoModalBackdrop');
  const totpModalBackdrop = $('totpModalBackdrop');
  const batchTotpModalBackdrop = $('batchTotpModalBackdrop');
  const batchExportModalBackdrop = $('batchExportTotpModalBackdrop');
  const posterModalBackdrop = $('posterModalBackdrop');
  const lockScreen = $('lockScreen');
  const toastHost = $('toastHost');

  function setAppearancePopoverOpen(force) {
    if (!appearancePopover || !appearanceToggleBtn) return;
    const next = typeof force === 'boolean' ? force : !appearancePopover.classList.contains('open');
    appearancePopover.classList.toggle('open', next);
    appearanceToggleBtn.classList.toggle('open', next);
    appearanceToggleBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
  }

  function syncOverlayIsolation() {
    const anyOverlayOpen =
      lockScreen.classList.contains('open') ||
      accountModalBackdrop.classList.contains('open') ||
      categoryModalBackdrop.classList.contains('open') ||
      vaultModalBackdrop.classList.contains('open') ||
      holoModalBackdrop.classList.contains('open') ||
      totpModalBackdrop.classList.contains('open') ||
      batchTotpModalBackdrop.classList.contains('open') ||
      batchExportModalBackdrop.classList.contains('open') ||
      posterModalBackdrop.classList.contains('open') ||
      appShell.classList.contains('privacy-blur');
    if (anyOverlayOpen) setAppearancePopoverOpen(false);
    if (appContent) appContent.inert = anyOverlayOpen;
    document.body.classList.toggle('modal-open', anyOverlayOpen);
  }

  const systemDarkQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;

  function isSystemDark() {
    return Boolean(systemDarkQuery && systemDarkQuery.matches);
  }

  function isNightTime() {
    const h = new Date().getHours();
    return h >= 19 || h < 7;
  }

  function resolveEffectiveTheme() {
    if (state.themeMode === 'manual') {
      return VALID_THEMES.includes(state.theme) ? state.theme : 'light';
    }
    const wantDark = state.themeMode === 'system'
      ? isSystemDark()
      : (isSystemDark() || isNightTime());
    return wantDark
      ? (DARK_THEMES.has(state.darkTheme) ? state.darkTheme : 'dark')
      : (LIGHT_THEMES.has(state.lightTheme) ? state.lightTheme : 'light');
  }

  function applyThemeAndEffectsUI() {
    const activeTheme = resolveEffectiveTheme();
    appShell.setAttribute('data-theme', activeTheme);
    appShell.classList.toggle('dark', DARK_THEMES.has(activeTheme));
    appShell.classList.toggle('refract-on', Boolean(state.refract));
    Sound.setEnabled(state.sfx);

    const isAutoLike = state.themeMode !== 'manual';
    document.querySelectorAll('#themeModeGroup [data-theme-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-theme-mode') === state.themeMode);
    });
    document.querySelectorAll('#themeSwatches [data-theme-pick]').forEach((btn) => {
      const id = btn.getAttribute('data-theme-pick');
      btn.classList.toggle('active', id === activeTheme);
      const badge = btn.querySelector('[data-role-for]');
      if (badge) {
        if (isAutoLike && id === state.lightTheme) {
          badge.textContent = '☀️';
          badge.title = '日间 / 浅色系统偏好皮肤';
          badge.classList.add('visible');
        } else if (isAutoLike && id === state.darkTheme) {
          badge.textContent = '🌙';
          badge.title = '夜间 / 深色系统偏好皮肤';
          badge.classList.add('visible');
        } else {
          badge.textContent = '';
          badge.classList.remove('visible');
        }
      }
    });

    const dot = $('appearanceThemeDot');
    if (dot) dot.style.background = THEME_DOT_STYLES[activeTheme] || THEME_DOT_STYLES.light;
    const nameEl = $('appearanceThemeName');
    if (nameEl) {
      const suffix = state.themeMode === 'auto' ? ' · 智能' : state.themeMode === 'system' ? ' · 系统' : '';
      nameEl.textContent = `${THEME_NAMES[activeTheme] || activeTheme}${suffix}`;
    }
    const hintEl = $('themeAutoHint');
    if (hintEl) {
      if (state.themeMode === 'auto') {
        const reason = isSystemDark() ? '系统已开启深色' : isNightTime() ? '当前为夜间 (19:00–07:00)' : '当前为日间浅色';
        hintEl.textContent = `${reason} · 点击浅/深色卡片可分别定制日/夜皮肤`;
      } else if (state.themeMode === 'system') {
        hintEl.textContent = `当前系统为${isSystemDark() ? '深色' : '浅色'}外观 · 点击浅/深色卡片可分别定制`;
      } else {
        hintEl.textContent = '已固定手动主题，不随系统或时间自动切换';
      }
    }

    if (refractToggleBtn) {
      refractToggleBtn.classList.toggle('active', Boolean(state.refract));
      refractToggleBtn.title = state.refract ? '光学折射液态玻璃：开启（点击切换柔和毛玻璃）' : '光学折射液态玻璃：关闭（点击开启 SVG 光学折射）';
    }
    if (sfxToggleBtn) {
      sfxToggleBtn.classList.toggle('active', Boolean(state.sfx));
      const sfxSlot = $('sfxIconSlot');
      if (sfxSlot) sfxSlot.innerHTML = renderMiniIcon(state.sfx ? 'soundOn' : 'soundOff', 'px-mini-icon');
      sfxToggleBtn.title = state.sfx ? '8-bit 微交互音效：开启（点击静音）' : '8-bit 微交互音效：已静音（点击开启）';
    }
    const durBtn = $('clipDurationBtn');
    if (durBtn) {
      durBtn.textContent = state.clipClearSec > 0 ? `⏳ ${state.clipClearSec}S` : '⏳ 关闭';
      durBtn.title = state.clipClearSec > 0
        ? `复制密码 / 2FA / 恢复码后 ${state.clipClearSec} 秒自动清空剪贴板（点击切换）`
        : '剪贴板自动清空已关闭（点击重新启用）';
    }
  }

  function normalizeClientCategories(rawCats, accounts) {
    const seen = new Set();
    const out = [];
    const add = (val) => {
      const clean = String(val ?? '').trim().slice(0, 24);
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      out.push(clean);
    };
    if (Array.isArray(rawCats) && rawCats.length) {
      rawCats.forEach((c) => { if (out.length < 30) add(c); });
    }
    if (!out.length) DEFAULT_CATEGORIES.forEach(add);
    (accounts || []).forEach((a) => {
      if (out.length < 30 && a && a.category) add(a.category);
    });
    return out;
  }

  function getCategoryToneCls(cat) {
    if (CATEGORY_TONES[cat]) return CATEGORY_TONES[cat];
    const idx = state.categories.indexOf(cat);
    return EXTRA_CAT_TONES[Math.max(0, idx) % EXTRA_CAT_TONES.length];
  }

  function matchesStatusFilter(acc, stFilter) {
    const st = acc.status || 'active';
    if (stFilter === 'active') return st === 'active';
    if (stFilter === 'inactive') return st !== 'active';
    if (stFilter === 'cooldown') return st === 'cooldown';
    if (stFilter === 'attention') return st === 'attention';
    return true;
  }

  function matchesFilterTab(acc, filter) {
    if (filter === 'pinned') return Boolean(acc.pinned);
    if (filter === 'totp') return Boolean(acc.totpSecret);
    if (String(filter || '').startsWith('cat:')) {
      return acc.category === filter.slice(4);
    }
    return true;
  }

  function getFilteredAccounts() {
    const q = state.search.trim().toLowerCase();
    return state.accounts
      .filter((acc) => {
        if (!matchesStatusFilter(acc, state.statusFilter)) return false;
        if (!matchesFilterTab(acc, state.filter)) return false;
        if (state.tagFilter && !(acc.tags || []).includes(state.tagFilter)) return false;
        if (!q) return true;
        const hitBasic =
          (acc.alias || '').toLowerCase().includes(q) ||
          (acc.email || '').toLowerCase().includes(q) ||
          (acc.phone || '').toLowerCase().includes(q) ||
          (acc.recoveryEmail || '').toLowerCase().includes(q) ||
          (acc.category || '').toLowerCase().includes(q) ||
          (acc.tags || []).some((t) => t.toLowerCase().includes(q)) ||
          (acc.note || '').toLowerCase().includes(q);
        const hitLogs = (acc.logs || []).some(
          (l) => (l.memo || '').toLowerCase().includes(q) || (l.actionTag || '').toLowerCase().includes(q)
        );
        return hitBasic || hitLogs;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }

  function computeHeatmapMap(acc) {
    const counts = Object.assign({}, acc.baseActivity || {});
    (acc.logs || []).forEach((l) => {
      const day = (l.timestamp || '').slice(0, 10);
      if (day) counts[day] = (counts[day] || 0) + 1;
    });
    return counts;
  }

  function computeHeatmapFailMap(acc) {
    const fails = {};
    (acc.logs || []).forEach((l) => {
      if (l && l.actionTag === '登录失败') {
        const day = (l.timestamp || '').slice(0, 10);
        if (day) fails[day] = (fails[day] || 0) + 1;
      }
    });
    return fails;
  }

  function getMonthLogins(acc) {
    const prefix = getTodayKey().slice(0, 7);
    const counts = computeHeatmapMap(acc);
    return Object.keys(counts).reduce((sum, k) => sum + (k.startsWith(prefix) ? counts[k] : 0), 0);
  }

  const getPurposeMeta = (tag) => PURPOSE_OPTIONS.find((p) => p.tag === tag) || PURPOSE_OPTIONS[PURPOSE_OPTIONS.length - 1];

  function showToast(message, opts) {
    const options = opts || {};
    while (toastHost.children.length >= MAX_VISIBLE_TOASTS) {
      toastHost.removeChild(toastHost.firstElementChild);
    }
    const el = document.createElement('div');
    el.className = 'toast-item liquid-glass';
    el.innerHTML = `${renderMiniIcon('check')}<span>${escapeHtml(message)}</span>`;
    if (options.undoAction) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-undo';
      btn.textContent = '撤销';
      btn.addEventListener('click', () => {
        if (state.status.locked) return;
        options.undoAction();
        el.remove();
      });
      el.appendChild(btn);
    }
    toastHost.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, options.undoAction ? 4500 : 2500);
  }

  function startClipboardCountdown(secretText, label) {
    if (state.clipClearSec <= 0) return;
    if (state.clipTimer) clearInterval(state.clipTimer);
    state.clipLastSecret = secretText;
    state.clipLastLabel = label;
    state.clipRemaining = state.clipClearSec;

    const pill = $('clipCountdownPill');
    const txt = $('clipCountdownText');
    const fill = $('clipBarFill');
    if (pill) pill.classList.add('active');

    const updateUI = () => {
      if (txt) txt.textContent = `⏳ ${state.clipLastLabel} · ${state.clipRemaining}s 后清空`;
      if (fill) fill.style.width = `${Math.max(0, (state.clipRemaining / state.clipClearSec) * 100)}%`;
    };
    updateUI();

    state.clipTimer = setInterval(() => {
      state.clipRemaining -= 1;
      if (state.clipRemaining <= 0) {
        wipeClipboardNow(true);
      } else {
        updateUI();
      }
    }, 1000);
  }

  async function wipeClipboardNow(isAuto) {
    if (state.clipTimer) {
      clearInterval(state.clipTimer);
      state.clipTimer = null;
    }
    const expected = state.clipLastSecret;
    state.clipRemaining = 0;
    state.clipLastSecret = '';
    const pill = $('clipCountdownPill');
    if (pill) pill.classList.remove('active');
    await Storage.clearClipboard(expected);
    Sound.wipe();
    showToast(isAuto ? '🧹 倒计时结束，剪贴板敏感内容已自动清空' : '🧹 已手动清空剪贴板');
  }

  function copyText(text, label, isSensitive) {
    if (!text) {
      showToast(`暂无可复制的${label}`);
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
    Sound.copy();
    if (isSensitive && state.clipClearSec > 0) {
      startClipboardCountdown(text, label.trim());
      showToast(`已复制${label} · ${state.clipClearSec}s 后自动清空剪贴板`);
    } else {
      showToast(`已复制${label}到剪贴板`);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:absolute;left:-9999px;';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    ta.remove();
  }

  /* ------------------------------------------------------------------------
     5. Renderers — Static Icons, Status, Audit Badge, View Switching
     ------------------------------------------------------------------------ */
  function renderStaticIcons() {
    const appSlot = $('appearanceIconSlot');
    if (appSlot) appSlot.innerHTML = renderMiniIcon('palette', 'px-mini-icon');
    const refSlot = $('refractIconSlot');
    if (refSlot) refSlot.innerHTML = renderMiniIcon('refract', 'px-mini-icon');
    const sfxSlot = $('sfxIconSlot');
    if (sfxSlot) sfxSlot.innerHTML = renderMiniIcon(state.sfx ? 'soundOn' : 'soundOff', 'px-mini-icon');
    privacyToggleBtn.innerHTML = renderMiniIcon('privacy', 'px-mini-icon-lg');
    vaultCenterBtn.innerHTML = renderMiniIcon('shield', 'px-mini-icon-lg');
    quickLockBtn.innerHTML = renderMiniIcon('lock', 'px-mini-icon-lg');
    const modalIcon = $('vaultModalIcon');
    if (modalIcon) modalIcon.innerHTML = renderMiniIcon('shield', 'px-mini-icon-lg');
  }

  function renderFooterStats() {
    const totalLogins = state.accounts.reduce((sum, a) => sum + (Number(a.loginCount) || 0), 0);
    footerStatsEl.textContent = `${state.accounts.length} ACCOUNTS · ${totalLogins} LOGINS`;
    const modeLabel =
      state.mode === 'electron' ? 'DESKTOP APP' : state.mode === 'local-server' ? 'LOCAL WINDOW' : 'BROWSER DEMO';
    runtimeBadgeEl.textContent = `${modeLabel} · ${state.status.encrypted ? 'AES-256' : '在线'}`;
    quickLockBtn.style.display = state.status.encrypted ? 'inline-flex' : 'none';
    demoBanner.classList.toggle('visible', Boolean(state.isDemo && !state.demoBannerDismissed));

    // Update 2FA Wall Badge in top view switcher
    const totpCount = state.accounts.filter((a) => Boolean(a.totpSecret)).length;
    const wallBadge = $('totpWallBadge');
    if (wallBadge) wallBadge.textContent = String(totpCount);
  }

  function switchView(nextView) {
    const safeView = ['accounts', 'totpwall', 'dashboard'].includes(nextView) ? nextView : 'accounts';
    state.view = safeView;
    setAppearancePopoverOpen(false);
    document.querySelectorAll('#viewNav .nav-tab').forEach((tab) => {
      const active = tab.getAttribute('data-view') === safeView;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    accountsWorkspace.style.display = safeView === 'accounts' ? '' : 'none';
    totpWallWorkspace.style.display = safeView === 'totpwall' ? '' : 'none';
    dashboardWorkspace.style.display = safeView === 'dashboard' ? '' : 'none';
    renderAll();
  }

  function jumpToAccount(accId) {
    state.selectedId = accId;
    if (!getFilteredAccounts().some((a) => a.id === accId)) {
      state.filter = 'all';
      state.statusFilter = 'all';
      state.tagFilter = '';
      state.search = '';
      searchInput.value = '';
      searchClearBtn.classList.remove('visible');
      syncFilterTabUI();
    }
    resetDetailTransientState();
    switchView('accounts');
    if (detailPaneEl) detailPaneEl.scrollTop = 0;
  }

  function renderStatusFilterBar() {
    if (!statusFilterBarEl) return;
    const activeCnt = state.accounts.filter((a) => (a.status || 'active') === 'active').length;
    const cooldownCnt = state.accounts.filter((a) => a.status === 'cooldown').length;
    const attentionCnt = state.accounts.filter((a) => a.status === 'attention').length;
    const inactiveCnt = cooldownCnt + attentionCnt;
    const counts = { active: activeCnt, inactive: inactiveCnt, cooldown: cooldownCnt, attention: attentionCnt };

    statusFilterBarEl.querySelectorAll('[data-sf-cnt]').forEach((el) => {
      const k = el.getAttribute('data-sf-cnt');
      el.textContent = String(counts[k] || 0);
    });
    statusFilterBarEl.querySelectorAll('.status-ftab').forEach((btn) => {
      const sf = btn.getAttribute('data-status-filter');
      const isAct = sf === state.statusFilter;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
      if (sf === 'inactive') btn.classList.toggle('has-items', inactiveCnt > 0);
      if (sf === 'attention') btn.classList.toggle('has-items', attentionCnt > 0);
    });
  }

  function syncFilterTabUI() {
    renderStatusFilterBar();
    if (!filterTabsEl) return;
    if (String(state.filter).startsWith('cat:')) {
      const catName = state.filter.slice(4);
      if (!state.categories.includes(catName)) state.filter = 'all';
    }
    const baseTabs = [
      { key: 'all', label: '全部' },
      { key: 'pinned', label: '⭐ 常用' },
      { key: 'totp', label: '🔐 2FA' }
    ];
    const catTabs = state.categories.map((c) => ({ key: `cat:${c}`, label: c }));
    const allTabs = baseTabs.concat(catTabs);

    filterTabsEl.innerHTML =
      allTabs
        .map((t) => {
          const isAct = t.key === state.filter;
          return `<button class="filter-tab${isAct ? ' active' : ''}" data-filter="${escapeHtml(t.key)}" type="button" role="tab" aria-selected="${isAct ? 'true' : 'false'}">${escapeHtml(t.label)}</button>`;
        })
        .join('') +
      `<button id="openCategoryModalBtn" class="filter-tab filter-tab-manage" type="button" title="新建、修改或排序账号分组">⚙️ 分组</button>`;

    filterTabsEl.querySelectorAll('.filter-tab[data-filter]').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.filter = tab.getAttribute('data-filter');
        Sound.click();
        renderAll();
      });
    });
    const mgrBtn = $('openCategoryModalBtn');
    if (mgrBtn) {
      mgrBtn.addEventListener('click', () => {
        Sound.click();
        openCategoryModal();
      });
    }
  }

  /* ------------------------------------------------------------------------
     6. View 1 — Roster (Living Pets + FLIP Drag-to-Reorder) & Account Detail
     ------------------------------------------------------------------------ */
  function renderRoster(filtered, animateFlip) {
    rosterCountBadge.textContent = `${filtered.length} / ${state.accounts.length}`;
    activeTagBanner.classList.toggle('visible', Boolean(state.tagFilter));
    if (state.tagFilter) activeTagText.textContent = `TAG: ${state.tagFilter}`;

    const prevRects = new Map();
    if (animateFlip) {
      rosterListEl.querySelectorAll('.roster-card').forEach((el) => {
        prevRects.set(el.getAttribute('data-acc-id'), el.getBoundingClientRect());
      });
    }

    if (!filtered.length) {
      rosterListEl.innerHTML = state.accounts.length
        ? `
          <div class="roster-empty">
            <div class="avatar-tile avatar-tile-sm tone-ghost">${renderLivingAvatar('ghost', 'happy')}</div>
            <div>没有找到匹配的账号或备注</div>
            <button id="resetFiltersBtn" class="mini-action-btn liquid-pill" type="button">重置全部筛选</button>
          </div>`
        : `
          <div class="roster-empty">
            <div class="avatar-tile avatar-tile-sm tone-cat">${renderLivingAvatar('cat', 'happy')}</div>
            <div>还没有任何 Google 账号</div>
            <button id="emptyAddBtn" class="mini-action-btn jelly-btn-primary" type="button">+ 新建第一个账号</button>
          </div>`;

      const resetBtn = $('resetFiltersBtn');
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          state.search = '';
          state.filter = 'all';
          state.statusFilter = 'all';
          state.tagFilter = '';
          searchInput.value = '';
          searchClearBtn.classList.remove('visible');
          syncFilterTabUI();
          Sound.click();
          renderAll();
        });
      }
      const emptyAddBtn = $('emptyAddBtn');
      if (emptyAddBtn) emptyAddBtn.addEventListener('click', () => openAccountModal(null));
      return;
    }

    rosterListEl.innerHTML = filtered
      .map((acc) => {
        const isSel = acc.id === state.selectedId;
        const st = STATUS_META[acc.status] || STATUS_META.active;
        const popCls = isSel && state.popKpi ? ' pop' : '';
        const safeCount = Number(acc.loginCount) || 0;
        const mood = Audit.getPetMood(acc);
        const rarity = Audit.getAccountRarity(safeCount);
        const stCls = acc.status === 'attention' ? ' is-attention' : acc.status === 'cooldown' ? ' is-cooldown' : '';
        const statusPillHtml = acc.status === 'attention'
          ? '<span class="tiny-badge rose">⚠ 需验证</span>'
          : acc.status === 'cooldown'
            ? '<span class="tiny-badge amber">⏳ 冷却中</span>'
            : '';

        return `
          <div class="roster-card${isSel ? ' selected' : ''}${stCls}" role="button" tabindex="0" draggable="true" data-acc-id="${escapeHtml(acc.id)}" style="--card-tint:${getAvatarTint(acc.avatar)};"${isSel ? ' aria-current="true"' : ''}>
            <div class="avatar-tile avatar-tile-sm ${getAvatarTone(acc.avatar)}">
              ${renderLivingAvatar(acc.avatar, mood.type)}
              <span class="mood-bubble font-pixel ${mood.cls}">${mood.badge}</span>
            </div>
            <div class="roster-info">
              <div class="roster-top-line">
                <span class="roster-alias">${escapeHtml(acc.alias)}</span>
                ${acc.pinned ? '<span style="font-size:0.65rem;flex-shrink:0;" title="常用置顶">⭐</span>' : ''}
              </div>
              <span class="roster-email font-code">${escapeHtml(acc.email)}</span>
              <div class="roster-sub-pills">
                ${statusPillHtml}
                <span class="tiny-badge">${escapeHtml(acc.category)}</span>
                ${acc.totpSecret ? '<span class="tiny-badge mint font-pixel">2FA</span>' : ''}
                <span class="rarity-pill font-pixel ${rarity.cls}">LV.${rarity.lv}</span>
              </div>
            </div>
            <div class="roster-right">
              <span class="roster-login-badge font-pixel${popCls}">×${safeCount}</span>
              <span title="${st.label}"><span class="pixel-led ${st.ledCls}"></span></span>
            </div>
            <div class="roster-quick-actions" aria-label="快捷复制">
              <button type="button" class="roster-qbtn" data-qcopy="email" data-qacc="${escapeHtml(acc.id)}" title="直复制 Gmail">📧</button>
              <button type="button" class="roster-qbtn" data-qcopy="pwd" data-qacc="${escapeHtml(acc.id)}" title="直复制密码（自动焚毁剪贴板）">🔑</button>
              ${acc.totpSecret ? `<button type="button" class="roster-qbtn q-totp font-pixel" data-qcopy="totp" data-qacc="${escapeHtml(acc.id)}" title="直复制实时 6 位 2FA 验证码">2FA</button>` : ''}
            </div>
          </div>`;
      })
      .join('');

    rosterListEl.querySelectorAll('.roster-qbtn').forEach((qbtn) => {
      qbtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const kind = qbtn.getAttribute('data-qcopy');
        const target = state.accounts.find((a) => a.id === qbtn.getAttribute('data-qacc'));
        if (!target) return;
        if (kind === 'email') {
          copyText(target.email, `「${target.alias}」Gmail`, false);
        } else if (kind === 'pwd') {
          if (target.password) copyText(target.password, `「${target.alias}」密码`, true);
          else showToast(`「${target.alias}」尚未设置密码`);
        } else if (kind === 'totp') {
          const cur = Totp.generateTotp(target.totpSecret);
          if (cur.code) copyText(cur.code, `「${target.alias}」2FA (${cur.formatted})`, true);
        }
      });
    });

    rosterListEl.querySelectorAll('.roster-card').forEach((btn) => {
      const id = btn.getAttribute('data-acc-id');
      const selectCard = () => {
        if (id !== state.selectedId) {
          state.selectedId = id;
          resetDetailTransientState();
          Sound.click();
          renderAll();
        }
      };
      btn.addEventListener('click', selectCard);
      btn.addEventListener('keydown', (e) => {
        if (e.target !== btn) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectCard();
        }
      });

      // Drag-to-reorder with FLIP glide
      btn.addEventListener('dragstart', (e) => {
        state.dragId = id;
        btn.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', id);
        }
      });
      btn.addEventListener('dragend', () => {
        btn.classList.remove('dragging');
        state.dragId = null;
        rosterListEl.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
      });
      btn.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (state.dragId && state.dragId !== id) btn.classList.add('drag-over');
      });
      btn.addEventListener('dragleave', () => btn.classList.remove('drag-over'));
      btn.addEventListener('drop', (e) => {
        e.preventDefault();
        btn.classList.remove('drag-over');
        if (!state.dragId || state.dragId === id) return;
        const fromIdx = state.accounts.findIndex((a) => a.id === state.dragId);
        const toIdx = state.accounts.findIndex((a) => a.id === id);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

        const targetAcc = state.accounts[toIdx];
        const [moved] = state.accounts.splice(fromIdx, 1);
        // Align pinned flag with drop target so dragging into/out of pinned area stays exactly where dropped!
        moved.pinned = Boolean(targetAcc.pinned);
        const newTargetIdx = state.accounts.findIndex((a) => a.id === id);
        const insertIdx = fromIdx < toIdx ? newTargetIdx + 1 : newTargetIdx;
        state.accounts.splice(insertIdx, 0, moved);
        Sound.click();
        renderRoster(getFilteredAccounts(), true);
        if (state.selectedId === moved.id) renderDetail(moved);
        persistVault();
        showToast(`已调整「${moved.alias}」排序`);
      });
    });

    // Smooth FLIP transition
    if (animateFlip && prevRects.size) {
      rosterListEl.querySelectorAll('.roster-card').forEach((el) => {
        const prev = prevRects.get(el.getAttribute('data-acc-id'));
        if (!prev) return;
        const next = el.getBoundingClientRect();
        const dy = prev.top - next.top;
        if (Math.abs(dy) > 1) {
          el.style.transition = 'none';
          el.style.transform = `translateY(${dy}px)`;
          requestAnimationFrame(() => {
            el.style.transition = 'transform 0.34s cubic-bezier(.22, 1, .36, 1)';
            el.style.transform = '';
          });
        }
      });
    }
  }

  function resetDetailTransientState() {
    state.revealedPwd = false;
    state.revealedPhone = false;
    state.codesOpen = false;
    state.revealedCodes = false;
    state.editingCodes = false;
    state.noteOpen = false;
    state.editingNote = false;
    state.editingLogId = null;
    state.checkinDraft = '';
    state.justAddedLogId = null;
    state.popKpi = false;
    state.popHeatDay = null;
  }

  function renderDetail(acc) {
    if (!acc) {
      state.lastSelectedDetailId = null;
      detailPaneEl.style.removeProperty('--pet-tint');
      detailPaneEl.innerHTML = `
        <div class="roster-empty" style="margin:auto;">
          <div class="avatar-tile avatar-tile-lg tone-ghost">${renderLivingAvatar('ghost', 'happy')}</div>
          <div style="font-size:0.9rem;font-weight:600;color:var(--ink-1);">欢迎来到 PIXEL VAULT V3.0</div>
          <div>点击右上角「新建账号」录入第一个 Google 账号，或点击盾牌图标导入本地备份</div>
          <button id="welcomeAddBtn" class="add-btn jelly-btn-primary" type="button" style="margin-top:0.4rem;">+ 立即新建账号</button>
        </div>`;
      const btn = $('welcomeAddBtn');
      if (btn) btn.addEventListener('click', () => openAccountModal(null));
      return;
    }

    const switchedAccount = state.lastSelectedDetailId !== acc.id;
    state.lastSelectedDetailId = acc.id;
    detailPaneEl.style.setProperty('--pet-tint', getAvatarTint(acc.avatar));

    const st = STATUS_META[acc.status] || STATUS_META.active;
    const mood = Audit.getPetMood(acc);
    const safeCount = Number(acc.loginCount) || 0;
    const rarity = Audit.getAccountRarity(safeCount);
    const dormantDays = Audit.getDormantDays(acc);
    const pwdStrength = Audit.analyzePassword(acc.password);
    const totp = acc.totpSecret ? Totp.generateTotp(acc.totpSecret) : null;

    const days28 = getLast28Days();
    const heatCounts = computeHeatmapMap(acc);
    const heatFails = computeHeatmapFailMap(acc);
    const activeDays = days28.filter((d) => (heatCounts[d.key] || 0) > 0).length;
    const failDays = days28.filter((d) => (heatFails[d.key] || 0) > 0).length;
    const monthLogins = getMonthLogins(acc);
    const curMonthLabel = MONTH_EN[new Date().getMonth()];
    const logs = Array.isArray(acc.logs) ? acc.logs : [];
    const lastLoginStr = logs.length ? formatShortLoginTime(logs[0].timestamp) : '尚无记录';
    const maskedPwd = '•'.repeat(Math.max(10, (acc.password || '').length));
    const q = state.search.trim().toLowerCase();

    const codes = Array.isArray(acc.recoveryCodes) ? acc.recoveryCodes : [];
    const totalCodes = codes.length;
    const unusedCodes = codes.filter((c) => !c.used).length;
    const codesPillTone = totalCodes > 0 && unusedCodes <= 2 ? ' warn' : totalCodes > 0 ? ' mint' : '';
    const codesPillText = totalCodes ? `恢复码 ${unusedCodes}/${totalCodes} 可用` : '恢复码（未录入）';

    const totpCardHtml = totp
      ? `
        <div id="liveTotpCard" class="totp-inline-card${totp.remaining <= 7 ? ' expiring' : ''}">
          <div class="totp-inline-left">
            <div class="totp-ring-wrap">
              <svg viewBox="0 0 42 42" aria-hidden="true">
                <circle cx="21" cy="21" r="17" fill="none" stroke="rgba(120,113,108,0.20)" stroke-width="3.6"/>
                <circle id="totpRingArc" cx="21" cy="21" r="17" fill="none" stroke="${totp.remaining <= 7 ? 'var(--accent-amber)' : 'var(--accent-mint)'}" stroke-width="3.6" stroke-linecap="round"
                  stroke-dasharray="106.8" stroke-dashoffset="${(106.8 * (1 - totp.remaining / 30)).toFixed(1)}"/>
              </svg>
              <span id="totpSecText" class="totp-sec-text font-pixel">${totp.remaining}s</span>
            </div>
            <div>
              <div style="font-size:max(10px,0.66rem);color:var(--ink-3);font-weight:600;">离线 2FA 动态验证码 · RFC-6238 TOTP</div>
              <div class="totp-code-row">
                <button id="totpDigitsBtn" type="button" class="totp-code-btn font-code" title="点击复制 6 位 2FA 验证码">${totp.formatted}</button>
                <button id="totpNextBtn" type="button" class="totp-next-pill font-code${totp.remaining <= 7 ? ' visible' : ''}" title="即将生效的下一组 6 位码，点击提前复制">下组 ${totp.nextFormatted}</button>
              </div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">
            <button id="copyTotpBtn" type="button" class="mini-action-btn mint">${renderMiniIcon('copy')}<span>复制 2FA</span></button>
            <button id="openTotpModalBtn" type="button" class="mini-action-btn liquid-pill">${renderMiniIcon('qr')}<span>二维码 / 更换</span></button>
          </div>
        </div>`
      : `
        <div class="totp-inline-card" style="border-style:dashed;border-color:var(--divider-strong);">
          <div style="display:flex;align-items:center;gap:0.55rem;min-width:0;">
            ${renderMiniIcon('qr', 'px-mini-icon-lg')}
            <span style="font-size:max(11px,0.74rem);color:var(--ink-2);">尚未绑定离线 2FA 动态码（支持 Ctrl+V 粘贴 Google 验证器二维码截图或 Base32 密钥）</span>
          </div>
          <button id="openTotpModalBtn" type="button" class="mini-action-btn mint">📷 扫码绑定 2FA</button>
        </div>`;

    const heatmapCellsHtml = days28
      .map((day, idx) => {
        const cnt = heatCounts[day.key] || 0;
        const failCnt = heatFails[day.key] || 0;
        const hasFail = failCnt > 0;
        const level = hasFail ? Math.min(4, Math.max(1, cnt)) : Math.min(4, cnt);
        const tipPos = idx < 5 ? ' tip-left' : idx > 22 ? ' tip-right' : '';
        const cls = `heat-cell${hasFail ? ' has-fail' : ''}${day.isToday ? ' is-today' : ''}${tipPos}${state.popHeatDay === day.key ? ' pop' : ''}`;
        const tipText = hasFail ? `${day.short} · ${cnt}次（含失败${failCnt}）` : `${day.short} · ${cnt}次`;
        const ariaText = hasFail ? `${day.short} ${cnt}次登录，含${failCnt}次登录失败` : `${day.short} ${cnt}次登录`;
        return `<button type="button" class="${cls}" data-day="${day.key}" data-level="${level}"${hasFail ? ' data-fail="true"' : ''} aria-label="${ariaText}"><span class="heat-tooltip font-code">${tipText}</span></button>`;
      })
      .join('');

    const purposePillsHtml = PURPOSE_OPTIONS.map(
      (p) =>
        `<button type="button" class="purpose-pill${p.isFail ? ' is-fail' : ''}${p.tag === state.selectedPurpose ? ' selected' : ''}" data-purpose="${p.tag}">${renderMiniIcon(p.icon)}<span>${p.tag}</span></button>`
    ).join('');
    const isFailPurpose = state.selectedPurpose === '登录失败';
    const checkinPlaceholder = isFailPurpose
      ? '记录登录失败原因（如：触发风控需手机验证 / 密码错误 / 节点被拒）...'
      : '记录这次登录做了什么（如：续期 Gemini Key / 查收账单 / 跑 Colab 实验）...';

    const codesBodyHtml = state.editingCodes
      ? `
        <textarea id="inlineCodesInput" class="note-edit-area liquid-input font-code" placeholder="每行粘贴 1 组 8 位 Google 恢复码（也支持直接粘贴 Google 两列 Tab 表格），如：&#10;8492 1034&#10;3175 6920 (已用)">${escapeHtml(formatRecoveryCodesText(codes))}</textarea>
        <div class="drawer-head-actions">
          <button id="saveCodesBtn" type="button" class="mini-action-btn mint">保存恢复码列表</button>
          <button id="cancelCodesEditBtn" type="button" class="mini-action-btn liquid-pill">取消</button>
        </div>`
      : totalCodes
        ? `<div class="recovery-codes-grid">${codes
            .map((item, idx) => {
              const usedTip = item.used
                ? (item.usedAt ? `已使用于 ${item.usedAt}（点击恢复可用）` : '已使用（点击恢复可用）')
                : '点击标记为已使用';
              return `
                <div class="rc-item${item.used ? ' used' : ''}">
                  <div class="rc-left">
                    <span class="rc-idx font-pixel">#${pad2(idx + 1)}</span>
                    <button type="button" class="rc-code-btn font-code" data-copy-rc="${idx}" title="点击复制此恢复码">
                      ${state.revealedCodes ? escapeHtml(item.code) : escapeHtml(maskRecoveryCode(item.code))}
                    </button>
                  </div>
                  <button type="button" class="rc-used-btn" data-toggle-rc="${idx}" title="${escapeHtml(usedTip)}">
                    ${item.used ? '已用' : '可用'}
                  </button>
                </div>`;
            })
            .join('')}</div>`
        : `<div style="font-size:0.74rem;color:var(--ink-3);">尚未录入 Google 备用恢复码，点击右上角「批量录入 / 编辑」可直接整段粘贴 10 组恢复码。</div>`;

    const logsHtml = logs.length
      ? logs
          .map((log) => {
            const pm = getPurposeMeta(log.actionTag);
            const freshCls = log.id === state.justAddedLogId ? ' just-added' : '';
            const hitCls =
              q && ((log.memo || '').toLowerCase().includes(q) || (log.actionTag || '').toLowerCase().includes(q))
                ? ' search-hit'
                : '';

            if (state.editingLogId === log.id) {
              const dtVal = (log.timestamp || getCurrentTimestampStr()).replace(' ', 'T').slice(0, 16);
              return `
                <article class="diary-card">
                  <div class="diary-edit-box">
                    <div class="diary-edit-row">
                      <input id="editLogTime" type="datetime-local" class="datetime-input liquid-input font-code" value="${escapeHtml(dtVal)}">
                      <select id="editLogTag" class="datetime-input liquid-input">
                        ${PURPOSE_OPTIONS.map((o) => `<option value="${o.tag}"${o.tag === log.actionTag ? ' selected' : ''}>${o.tag}</option>`).join('')}
                      </select>
                    </div>
                    <textarea id="editLogMemo" class="note-edit-area liquid-input" style="min-height:3.2rem;">${escapeHtml(log.memo)}</textarea>
                    <div class="diary-edit-row">
                      <button id="saveLogEditBtn" type="button" class="mini-action-btn mint" data-save-log="${escapeHtml(log.id)}">保存修改</button>
                      <button id="cancelLogEditBtn" type="button" class="mini-action-btn liquid-pill">取消</button>
                    </div>
                  </div>
                </article>`;
            }

            const failCls = log.actionTag === '登录失败' ? ' is-fail' : '';
            return `
              <article class="diary-card${freshCls}${hitCls}${failCls}">
                <div class="diary-top">
                  <div class="diary-meta">
                    <span class="diary-time font-code">${escapeHtml(log.timestamp)}</span>
                    <span class="diary-tag ${pm.cls}">${renderMiniIcon(pm.icon)}<span>${escapeHtml(log.actionTag)}</span></span>
                  </div>
                  <div class="diary-actions">
                    <button type="button" class="diary-act-btn" data-edit-log="${escapeHtml(log.id)}" title="编辑此条备注">${renderMiniIcon('edit')}<span>编辑</span></button>
                    <button type="button" class="diary-act-btn del" data-del-log="${escapeHtml(log.id)}" title="删除此条记录">${renderMiniIcon('trash')}<span>删除</span></button>
                  </div>
                </div>
                <p class="diary-memo">${escapeHtml(log.memo)}</p>
              </article>`;
          })
          .join('')
      : `<div class="diary-empty">还没有登录手账记录，在上方写一句话并点击「+1 记录本次登录」吧 ✦</div>`;

    detailPaneEl.innerHTML = `
      <div class="hero-card liquid-glass-card">
        <div class="hero-top">
          <button id="petStageBtn" type="button" class="avatar-tile avatar-tile-lg pet-stage-btn ${getAvatarTone(acc.avatar)}" title="点我摸摸头互动！（${escapeHtml(getAvatarLabel(acc.avatar))}：${escapeHtml(mood.text)}）" aria-label="摸摸像素宠物头像">
            ${renderLivingAvatar(acc.avatar, mood.type)}
            <span class="mood-bubble font-pixel ${mood.cls}">${mood.badge}</span>
          </button>
          <div class="hero-identity">
            <div class="hero-title-line">
              <h1 class="hero-alias">${escapeHtml(acc.alias)}</h1>
              <span class="rarity-pill font-pixel ${rarity.cls}" title="每打卡累计经验值，提升全息通行证稀有度">${rarity.label} · LV.${rarity.lv}</span>
              <button id="cycleStatusBtn" type="button" class="status-pill ${st.pillCls}" title="点击切换账号状态">
                <span class="pixel-led ${st.ledCls}"></span><span>${st.label}</span>
              </button>
            </div>
            <div class="email-copy-row">
              <button id="copyEmailBtn" type="button" class="gmail-pill liquid-pill font-code" title="点击复制 Gmail">
                <span class="email-text">${escapeHtml(acc.email)}</span>${renderMiniIcon('copy')}
              </button>
              <span class="cat-chip ${getCategoryToneCls(acc.category)}">${escapeHtml(acc.category)}</span>
              <span style="font-size:max(10px,0.68rem);color:var(--ink-3);">🐾 ${escapeHtml(getAvatarLabel(acc.avatar))}：${escapeHtml(mood.text)}</span>
            </div>
            ${(acc.tags || []).length ? `<div class="tag-row">
              ${(acc.tags || []).map((t) => `<button type="button" class="tag-pill font-pixel" data-tag="${escapeHtml(t)}" title="按标签筛选">${escapeHtml(t)}</button>`).join('')}
            </div>` : ''}
          </div>
          <div class="hero-actions">
            <button id="openHoloPassBtn" type="button" class="holo-trigger-btn" title="查看 3D 全息像素通行证卡">✦ 全息通行证</button>
            <button id="togglePinBtn" type="button" class="star-btn liquid-pill${acc.pinned ? ' pinned' : ''}" title="${acc.pinned ? '取消常用置顶' : '加入常用置顶'}" aria-label="${acc.pinned ? '取消常用置顶' : '加入常用置顶'}">
              ${acc.pinned ? renderMiniIcon('starOn') : renderMiniIcon('starOff')}
            </button>
            <button id="editAccountBtn" type="button" class="hero-icon-btn liquid-pill" title="编辑账号全部资料" aria-label="编辑账号全部资料">
              ${renderMiniIcon('edit')}
            </button>
            <button id="deleteAccountBtn" type="button" class="hero-icon-btn liquid-pill danger" title="删除此账号" aria-label="删除此账号">
              ${renderMiniIcon('trash')}
            </button>
          </div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-tile" id="totalLoginTile">
            <span class="kpi-label"><span>总登录次数</span><span class="font-pixel kpi-tag-en">TOTAL</span></span>
            <div class="kpi-val-row">
              <span class="kpi-val font-pixel${state.popKpi ? ' pop' : ''}">${safeCount} <span style="font-size:0.72rem;font-weight:500;">次</span></span>
              <span class="kpi-stepper" title="手动微调总登录次数">
                <button id="decCountBtn" type="button" class="stepper-btn" aria-label="总登录次数减 1">-</button>
                <button id="incCountBtn" type="button" class="stepper-btn" aria-label="总登录次数加 1">+</button>
              </span>
            </div>
          </div>
          <div class="kpi-tile">
            <span class="kpi-label"><span>本月登录</span><span class="font-pixel kpi-tag-en">${curMonthLabel}</span></span>
            <span class="kpi-val font-pixel">${monthLogins} <span style="font-size:0.72rem;font-weight:500;">次</span></span>
          </div>
          <div class="kpi-tile">
            <span class="kpi-label"><span>最近登录</span><span class="font-pixel kpi-tag-en">${dormantDays > 0 ? `${dormantDays}D AGO` : 'TODAY'}</span></span>
            <span class="kpi-val kpi-date font-code">${escapeHtml(lastLoginStr)}</span>
          </div>
        </div>
      </div>

      <div class="vault-strip liquid-glass">
        <div class="vault-main-row">
          <div class="vault-pwd-group">
            <span class="vault-label font-pixel">${renderMiniIcon('lock')}<span>PWD</span></span>
            <div class="pwd-display font-code">${state.revealedPwd ? escapeHtml(acc.password) : maskedPwd}</div>
            <span class="pwd-strength-meta" title="离线密码强度评估">
              <span style="color:${pwdStrength.color};">${pwdStrength.label}</span>
              <span class="strength-track"><span class="strength-fill" style="width:${pwdStrength.pct}%;background:${pwdStrength.color};display:block;"></span></span>
            </span>
            <button id="togglePwdBtn" type="button" class="mini-action-btn liquid-pill" title="${state.revealedPwd ? '隐藏密码' : '显示明文密码'}">
              ${state.revealedPwd ? renderMiniIcon('eyeOff') : renderMiniIcon('eye')}<span>${state.revealedPwd ? '隐藏' : '查看'}</span>
            </button>
            <button id="copyPwdBtn" type="button" class="mini-action-btn liquid-pill" title="复制密码（触发剪贴板自动清空）">
              ${renderMiniIcon('copy')}<span>复制</span>
            </button>
          </div>
        </div>

        ${totpCardHtml}

        <div class="vault-secondary-row">
          <button id="copyPhoneBtn" type="button" class="meta-pill" title="${acc.phone ? '点击复制绑定手机号' : '未绑定手机号，可在编辑中补充'}">
            ${renderMiniIcon('phone')}
            <span class="meta-pill-tag">手机</span>
            <span class="meta-val font-code">${state.revealedPhone ? escapeHtml(acc.phone || '未绑定') : escapeHtml(maskPhone(acc.phone))}</span>
          </button>
          ${acc.phone ? `<button id="togglePhoneBtn" type="button" class="mini-action-btn liquid-pill" title="${state.revealedPhone ? '遮罩手机号' : '显示完整手机号'}" aria-label="${state.revealedPhone ? '遮罩手机号' : '显示完整手机号'}">${state.revealedPhone ? renderMiniIcon('eyeOff') : renderMiniIcon('eye')}</button>` : ''}

          <button id="copyRecoveryBtn" type="button" class="meta-pill" title="点击复制辅助邮箱">
            <span class="meta-pill-tag">辅助邮箱</span>
            <span class="meta-val font-code">${escapeHtml(acc.recoveryEmail || '未设置')}</span>
          </button>

          <button id="toggleCodesBtn" type="button" class="mini-action-btn liquid-pill${codesPillTone}" aria-expanded="${state.codesOpen ? 'true' : 'false'}">
            ${renderMiniIcon('keyCode')}
            <span>${codesPillText} ${state.codesOpen ? '▴' : '▾'}</span>
          </button>

          <button id="toggleNoteBtn" type="button" class="mini-action-btn liquid-pill" aria-expanded="${state.noteOpen ? 'true' : 'false'}">
            <span>2FA / 备注 ${state.noteOpen ? '▴' : '▾'}</span>
          </button>
        </div>

        <div class="codes-drawer${state.codesOpen ? ' open' : ''}">
          <div class="drawer-head">
            <span class="font-pixel">BACKUP CODES · GOOGLE 一次性恢复码 (${unusedCodes}/${totalCodes})</span>
            <div class="drawer-head-actions">
              ${totalCodes && !state.editingCodes ? `<button id="toggleCodesRevealBtn" type="button" class="mini-action-btn liquid-pill" style="height:1.55rem;">${state.revealedCodes ? '隐藏' : '明文显示'}</button>` : ''}
              ${unusedCodes && !state.editingCodes ? `<button id="copyUnusedCodesBtn" type="button" class="mini-action-btn liquid-pill" style="height:1.55rem;">复制可用码</button>` : ''}
              ${!state.editingCodes ? `<button id="editCodesBtn" type="button" class="mini-action-btn liquid-pill" style="height:1.55rem;">批量录入 / 编辑</button>` : ''}
            </div>
          </div>
          ${codesBodyHtml}
        </div>

        <div class="note-drawer${state.noteOpen ? ' open' : ''}">
          <div class="drawer-head">
            <span class="font-pixel">SECURITY NOTE · 2FA 与账号备忘</span>
            ${state.editingNote
              ? '<button id="saveNoteBtn" type="button" class="mini-action-btn mint" style="height:1.55rem;">保存备注</button>'
              : '<button id="editNoteBtn" type="button" class="mini-action-btn liquid-pill" style="height:1.55rem;">编辑</button>'}
          </div>
          ${state.editingNote
            ? `<textarea id="inlineNoteInput" class="note-edit-area liquid-input">${escapeHtml(acc.note || '')}</textarea>`
            : `<div>${escapeHtml(acc.note || '暂无 2FA 或注册备注，点击右上角「编辑」补充。')}</div>`}
        </div>
      </div>

      <div class="heatmap-card liquid-glass">
        <div class="heatmap-head">
          <div class="heatmap-title">
            <span class="font-pixel" style="font-size:max(10px,0.65rem);color:var(--accent-mint);">28D PIXEL</span>
            <span>近 28 天登录热力格</span>
            <span class="heatmap-sub">· ${activeDays} 天活跃${failDays > 0 ? ` · <span class="heatmap-sub-fail">${failDays} 天含失败</span>` : ''}（点方格可选补录日期）</span>
          </div>
          <div class="heatmap-legend">
            <span>少</span>
            <span class="legend-sq" style="background:var(--heat-0);border-color:var(--heat-0-b);"></span>
            <span class="legend-sq" style="background:var(--heat-1);border-color:var(--heat-1-b);"></span>
            <span class="legend-sq" style="background:var(--heat-2);border-color:var(--heat-2-b);"></span>
            <span class="legend-sq" style="background:var(--heat-3);border-color:var(--heat-3-b);"></span>
            <span class="legend-sq" style="background:var(--heat-4);border-color:var(--heat-4-b);"></span>
            <span>多</span>
            <span class="legend-sep">·</span>
            <span class="legend-sq" style="background:var(--heat-fail-2);border-color:var(--heat-fail-2-b);"></span>
            <span class="legend-fail-label">失败</span>
          </div>
        </div>
        <div class="heatmap-grid">${heatmapCellsHtml}</div>
        <div class="heatmap-axis font-code">
          <span>${days28[0].short}</span><span>两周前</span><span>今日 ${days28[27].short}</span>
        </div>
      </div>

      <form id="checkinForm" class="checkin-card">
        <div class="checkin-head">
          <span class="checkin-title">${renderMiniIcon('sparkle')}<span>快速打卡 · +1 记录本次登录</span></span>
          <button id="toggleTimePickerBtn" type="button" class="time-toggle-btn font-code${state.timePickerOpen ? ' active' : ''}" aria-expanded="${state.timePickerOpen ? 'true' : 'false'}">
            <span>🕒 ${state.timePickerOpen ? '收起时间' : '自选时间'}</span>
          </button>
        </div>
        <div class="purpose-pills">${purposePillsHtml}</div>
        <div id="datetimeRow" class="datetime-row${state.timePickerOpen ? ' open' : ''}">
          <span>打卡时间：</span>
          <input id="checkinDateTime" type="datetime-local" class="datetime-input liquid-input font-code" value="${escapeHtml(state.customTimeValue)}">
          <button id="resetNowBtn" type="button" class="mini-action-btn liquid-pill" style="height:1.8rem;">设为现在</button>
        </div>
        <div class="checkin-input-row">
          <input id="checkinMemoInput" type="text" class="memo-input liquid-input" value="${escapeHtml(state.checkinDraft)}" placeholder="${checkinPlaceholder}" autocomplete="off">
          <button id="checkinSubmitBtn" type="submit" class="checkin-submit-btn jelly-btn-primary${isFailPurpose ? ' is-fail' : ''}">
            <span class="font-pixel">${isFailPurpose ? '!' : '+1'}</span><span>${isFailPurpose ? '记录登录失败' : '记录本次登录'}</span>
          </button>
        </div>
      </form>

      <div class="timeline-section">
        <div class="timeline-head">
          <span class="micro-label font-pixel">LOGIN LOG · 登录备注手账</span>
          <span class="roster-count-badge font-pixel">${logs.length} ENTRIES</span>
        </div>
        <div class="timeline-list">${logsHtml}</div>
      </div>`;

    if (state.popKpi) {
      const tile = $('totalLoginTile');
      if (tile) {
        const fx = document.createElement('span');
        fx.className = 'plus-one-float font-pixel';
        fx.textContent = '+1 ✦';
        tile.appendChild(fx);
        setTimeout(() => fx.remove(), 950);
      }
    }
    if (switchedAccount) {
      detailPaneEl.scrollTop = 0;
      detailPaneEl.classList.remove('detail-enter');
      void detailPaneEl.offsetWidth;
      detailPaneEl.classList.add('detail-enter');
    }
    bindDetailEvents(acc);
  }

  function bindDetailEvents(acc) {
    const on = (id, ev, fn) => {
      const el = $(id);
      if (el) el.addEventListener(ev, fn);
    };

    // Unclipped Pet-Me interaction on the large pixel pet stage!
    on('petStageBtn', 'click', (e) => {
      const btn = e.currentTarget;
      const svg = btn.querySelector('.pet-sprite');
      if (svg) {
        svg.classList.remove('hop-now');
        void svg.offsetWidth;
        svg.classList.add('hop-now');
      }
      const quotes = getAvatarQuotes(acc.avatar);
      const quote = quotes[Math.floor(Math.random() * quotes.length)];
      Sound.pet();
      PetFx.spawn(btn, `${getAvatarLabel(acc.avatar)}：${quote}`);
    });

    on('openHoloPassBtn', 'click', () => openHoloModal(acc));

    on('checkinMemoInput', 'input', (e) => { state.checkinDraft = e.target.value; });

    on('cycleStatusBtn', 'click', () => {
      acc.status = STATUS_CYCLE[(STATUS_CYCLE.indexOf(acc.status) + 1) % STATUS_CYCLE.length];
      acc.updatedAt = getCurrentTimestampStr();
      Sound.click();
      showToast(`账号状态已切换为「${STATUS_META[acc.status].label}」`);
      renderAll();
      persistVault();
    });

    on('copyEmailBtn', 'click', () => copyText(acc.email, ' Gmail 地址', false));

    on('togglePinBtn', 'click', () => {
      acc.pinned = !acc.pinned;
      acc.updatedAt = getCurrentTimestampStr();
      Sound.click();
      showToast(acc.pinned ? '已加入 ⭐ 常用置顶' : '已取消常用置顶');
      renderAll();
      persistVault();
    });

    on('editAccountBtn', 'click', () => openAccountModal(acc));

    on('deleteAccountBtn', 'click', () => {
      const idx = state.accounts.findIndex((a) => a.id === acc.id);
      if (idx === -1) return;
      const removed = state.accounts.splice(idx, 1)[0];
      state.selectedId = state.accounts[0] ? state.accounts[0].id : null;
      resetDetailTransientState();
      Sound.click();
      renderAll();
      persistVault();
      showToast(`已删除账号「${removed.alias}」`, {
        undoAction: () => {
          state.accounts.splice(idx, 0, removed);
          state.selectedId = removed.id;
          renderAll();
          persistVault();
          showToast('已恢复被删除的账号');
        }
      });
    });

    on('incCountBtn', 'click', () => {
      acc.loginCount = (Number(acc.loginCount) || 0) + 1;
      acc.updatedAt = getCurrentTimestampStr();
      state.popKpi = true;
      Sound.click();
      renderAll();
      persistVault();
      setTimeout(() => { state.popKpi = false; }, 450);
    });

    on('decCountBtn', 'click', () => {
      acc.loginCount = Math.max(0, (Number(acc.loginCount) || 0) - 1);
      acc.updatedAt = getCurrentTimestampStr();
      Sound.click();
      renderAll();
      persistVault();
    });

    detailPaneEl.querySelectorAll('.tag-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tag = btn.getAttribute('data-tag');
        state.tagFilter = state.tagFilter === tag ? '' : tag;
        Sound.click();
        renderAll();
      });
    });

    on('togglePwdBtn', 'click', () => {
      state.revealedPwd = !state.revealedPwd;
      Sound.click();
      renderDetail(acc);
    });
    on('copyPwdBtn', 'click', () => copyText(acc.password, '登录密码', true));

    // Live 2FA TOTP Copy & Next-Code Copy & Setup
    const copyCurTotp = () => {
      if (!acc.totpSecret) return;
      const cur = Totp.generateTotp(acc.totpSecret);
      if (cur.code) copyText(cur.code, ' 2FA 动态码', true);
    };
    on('copyTotpBtn', 'click', copyCurTotp);
    on('totpDigitsBtn', 'click', copyCurTotp);
    on('totpNextBtn', 'click', () => {
      if (!acc.totpSecret) return;
      const cur = Totp.generateTotp(acc.totpSecret);
      if (cur.nextCode) copyText(cur.nextCode, ' 下一组 2FA 动态码', true);
    });
    on('openTotpModalBtn', 'click', () => openTotpModal(acc));

    on('copyPhoneBtn', 'click', () => {
      if (acc.phone) copyText(acc.phone, '绑定手机号', true);
      else showToast('该账号暂未填写绑定手机号，可点右上角编辑补充');
    });
    on('togglePhoneBtn', 'click', () => {
      state.revealedPhone = !state.revealedPhone;
      Sound.click();
      renderDetail(acc);
    });

    on('copyRecoveryBtn', 'click', () => {
      if (acc.recoveryEmail) copyText(acc.recoveryEmail, '辅助邮箱', false);
      else showToast('该账号暂未填写辅助邮箱');
    });

    // Recovery Codes drawer
    on('toggleCodesBtn', 'click', () => {
      state.codesOpen = !state.codesOpen;
      if (!state.codesOpen) state.editingCodes = false;
      Sound.click();
      renderDetail(acc);
    });
    on('toggleCodesRevealBtn', 'click', () => {
      state.revealedCodes = !state.revealedCodes;
      Sound.click();
      renderDetail(acc);
    });
    on('copyUnusedCodesBtn', 'click', () => {
      const avail = (acc.recoveryCodes || []).filter((c) => !c.used).map((c) => c.code);
      if (!avail.length) return showToast('没有可用的剩余恢复码');
      copyText(avail.join('\n'), ` ${avail.length} 组可用恢复码`, true);
    });
    on('editCodesBtn', 'click', () => { state.editingCodes = true; renderDetail(acc); });
    on('cancelCodesEditBtn', 'click', () => { state.editingCodes = false; renderDetail(acc); });
    on('saveCodesBtn', 'click', () => {
      const ta = $('inlineCodesInput');
      if (ta) {
        acc.recoveryCodes = parseRecoveryCodesText(ta.value, acc.recoveryCodes);
        acc.updatedAt = getCurrentTimestampStr();
      }
      state.editingCodes = false;
      Sound.checkin();
      showToast(`已保存 ${acc.recoveryCodes.length} 组恢复码`);
      renderAll();
      persistVault();
    });

    detailPaneEl.querySelectorAll('[data-copy-rc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-copy-rc'));
        const item = (acc.recoveryCodes || [])[i];
        if (item) copyText(item.code, `恢复码 #${pad2(i + 1)}`, true);
      });
    });

    detailPaneEl.querySelectorAll('[data-toggle-rc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-toggle-rc'));
        const item = (acc.recoveryCodes || [])[i];
        if (!item) return;
        item.used = !item.used;
        item.usedAt = item.used ? getCurrentTimestampStr() : null;
        acc.updatedAt = getCurrentTimestampStr();
        Sound.click();
        showToast(item.used ? `已标记恢复码 #${pad2(i + 1)} 为已使用` : `已恢复恢复码 #${pad2(i + 1)} 为可用`);
        renderAll();
        persistVault();
      });
    });

    // 2FA Note drawer
    on('toggleNoteBtn', 'click', () => {
      state.noteOpen = !state.noteOpen;
      if (!state.noteOpen) state.editingNote = false;
      Sound.click();
      renderDetail(acc);
    });
    on('editNoteBtn', 'click', () => { state.editingNote = true; renderDetail(acc); });
    on('saveNoteBtn', 'click', () => {
      const ta = $('inlineNoteInput');
      if (ta) {
        acc.note = ta.value.trim();
        acc.updatedAt = getCurrentTimestampStr();
      }
      state.editingNote = false;
      Sound.click();
      showToast('已更新 2FA / 安全备注');
      renderDetail(acc);
      persistVault();
    });

    // Heatmap click -> pick date for backfill
    detailPaneEl.querySelectorAll('.heat-cell').forEach((cell) => {
      cell.addEventListener('click', () => {
        const dayKey = cell.getAttribute('data-day');
        const now = new Date();
        state.customTimeValue = `${dayKey}T${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
        state.timePickerOpen = true;
        Sound.click();
        renderDetail(acc);
        const inp = $('checkinMemoInput');
        if (inp) inp.focus();
        showToast(`已选中 ${dayKey.slice(5)}，可直接补录当日登录`);
      });
    });

    // Check-in purpose pills & datetime
    detailPaneEl.querySelectorAll('.purpose-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.selectedPurpose = pill.getAttribute('data-purpose');
        Sound.click();
        detailPaneEl.querySelectorAll('.purpose-pill').forEach((p) => {
          p.classList.toggle('selected', p.getAttribute('data-purpose') === state.selectedPurpose);
        });
        const isFail = state.selectedPurpose === '登录失败';
        const memoEl = $('checkinMemoInput');
        if (memoEl) {
          memoEl.placeholder = isFail
            ? '记录登录失败原因（如：触发风控需手机验证 / 密码错误 / 节点被拒）...'
            : '记录这次登录做了什么（如：续期 Gemini Key / 查收账单 / 跑 Colab 实验）...';
        }
        const subBtn = $('checkinSubmitBtn');
        if (subBtn) {
          subBtn.classList.toggle('is-fail', isFail);
          subBtn.innerHTML = `<span class="font-pixel">${isFail ? '!' : '+1'}</span><span>${isFail ? '记录登录失败' : '记录本次登录'}</span>`;
        }
      });
    });

    on('toggleTimePickerBtn', 'click', () => {
      state.timePickerOpen = !state.timePickerOpen;
      if (state.timePickerOpen) {
        state.customTimeValue = getCurrentDateTimeLocal();
        const dt = $('checkinDateTime');
        if (dt) dt.value = state.customTimeValue;
      }
      const dtRow = $('datetimeRow');
      if (dtRow) dtRow.classList.toggle('open', state.timePickerOpen);
      const btn = $('toggleTimePickerBtn');
      if (btn) {
        btn.classList.toggle('active', state.timePickerOpen);
        btn.setAttribute('aria-expanded', state.timePickerOpen ? 'true' : 'false');
        btn.innerHTML = `<span>🕒 ${state.timePickerOpen ? '收起时间' : '自选时间'}</span>`;
      }
      Sound.click();
    });
    on('checkinDateTime', 'change', (e) => { state.customTimeValue = e.target.value; });
    on('resetNowBtn', 'click', () => {
      state.customTimeValue = getCurrentDateTimeLocal();
      const dt = $('checkinDateTime');
      if (dt) dt.value = state.customTimeValue;
      Sound.click();
    });

    on('checkinForm', 'submit', (e) => {
      e.preventDefault();
      const inp = $('checkinMemoInput');
      const subBtn = $('checkinSubmitBtn');
      const isFail = state.selectedPurpose === '登录失败';
      const defaultMemo = isFail
        ? '记录一次登录失败（可点击编辑补充风控或报错原因）。'
        : `完成「${state.selectedPurpose}」常规登录打卡。`;
      const memo = (inp ? inp.value.trim() : '') || defaultMemo;
      let ts = getCurrentTimestampStr();
      if (state.timePickerOpen && state.customTimeValue && state.customTimeValue.includes('T')) {
        ts = state.customTimeValue.replace('T', ' ').slice(0, 16);
      }
      const newLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
        actionTag: state.selectedPurpose,
        memo
      };
      if (!Array.isArray(acc.logs)) acc.logs = [];
      acc.logs.unshift(newLog);
      acc.logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      acc.loginCount = (Number(acc.loginCount) || 0) + 1;
      acc.updatedAt = getCurrentTimestampStr();
      state.checkinDraft = '';
      state.justAddedLogId = newLog.id;
      state.popKpi = true;
      state.popHeatDay = ts.slice(0, 10);

      Confetti.burst(subBtn, isFail);
      if (isFail) Sound.fail();
      else Sound.checkin();

      renderAll();
      persistVault();
      showToast(
        isFail
          ? `已记录「${acc.alias}」登录失败 · 总计 ${acc.loginCount} 次`
          : `+1 打卡成功 ·「${acc.alias}」总计 ${acc.loginCount} 次 ✦`
      );
      setTimeout(() => {
        state.popKpi = false;
        state.popHeatDay = null;
      }, 520);
    });

    // Diary Edit / Delete
    detailPaneEl.querySelectorAll('[data-edit-log]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editingLogId = btn.getAttribute('data-edit-log');
        renderDetail(acc);
      });
    });

    on('cancelLogEditBtn', 'click', () => { state.editingLogId = null; renderDetail(acc); });

    on('saveLogEditBtn', 'click', () => {
      const logId = $('saveLogEditBtn').getAttribute('data-save-log');
      const target = (acc.logs || []).find((l) => l.id === logId);
      if (target) {
        const dt = $('editLogTime').value;
        if (dt && dt.includes('T')) target.timestamp = dt.replace('T', ' ').slice(0, 16);
        target.actionTag = $('editLogTag').value;
        target.memo = $('editLogMemo').value.trim() || target.memo;
        acc.logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
        acc.updatedAt = getCurrentTimestampStr();
      }
      state.editingLogId = null;
      Sound.click();
      showToast('已更新该条登录备注');
      renderAll();
      persistVault();
    });

    detailPaneEl.querySelectorAll('[data-del-log]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const logId = btn.getAttribute('data-del-log');
        const idx = (acc.logs || []).findIndex((l) => l.id === logId);
        if (idx === -1) return;
        const removed = acc.logs.splice(idx, 1)[0];
        acc.loginCount = Math.max(0, (Number(acc.loginCount) || 0) - 1);
        acc.updatedAt = getCurrentTimestampStr();
        state.justAddedLogId = null;
        Sound.click();
        renderAll();
        persistVault();
        showToast('已删除 1 条登录记录并同步计数', {
          undoAction: () => {
            acc.logs.splice(idx, 0, removed);
            acc.logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
            acc.loginCount += 1;
            state.justAddedLogId = removed.id;
            renderAll();
            persistVault();
            showToast('已撤销删除');
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     6b. View 2 — Live 2FA Quick Lookup Wall
     ------------------------------------------------------------------------ */
  function renderTotpWallView() {
    const q = state.search.trim().toLowerCase();
    const allBound = state.accounts.filter((a) => Boolean(a.totpSecret));
    const list = q
      ? allBound.filter((a) =>
          (a.alias || '').toLowerCase().includes(q) ||
          (a.email || '').toLowerCase().includes(q) ||
          (a.category || '').toLowerCase().includes(q) ||
          (a.tags || []).some((t) => t.toLowerCase().includes(q))
        )
      : allBound;

    const nowSec = Math.floor(Date.now() / 1000);
    const remaining = 30 - (nowSec % 30);
    const pct = Math.max(0, Math.min(100, (remaining / 30) * 100));
    const expiring = remaining <= 7;

    totpWallPaneEl.innerHTML = `
      <div class="totp-wall-hero">
        <div class="totp-wall-top">
          <div>
            <div style="font-size:1rem;font-weight:700;">🔢 2FA 动态码速查墙（纯离线实时同步）</div>
            <div style="font-size:0.78rem;color:var(--ink-3);margin-top:0.2rem;">
              已绑定 <strong>${allBound.length}</strong> / ${state.accounts.length} 个账号${q ? ` · 当前筛选命中 ${list.length} 个` : ''} · 点击任意卡片立即复制 6 位码（最后 7 秒自动预告下组）
            </div>
          </div>
          <div style="display:flex;gap:0.42rem;flex-wrap:wrap;">
            <button id="wallBatchImportBtn" class="mini-action-btn mint" type="button" style="height:2.1rem;padding:0 0.72rem;">📦 批量导入 Google 2FA</button>
            <button id="wallBatchExportBtn" class="mini-action-btn liquid-pill" type="button" style="height:2.1rem;padding:0 0.72rem;" ${allBound.length ? '' : 'disabled style="opacity:0.45;"'}>📤 导出迁移二维码</button>
          </div>
        </div>
        <div class="totp-wall-timer-row">
          <span id="wallGlobalTimerPill" class="tiny-badge ${expiring ? 'amber' : 'mint'} font-pixel" style="min-width:4.4rem;justify-content:center;">⏳ ${remaining}s</span>
          <div class="totp-wall-bar-track">
            <div id="wallGlobalBarFill" class="totp-wall-bar-fill${expiring ? ' expiring' : ''}" style="width:${pct.toFixed(1)}%;"></div>
          </div>
          <span class="font-pixel" style="font-size:max(9.5px,0.58rem);color:var(--ink-3);">30S TOTP SYNC</span>
        </div>
      </div>

      ${list.length ? `
        <div class="totp-wall-grid">
          ${list.map((acc) => {
            const t = Totp.generateTotp(acc.totpSecret);
            const mood = Audit.getPetMood(acc);
            return `
              <div class="totp-wall-card${expiring ? ' expiring' : ''}" role="button" tabindex="0" data-wall-card="${escapeHtml(acc.id)}" style="--card-tint:${getAvatarTint(acc.avatar)};">
                <div class="totp-wall-head">
                  <div class="avatar-tile ${getAvatarTone(acc.avatar)}" style="width:2.1rem;height:2.1rem;border-radius:0.58rem;">
                    ${renderLivingAvatar(acc.avatar, mood.type)}
                  </div>
                  <div class="totp-wall-meta">
                    <div class="totp-wall-alias">${escapeHtml(acc.alias)}</div>
                    <div class="totp-wall-email font-code">${escapeHtml(acc.email)}</div>
                  </div>
                  <button type="button" class="totp-wall-goto" data-wall-goto="${escapeHtml(acc.id)}" title="打开此账号手账详情">↗</button>
                </div>
                <div class="totp-wall-code-row">
                  <span class="totp-wall-code font-code" data-wall-code="${escapeHtml(acc.id)}">${t.formatted}</span>
                  <span class="tiny-badge ${acc.pinned ? 'amber' : ''}" style="font-size:max(9.5px,0.6rem);">${acc.pinned ? '⭐ 常用' : escapeHtml(acc.category)}</span>
                </div>
                <div class="totp-wall-foot">
                  <span>点击卡片复制当前码</span>
                  <button type="button" class="totp-next-pill font-code${t.remaining <= 7 ? ' visible' : ''}" data-wall-next="${escapeHtml(acc.id)}" title="点击提前复制下一组 6 位码">下组 ${t.nextFormatted}</button>
                </div>
              </div>`;
          }).join('')}
        </div>` : `
        <div class="roster-empty" style="margin:auto;padding:2.6rem 1rem;">
          <div class="avatar-tile avatar-tile-lg tone-crystal">${renderLivingAvatar('crystal', 'happy')}</div>
          <div style="font-size:0.9rem;font-weight:600;color:var(--ink-1);">${allBound.length ? '当前搜索词未匹配到 2FA 账号' : '还没有已绑定 2FA 的账号'}</div>
          <div>${allBound.length ? '试试清空顶部搜索词查看全部动态码' : '点击上方「批量导入 Google 2FA」拖入手机验证器导出截图即可一键全部入库'}</div>
        </div>`}`;

    const impBtn = $('wallBatchImportBtn');
    if (impBtn) impBtn.addEventListener('click', () => { Sound.click(); openBatchTotpModal(); });
    const expBtn = $('wallBatchExportBtn');
    if (expBtn) expBtn.addEventListener('click', () => { Sound.click(); openBatchExportModal(); });

    totpWallPaneEl.querySelectorAll('[data-wall-goto]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        Sound.click();
        jumpToAccount(btn.getAttribute('data-wall-goto'));
      });
    });

    totpWallPaneEl.querySelectorAll('[data-wall-next]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const acc = state.accounts.find((a) => a.id === btn.getAttribute('data-wall-next'));
        if (!acc || !acc.totpSecret) return;
        const cur = Totp.generateTotp(acc.totpSecret);
        if (cur.nextCode) copyText(cur.nextCode, `「${acc.alias}」下一组 2FA`, true);
      });
    });

    totpWallPaneEl.querySelectorAll('[data-wall-card]').forEach((card) => {
      const doCopy = () => {
        const acc = state.accounts.find((a) => a.id === card.getAttribute('data-wall-card'));
        if (!acc || !acc.totpSecret) return;
        const cur = Totp.generateTotp(acc.totpSecret);
        if (!cur.code) return;
        copyText(cur.code, `「${acc.alias}」2FA (${cur.formatted})`, true);
        Confetti.burst(card, false);
        card.classList.add('copied-flash');
        setTimeout(() => card.classList.remove('copied-flash'), 620);
      };
      card.addEventListener('click', doCopy);
      card.addEventListener('keydown', (e) => {
        if (e.target !== card) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          doCopy();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     7. View 3 — 365-Day Annual Pixel Dashboard, Pet Pasture & Poster Exporter
     ------------------------------------------------------------------------ */
  function buildPetPastureHtml() {
    const list = state.accounts;
    let happyCnt = 0;
    let sleepCnt = 0;
    let alertCnt = 0;
    const petsHtml = list.map((acc, idx) => {
      const mood = Audit.getPetMood(acc);
      const rarity = Audit.getAccountRarity(acc.loginCount);
      if (mood.type === 'alert') alertCnt += 1;
      else if (mood.type === 'sleep') sleepCnt += 1;
      else happyCnt += 1;

      const count = Math.max(1, list.length);
      const pctX = count === 1 ? 50 : 7 + (idx * (86 / (count - 1)));
      const rowY = mood.type === 'sleep' ? 8 + (idx % 2) * 7 : 10 + ((idx * 7) % 18);
      const dur = (6.5 + ((idx * 1.9) % 5.5)).toFixed(1);
      const delay = (-((idx * 1.3) % 6)).toFixed(1);
      const walk = (1.1 + ((idx * 0.45) % 1.6)).toFixed(2);
      const moodCls = mood.type === 'sleep' ? ' is-sleep' : mood.type === 'alert' ? ' is-alert' : '';
      const badgeHtml = mood.type === 'sleep'
        ? '<span class="pasture-pet-mood zzz font-pixel">Zzz</span>'
        : mood.type === 'alert'
          ? '<span class="pasture-pet-mood alert font-pixel">!</span>'
          : '';
      return `
        <button type="button" class="pasture-pet${moodCls}" data-pasture-acc="${escapeHtml(acc.id)}"
          style="--x:${pctX.toFixed(1)}%;--y:${rowY}%;--dur:${dur}s;--delay:${delay}s;--walk:${walk}rem;"
          title="点击前往「${escapeHtml(acc.alias)}」手账（${escapeHtml(mood.text)}）">
          <span class="pasture-pet-tag">${escapeHtml(acc.alias)} · LV.${rarity.lv}</span>
          ${badgeHtml}
          <span class="pasture-pet-body">${renderLivingAvatar(acc.avatar, mood.type)}</span>
        </button>`;
    }).join('');

    return `
      <div id="petPastureBanner" class="pet-pasture" aria-label="像素宠物小牧场">
        <div class="pasture-sky-fx" aria-hidden="true">
          <span class="pasture-cloud" style="top:18%;left:8%;width:2.6rem;--cdur:34s;"></span>
          <span class="pasture-cloud" style="top:34%;left:46%;width:2rem;--cdur:42s;animation-delay:-14s;"></span>
          <span class="pasture-cloud" style="top:22%;left:78%;width:2.4rem;--cdur:38s;animation-delay:-24s;"></span>
        </div>
        <div class="pasture-turf" aria-hidden="true"></div>
        <div class="pasture-hud">
          <div class="pasture-hud-pill">
            <span>🐾 像素守护灵牧场</span>
            <span class="font-pixel" style="color:var(--accent-mint);">✦ ${happyCnt} 元气</span>
            ${sleepCnt ? `<span class="font-pixel" style="color:var(--accent-amber);">💤 ${sleepCnt} 打盹</span>` : ''}
            ${alertCnt ? `<span class="font-pixel" style="color:var(--accent-rose);">! ${alertCnt} 异常</span>` : ''}
          </div>
          <button id="pastureTreatBtn" class="pasture-treat-btn" type="button" title="给所有清醒的小宠物撒一把零食！">🍖 撒把小零食</button>
        </div>
        <div class="pasture-stage">
          ${petsHtml || '<div style="height:100%;display:flex;align-items:center;justify-content:center;font-size:0.78rem;color:var(--ink-2);">还没有守护灵入驻，新建账号即可领养第一只像素宠物 ✦</div>'}
        </div>
      </div>`;
  }

  function renderDashboardView() {
    const stats = Audit.build365DayStats(state.accounts);
    const maxPurpose = stats.sortedPurposes[0] ? stats.sortedPurposes[0][1] : 1;

    dashboardPaneEl.innerHTML = `
      ${buildPetPastureHtml()}

      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">
        <div>
          <div style="font-size:1rem;font-weight:700;">365 天全年像素手账全景总览</div>
          <div style="font-size:0.78rem;color:var(--ink-3);margin-top:0.2rem;">
            全部 ${state.accounts.length} 个账号汇总 · 近一年活跃 <strong>${stats.activeDays}</strong> 天 · 最长连续 <strong>${stats.longestStreak}</strong> 天 · 累计 <strong>${stats.totalLogins}</strong> 次登录
          </div>
        </div>
        <button id="openPosterBtn" class="add-btn jelly-btn-primary" type="button">✦ 生成脱敏年度战报卡</button>
      </div>

      <div class="year-heat-wrap">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.45rem;">
          <span class="font-pixel" style="font-size:max(10px,0.64rem);color:var(--accent-mint);">52-WEEK PIXEL CONTRIBUTION WALL</span>
          <span id="yearDayDetail" style="font-size:max(11px,0.74rem);color:var(--ink-2);">${escapeHtml(state.selectedYearDay || '点击任意像素方格查看当日登录明细')}</span>
        </div>
        <div class="year-grid-scroll slim-scroll">
          <div class="year-grid">
            ${stats.yearDays.map((d, idx) => {
              const cls = d.hasFail ? 'fail' : d.count >= 4 ? 'l4' : d.count === 3 ? 'l3' : d.count === 2 ? 'l2' : d.count === 1 ? 'l1' : '';
              return `<button type="button" class="y-cell ${cls}" data-yidx="${idx}" title="${d.key}：${d.count} 次登录${d.hasFail ? '（含失败）' : ''}"></button>`;
            }).join('')}
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:flex-end;gap:0.28rem;font-size:max(10px,0.64rem);color:var(--ink-3);">
          <span>少</span>
          <span class="legend-sq" style="background:var(--heat-0);border-color:var(--heat-0-b);"></span>
          <span class="legend-sq" style="background:var(--heat-1);border-color:var(--heat-1-b);"></span>
          <span class="legend-sq" style="background:var(--heat-2);border-color:var(--heat-2-b);"></span>
          <span class="legend-sq" style="background:var(--heat-3);border-color:var(--heat-3-b);"></span>
          <span class="legend-sq" style="background:var(--heat-4);border-color:var(--heat-4-b);"></span>
          <span>多</span>
        </div>
      </div>

      <div class="dash-two-col">
        <div class="dash-card">
          <span class="font-pixel" style="font-size:max(10px,0.64rem);color:var(--ink-2);">PURPOSE BREAKDOWN · 登录用途分布</span>
          ${stats.sortedPurposes.length ? stats.sortedPurposes.map(([tag, cnt]) => `
            <div class="bar-row">
              <div style="display:flex;justify-content:space-between;">
                <span style="font-weight:600;color:${tag === '登录失败' ? 'var(--accent-rose)' : 'var(--ink-1)'};">#${escapeHtml(tag)}</span>
                <span class="font-code" style="color:var(--ink-3);">${cnt} 次</span>
              </div>
              <div class="bar-track"><div class="bar-fill" style="width:${Math.round((cnt / maxPurpose) * 100)}%;background:${tag === '登录失败' ? 'var(--accent-rose)' : 'var(--accent-mint)'};"></div></div>
            </div>
          `).join('') : '<div style="font-size:0.78rem;color:var(--ink-3);">暂无登录记录</div>'}
        </div>

        <div class="dash-card">
          <span class="font-pixel" style="font-size:max(10px,0.64rem);color:var(--ink-2);">TOP ACTIVE ACCOUNTS · 活跃排行</span>
          ${stats.topAccounts.length ? stats.topAccounts.map((a, idx) => {
            const rarity = Audit.getAccountRarity(a.loginCount);
            return `
              <button type="button" data-dash-acc="${escapeHtml(a.id)}" style="width:100%;text-align:left;display:flex;align-items:center;gap:0.55rem;padding:0.42rem 0.58rem;border-radius:0.68rem;background:var(--surface-hover);border:1px solid var(--divider);">
                <span class="font-pixel" style="font-size:0.72rem;color:var(--accent-mint);width:1.4rem;">#${idx + 1}</span>
                <div class="avatar-tile ${getAvatarTone(a.avatar)}" style="width:1.85rem;height:1.85rem;border-radius:0.52rem;">${renderLivingAvatar(a.avatar, 'happy')}</div>
                <div style="flex:1;min-width:0;">
                  <div style="font-size:0.78rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(a.alias)}</div>
                  <div style="font-size:max(10px,0.66rem);color:var(--ink-3);">${escapeHtml(a.category)} · LV.${rarity.lv}</div>
                </div>
                <span class="font-pixel" style="font-size:0.72rem;color:var(--ink-2);">×${Number(a.loginCount) || 0}</span>
              </button>`;
          }).join('') : '<div style="font-size:0.78rem;color:var(--ink-3);">暂无账号数据</div>'}
        </div>
      </div>`;

    dashboardPaneEl.querySelectorAll('.y-cell[data-yidx]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const d = stats.yearDays[Number(cell.getAttribute('data-yidx'))];
        if (!d) return;
        const summary = d.items.length
          ? d.items.slice(0, 3).map((x) => x.alias).join('、') + (d.items.length > 3 ? ` 等 ${d.items.length} 条` : '')
          : '当日无登录记录';
        state.selectedYearDay = `📅 ${d.key}：共 ${d.count} 次登录（${summary}）`;
        const el = $('yearDayDetail');
        if (el) el.textContent = state.selectedYearDay;
        Sound.click();
      });
    });

    dashboardPaneEl.querySelectorAll('[data-dash-acc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Sound.click();
        jumpToAccount(btn.getAttribute('data-dash-acc'));
      });
    });

    const posterBtn = $('openPosterBtn');
    if (posterBtn) posterBtn.addEventListener('click', openPosterModal);

    // Pixel Pet Pasture interactive handlers
    dashboardPaneEl.querySelectorAll('[data-pasture-acc]').forEach((petBtn) => {
      petBtn.addEventListener('click', () => {
        Sound.pet();
        jumpToAccount(petBtn.getAttribute('data-pasture-acc'));
      });
    });
    const treatBtn = $('pastureTreatBtn');
    if (treatBtn) {
      treatBtn.addEventListener('click', (e) => {
        const pasture = $('petPastureBanner');
        if (!pasture) return;
        pasture.classList.add('treat-party');
        Sound.checkin();
        Confetti.burst(e.currentTarget, false);
        PetFx.spawn(e.currentTarget, '🍖 撒把像素小零食！全员守护灵活力值 +100% ✦');
        setTimeout(() => {
          if (pasture) pasture.classList.remove('treat-party');
        }, 2100);
      });
    }
  }

  function renderAll() {
    renderFooterStats();
    if (state.view === 'accounts') {
      syncFilterTabUI();
      const filtered = getFilteredAccounts();
      if (filtered.length && !filtered.some((a) => a.id === state.selectedId)) {
        state.selectedId = filtered[0].id;
        resetDetailTransientState();
      } else if (!filtered.length) {
        state.selectedId = null;
      }
      const currentAcc = filtered.find((a) => a.id === state.selectedId) || null;
      renderRoster(filtered, false);
      renderDetail(currentAcc);
    } else if (state.view === 'totpwall') {
      renderTotpWallView();
    } else if (state.view === 'dashboard') {
      renderDashboardView();
    }
  }

  /* ------------------------------------------------------------------------
     9. Modals: 3D Holo Pass Card, 2FA QR Scanner/Exporter, Annual Poster,
        Create/Edit Account, Security & Backup Center
     ------------------------------------------------------------------------ */
  function openHoloModal(acc) {
    const rarity = Audit.getAccountRarity(acc.loginCount);
    const mood = Audit.getPetMood(acc);
    const days28 = getLast28Days();
    const heatCounts = computeHeatmapMap(acc);
    const heatFails = computeHeatmapFailMap(acc);
    const front = $('holoFront');
    const back = $('holoBack');
    const flipper = $('holoFlipper');

    state.holoFlipped = false;
    flipper.classList.remove('flipped');
    front.className = `holo-card-face holo-front ${rarity.tier}`;

    front.innerHTML = `
      <div class="holo-foil"></div>
      <div class="holo-sparkle"></div>
      <div class="holo-glare"></div>
      <div class="holo-inner">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;">
          <span class="font-pixel" style="font-size:max(9.5px,0.6rem);opacity:0.9;">PIXEL VAULT V3</span>
          <span class="font-pixel" style="font-size:max(9px,0.56rem);padding:0.16rem 0.48rem;border-radius:99px;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.34);">${rarity.label}</span>
        </div>
        <div class="holo-avatar-frame">${renderLivingAvatar(acc.avatar, mood.type)}</div>
        <div>
          <div style="font-size:1rem;font-weight:700;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(acc.alias)}</div>
          <div class="font-code" style="font-size:max(10.5px,0.68rem);opacity:0.78;text-align:center;margin-top:0.2rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(acc.email)}</div>
          <div class="holo-stats-grid">
            <div class="holo-stat">
              <div class="font-pixel" style="font-size:max(8.5px,0.52rem);opacity:0.7;">LEVEL</div>
              <div class="font-pixel" style="font-size:0.92rem;color:#6ee7b7;margin-top:0.15rem;">LV.${rarity.lv}</div>
            </div>
            <div class="holo-stat">
              <div class="font-pixel" style="font-size:max(8.5px,0.52rem);opacity:0.7;">LOGINS</div>
              <div class="font-pixel" style="font-size:0.92rem;color:#fde68a;margin-top:0.15rem;">${Number(acc.loginCount) || 0}</div>
            </div>
            <div class="holo-stat">
              <div class="font-pixel" style="font-size:max(8.5px,0.52rem);opacity:0.7;">2FA</div>
              <div class="font-pixel" style="font-size:0.75rem;color:${acc.totpSecret ? '#38bdf8' : '#fda4af'};margin-top:0.22rem;">${acc.totpSecret ? 'TOTP ON' : 'NONE'}</div>
            </div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:max(9px,0.56rem);opacity:0.72;border-top:1px dashed rgba(255,255,255,0.22);padding-top:0.5rem;">
          <span class="font-pixel">${state.status.encrypted ? 'AES-256-GCM SEALED' : 'LOCAL VAULT PASS'}</span>
          <span class="font-code">#${escapeHtml(acc.id.slice(-6).toUpperCase())}</span>
        </div>
      </div>`;

    back.innerHTML = `
      <div class="holo-foil" style="opacity:0.32;"></div>
      <div class="holo-inner">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span class="font-pixel" style="font-size:max(9.5px,0.6rem);color:#6ee7b7;">28D STAMP ARCHIVE</span>
          <span class="font-pixel" style="font-size:max(9px,0.56rem);opacity:0.7;">BACK SIDE</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:0.32rem;padding:0.7rem;border-radius:0.85rem;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);">
          ${days28.map((d) => {
            const cnt = heatCounts[d.key] || 0;
            const fail = (heatFails[d.key] || 0) > 0;
            const bg = fail ? '#fb7185' : cnt >= 3 ? '#34d399' : cnt >= 1 ? 'rgba(52,211,153,0.48)' : 'rgba(255,255,255,0.08)';
            return `<div style="aspect-ratio:1;border-radius:4px;background:${bg};" title="${d.key}: ${cnt}次"></div>`;
          }).join('')}
        </div>
        <div style="padding:0.65rem;border-radius:0.75rem;background:rgba(255,255,255,0.06);font-size:max(11px,0.72rem);line-height:1.58;">
          <div class="font-pixel" style="font-size:max(9px,0.56rem);color:#fcd34d;margin-bottom:0.25rem;">GUARDIAN PROFILE</div>
          <div>守护精灵：${escapeHtml(getAvatarLabel(acc.avatar))} · 归属：${escapeHtml(acc.category)}</div>
          <div>标签：${escapeHtml((acc.tags || []).join(' ') || '无')}</div>
          <div style="overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;">最近手账：${escapeHtml((acc.logs && acc.logs[0] && acc.logs[0].memo) || '暂无记录')}</div>
        </div>
        <div class="font-pixel" style="font-size:max(9px,0.55rem);text-align:center;opacity:0.62;">100% LOCAL OFFLINE · ZERO CLOUD</div>
      </div>`;

    holoModalBackdrop.classList.add('open');
    syncOverlayIsolation();
    Sound.holo();
  }

  function closeHoloModal() {
    holoModalBackdrop.classList.remove('open');
    syncOverlayIsolation();
  }

  function openTotpModal(acc) {
    state.editingTotpAccId = acc.id;
    const inp = $('totpModalSecretInput');
    inp.value = acc.totpSecret || '';
    $('removeTotpBtn').style.display = acc.totpSecret ? 'inline-flex' : 'none';
    updateTotpModalPreview();
    totpModalBackdrop.classList.add('open');
    syncOverlayIsolation();
    setTimeout(() => inp.focus(), 40);
  }

  function closeTotpModal() {
    totpModalBackdrop.classList.remove('open');
    state.editingTotpAccId = null;
    syncOverlayIsolation();
  }

  function updateTotpModalPreview() {
    const inp = $('totpModalSecretInput');
    const sec = Totp.extractSecret(inp ? inp.value : '');
    const codeEl = $('totpModalPreviewCode');
    const qrHolder = $('totpQrPreview');
    const copyUriBtn = $('copyOtpUriBtn');
    const acc = state.accounts.find((a) => a.id === state.editingTotpAccId);

    if (sec.length >= 8) {
      const t = Totp.generateTotp(sec);
      if (codeEl) codeEl.textContent = `${t.formatted} (${t.remaining}s)`;
      const uri = Totp.buildOtpAuthUri({ email: acc ? acc.email : '', alias: acc ? acc.alias : '', totpSecret: sec });
      if (qrHolder) qrHolder.innerHTML = Totp.renderQrSvg(uri, 124);
      if (copyUriBtn) copyUriBtn.style.display = 'inline-flex';
    } else {
      if (codeEl) codeEl.textContent = '--- ---';
      if (qrHolder) qrHolder.innerHTML = `<div style="font-size:2rem;opacity:0.75;">📷</div>`;
      if (copyUriBtn) copyUriBtn.style.display = 'none';
    }
  }

  async function handleQrImageBlob(blob) {
    const dz = $('qrDropzone');
    if (dz) dz.classList.add('scanning');
    try {
      const rawValue = await Totp.scanQrFromBlob(blob);
      if (Totp.isMigrationUri(rawValue)) {
        closeTotpModal();
        openBatchTotpModal(rawValue);
        return;
      }
      const sec = Totp.extractSecret(rawValue);
      if (sec.length < 8) {
        throw new Error('识别到二维码但未包含有效的 Google 2FA secret 密钥');
      }
      $('totpModalSecretInput').value = rawValue;
      updateTotpModalPreview();
      Sound.checkin();
      showToast('✅ 离线扫描二维码成功，已自动提取 2FA 密钥！');
    } catch (err) {
      Sound.fail();
      showToast(err.message || '二维码识别失败');
    } finally {
      if (dz) dz.classList.remove('scanning');
    }
  }

  /* ------------------------------------------------------------------------
     9b. Batch Google Authenticator (otpauth-migration://) Offline Importer
     ------------------------------------------------------------------------ */
  function findMatchingAccountByEmail(email) {
    const norm = String(email || '').trim().toLowerCase();
    if (!norm) return null;
    return state.accounts.find((a) => String(a.email || '').trim().toLowerCase() === norm) || null;
  }

  function classifyBatchItem(item) {
    if (!item.supported) {
      return { kind: 'unsupported', label: `⛔ ${item.warning || '不支持的参数'}`, cls: 'rose' };
    }
    if (item.targetId === '__create__') {
      return { kind: 'create', label: '＋ 将新建账号', cls: 'amber' };
    }
    const targetAcc = state.accounts.find((a) => a.id === item.targetId);
    if (!targetAcc) {
      return { kind: 'create', label: '＋ 将新建账号', cls: 'amber' };
    }
    const existingSec = Totp.extractSecret(targetAcc.totpSecret || '');
    if (!existingSec) {
      return { kind: 'bind', label: `✨ 绑定到「${targetAcc.alias}」`, cls: 'mint' };
    }
    if (existingSec === item.secret) {
      return { kind: 'same', label: `✓ 已绑定（密钥一致）`, cls: '' };
    }
    return { kind: 'overwrite', label: `⚠ 将覆盖「${targetAcc.alias}」原密钥`, cls: 'amber' };
  }

  function ingestOtpPayload(rawText) {
    const parsed = Totp.parseOtpQrPayload(rawText);
    if (parsed.kind === 'migration') {
      const bKey = `${parsed.batchId}:${parsed.batchSize}`;
      if (!state.batchTotpBatches[bKey]) {
        state.batchTotpBatches[bKey] = { batchSize: parsed.batchSize, seen: {} };
      }
      state.batchTotpBatches[bKey].seen[parsed.batchIndex] = parsed.items.length;
    }

    let added = 0;
    let dup = 0;
    parsed.items.forEach((entry) => {
      if (state.batchTotpItems.some((x) => x.secret === entry.secret)) {
        dup += 1;
        return;
      }
      const matched = findMatchingAccountByEmail(entry.email);
      const targetId = matched ? matched.id : '__create__';
      const existingSec = matched ? Totp.extractSecret(matched.totpSecret || '') : '';
      const defaultChecked = Boolean(entry.supported && (!matched || !existingSec));
      state.batchTotpItems.push({
        uid: `bt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        secret: entry.secret,
        name: entry.name,
        accountName: entry.accountName,
        email: entry.email,
        issuer: entry.issuer,
        algorithm: entry.algorithm,
        digits: entry.digits,
        type: entry.type,
        supported: entry.supported,
        warning: entry.warning,
        targetId,
        checked: defaultChecked
      });
      added += 1;
    });
    return { parsed, added, dup };
  }

  function renderBatchTotpModal() {
    const progressEl = $('batchTotpProgressBar');
    const toolbarEl = $('batchTotpToolbar');
    const listEl = $('batchTotpList');
    const summaryEl = $('batchTotpSummary');
    const confirmBtn = $('confirmBatchTotpBtn');

    // Render batch progress pills
    const batchEntries = Object.values(state.batchTotpBatches);
    if (batchEntries.length) {
      let hasMissing = false;
      const parts = batchEntries.map((b) => {
        const seenIdxs = Object.keys(b.seen).map(Number).sort((a, c) => a - c);
        const chips = [];
        for (let i = 0; i < b.batchSize; i++) {
          if (Object.prototype.hasOwnProperty.call(b.seen, i)) {
            chips.push(`<span class="tiny-badge mint">✅ 第 ${i + 1}/${b.batchSize} 张（${b.seen[i]} 个）</span>`);
          } else {
            hasMissing = true;
            chips.push(`<span class="tiny-badge amber">⏳ 待扫第 ${i + 1}/${b.batchSize} 张</span>`);
          }
        }
        if (seenIdxs.length < b.batchSize) {
          chips.push(`<span>可继续拖入或 Ctrl+V 粘贴剩余 ${b.batchSize - seenIdxs.length} 张二维码</span>`);
        }
        return chips.join(' ');
      });
      progressEl.innerHTML = parts.join(' ');
      progressEl.classList.toggle('incomplete', hasMissing);
      progressEl.style.display = 'flex';
    } else {
      progressEl.style.display = 'none';
    }

    const items = state.batchTotpItems;
    toolbarEl.style.display = items.length ? 'flex' : 'none';

    if (!items.length) {
      listEl.innerHTML = `<div class="batch-totp-empty">尚未解析到账号。你可以直接拖入 Google 身份验证器导出的 1 张或多张二维码截图，或按 <strong class="font-code">Ctrl+V</strong> 连续粘贴。</div>`;
      summaryEl.textContent = '请先选择、拖入或粘贴二维码截图';
      confirmBtn.disabled = true;
      return;
    }

    const accountOptionsHtml = state.accounts.map(
      (a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.alias)} (${escapeHtml(a.email || '无邮箱')})</option>`
    ).join('');

    listEl.innerHTML = items.map((item) => {
      const clsInfo = classifyBatchItem(item);
      const live = item.supported ? Totp.generateTotp(item.secret) : { formatted: '--- ---', remaining: 0 };
      return `
        <div class="batch-totp-row${item.checked ? ' selected' : ''}${item.supported ? '' : ' unsupported'}" data-batch-uid="${escapeHtml(item.uid)}">
          <input class="batch-totp-check" type="checkbox" data-batch-check="${escapeHtml(item.uid)}" ${item.checked ? 'checked' : ''} ${item.supported ? '' : 'disabled'}>
          <div class="batch-totp-info">
            <div class="batch-totp-head">
              ${item.issuer ? `<span class="tiny-badge font-pixel">${escapeHtml(item.issuer)}</span>` : ''}
              <span class="tiny-badge ${clsInfo.cls}">${escapeHtml(clsInfo.label)}</span>
            </div>
            <div class="batch-totp-email font-code" title="${escapeHtml(item.email || item.accountName)}">${escapeHtml(item.email || item.accountName)}</div>
          </div>
          <div class="batch-totp-live">
            <div class="batch-totp-code font-code" data-batch-totp-code="${escapeHtml(item.uid)}">${live.formatted}</div>
            <div class="batch-totp-sec font-pixel" data-batch-totp-sec="${escapeHtml(item.uid)}">${item.supported ? `${live.remaining}s` : item.type}</div>
          </div>
          <select class="batch-target-select liquid-input" data-batch-target="${escapeHtml(item.uid)}" ${item.supported ? '' : 'disabled'}>
            <option value="__create__">➕ 新建 Google 账号</option>
            ${accountOptionsHtml}
          </select>
        </div>`;
    }).join('');

    // Sync select values & bind row interactions
    items.forEach((item) => {
      const sel = listEl.querySelector(`[data-batch-target="${item.uid}"]`);
      if (sel) {
        sel.value = item.targetId;
        sel.addEventListener('change', () => {
          item.targetId = sel.value;
          const info = classifyBatchItem(item);
          if (info.kind === 'bind' || info.kind === 'create') item.checked = true;
          else if (info.kind === 'same') item.checked = false;
          Sound.click();
          renderBatchTotpModal();
        });
      }
      const chk = listEl.querySelector(`[data-batch-check="${item.uid}"]`);
      if (chk) {
        chk.addEventListener('change', () => {
          item.checked = chk.checked;
          Sound.click();
          renderBatchTotpModal();
        });
      }
    });

    // Update footer summary
    const checkedItems = items.filter((x) => x.checked && x.supported);
    let bindCount = 0;
    let overwriteCount = 0;
    let createCount = 0;
    checkedItems.forEach((x) => {
      const k = classifyBatchItem(x).kind;
      if (k === 'create') createCount += 1;
      else if (k === 'overwrite') overwriteCount += 1;
      else bindCount += 1;
    });

    const summaryParts = [];
    if (bindCount) summaryParts.push(`绑定 ${bindCount} 个已有账号`);
    if (overwriteCount) summaryParts.push(`更新 ${overwriteCount} 个已有 2FA`);
    if (createCount) summaryParts.push(`新建 ${createCount} 个账号`);
    summaryEl.textContent = checkedItems.length
      ? `共解析 ${items.length} 个 · 已勾选 ${checkedItems.length} 项（${summaryParts.join('，')}）`
      : `共解析 ${items.length} 个 · 当前未勾选待导入项`;
    confirmBtn.disabled = checkedItems.length === 0;
  }

  function openBatchTotpModal(initialRawUri) {
    batchTotpModalBackdrop.classList.add('open');
    syncOverlayIsolation();
    if (initialRawUri) {
      try {
        const { parsed, added } = ingestOtpPayload(initialRawUri);
        Sound.checkin();
        showToast(
          parsed.kind === 'migration'
            ? `✅ 识别到 Google 批量导出第 ${parsed.batchIndex + 1}/${parsed.batchSize} 张二维码，已解析 ${added} 个账号`
            : `✅ 已解析 ${added} 个 2FA 账号`
        );
      } catch (err) {
        Sound.fail();
        showToast(err.message || '批量二维码解析失败');
      }
    }
    renderBatchTotpModal();
  }

  function closeBatchTotpModal() {
    batchTotpModalBackdrop.classList.remove('open');
    syncOverlayIsolation();
  }

  async function handleBatchQrFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f && (!f.type || f.type.startsWith('image/')));
    if (!files.length) return;
    const dz = $('batchQrDropzone');
    if (dz) dz.classList.add('scanning');
    let okFiles = 0;
    let totalAdded = 0;
    let totalDup = 0;
    const errors = [];
    try {
      for (let i = 0; i < files.length; i++) {
        try {
          const rawValue = await Totp.scanQrFromBlob(files[i]);
          const res = ingestOtpPayload(rawValue);
          okFiles += 1;
          totalAdded += res.added;
          totalDup += res.dup;
        } catch (err) {
          errors.push(`${files[i].name || `图片${i + 1}`}: ${err.message || '识别失败'}`);
        }
      }
      renderBatchTotpModal();
      if (okFiles > 0) {
        Sound.checkin();
        const dupText = totalDup > 0 ? `（去重 ${totalDup} 个）` : '';
        const errText = errors.length ? `；另有 ${errors.length} 张未识别` : '';
        showToast(`✅ 成功扫描 ${okFiles} 张二维码，新增 ${totalAdded} 个 2FA 账号${dupText}${errText}`);
      } else if (errors.length) {
        Sound.fail();
        showToast(errors[0]);
      }
    } finally {
      if (dz) dz.classList.remove('scanning');
    }
  }

  function confirmBatchTotpImport() {
    const selected = state.batchTotpItems.filter((x) => x.checked && x.supported);
    if (!selected.length) return;

    // Prevent two checked rows targeting the exact same existing account
    const usedTargets = new Set();
    for (let i = 0; i < selected.length; i++) {
      const tid = selected[i].targetId;
      if (tid && tid !== '__create__') {
        if (usedTargets.has(tid)) {
          Sound.fail();
          showToast('存在多个勾选条目指向同一个已有账号，请先调整目标账号后再导入');
          return;
        }
        usedTargets.add(tid);
      }
    }

    const nowStr = getCurrentTimestampStr();
    let boundCount = 0;
    let createdCount = 0;
    let firstTouchedId = null;

    selected.forEach((item, idx) => {
      if (item.targetId && item.targetId !== '__create__') {
        const acc = state.accounts.find((a) => a.id === item.targetId);
        if (acc) {
          acc.totpSecret = item.secret;
          acc.updatedAt = nowStr;
          boundCount += 1;
          if (!firstTouchedId) firstTouchedId = acc.id;
          return;
        }
      }
      const email = item.email || item.accountName;
      const alias = email.includes('@') ? email.split('@')[0] : (item.accountName || 'Google 2FA 账号');
      const pickedAvatar = pickUnusedAvatar(null, false);
      const newAcc = {
        id: `acc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}-${idx}`,
        avatar: pickedAvatar,
        alias,
        email,
        password: '',
        phone: '',
        recoveryEmail: '',
        totpSecret: item.secret,
        recoveryCodes: [],
        category: state.categories[0] || '自建号',
        status: 'active',
        tags: [],
        note: '通过 Google 身份验证器导出二维码批量离线导入',
        pinned: false,
        loginCount: 0,
        baseActivity: {},
        logs: [],
        createdAt: nowStr,
        updatedAt: nowStr
      };
      state.isDemo = false;
      state.accounts.unshift(newAcc);
      createdCount += 1;
      if (!firstTouchedId) firstTouchedId = newAcc.id;
    });

    if (firstTouchedId) state.selectedId = firstTouchedId;
    state.batchTotpItems = [];
    state.batchTotpBatches = {};
    closeBatchTotpModal();
    Sound.checkin();
    Confetti.burst($('brandMascotBtn'), false);
    renderAll();
    persistVault();
    const parts = [];
    if (boundCount) parts.push(`绑定 ${boundCount} 个已有账号`);
    if (createdCount) parts.push(`新建 ${createdCount} 个账号`);
    showToast(`🔐 批量导入完成：已${parts.join('，')}，2FA 动态码已生效！`);
  }

  /* ------------------------------------------------------------------------
     9c. Reverse Batch Export Google Authenticator QR Modal (Closed Loop!)
     ------------------------------------------------------------------------ */
  function openBatchExportModal() {
    const bound = state.accounts.filter((a) => Boolean(a.totpSecret));
    if (!bound.length) {
      showToast('当前手账中还没有已绑定 2FA 的账号可导出');
      return;
    }
    state.exportSelectedIds = bound.map((a) => a.id);
    state.exportPageIdx = 0;
    batchExportModalBackdrop.classList.add('open');
    syncOverlayIsolation();
    renderBatchExportModal();
  }

  function closeBatchExportModal() {
    batchExportModalBackdrop.classList.remove('open');
    state.exportBatches = [];
    syncOverlayIsolation();
  }

  function renderBatchExportModal() {
    const bound = state.accounts.filter((a) => Boolean(a.totpSecret));
    const selSet = new Set(state.exportSelectedIds);
    const selectedAccs = bound.filter((a) => selSet.has(a.id));

    $('exportSelectCountText').textContent = `已选 ${selectedAccs.length} / ${bound.length} 个 2FA 账号`;
    document.querySelectorAll('#exportDensityGroup [data-density]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.getAttribute('data-density')) === state.exportDensity);
    });

    const listEl = $('exportAccountList');
    listEl.innerHTML = bound.map((acc) => {
      const checked = selSet.has(acc.id);
      return `
        <label class="export-acc-item${checked ? ' checked' : ''}">
          <input type="checkbox" data-export-id="${escapeHtml(acc.id)}" ${checked ? 'checked' : ''}>
          <div style="flex:1;min-width:0;">
            <div style="font-size:0.78rem;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(acc.alias)}</div>
            <div class="font-code" style="font-size:max(10px,0.66rem);color:var(--ink-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(acc.email)}</div>
          </div>
        </label>`;
    }).join('');

    listEl.querySelectorAll('[data-export-id]').forEach((inp) => {
      inp.addEventListener('change', () => {
        const id = inp.getAttribute('data-export-id');
        if (inp.checked) {
          if (!state.exportSelectedIds.includes(id)) state.exportSelectedIds.push(id);
        } else {
          state.exportSelectedIds = state.exportSelectedIds.filter((x) => x !== id);
        }
        state.exportPageIdx = 0;
        Sound.click();
        renderBatchExportModal();
      });
    });

    state.exportBatches = Totp.buildOtpMigrationUris(selectedAccs, state.exportDensity);
    if (state.exportPageIdx >= state.exportBatches.length) {
      state.exportPageIdx = Math.max(0, state.exportBatches.length - 1);
    }

    const stageEl = $('exportQrStage');
    const pagerEl = $('exportPagerRow');
    const chipsEl = $('exportIncludedChips');
    const copyBtn = $('exportCopyMigrationUriBtn');
    const dlBtn = $('exportDownloadQrPngBtn');

    if (!state.exportBatches.length) {
      stageEl.innerHTML = '<div style="font-size:0.78rem;color:#64748b;padding:1.2rem;">请在左侧至少勾选 1 个已绑定 2FA 的账号</div>';
      pagerEl.style.display = 'none';
      chipsEl.innerHTML = '';
      copyBtn.disabled = true;
      dlBtn.disabled = true;
      return;
    }

    const cur = state.exportBatches[state.exportPageIdx];
    const svgHtml = Totp.renderQrSvg(cur.uri, 224);
    stageEl.innerHTML = svgHtml || '<div style="font-size:0.76rem;color:#e11d48;padding:1rem;">当前单张账号过多导致二维码超限，请切换为「5 个/张」</div>';
    pagerEl.style.display = state.exportBatches.length > 1 ? 'flex' : 'none';
    $('exportPageIndicator').textContent = `第 ${state.exportPageIdx + 1} / ${state.exportBatches.length} 张`;
    $('exportPrevQrBtn').disabled = state.exportPageIdx === 0;
    $('exportNextQrBtn').disabled = state.exportPageIdx >= state.exportBatches.length - 1;
    chipsEl.innerHTML = cur.accounts
      .map((a) => `<span class="tiny-badge mint">${escapeHtml(a.alias || a.email)}</span>`)
      .join('');
    copyBtn.disabled = false;
    dlBtn.disabled = !svgHtml;
  }

  function downloadCurrentExportQrPng() {
    const cur = state.exportBatches[state.exportPageIdx];
    if (!cur) return;
    const mat = Totp.encodeQrMatrix(cur.uri);
    if (!mat) {
      showToast('二维码尺寸超出上限，请切换为「5 个/张」后再保存');
      return;
    }
    const n = mat.length;
    const quiet = 4;
    const scale = n > 75 ? 6 : 8;
    const qrDim = (n + quiet * 2) * scale;
    const padTop = 58;
    const padBot = 36;
    const canvas = document.createElement('canvas');
    canvas.width = qrDim;
    canvas.height = qrDim + padTop + padBot;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`PixelVault Google 2FA 迁移码 (${cur.batchIndex + 1}/${cur.batchSize})`, canvas.width / 2, 34);

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c]) {
          ctx.fillRect((c + quiet) * scale, padTop + (r + quiet) * scale, scale, scale);
        }
      }
    }

    ctx.fillStyle = '#52525b';
    ctx.font = '14px monospace';
    ctx.fillText(`包含 ${cur.accounts.length} 个账号 · 仅限本人扫码导入 Google Authenticator`, canvas.width / 2, qrDim + padTop + 18);

    const a = document.createElement('a');
    a.download = `pixelvault-2fa-export-${cur.batchIndex + 1}of${cur.batchSize}-${getTodayKey()}.png`;
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    a.remove();
    Sound.checkin();
    showToast(`🖼️ 已保存第 ${cur.batchIndex + 1}/${cur.batchSize} 张迁移二维码 PNG（注意保密保管）`);
  }

  function openPosterModal() {
    const stats = Audit.build365DayStats(state.accounts);
    const totpBound = state.accounts.filter((a) => Boolean(a.totpSecret)).length;
    const topPurpose = stats.sortedPurposes[0] ? stats.sortedPurposes[0][0] : '常规登录';
    $('posterPreviewBox').innerHTML = `
      <div style="border-radius:1rem;padding:1.1rem;color:#f8fafc;background:linear-gradient(145deg,#131b26,#1b2c2a 52%,#221c33);border:1.5px solid rgba(110,231,183,0.45);box-shadow:0 1rem 2rem -0.8rem rgba(0,0,0,0.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
          <span class="font-pixel" style="font-size:max(10px,0.64rem);color:#6ee7b7;">PIXEL VAULT V3 · ANNUAL RECAP</span>
          <span class="font-pixel" style="font-size:max(9px,0.56rem);padding:0.14rem 0.45rem;border-radius:99px;background:rgba(52,211,153,0.18);border:1px solid rgba(110,231,183,0.4);">敏感信息已脱敏</span>
        </div>
        <div style="margin:0.85rem 0 0.7rem;font-size:1.08rem;font-weight:700;">我的纯本地像素账号手账战报</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0.5rem;">
          <div style="background:rgba(255,255,255,0.08);border-radius:0.7rem;padding:0.65rem;text-align:center;">
            <div class="font-pixel" style="font-size:max(8.5px,0.52rem);opacity:0.72;">TOTAL LOGINS</div>
            <div class="font-pixel" style="font-size:1.15rem;color:#6ee7b7;margin-top:0.25rem;">${stats.totalLogins}</div>
          </div>
          <div style="background:rgba(255,255,255,0.08);border-radius:0.7rem;padding:0.65rem;text-align:center;">
            <div class="font-pixel" style="font-size:max(8.5px,0.52rem);opacity:0.72;">ACTIVE DAYS</div>
            <div class="font-pixel" style="font-size:1.15rem;color:#fde68a;margin-top:0.25rem;">${stats.activeDays}</div>
          </div>
          <div style="background:rgba(255,255,255,0.08);border-radius:0.7rem;padding:0.65rem;text-align:center;">
            <div class="font-pixel" style="font-size:max(8.5px,0.52rem);opacity:0.72;">2FA BOUND</div>
            <div class="font-pixel" style="font-size:1.15rem;color:#38bdf8;margin-top:0.25rem;">${totpBound}/${state.accounts.length}</div>
          </div>
        </div>
        <div style="margin-top:0.75rem;font-size:max(10.5px,0.7rem);opacity:0.84;display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.35rem;border-top:1px dashed rgba(255,255,255,0.2);padding-top:0.55rem;">
          <span>守护 ${state.accounts.length} 个账号 · 高频用途 #${escapeHtml(topPurpose)}</span>
          <span class="font-pixel" style="font-size:max(9px,0.56rem);">0 CLOUD · LOCAL ONLY</span>
        </div>
      </div>`;
    posterModalBackdrop.classList.add('open');
    syncOverlayIsolation();
    Sound.holo();
  }

  function closePosterModal() {
    posterModalBackdrop.classList.remove('open');
    syncOverlayIsolation();
  }

  function exportRedactedPosterPng() {
    const stats = Audit.build365DayStats(state.accounts);
    const totpBound = state.accounts.filter((a) => Boolean(a.totpSecret)).length;
    const topPurpose = stats.sortedPurposes[0] ? stats.sortedPurposes[0][0] : '常规登录';
    const c = document.createElement('canvas');
    c.width = 760;
    c.height = 420;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 760, 420);
    g.addColorStop(0, '#131b26');
    g.addColorStop(0.55, '#1b2c2a');
    g.addColorStop(1, '#221c33');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 760, 420);
    ctx.strokeStyle = 'rgba(110,231,183,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 720, 380);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`PIXEL VAULT V3.0 · ${new Date().getFullYear()} ANNUAL RECAP (REDACTED)`, 46, 68);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('我的纯本地像素账号手账战报', 46, 118);

    const cards = [
      ['TOTAL LOGINS', String(stats.totalLogins), '#6ee7b7'],
      ['ACTIVE DAYS', `${stats.activeDays}d`, '#fde68a'],
      ['2FA BOUND', `${totpBound}/${state.accounts.length}`, '#38bdf8']
    ];
    cards.forEach(([k, v, col], idx) => {
      const x = 46 + idx * 228;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, 158, 210, 128);
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(k, x + 20, 198);
      ctx.fillStyle = col;
      ctx.font = 'bold 34px monospace';
      ctx.fillText(v, x + 20, 254);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '16px sans-serif';
    ctx.fillText(`共守护 ${state.accounts.length} 个账号 · 最常用 #${topPurpose} · 邮箱密码已全部脱敏 · 0 外网上传`, 46, 354);

    const a = document.createElement('a');
    a.download = `pixel-vault-recap-${getTodayKey()}.png`;
    a.href = c.toDataURL('image/png');
    document.body.appendChild(a);
    a.click();
    a.remove();
    Sound.checkin();
    showToast('🖼️ 已导出高清脱敏 PNG 年度战报图！');
  }

  function getAvatarUsageMap(excludeAccId) {
    const map = new Map();
    state.accounts.forEach((a) => {
      if (excludeAccId && a.id === excludeAccId) return;
      const id = a.avatar || 'cat';
      const arr = map.get(id) || [];
      arr.push(a.alias || a.email || '未命名账号');
      map.set(id, arr);
    });
    return map;
  }

  function pickUnusedAvatar(excludeAccId, randomize, avoidId) {
    const usage = getAvatarUsageMap(excludeAccId);
    let unused = AVATAR_META.filter((av) => !usage.has(av.id));
    if (avoidId && unused.length > 1) {
      unused = unused.filter((av) => av.id !== avoidId);
    }
    if (unused.length) {
      const idx = randomize ? Math.floor(Math.random() * unused.length) : 0;
      return unused[idx].id;
    }
    // Fallback if all 32 avatars are used: pick the least-used avatar
    const sorted = [...AVATAR_META].sort((a, b) => ((usage.get(a.id) || []).length - (usage.get(b.id) || []).length));
    return sorted[0] ? sorted[0].id : 'cat';
  }

  function renderAvatarPicker() {
    const editId = ($('fEditId') && $('fEditId').value.trim()) || null;
    const usage = getAvatarUsageMap(editId);
    const unusedCount = AVATAR_META.filter((av) => !usage.has(av.id)).length;

    const metaEl = $('avatarPickerMeta');
    if (metaEl) {
      metaEl.textContent = `选择活体像素宠物头像（共 ${AVATAR_META.length} 款 · 剩余 ${unusedCount} 款未用）`;
    }
    const filterBtn = $('toggleUnusedAvatarsBtn');
    if (filterBtn) {
      filterBtn.classList.toggle('mint', Boolean(state.avatarOnlyUnused));
      filterBtn.classList.toggle('liquid-pill', !state.avatarOnlyUnused);
      filterBtn.textContent = state.avatarOnlyUnused ? `✨ 仅看未用 (${unusedCount})` : '✨ 仅看未用';
    }

    // Sort unused avatars to the top so picking a fresh unique sprite is effortless!
    let list = [...AVATAR_META].sort((a, b) => {
      const ua = usage.has(a.id) ? 1 : 0;
      const ub = usage.has(b.id) ? 1 : 0;
      return ua - ub;
    });
    if (state.avatarOnlyUnused) {
      list = list.filter((av) => !usage.has(av.id) || av.id === state.modalAvatar);
    }

    avatarPickerEl.innerHTML = list.map((av) => {
      const owners = usage.get(av.id) || [];
      const isUsed = owners.length > 0;
      const tip = isUsed
        ? `${av.label}（已被「${owners.slice(0, 3).join('、')}${owners.length > 3 ? '等' : ''}」使用）`
        : `${av.label}（尚未使用）`;
      const badge = isUsed
        ? `<span class="avatar-used-tag">${owners.length > 1 ? `×${owners.length}` : '已用'}</span>`
        : '';
      return `
        <button type="button" class="avatar-opt${av.id === state.modalAvatar ? ' selected' : ''}${isUsed ? ' is-used' : ''}" data-pick-avatar="${av.id}" title="${escapeHtml(tip)}">
          ${badge}
          <div class="avatar-tile ${av.tone}">${renderPixelAvatar(av.id)}</div>
          <span class="avatar-opt-name">${av.label}</span>
        </button>`;
    }).join('');

    avatarPickerEl.querySelectorAll('.avatar-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.modalAvatar = btn.getAttribute('data-pick-avatar');
        Sound.click();
        renderAvatarPicker();
      });
    });

    const hintEl = $('avatarUsageHint');
    if (hintEl) {
      const curLabel = getAvatarLabel(state.modalAvatar);
      const curOwners = usage.get(state.modalAvatar) || [];
      if (curOwners.length) {
        hintEl.className = 'avatar-usage-hint warn';
        hintEl.textContent = `⚠️ 「${curLabel}」已被「${curOwners.join('、')}」使用（点击右上角「🎲 随机未用」可一键换不重样头像）`;
      } else {
        hintEl.className = 'avatar-usage-hint ok';
        hintEl.textContent = `✨ 「${curLabel}」尚未被其他账号使用，独一无二！`;
      }
    }
  }

  function setCategorySelectValue(cat) {
    const sel = $('fCategory');
    if (!sel) return;
    const list = state.categories.length ? [...state.categories] : [...DEFAULT_CATEGORIES];
    const value = cat || list[0] || '自建号';
    if (value && !list.includes(value)) list.push(value);
    sel.innerHTML = list
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
      .join('');
    sel.value = value;
  }

  /* ------------------------------------------------------------------------
     9d. Custom Account Category / Group Manager Modal
     ------------------------------------------------------------------------ */
  function openCategoryModal() {
    state.editingCategoryIdx = null;
    if ($('newCategoryInput')) $('newCategoryInput').value = '';
    renderCategoryManager();
    categoryModalBackdrop.classList.add('open');
    syncOverlayIsolation();
    setTimeout(() => {
      if ($('newCategoryInput')) $('newCategoryInput').focus();
    }, 40);
  }

  function closeCategoryModal() {
    categoryModalBackdrop.classList.remove('open');
    state.editingCategoryIdx = null;
    syncOverlayIsolation();
  }

  function renderCategoryManager() {
    const listEl = $('categoryManagerList');
    if (!listEl) return;
    const countMap = new Map();
    state.accounts.forEach((a) => {
      const c = a.category || '';
      countMap.set(c, (countMap.get(c) || 0) + 1);
    });

    listEl.innerHTML = state.categories.map((cat, idx) => {
      const cnt = countMap.get(cat) || 0;
      const isEditing = state.editingCategoryIdx === idx;
      if (isEditing) {
        return `
          <div class="cat-mgr-row">
            <input type="text" class="cat-mgr-input liquid-input" id="renameCategoryInput" maxlength="24" value="${escapeHtml(cat)}" autocomplete="off">
            <div class="cat-mgr-acts">
              <button type="button" class="cat-mgr-btn primary" data-cat-save="${idx}">保存</button>
              <button type="button" class="cat-mgr-btn" data-cat-cancel>取消</button>
            </div>
          </div>`;
      }
      return `
        <div class="cat-mgr-row">
          <span class="cat-chip ${getCategoryToneCls(cat)}">${escapeHtml(cat)}</span>
          <span class="cat-mgr-name" style="font-size:max(10.5px,0.7rem);color:var(--ink-3);font-weight:500;">${cnt} 个账号</span>
          <div class="cat-mgr-acts">
            <button type="button" class="cat-mgr-btn" data-cat-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="上移">↑</button>
            <button type="button" class="cat-mgr-btn" data-cat-down="${idx}" ${idx === state.categories.length - 1 ? 'disabled' : ''} title="下移">↓</button>
            <button type="button" class="cat-mgr-btn" data-cat-edit="${idx}" title="重命名此分组">✏️ 重命名</button>
            <button type="button" class="cat-mgr-btn danger" data-cat-del="${idx}" ${state.categories.length <= 1 ? 'disabled' : ''} title="删除此分组">🗑️</button>
          </div>
        </div>`;
    }).join('');

    const commitRename = (idx) => {
      const inp = $('renameCategoryInput');
      if (!inp) return;
      const oldName = state.categories[idx];
      const nextName = inp.value.trim().slice(0, 24);
      if (!nextName) return showToast('分组名称不能为空');
      if (nextName === oldName) {
        state.editingCategoryIdx = null;
        renderCategoryManager();
        return;
      }
      if (state.categories.some((c, i) => i !== idx && c === nextName)) {
        return showToast(`分组「${nextName}」已存在`);
      }
      state.categories[idx] = nextName;
      let moved = 0;
      const nowStr = getCurrentTimestampStr();
      state.accounts.forEach((a) => {
        if (a.category === oldName) {
          a.category = nextName;
          a.updatedAt = nowStr;
          moved += 1;
        }
      });
      if (state.filter === `cat:${oldName}`) state.filter = `cat:${nextName}`;
      if (accountModalBackdrop.classList.contains('open')) {
        const curSel = $('fCategory') ? $('fCategory').value : '';
        setCategorySelectValue(curSel === oldName ? nextName : curSel);
      }
      state.editingCategoryIdx = null;
      Sound.checkin();
      renderCategoryManager();
      renderAll();
      persistVault();
      showToast(moved > 0 ? `已将分组「${oldName}」改名为「${nextName}」（同步更新 ${moved} 个账号）` : `已改名为「${nextName}」`);
    };

    const renameInput = $('renameCategoryInput');
    if (renameInput) {
      renameInput.focus();
      renameInput.select();
      renameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitRename(state.editingCategoryIdx);
        } else if (e.key === 'Escape') {
          e.stopPropagation();
          state.editingCategoryIdx = null;
          renderCategoryManager();
        }
      });
    }

    listEl.querySelectorAll('[data-cat-save]').forEach((btn) => {
      btn.addEventListener('click', () => commitRename(Number(btn.getAttribute('data-cat-save'))));
    });
    listEl.querySelectorAll('[data-cat-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editingCategoryIdx = null;
        renderCategoryManager();
      });
    });
    listEl.querySelectorAll('[data-cat-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.editingCategoryIdx = Number(btn.getAttribute('data-cat-edit'));
        Sound.click();
        renderCategoryManager();
      });
    });
    listEl.querySelectorAll('[data-cat-up]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-cat-up'));
        if (i <= 0) return;
        const [item] = state.categories.splice(i, 1);
        state.categories.splice(i - 1, 0, item);
        Sound.click();
        renderCategoryManager();
        renderAll();
        persistVault();
      });
    });
    listEl.querySelectorAll('[data-cat-down]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-cat-down'));
        if (i < 0 || i >= state.categories.length - 1) return;
        const [item] = state.categories.splice(i, 1);
        state.categories.splice(i + 1, 0, item);
        Sound.click();
        renderCategoryManager();
        renderAll();
        persistVault();
      });
    });
    listEl.querySelectorAll('[data-cat-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.categories.length <= 1) return showToast('至少需要保留 1 个账号分组');
        const i = Number(btn.getAttribute('data-cat-del'));
        const removed = state.categories[i];
        state.categories.splice(i, 1);
        const fallback = state.categories[0];
        let moved = 0;
        const nowStr = getCurrentTimestampStr();
        state.accounts.forEach((a) => {
          if (a.category === removed) {
            a.category = fallback;
            a.updatedAt = nowStr;
            moved += 1;
          }
        });
        if (state.filter === `cat:${removed}`) state.filter = 'all';
        if (accountModalBackdrop.classList.contains('open')) {
          const curSel = $('fCategory') ? $('fCategory').value : '';
          setCategorySelectValue(curSel === removed ? fallback : curSel);
        }
        Sound.click();
        renderCategoryManager();
        renderAll();
        persistVault();
        showToast(moved > 0 ? `已删除分组「${removed}」，原 ${moved} 个账号已归入「${fallback}」` : `已删除分组「${removed}」`);
      });
    });
  }

  function openAccountModal(editingAcc) {
    if (editingAcc) {
      $('fEditId').value = editingAcc.id;
      $('accountModalTitleText').textContent = `编辑账号 · ${editingAcc.alias}`;
      $('saveAccountBtn').textContent = '保存修改';
      state.modalAvatar = editingAcc.avatar || 'cat';
      $('fAlias').value = editingAcc.alias || '';
      $('fEmail').value = editingAcc.email || '';
      $('fPassword').value = editingAcc.password || '';
      $('fPhone').value = editingAcc.phone || '';
      $('fRecovery').value = editingAcc.recoveryEmail || '';
      $('fTotpSecret').value = editingAcc.totpSecret || '';
      setCategorySelectValue(editingAcc.category || '自建号');
      $('fStatus').value = editingAcc.status || 'active';
      $('fTags').value = (editingAcc.tags || []).join(' ');
      $('fLoginCount').value = Number(editingAcc.loginCount) || 0;
      $('fRecoveryCodes').value = formatRecoveryCodesText(editingAcc.recoveryCodes);
      $('fNote').value = editingAcc.note || '';
      $('fPinned').checked = Boolean(editingAcc.pinned);
    } else {
      accountForm.reset();
      $('fEditId').value = '';
      $('accountModalTitleText').textContent = '新建 Google 账号手账';
      $('saveAccountBtn').textContent = '保存并打开手账';
      state.modalAvatar = pickUnusedAvatar(null, true);
      $('fTotpSecret').value = '';
      setCategorySelectValue(state.categories[0] || '自建号');
      $('fLoginCount').value = '1';
      $('fPinned').checked = true;
    }
    state.avatarOnlyUnused = false;
    renderAvatarPicker();
    accountModalBackdrop.classList.add('open');
    syncOverlayIsolation();
    setTimeout(() => {
      const el = $('fAlias');
      if (el) el.focus();
    }, 40);
  }

  function closeAccountModal() {
    accountModalBackdrop.classList.remove('open');
    syncOverlayIsolation();
  }

  function updateVaultModalStatusUI() {
    const modeMap = {
      electron: 'ELECTRON DESKTOP',
      'local-server': 'LIGHTWEIGHT WINDOW',
      'browser-fallback': 'BROWSER STORAGE'
    };
    const pill = $('vaultModePill');
    if (pill) pill.textContent = modeMap[state.mode] || 'LOCAL';
    const pathEl = $('vaultPathText');
    if (pathEl) pathEl.textContent = `数据文件：${state.status.vaultFile || state.status.dataDir || '本地存储'}`;
    const bakEl = $('vaultBackupInfo');
    if (bakEl) bakEl.textContent = `自动滚动备份：${state.status.backupCount || 0} 份`;

    const encBadge = $('vaultEncryptBadge');
    const isEnc = Boolean(state.status.encrypted);
    if (encBadge) encBadge.textContent = isEnc ? '已加密 · AES-256' : '未开启（明文）';
    $('curPasscodeField').style.display = isEnc ? 'flex' : 'none';
    $('lockNowBtn').style.display = isEnc ? 'inline-flex' : 'none';
    $('disablePasscodeBtn').style.display = isEnc ? 'inline-flex' : 'none';
    $('savePasscodeBtn').textContent = isEnc ? '修改主口令' : '启用本地主口令加密';
  }

  async function openVaultModal() {
    try {
      const res = await Storage.getStatus();
      if (res && res.status) state.status = res.status;
    } catch (_) {}
    updateVaultModalStatusUI();
    $('vCurPasscode').value = '';
    $('vNewPasscode').value = '';
    $('vConfirmPasscode').value = '';
    vaultModalBackdrop.classList.add('open');
    syncOverlayIsolation();
  }

  function closeVaultModal() {
    vaultModalBackdrop.classList.remove('open');
    syncOverlayIsolation();
  }

  function triggerBrowserDownload(filename, content) {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function togglePrivacyCurtain(force) {
    if (lockScreen.classList.contains('open')) return;
    const next = typeof force === 'boolean' ? force : !appShell.classList.contains('privacy-blur');
    appShell.classList.toggle('privacy-blur', next);
    syncOverlayIsolation();
    Sound.click();
  }

  /* ------------------------------------------------------------------------
     10. Live 1-Second TOTP Ticker & Specular Pointer Tracking
     ------------------------------------------------------------------------ */
  setInterval(() => {
    if (state.status.locked || appShell.classList.contains('privacy-blur')) return;
    const nowSec = Math.floor(Date.now() / 1000);
    const curStep = Math.floor(nowSec / 30);
    const flipped = curStep !== state.lastTotpStep;
    state.lastTotpStep = curStep;
    const globalRem = 30 - (nowSec % 30);
    const globalExp = globalRem <= 7;

    const triggerTickPop = (el) => {
      if (!el || !flipped) return;
      el.classList.remove('tick-pop');
      void el.offsetWidth;
      el.classList.add('tick-pop');
    };

    if (state.view === 'accounts') {
      const acc = state.accounts.find((a) => a.id === state.selectedId);
      if (acc && acc.totpSecret) {
        const t = Totp.generateTotp(acc.totpSecret);
        const digitsEl = $('totpDigitsBtn');
        const nextEl = $('totpNextBtn');
        const secEl = $('totpSecText');
        const arcEl = $('totpRingArc');
        const cardEl = $('liveTotpCard');
        if (digitsEl) {
          digitsEl.textContent = t.formatted;
          triggerTickPop(digitsEl);
        }
        if (nextEl) {
          nextEl.textContent = `下组 ${t.nextFormatted}`;
          nextEl.classList.toggle('visible', t.remaining <= 7);
        }
        if (secEl) secEl.textContent = `${t.remaining}s`;
        if (arcEl) {
          arcEl.setAttribute('stroke-dashoffset', (106.8 * (1 - t.remaining / 30)).toFixed(1));
          arcEl.setAttribute('stroke', t.remaining <= 7 ? 'var(--accent-amber)' : 'var(--accent-mint)');
        }
        if (cardEl) cardEl.classList.toggle('expiring', t.remaining <= 7);
      }
    }
    if (state.view === 'totpwall') {
      const pill = $('wallGlobalTimerPill');
      const fill = $('wallGlobalBarFill');
      if (pill) {
        pill.textContent = `⏳ ${globalRem}s`;
        pill.classList.toggle('amber', globalExp);
        pill.classList.toggle('mint', !globalExp);
      }
      if (fill) {
        fill.style.width = `${((globalRem / 30) * 100).toFixed(1)}%`;
        fill.classList.toggle('expiring', globalExp);
      }
      state.accounts.forEach((acc) => {
        if (!acc.totpSecret) return;
        const codeEl = totpWallPaneEl.querySelector(`[data-wall-code="${acc.id}"]`);
        if (!codeEl) return;
        const t = Totp.generateTotp(acc.totpSecret);
        codeEl.textContent = t.formatted;
        triggerTickPop(codeEl);
        const cardEl = totpWallPaneEl.querySelector(`[data-wall-card="${acc.id}"]`);
        if (cardEl) cardEl.classList.toggle('expiring', globalExp);
        const nextBtn = totpWallPaneEl.querySelector(`[data-wall-next="${acc.id}"]`);
        if (nextBtn) {
          nextBtn.textContent = `下组 ${t.nextFormatted}`;
          nextBtn.classList.toggle('visible', globalExp);
        }
      });
    }
    if (totpModalBackdrop.classList.contains('open')) {
      const sec = Totp.extractSecret($('totpModalSecretInput').value);
      const codeEl = $('totpModalPreviewCode');
      if (sec.length >= 8 && codeEl) {
        const t = Totp.generateTotp(sec);
        codeEl.textContent = `${t.formatted} (${t.remaining}s)`;
      }
    }
    if (batchTotpModalBackdrop.classList.contains('open') && state.batchTotpItems.length) {
      state.batchTotpItems.forEach((item) => {
        if (!item.supported) return;
        const t = Totp.generateTotp(item.secret);
        const cEl = document.querySelector(`[data-batch-totp-code="${item.uid}"]`);
        const sEl = document.querySelector(`[data-batch-totp-sec="${item.uid}"]`);
        if (cEl) cEl.textContent = t.formatted;
        if (sEl) sEl.textContent = `${t.remaining}s`;
      });
    }
  }, 1000);

  document.querySelectorAll('.specular-host').forEach((host) => {
    host.addEventListener('mousemove', (e) => {
      const r = host.getBoundingClientRect();
      host.style.setProperty('--mx', `${e.clientX - r.left}px`);
      host.style.setProperty('--my', `${e.clientY - r.top}px`);
      host.style.setProperty('--sp-op', '1');
    });
    host.addEventListener('mouseleave', () => host.style.setProperty('--sp-op', '0'));
  });

  /* ------------------------------------------------------------------------
     11. Global Event Wiring & Initialization
     ------------------------------------------------------------------------ */
  function applyLoadedVault(data) {
    state.accounts = Array.isArray(data.accounts) ? data.accounts : [];
    state.isDemo = Boolean(data.isDemo);
    const prefs = data.prefs || {};
    state.theme = VALID_THEMES.includes(String(prefs.theme)) ? String(prefs.theme) : 'light';
    state.themeMode = VALID_THEME_MODES.includes(String(prefs.themeMode)) ? String(prefs.themeMode) : 'auto';
    state.lightTheme = LIGHT_THEMES.has(String(prefs.lightTheme))
      ? String(prefs.lightTheme)
      : (LIGHT_THEMES.has(state.theme) ? state.theme : 'light');
    state.darkTheme = DARK_THEMES.has(String(prefs.darkTheme))
      ? String(prefs.darkTheme)
      : (DARK_THEMES.has(state.theme) ? state.theme : 'dark');
    state.zoomMode = ZOOM_CYCLE.includes(String(prefs.zoomMode)) ? String(prefs.zoomMode) : 'auto';
    state.refract = prefs.refract !== false;
    state.sfx = prefs.sfx !== false;
    state.clipClearSec = CLIP_CLEAR_CYCLE.includes(Number(prefs.clipClearSec)) ? Number(prefs.clipClearSec) : 30;
    state.categories = normalizeClientCategories(prefs.categories, state.accounts);

    if (state.accounts.length && !state.accounts.some((a) => a.id === state.selectedId)) {
      state.selectedId = state.accounts[0].id;
    }
    renderStaticIcons();
    applyThemeAndEffectsUI();
    applyProportionalScale();
    renderAll();
  }

  async function bootstrap() {
    renderStaticIcons();
    applyThemeAndEffectsUI();
    applyProportionalScale();

    try {
      const stRes = await Storage.getStatus();
      state.mode = stRes.mode || Storage.getMode();
      state.status = stRes.status || state.status;
      if (state.status.locked) {
        lockScreen.classList.add('open');
        syncOverlayIsolation();
        setTimeout(() => $('unlockPasscodeInput').focus(), 60);
        renderFooterStats();
        return;
      }
      const vaultRes = await Storage.getVault();
      applyLoadedVault(vaultRes.data || {});
      setSaveState(state.status.encrypted ? 'AES-256-GCM 磁盘加密已启用' : '本地实时持久化就绪', false);
    } catch (err) {
      if (err && err.code === 'VAULT_LOCKED') {
        state.status.encrypted = true;
        state.status.locked = true;
        lockScreen.classList.add('open');
        syncOverlayIsolation();
        renderFooterStats();
      } else {
        showToast(`初始化异常：${err.message}`);
      }
    }
  }

  let resizeRaf = null;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(applyProportionalScale);
  });

  // Brand mascot click -> celebratory confetti & unclipped speech bubble!
  $('brandMascotBtn').addEventListener('click', (e) => {
    Sound.pet();
    Confetti.burst(e.currentTarget, false);
    PetFx.spawn(e.currentTarget, 'PIXEL VAULT V3.0 · 你的纯本地软萌账号管家 ✦');
  });

  // Appearance Control Center Popover
  if (appearanceToggleBtn) {
    appearanceToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      Sound.click();
      setAppearancePopoverOpen();
    });
  }
  document.addEventListener('click', (e) => {
    if (!appearancePopover || !appearancePopover.classList.contains('open')) return;
    if (!appearancePopover.contains(e.target) && !appearanceToggleBtn.contains(e.target)) {
      setAppearancePopoverOpen(false);
    }
  });

  // Top 4-View Navigation
  document.querySelectorAll('#viewNav .nav-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      Sound.click();
      switchView(tab.getAttribute('data-view'));
    });
  });

  // Auto system color-scheme & nighttime (19:00-07:00) theme sync
  if (systemDarkQuery) {
    const onSysSchemeChange = () => {
      if (state.themeMode !== 'manual') applyThemeAndEffectsUI();
    };
    if (typeof systemDarkQuery.addEventListener === 'function') {
      systemDarkQuery.addEventListener('change', onSysSchemeChange);
    } else if (typeof systemDarkQuery.addListener === 'function') {
      systemDarkQuery.addListener(onSysSchemeChange);
    }
  }
  setInterval(() => {
    if (state.themeMode === 'auto') applyThemeAndEffectsUI();
  }, 30000);

  // Theme Mode Segmented Control (Auto Day+Night / Follow System / Manual)
  document.querySelectorAll('#themeModeGroup [data-theme-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-theme-mode');
      if (!VALID_THEME_MODES.includes(mode)) return;
      state.themeMode = mode;
      if (mode === 'manual') state.theme = resolveEffectiveTheme();
      applyThemeAndEffectsUI();
      Sound.click();
      persistVault();
      const labels = {
        auto: '🌓 已开启「智能昼夜」：跟随系统 + 夜间 (19:00–07:00) 自动暗色',
        system: '🖥️ 已开启「跟随系统」：随操作系统深浅色自动切换',
        manual: '🎨 已切换为「手动固定」主题模式'
      };
      showToast(labels[mode]);
    });
  });

  // 6-Theme Swatches (customizes Day/Night preferred skins in Auto/System mode, or switches directly in Manual mode)
  document.querySelectorAll('#themeSwatches [data-theme-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = btn.getAttribute('data-theme-pick');
      if (!VALID_THEMES.includes(picked)) return;
      if (state.themeMode === 'manual') {
        state.theme = picked;
        if (LIGHT_THEMES.has(picked)) state.lightTheme = picked;
        if (DARK_THEMES.has(picked)) state.darkTheme = picked;
        applyThemeAndEffectsUI();
        Sound.click();
        persistVault();
        showToast(`已切换主题：${THEME_NAMES[picked] || picked}`);
      } else if (LIGHT_THEMES.has(picked)) {
        state.lightTheme = picked;
        state.theme = picked;
        applyThemeAndEffectsUI();
        Sound.click();
        persistVault();
        const activeNow = resolveEffectiveTheme();
        showToast(
          activeNow === picked
            ? `☀️ 日间主题已切换为「${THEME_NAMES[picked]}」`
            : `☀️ 已将日间偏好设为「${THEME_NAMES[picked]}」（当前处于暗色时段/系统，切「手动」可立即预览）`
        );
      } else {
        state.darkTheme = picked;
        state.theme = picked;
        applyThemeAndEffectsUI();
        Sound.click();
        persistVault();
        const activeNow = resolveEffectiveTheme();
        showToast(
          activeNow === picked
            ? `🌙 夜间主题已切换为「${THEME_NAMES[picked]}」`
            : `🌙 已将夜间偏好设为「${THEME_NAMES[picked]}」（到 19:00 或系统暗色时自动启用）`
        );
      }
    });
  });

  // Optical Refraction & 8-bit SFX & Privacy & Zoom & Clipboard Duration
  refractToggleBtn.addEventListener('click', () => {
    state.refract = !state.refract;
    applyThemeAndEffectsUI();
    Sound.click();
    persistVault();
    showToast(state.refract ? '🫧 已开启 SVG 光学折射液态玻璃' : '已切换为标准柔和毛玻璃');
  });

  sfxToggleBtn.addEventListener('click', () => {
    state.sfx = !state.sfx;
    applyThemeAndEffectsUI();
    if (state.sfx) Sound.pet();
    persistVault();
    showToast(state.sfx ? '🔊 已开启 8-bit 微交互音效' : '🔇 已静音');
  });

  privacyToggleBtn.addEventListener('click', () => togglePrivacyCurtain(true));
  $('resumePrivacyBtn').addEventListener('click', () => togglePrivacyCurtain(false));

  $('scaleToggleBtn').addEventListener('click', () => {
    const idx = ZOOM_CYCLE.indexOf(state.zoomMode);
    state.zoomMode = ZOOM_CYCLE[(idx + 1) % ZOOM_CYCLE.length];
    applyProportionalScale();
    Sound.click();
    persistVault();
    showToast(state.zoomMode === 'auto' ? `已切换为窗口同比例自动缩放 (${state.computedScalePct}%)` : `已固定显示比例为 ${state.zoomMode}%`);
  });

  $('clipWipeNowBtn').addEventListener('click', () => wipeClipboardNow(false));
  $('clipDurationBtn').addEventListener('click', () => {
    const idx = CLIP_CLEAR_CYCLE.indexOf(state.clipClearSec);
    state.clipClearSec = CLIP_CLEAR_CYCLE[(idx + 1) % CLIP_CLEAR_CYCLE.length];
    applyThemeAndEffectsUI();
    Sound.click();
    persistVault();
    showToast(state.clipClearSec > 0 ? `⏳ 复制敏感凭据后 ${state.clipClearSec} 秒自动清空剪贴板` : '已关闭剪贴板自动清空');
  });

  // Search (keeps 2FA Wall active if currently searching in 2FA Wall!)
  searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    searchClearBtn.classList.toggle('visible', Boolean(state.search));
    if (state.view !== 'accounts' && state.view !== 'totpwall' && state.search.trim()) {
      switchView('accounts');
    } else {
      renderAll();
    }
  });

  searchClearBtn.addEventListener('click', () => {
    state.search = '';
    searchInput.value = '';
    searchClearBtn.classList.remove('visible');
    searchInput.focus();
    renderAll();
  });

  if (statusFilterBarEl) {
    statusFilterBarEl.querySelectorAll('.status-ftab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.statusFilter = btn.getAttribute('data-status-filter') || 'all';
        Sound.click();
        renderAll();
      });
    });
  }

  // Custom Category / Group Manager Modal Wiring
  $('manageCategoryFromAccountBtn').addEventListener('click', () => {
    Sound.click();
    openCategoryModal();
  });
  $('closeCategoryModalBtn').addEventListener('click', closeCategoryModal);
  $('doneCategoryModalBtn').addEventListener('click', closeCategoryModal);
  categoryModalBackdrop.addEventListener('click', (e) => {
    if (e.target === categoryModalBackdrop) closeCategoryModal();
  });
  $('addCategoryForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('newCategoryInput');
    const name = (inp ? inp.value : '').trim().slice(0, 24);
    if (!name) return showToast('请输入分组名称');
    if (state.categories.includes(name)) return showToast(`分组「${name}」已存在`);
    if (state.categories.length >= 30) return showToast('最多支持创建 30 个自定义分组');
    state.categories.push(name);
    if (inp) inp.value = '';
    if (accountModalBackdrop.classList.contains('open')) {
      setCategorySelectValue(name);
    }
    Sound.checkin();
    renderCategoryManager();
    renderAll();
    persistVault();
    showToast(`🗂️ 已创建新分组「${name}」`);
  });
  $('resetDefaultCategoriesBtn').addEventListener('click', () => {
    let added = 0;
    DEFAULT_CATEGORIES.forEach((c) => {
      if (!state.categories.includes(c)) {
        state.categories.push(c);
        added += 1;
      }
    });
    if (added > 0) {
      if (accountModalBackdrop.classList.contains('open')) {
        setCategorySelectValue($('fCategory') ? $('fCategory').value : state.categories[0]);
      }
      Sound.click();
      renderCategoryManager();
      renderAll();
      persistVault();
      showToast(`已补回 ${added} 个默认分组`);
    } else {
      showToast('默认分组均已存在');
    }
  });

  $('clearTagFilterBtn').addEventListener('click', () => {
    state.tagFilter = '';
    Sound.click();
    renderAll();
  });

  // 3D Holo Pass Modal Wiring
  const holoScene = $('holoScene');
  holoScene.addEventListener('mousemove', (e) => {
    const rect = holoScene.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 24;
    const ry = (px - 0.5) * 26;
    holoScene.style.transform = `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    [$('holoFront'), $('holoBack')].forEach((face) => {
      face.style.setProperty('--holo-x', `${Math.round(px * 100)}%`);
      face.style.setProperty('--holo-y', `${Math.round(py * 100)}%`);
      face.style.setProperty('--glare-x', `${Math.round(px * 100)}%`);
      face.style.setProperty('--glare-y', `${Math.round(py * 100)}%`);
    });
  });
  holoScene.addEventListener('mouseleave', () => {
    holoScene.style.transition = 'transform 0.45s cubic-bezier(.22, 1, .36, 1)';
    holoScene.style.transform = '';
    setTimeout(() => { holoScene.style.transition = ''; }, 460);
  });
  $('holoFlipBtn').addEventListener('click', () => {
    state.holoFlipped = !state.holoFlipped;
    $('holoFlipper').classList.toggle('flipped', state.holoFlipped);
    Sound.holo();
  });
  $('closeHoloModalBtn').addEventListener('click', closeHoloModal);
  holoModalBackdrop.addEventListener('click', (e) => {
    if (e.target === holoModalBackdrop) closeHoloModal();
  });

  // 2FA TOTP Modal Wiring (Paste Screenshot / File / Drag-Drop / Save / Unbind)
  $('closeTotpModalBtn').addEventListener('click', closeTotpModal);
  totpModalBackdrop.addEventListener('click', (e) => {
    if (e.target === totpModalBackdrop) closeTotpModal();
  });
  $('totpModalSecretInput').addEventListener('input', () => {
    const val = $('totpModalSecretInput').value.trim();
    if (Totp.isMigrationUri(val)) {
      $('totpModalSecretInput').value = '';
      closeTotpModal();
      openBatchTotpModal(val);
      return;
    }
    updateTotpModalPreview();
  });
  $('openBatchTotpFromSingleBtn').addEventListener('click', () => {
    Sound.click();
    closeTotpModal();
    openBatchTotpModal();
  });
  $('openBatchTotpFromVaultBtn').addEventListener('click', () => {
    Sound.click();
    closeVaultModal();
    openBatchTotpModal();
  });
  $('openBatchExportFromVaultBtn').addEventListener('click', () => {
    Sound.click();
    closeVaultModal();
    openBatchExportModal();
  });

  // Reverse Batch Export Google 2FA Modal Wiring
  $('closeBatchExportModalBtn').addEventListener('click', closeBatchExportModal);
  $('doneBatchExportBtn').addEventListener('click', closeBatchExportModal);
  batchExportModalBackdrop.addEventListener('click', (e) => {
    if (e.target === batchExportModalBackdrop) closeBatchExportModal();
  });
  $('exportSelectAllBtn').addEventListener('click', () => {
    state.exportSelectedIds = state.accounts.filter((a) => Boolean(a.totpSecret)).map((a) => a.id);
    state.exportPageIdx = 0;
    Sound.click();
    renderBatchExportModal();
  });
  $('exportSelectNoneBtn').addEventListener('click', () => {
    state.exportSelectedIds = [];
    state.exportPageIdx = 0;
    Sound.click();
    renderBatchExportModal();
  });
  document.querySelectorAll('#exportDensityGroup [data-density]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.exportDensity = Number(btn.getAttribute('data-density')) || 5;
      state.exportPageIdx = 0;
      Sound.click();
      renderBatchExportModal();
    });
  });
  $('exportPrevQrBtn').addEventListener('click', () => {
    if (state.exportPageIdx > 0) {
      state.exportPageIdx -= 1;
      Sound.click();
      renderBatchExportModal();
    }
  });
  $('exportNextQrBtn').addEventListener('click', () => {
    if (state.exportPageIdx < state.exportBatches.length - 1) {
      state.exportPageIdx += 1;
      Sound.click();
      renderBatchExportModal();
    }
  });
  $('exportCopyMigrationUriBtn').addEventListener('click', () => {
    const cur = state.exportBatches[state.exportPageIdx];
    if (cur) copyText(cur.uri, `第 ${cur.batchIndex + 1}/${cur.batchSize} 张 Google 迁移链接`, true);
  });
  $('exportDownloadQrPngBtn').addEventListener('click', downloadCurrentExportQrPng);
  $('pickQrImageBtn').addEventListener('click', () => {
    $('qrFileInput').value = '';
    $('qrFileInput').click();
  });
  $('qrFileInput').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) handleQrImageBlob(f);
  });
  $('qrDropzone').addEventListener('dragover', (e) => { e.preventDefault(); });
  $('qrDropzone').addEventListener('drop', (e) => {
    e.preventDefault();
    const files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length > 1) {
      closeTotpModal();
      openBatchTotpModal();
      handleBatchQrFiles(files);
      return;
    }
    const f = files && files[0];
    if (f) handleQrImageBlob(f);
  });

  // Batch Google 2FA Modal Wiring
  $('closeBatchTotpModalBtn').addEventListener('click', closeBatchTotpModal);
  $('cancelBatchTotpBtn').addEventListener('click', closeBatchTotpModal);
  batchTotpModalBackdrop.addEventListener('click', (e) => {
    if (e.target === batchTotpModalBackdrop) closeBatchTotpModal();
  });
  $('pickBatchQrImagesBtn').addEventListener('click', () => {
    $('batchQrFileInput').value = '';
    $('batchQrFileInput').click();
  });
  $('batchQrFileInput').addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length) handleBatchQrFiles(e.target.files);
  });
  $('batchQrDropzone').addEventListener('dragover', (e) => { e.preventDefault(); });
  $('batchQrDropzone').addEventListener('drop', (e) => {
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      handleBatchQrFiles(e.dataTransfer.files);
    }
  });
  $('parseBatchUriBtn').addEventListener('click', () => {
    const raw = $('batchUriInput').value.trim();
    if (!raw) return showToast('请先粘贴 otpauth-migration:// 或 otpauth:// 链接');
    const lines = raw.split(/[\r\n]+/).map((s) => s.trim()).filter(Boolean);
    let added = 0;
    let ok = 0;
    let lastErr = '';
    lines.forEach((line) => {
      try {
        const res = ingestOtpPayload(line);
        ok += 1;
        added += res.added;
      } catch (err) {
        lastErr = err.message;
      }
    });
    renderBatchTotpModal();
    if (ok > 0) {
      $('batchUriInput').value = '';
      Sound.checkin();
      showToast(`✅ 已解析 ${ok} 条链接，新增 ${added} 个 2FA 账号`);
    } else {
      Sound.fail();
      showToast(lastErr || '链接格式无效');
    }
  });
  $('batchSelectAllBtn').addEventListener('click', () => {
    state.batchTotpItems.forEach((item) => {
      if (!item.supported) return;
      const k = classifyBatchItem(item).kind;
      item.checked = k !== 'same';
    });
    Sound.click();
    renderBatchTotpModal();
  });
  $('batchSelectNoneBtn').addEventListener('click', () => {
    state.batchTotpItems.forEach((item) => { item.checked = false; });
    Sound.click();
    renderBatchTotpModal();
  });
  $('batchClearListBtn').addEventListener('click', () => {
    state.batchTotpItems = [];
    state.batchTotpBatches = {};
    Sound.click();
    renderBatchTotpModal();
  });
  $('confirmBatchTotpBtn').addEventListener('click', confirmBatchTotpImport);

  document.addEventListener('paste', (e) => {
    const singleOpen = totpModalBackdrop.classList.contains('open');
    const batchOpen = batchTotpModalBackdrop.classList.contains('open');
    if (!singleOpen && !batchOpen) return;
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    const imgFiles = [];
    for (let i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.startsWith('image/')) {
        const blob = items[i].getAsFile();
        if (blob) imgFiles.push(blob);
      }
    }
    if (imgFiles.length) {
      e.preventDefault();
      if (batchOpen) {
        handleBatchQrFiles(imgFiles);
      } else if (imgFiles.length > 1) {
        closeTotpModal();
        openBatchTotpModal();
        handleBatchQrFiles(imgFiles);
      } else {
        handleQrImageBlob(imgFiles[0]);
      }
    }
  });
  $('copyOtpUriBtn').addEventListener('click', () => {
    const sec = Totp.extractSecret($('totpModalSecretInput').value);
    const acc = state.accounts.find((a) => a.id === state.editingTotpAccId);
    if (!sec) return;
    const uri = Totp.buildOtpAuthUri({ email: acc ? acc.email : '', alias: acc ? acc.alias : '', totpSecret: sec });
    copyText(uri, ' otpauth:// 链接', true);
  });
  $('saveTotpModalBtn').addEventListener('click', () => {
    const acc = state.accounts.find((a) => a.id === state.editingTotpAccId);
    if (!acc) return;
    const sec = Totp.extractSecret($('totpModalSecretInput').value);
    if (sec.length < 8) {
      showToast('请输入有效的 Base32 密钥（至少 8 位）或粘贴二维码截图');
      return;
    }
    acc.totpSecret = sec;
    acc.updatedAt = getCurrentTimestampStr();
    closeTotpModal();
    Sound.checkin();
    renderAll();
    persistVault();
    showToast(`🔐 已为「${acc.alias}」保存离线 2FA 动态码！`);
  });
  $('removeTotpBtn').addEventListener('click', () => {
    const acc = state.accounts.find((a) => a.id === state.editingTotpAccId);
    if (!acc) return;
    acc.totpSecret = '';
    acc.updatedAt = getCurrentTimestampStr();
    closeTotpModal();
    Sound.click();
    renderAll();
    persistVault();
    showToast(`已解绑「${acc.alias}」的 2FA 密钥`);
  });

  // Annual Poster Modal Wiring
  $('closePosterModalBtn').addEventListener('click', closePosterModal);
  $('cancelPosterBtn').addEventListener('click', closePosterModal);
  posterModalBackdrop.addEventListener('click', (e) => {
    if (e.target === posterModalBackdrop) closePosterModal();
  });
  $('downloadPosterBtn').addEventListener('click', exportRedactedPosterPng);

  // Demo banner buttons
  $('bannerDismissBtn').addEventListener('click', () => {
    state.demoBannerDismissed = true;
    renderFooterStats();
  });
  $('bannerClearDemoBtn').addEventListener('click', async () => {
    try {
      await saveQueue;
      const res = await Storage.clearVault();
      if (res.status) state.status = res.status;
      applyLoadedVault(res.data);
      showToast('已清空示例账号，现在可以录入你的真实 Google 账号啦 ✦');
    } catch (err) {
      showToast(`清空失败：${err.message}`);
    }
  });

  // Account Create / Edit modal wiring
  $('openAddModalBtn').addEventListener('click', () => { Sound.click(); openAccountModal(null); });
  $('closeAccountModalBtn').addEventListener('click', closeAccountModal);
  $('cancelAccountModalBtn').addEventListener('click', closeAccountModal);
  accountModalBackdrop.addEventListener('click', (e) => {
    if (e.target === accountModalBackdrop) closeAccountModal();
  });

  $('genPwdBtn').addEventListener('click', () => {
    $('fPassword').value = Audit.generateStrongPassword();
    Sound.click();
  });

  const toggleUnusedBtn = $('toggleUnusedAvatarsBtn');
  if (toggleUnusedBtn) {
    toggleUnusedBtn.addEventListener('click', () => {
      state.avatarOnlyUnused = !state.avatarOnlyUnused;
      Sound.click();
      renderAvatarPicker();
    });
  }

  const randomUnusedBtn = $('randomUnusedAvatarBtn');
  if (randomUnusedBtn) {
    randomUnusedBtn.addEventListener('click', () => {
      const editId = ($('fEditId') && $('fEditId').value.trim()) || null;
      state.modalAvatar = pickUnusedAvatar(editId, true, state.modalAvatar);
      Sound.pet();
      renderAvatarPicker();
    });
  }

  accountForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = $('fEditId').value.trim();
    const alias = $('fAlias').value.trim();
    const email = $('fEmail').value.trim();
    const password = $('fPassword').value;
    if (!alias || !email || !password) return;

    const rawTags = $('fTags').value.trim();
    const tags = rawTags
      ? rawTags.split(/[\s,，]+/).filter(Boolean).map((t) => (t.startsWith('#') ? t : `#${t}`))
      : [];
    const loginCount = Math.max(0, parseInt($('fLoginCount').value, 10) || 0);
    const totpSecret = Totp.extractSecret($('fTotpSecret').value);
    const nowStr = getCurrentTimestampStr();

    if (editId) {
      const acc = state.accounts.find((a) => a.id === editId);
      if (acc) {
        acc.avatar = state.modalAvatar;
        acc.alias = alias;
        acc.email = email;
        acc.password = password;
        acc.phone = $('fPhone').value.trim();
        acc.recoveryEmail = $('fRecovery').value.trim();
        acc.totpSecret = totpSecret;
        acc.category = $('fCategory').value;
        acc.status = $('fStatus').value;
        acc.tags = tags;
        acc.loginCount = loginCount;
        acc.recoveryCodes = parseRecoveryCodesText($('fRecoveryCodes').value, acc.recoveryCodes);
        acc.note = $('fNote').value.trim();
        acc.pinned = $('fPinned').checked;
        acc.updatedAt = nowStr;
        state.selectedId = acc.id;
      }
      closeAccountModal();
      Sound.checkin();
      renderAll();
      persistVault();
      showToast(`已更新账号「${alias}」资料 ✦`);
    } else {
      const parsedCodes = parseRecoveryCodesText($('fRecoveryCodes').value, []);
      const newId = `acc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const newAcc = {
        id: newId,
        avatar: state.modalAvatar,
        alias,
        email,
        password,
        phone: $('fPhone').value.trim(),
        recoveryEmail: $('fRecovery').value.trim(),
        totpSecret,
        recoveryCodes: parsedCodes,
        category: $('fCategory').value,
        status: $('fStatus').value,
        tags,
        note: $('fNote').value.trim(),
        pinned: $('fPinned').checked,
        loginCount: Math.max(loginCount, 0),
        baseActivity: {},
        logs: loginCount > 0
          ? [{ id: `log-${Date.now()}`, timestamp: nowStr, actionTag: '其他', memo: '首次录入本地像素手账并完成初始核对。' }]
          : [],
        createdAt: nowStr,
        updatedAt: nowStr
      };
      state.isDemo = false;
      state.accounts.unshift(newAcc);
      state.filter = 'all';
      state.statusFilter = 'all';
      state.tagFilter = '';
      state.search = '';
      searchInput.value = '';
      searchClearBtn.classList.remove('visible');
      syncFilterTabUI();
      state.selectedId = newId;
      resetDetailTransientState();
      if (newAcc.logs.length) {
        state.justAddedLogId = newAcc.logs[0].id;
        state.popKpi = true;
        state.popHeatDay = getTodayKey();
      }
      closeAccountModal();
      Sound.checkin();
      Confetti.burst($('openAddModalBtn'), false);
      if (state.view !== 'accounts') switchView('accounts');
      else renderAll();
      persistVault();
      showToast(`已新建账号「${alias}」✦`);
      setTimeout(() => { state.popKpi = false; state.popHeatDay = null; }, 520);
    }
  });

  // Security & Backup Center wiring
  vaultCenterBtn.addEventListener('click', () => { Sound.click(); openVaultModal(); });
  $('closeVaultModalBtn').addEventListener('click', closeVaultModal);
  vaultModalBackdrop.addEventListener('click', (e) => {
    if (e.target === vaultModalBackdrop) closeVaultModal();
  });

  $('backupPasscodeForm').addEventListener('submit', (e) => e.preventDefault());

  $('openDataDirBtn').addEventListener('click', async () => {
    try {
      await Storage.openDataDir();
      showToast('已打开本地数据文件夹');
    } catch (err) {
      showToast(err.message);
    }
  });

  $('passcodeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const cur = $('vCurPasscode').value;
    const next = $('vNewPasscode').value;
    const confirm = $('vConfirmPasscode').value;
    if (!next || next.length < 4) return showToast('新主口令至少需要 4 位字符');
    if (next !== confirm) return showToast('两次输入的新主口令不一致');
    if (state.status.encrypted && !cur) return showToast('请先输入当前主口令以验证身份');
    try {
      await saveQueue;
      const res = await Storage.setPasscode(next, state.status.encrypted ? cur : null);
      state.status = res.status;
      updateVaultModalStatusUI();
      renderFooterStats();
      $('vCurPasscode').value = '';
      $('vNewPasscode').value = '';
      $('vConfirmPasscode').value = '';
      Sound.unlock();
      showToast('主口令已保存，磁盘数据已 AES-256-GCM 加密 🔒');
    } catch (err) {
      showToast(`设置失败：${err.message}`);
    }
  });

  async function doLockVault() {
    try {
      await saveQueue;
      const res = await Storage.lock();
      state.status = res.status;
      state.accounts = [];
      state.batchTotpItems = [];
      state.batchTotpBatches = {};
      if ($('batchUriInput')) $('batchUriInput').value = '';
      toastHost.innerHTML = '';
      closeVaultModal();
      closeCategoryModal();
      closeAccountModal();
      closeHoloModal();
      closeTotpModal();
      closeBatchTotpModal();
      closeBatchExportModal();
      closePosterModal();
      appShell.classList.remove('privacy-blur');
      renderAll();
      $('unlockPasscodeInput').value = '';
      $('lockErrorText').textContent = '';
      lockScreen.classList.add('open');
      syncOverlayIsolation();
      setTimeout(() => $('unlockPasscodeInput').focus(), 40);
    } catch (err) {
      showToast(err.message);
    }
  }

  $('lockNowBtn').addEventListener('click', doLockVault);
  quickLockBtn.addEventListener('click', doLockVault);

  $('disablePasscodeBtn').addEventListener('click', async () => {
    const cur = $('vCurPasscode').value;
    if (!cur) return showToast('请先在上方输入当前主口令以确认关闭加密');
    try {
      await saveQueue;
      const res = await Storage.disablePasscode(cur);
      state.status = res.status;
      updateVaultModalStatusUI();
      renderFooterStats();
      $('vCurPasscode').value = '';
      showToast('已关闭本地主口令加密（转为明文 JSON 存储）');
    } catch (err) {
      showToast(`关闭失败：${err.message}`);
    }
  });

  $('exportEncryptedBtn').addEventListener('click', async () => {
    const pwd = $('backupPasscodeInput').value;
    if (!state.status.encrypted && pwd.length < 4) {
      return showToast('请在上方输入至少 4 位加密备份口令');
    }
    try {
      await saveQueue;
      const res = await Storage.exportBundle({ encrypted: true, passcode: pwd });
      if (res.canceled) return;
      if (res.savedPath) {
        showToast(`已保存加密备份：${res.filename}`);
      } else {
        triggerBrowserDownload(res.filename, res.content);
        showToast(`已下载加密备份：${res.filename}`);
      }
    } catch (err) {
      showToast(`导出失败：${err.message}`);
    }
  });

  $('exportPlainBtn').addEventListener('click', async () => {
    try {
      await saveQueue;
      const res = await Storage.exportBundle({ encrypted: false });
      if (res.canceled) return;
      if (res.savedPath) {
        showToast(`已保存明文备份：${res.filename}`);
      } else {
        triggerBrowserDownload(res.filename, res.content);
        showToast('已下载 JSON 备份（请注意妥善保管明文密码）');
      }
    } catch (err) {
      showToast(`导出失败：${err.message}`);
    }
  });

  $('importMergeBtn').addEventListener('click', () => {
    state.pendingImportMode = 'merge';
    $('importFileInput').value = '';
    $('importFileInput').click();
  });

  $('importReplaceBtn').addEventListener('click', () => {
    state.pendingImportMode = 'replace';
    $('importFileInput').value = '';
    $('importFileInput').click();
  });

  $('importFileInput').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      await saveQueue;
      const content = await file.text();
      const passcode = $('backupPasscodeInput').value;
      const res = await Storage.importBundle(content, state.pendingImportMode, passcode);
      if (res.status) state.status = res.status;
      applyLoadedVault(res.data);
      updateVaultModalStatusUI();
      closeVaultModal();
      Sound.checkin();
      showToast(`备份导入成功（当前共 ${state.accounts.length} 个账号）✦`);
    } catch (err) {
      showToast(`导入失败：${err.message}`);
    }
  });

  $('loadSampleBtn').addEventListener('click', async () => {
    try {
      await saveQueue;
      const res = await Storage.loadSample();
      if (res.status) state.status = res.status;
      state.demoBannerDismissed = false;
      applyLoadedVault(res.data);
      closeVaultModal();
      showToast('已加载 V2.0 体验示例账号（含离线 2FA 与保活演示）✦');
    } catch (err) {
      showToast(`加载失败：${err.message}`);
    }
  });

  $('clearAllBtn').addEventListener('click', async () => {
    try {
      await saveQueue;
      const res = await Storage.clearVault();
      if (res.status) state.status = res.status;
      applyLoadedVault(res.data);
      closeVaultModal();
      showToast('已清空全部账号（旧数据已自动留存在 backups 目录）');
    } catch (err) {
      showToast(`清空失败：${err.message}`);
    }
  });

  // Unlock form
  $('unlockForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = $('unlockPasscodeInput').value;
    $('lockErrorText').textContent = '';
    try {
      const res = await Storage.unlock(pwd);
      if (res.status) state.status = res.status;
      lockScreen.classList.remove('open');
      syncOverlayIsolation();
      applyLoadedVault(res.data);
      setSaveState('AES-256-GCM 磁盘加密已启用', false);
      Sound.unlock();
      showToast('欢迎回来 · 本地保险库已解锁 ✦');
    } catch (err) {
      Sound.fail();
      $('lockErrorText').textContent = err.message || '主口令错误';
      $('unlockPasscodeInput').select();
    }
  });

  // Global keyboard shortcuts (Ctrl+K search, Ctrl+Shift+H privacy shield, Escape close overlays)
  document.addEventListener('keydown', (e) => {
    const isLocked = lockScreen.classList.contains('open');
    if (isLocked) return;

    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      togglePrivacyCurtain();
      return;
    }

    const modalOpen =
      accountModalBackdrop.classList.contains('open') ||
      categoryModalBackdrop.classList.contains('open') ||
      vaultModalBackdrop.classList.contains('open') ||
      holoModalBackdrop.classList.contains('open') ||
      totpModalBackdrop.classList.contains('open') ||
      batchTotpModalBackdrop.classList.contains('open') ||
      batchExportModalBackdrop.classList.contains('open') ||
      posterModalBackdrop.classList.contains('open') ||
      appShell.classList.contains('privacy-blur');

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      if (modalOpen) return;
      e.preventDefault();
      setAppearancePopoverOpen(false);
      if (state.view !== 'accounts' && state.view !== 'totpwall') switchView('accounts');
      searchInput.focus();
      searchInput.select();
    } else if (e.key === 'Escape') {
      if (appShell.classList.contains('privacy-blur')) togglePrivacyCurtain(false);
      else if (appearancePopover && appearancePopover.classList.contains('open')) setAppearancePopoverOpen(false);
      else if (categoryModalBackdrop.classList.contains('open')) closeCategoryModal();
      else if (holoModalBackdrop.classList.contains('open')) closeHoloModal();
      else if (batchExportModalBackdrop.classList.contains('open')) closeBatchExportModal();
      else if (batchTotpModalBackdrop.classList.contains('open')) closeBatchTotpModal();
      else if (totpModalBackdrop.classList.contains('open')) closeTotpModal();
      else if (posterModalBackdrop.classList.contains('open')) closePosterModal();
      else if (accountModalBackdrop.classList.contains('open')) closeAccountModal();
      else if (vaultModalBackdrop.classList.contains('open')) closeVaultModal();
      else if (document.activeElement === searchInput && state.search) {
        state.search = '';
        searchInput.value = '';
        searchClearBtn.classList.remove('visible');
        renderAll();
      }
    }
  });

  bootstrap();
})();
