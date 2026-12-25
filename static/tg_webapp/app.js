(function () {
  "use strict";

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  if (tg) {
    try {
      tg.ready();
      tg.expand();
    } catch (_) {
      /* noop */
    }
    try {
      if (typeof tg.setHeaderColor === "function") tg.setHeaderColor("bg_color");
      if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor("bg_color");
    } catch (_) {
      /* noop */
    }
  }

  const REDUCED_MOTION =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const TABS = ["kokpit", "deste", "dosya", "radar", "oyun", "ml", "ayar", "yuz"];
  const TAB_ALIASES = {
    kokpit: "kokpit",
    home: "kokpit",
    deste: "deste",
    deck: "deste",
    swipe: "deste",
    dosya: "dosya",
    dossier: "dosya",
    search: "dosya",
    radar: "radar",
    oyun: "oyun",
    game: "oyun",
    quiz: "oyun",
    ml: "ml",
    ayar: "ayar",
    settings: "ayar",
    tunnel: "ayar",
    logs: "ayar",
    yuz: "yuz",
    face: "yuz",
    camera: "yuz",
  };
  const DECISION_EVENT = {
    approve: "triage_approve",
    golden: "triage_golden",
    reject: "triage_reject",
    relative: "triage_relative",
    skip: "triage_skip",
  };
  const DECISION_MSG = {
    approve: "✅ Onaylandı",
    golden: "🏆 Altın havuza alındı",
    reject: "❌ Reddedildi",
    relative: "👪 Akraba işaretlendi",
    skip: "⏭️ Geçildi",
  };
  const DECISION_FLY = {
    approve: "flying-right",
    golden: "flying-up",
    reject: "flying-left",
    relative: "flying-left",
    skip: "flying-up",
  };

  const state = {
    activeTab: "kokpit",
    bootstrapped: false,
    swipePool: "ALL",
    swipeOffset: 0,
    currentCard: null,
    hasNextCard: false,
    preloadedNextImg: null,
    deciding: false,
    combo: 0,
    comboTimer: null,
    undoStack: [],
    dragDx: 0,
    dragDy: 0,
    swipeIntent: "",
    suppressNextClick: false,
    dossierUser: "",
    viewedDossiers: {},
    dosyaLoaded: false,
    game: null,
    quizCard: null,
    quizAnswered: false,
    quizExclude: [],
    trendsData: null,
    liveAutoTimer: null,
    liveShotUrl: null,
    filePickerUntil: 0,
  };

  let trendsChart = null;

  const PAGE_HOST = String(window.location.hostname || "").toLowerCase();
  const IS_STATIC_PAGE =
    /\.github\.io$/.test(PAGE_HOST) || /\.github\.pages\.dev$/.test(PAGE_HOST) || window.location.protocol === "file:";
  const API_BASE = (function () {
    if (!IS_STATIC_PAGE) return "";
    const clean = (raw) => {
      const val = String(raw || "").trim().replace(/\/+$/, "");
      return /^https?:\/\//i.test(val) ? val : "";
    };
    let fromQuery = "";
    try {
      fromQuery = clean(new URLSearchParams(window.location.search).get("api"));
    } catch (_) {
      fromQuery = "";
    }
    if (fromQuery) {
      try {
        localStorage.setItem("tg_api_base", fromQuery);
      } catch (_) {
        /* noop */
      }
      return fromQuery;
    }
    let stored = "";
    try {
      stored = clean(localStorage.getItem("tg_api_base"));
    } catch (_) {
      stored = "";
    }
    return stored || clean(window.TG_API_BASE);
  })();

  function apiUrl(path) {
    const p = String(path || "");
    if (!p) return p;
    if (/^(https?:|blob:|data:)/i.test(p)) return p;
    if (p.startsWith("/api/") && API_BASE) return `${API_BASE}${p}`;
    return p;
  }

  function mediaUrl(url) {
    return apiUrl(url);
  }

  // Pinggy free tunnels show a browser screening page unless X-Pinggy-No-Screen is sent
  // (https://pinggy.io/docs/http_tunnels/screening/). Pinggy also answers CORS preflights
  // whose Access-Control-Request-Headers include x-pinggy-no-screen with a permissive 204.
  const PINGGY_BYPASS_HEADERS = { "X-Pinggy-No-Screen": "1" };
  const _apiBlobCache = new Map();
  const API_BLOB_TTL_MS = 5 * 60 * 1000;

  function isCrossOriginUrl(url) {
    const raw = String(url || "");
    if (!/^https?:\/\//i.test(raw)) return false;
    try {
      return new URL(raw, window.location.href).origin !== window.location.origin;
    } catch (_) {
      return false;
    }
  }

  async function apiMediaObjectUrl(url) {
    const target = apiUrl(url);
    if (!target) return "";
    if (!isCrossOriginUrl(target)) return target;
    const now = Date.now();
    const hit = _apiBlobCache.get(target);
    if (hit && now - hit.ts < API_BLOB_TTL_MS) return hit.url;
    const resp = await fetch(target, { headers: Object.assign({}, PINGGY_BYPASS_HEADERS), cache: "no-store" });
    if (!resp.ok) throw new Error(`Medya yuklenemedi (${resp.status})`);
    const blob = await resp.blob();
    const objUrl = URL.createObjectURL(blob);
    if (hit) {
      try {
        URL.revokeObjectURL(hit.url);
      } catch (_) {
        /* noop */
      }
    }
    _apiBlobCache.set(target, { url: objUrl, ts: now });
    return objUrl;
  }

  async function setApiImageSrc(img, url, opts) {
    if (!img) return false;
    const options = opts || {};
    const raw = String(url || "");
    img.dataset.apiSrc = raw;
    if (!raw) {
      if (options.onFail) options.onFail();
      return false;
    }
    let src = "";
    try {
      src = await apiMediaObjectUrl(raw);
    } catch (_) {
      src = "";
    }
    if (img.dataset.apiSrc !== raw) return false;
    if (!src) {
      if (options.onFail) options.onFail();
      return false;
    }
    img.src = src;
    if (options.onOk) options.onOk();
    return true;
  }

  function showApiSetupOverlay() {
    if (document.getElementById("pages-api-setup")) return;
    const box = mk("div", "");
    box.id = "pages-api-setup";
    box.style.cssText =
      "position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;" +
      "gap:12px;padding:24px;background:#0f1117;color:#f3f4f6;font-family:system-ui,sans-serif;text-align:center;";
    box.appendChild(mk("div", "", "\ud83d\udd0c Backend adresi gerekli"));
    const desc = mk(
      "div",
      "",
      "Aray\u00fcz GitHub Pages'ten y\u00fcklendi. Veriler i\u00e7in bilgisayar\u0131ndaki t\u00fcnel adresini gir (\u00f6rn. https://xxxx.trycloudflare.com)."
    );
    desc.style.cssText = "font-size:13px;line-height:1.5;max-width:360px;opacity:.85;";
    box.appendChild(desc);
    const input = document.createElement("input");
    input.type = "url";
    input.placeholder = "https://xxxx.trycloudflare.com";
    input.style.cssText =
      "width:100%;max-width:340px;padding:12px;border-radius:12px;border:1px solid #3a4152;background:#1b1f2a;color:#fff;font-size:14px;";
    box.appendChild(input);
    const btn = mk("button", "", "Kaydet ve A\u00e7");
    btn.type = "button";
    btn.style.cssText =
      "padding:12px 22px;border-radius:12px;border:0;background:#2ea6ff;color:#fff;font-size:15px;font-weight:600;";
    btn.addEventListener("click", () => {
      const val = input.value.trim().replace(/\/+$/, "");
      if (!/^https?:\/\//i.test(val)) {
        input.focus();
        return;
      }
      try {
        localStorage.setItem("tg_api_base", val);
      } catch (_) {
        /* noop */
      }
      window.location.reload();
    });
    box.appendChild(btn);
    document.body.appendChild(box);
  }

  function $(id) {
    return document.getElementById(id);
  }

  function clearNode(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function mk(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function setText(id, text) {
    const el = $(id);
    if (el) el.textContent = String(text);
  }

  function fmtNum(value) {
    const n = Number(value || 0);
    try {
      return n.toLocaleString("tr-TR");
    } catch (_) {
      return String(n);
    }
  }

  function cssVar(name, fallback) {
    try {
      const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return val || fallback;
    } catch (_) {
      return fallback;
    }
  }

  function haptic(kind) {
    if (!tg || !tg.HapticFeedback) return;
    try {
      if (kind === "ok") tg.HapticFeedback.notificationOccurred("success");
      else if (kind === "err") tg.HapticFeedback.notificationOccurred("error");
      else if (kind === "warn") tg.HapticFeedback.notificationOccurred("warning");
      else if (kind === "select") tg.HapticFeedback.selectionChanged();
      else tg.HapticFeedback.impactOccurred("light");
    } catch (_) {
      /* noop */
    }
  }

  function syncTelegramVerticalSwipes(tabName) {
    if (!tg) return;
    try {
      if (tabName === "deste" && typeof tg.disableVerticalSwipes === "function") {
        tg.disableVerticalSwipes();
      } else if (tabName !== "deste" && typeof tg.enableVerticalSwipes === "function") {
        tg.enableVerticalSwipes();
      }
    } catch (_) {
      /* noop */
    }
  }

  let tgFullscreenPending = false;

  function requestTelegramFullscreen() {
    if (!tg) return;
    try {
      if (typeof tg.expand === "function") tg.expand();
      if (typeof tg.disableVerticalSwipes === "function") tg.disableVerticalSwipes();
      if (typeof tg.requestFullscreen !== "function") return;
      if (tg.isFullscreen) return;
      if (tgFullscreenPending) return;
      tgFullscreenPending = true;
      const res = tg.requestFullscreen();
      if (res && typeof res.then === "function") {
        res.then(
          () => {
            tgFullscreenPending = false;
          },
          () => {
            tgFullscreenPending = false;
          }
        );
      } else {
        tgFullscreenPending = false;
      }
    } catch (_) {
      tgFullscreenPending = false;
    }
  }

  function bindTelegramFullscreenGesture() {
    if (!tg || typeof tg.requestFullscreen !== "function") return;
    const handler = () => requestTelegramFullscreen();
    try {
      document.addEventListener("pointerdown", handler, { once: true, passive: true });
      document.addEventListener("touchend", handler, { once: true, passive: true });
    } catch (_) {
      /* noop */
    }
  }

  function syncTelegramSafeArea() {
    if (!tg) return;
    try {
      const root = document.documentElement;
      const px = (v) => Math.max(0, Number(v) || 0) + "px";
      const safe = tg.safeAreaInset;
      if (safe && typeof safe === "object") {
        root.style.setProperty("--tg-safe-area-inset-top", px(safe.top));
        root.style.setProperty("--tg-safe-area-inset-bottom", px(safe.bottom));
        root.style.setProperty("--tg-safe-area-inset-left", px(safe.left));
        root.style.setProperty("--tg-safe-area-inset-right", px(safe.right));
      }
      const content = tg.contentSafeAreaInset;
      if (content && typeof content === "object") {
        root.style.setProperty("--tg-content-safe-area-inset-top", px(content.top));
        root.style.setProperty("--tg-content-safe-area-inset-bottom", px(content.bottom));
        root.style.setProperty("--tg-content-safe-area-inset-left", px(content.left));
        root.style.setProperty("--tg-content-safe-area-inset-right", px(content.right));
      }
      const stableH = Number(tg.viewportStableHeight) || 0;
      if (stableH > 0) root.style.setProperty("--tg-viewport-stable-height", stableH + "px");
      if (document.body) document.body.classList.toggle("tg-fullscreen", Boolean(tg.isFullscreen));
    } catch (_) {
      /* noop */
    }
  }

  function bindTelegramSafeArea() {
    if (!tg) return;
    syncTelegramSafeArea();
    try {
      if (typeof tg.onEvent === "function") {
        ["safeAreaChanged", "contentSafeAreaChanged", "fullscreenChanged", "fullscreenFailed", "viewportChanged"].forEach(
          (name) => tg.onEvent(name, syncTelegramSafeArea)
        );
      }
    } catch (_) {
      /* noop */
    }
    window.addEventListener("resize", syncTelegramSafeArea);
    window.addEventListener("orientationchange", () => window.setTimeout(syncTelegramSafeArea, 120));
    window.setTimeout(syncTelegramSafeArea, 300);
    window.setTimeout(syncTelegramSafeArea, 1200);
  }

  function showToast(msg, isError) {
    const el = $("toast-banner");
    if (!el) return;
    el.textContent = String(msg || "");
    el.classList.toggle("error", !!isError);
    el.classList.remove("hidden");
    clearTimeout(el._hideTimer);
    el._hideTimer = setTimeout(() => el.classList.add("hidden"), 2800);
  }

  async function apiFetch(path, opts) {
    const options = opts ? Object.assign({}, opts) : {};
    const timeoutMs = options.timeoutMs === undefined ? 12000 : Number(options.timeoutMs || 0);
    delete options.timeoutMs;
    const headers = Object.assign({}, options.headers || {});
    headers["X-Pinggy-No-Screen"] = "1";
    const liveTg = (window.Telegram && window.Telegram.WebApp) || tg;
    if (liveTg && liveTg.initData) {
      headers["X-Telegram-Init-Data"] = liveTg.initData;
    }
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    if (options.body && !isFormData && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    options.headers = headers;
    let ctrl = null;
    let timer = null;
    if (timeoutMs > 0 && typeof AbortController === "function" && !options.signal) {
      ctrl = new AbortController();
      options.signal = ctrl.signal;
      timer = setTimeout(() => ctrl.abort(), timeoutMs);
    }
    let resp;
    try {
      resp = await fetch(apiUrl(path), options);
    } catch (err) {
      if (err && err.name === "AbortError") {
        throw new Error(`İstek zaman aşımına uğradı (${Math.round(timeoutMs / 1000)} sn). Tekrar dene.`);
      }
      throw new Error("Bağlantı hatası. İnternetini kontrol et.");
    } finally {
      if (timer) clearTimeout(timer);
    }
    let data = {};
    let isJson = false;
    try {
      data = await resp.json();
      isJson = true;
    } catch (_) {
      data = {};
    }
    if (!resp.ok || data.ok === false) {
      if (resp.status === 401) {
        throw new Error(data.error || "Bu uygulama Telegram içinden açılmalı.");
      }
      if (!isJson && !resp.ok) {
        throw new Error(`Tünel yanıt vermiyor (HTTP ${resp.status}). Uygulamayı yeniden aç veya tüneli yenile.`);
      }
      throw new Error(data.error || data.message || `HTTP ${resp.status}`);
    }
    return data;
  }

  function makeCompactTile(label, value) {
    const box = mk("div", "kpi-card");
    box.appendChild(mk("div", "kpi-label", label));
    box.appendChild(mk("div", "kpi-val", value));
    return box;
  }

  /* ------------------------------------------------------------------ */
  /* Gamification UI                                                    */
  /* ------------------------------------------------------------------ */

  function renderQuests(quests) {
    const list = $("quests-list");
    if (!list) return;
    clearNode(list);
    if (!quests.length) {
      list.appendChild(mk("div", "muted small-txt", "Görev bulunamadı."));
      return;
    }
    quests.forEach((q) => {
      const item = mk("div", "quest-item");
      if (q.claimed) item.classList.add("claimed");
      else if (q.done) item.classList.add("ready");

      item.appendChild(mk("div", "quest-ico", q.icon || "🎯"));

      const main = mk("div", "quest-main");
      const head = mk("div", "quest-head");
      head.appendChild(mk("div", "quest-title", q.title || q.id));
      head.appendChild(mk("div", "quest-xp", `+${q.xp} XP`));
      main.appendChild(head);
      main.appendChild(mk("div", "quest-desc", q.desc || ""));

      const track = mk("div", "progress-track");
      const fill = mk("div", "progress-fill");
      const pct = Math.max(0, Math.min(100, Number(q.pct || 0)));
      fill.style.width = `${pct}%`;
      track.appendChild(fill);
      main.appendChild(track);
      item.appendChild(main);

      const btn = mk("button", "quest-claim-btn");
      btn.type = "button";
      if (q.claimed) {
        btn.textContent = "✅ Alındı";
        btn.disabled = true;
      } else if (q.done) {
        btn.textContent = `+${q.xp} XP Al`;
        btn.addEventListener("click", () => claimQuest(q.id, btn));
      } else {
        btn.textContent = `${q.progress}/${q.target}`;
        btn.disabled = true;
      }
      item.appendChild(btn);
      list.appendChild(item);
    });
  }

  function renderBadges(badges) {
    const grid = $("badges-grid");
    if (!grid) return;
    clearNode(grid);
    if (!badges.length) {
      grid.appendChild(mk("div", "muted small-txt", "Rozet bulunamadı."));
      return;
    }
    badges.forEach((b) => {
      const tile = mk("div", "badge-tile" + (b.unlocked ? " unlocked" : ""));
      tile.appendChild(mk("div", "badge-ico", b.icon || "🏅"));
      const info = mk("div", "badge-info");
      info.appendChild(mk("div", "badge-title", b.title || b.id));
      info.appendChild(mk("div", "badge-desc", b.desc || ""));
      tile.appendChild(info);
      grid.appendChild(tile);
    });
  }

  function applyGameSnapshot(snap) {
    if (!snap) return;
    state.game = snap;
    const info = snap.level_info || {};
    const level = info.level || 1;
    const title = info.title || snap.title || "Çaylak";
    const pct = Math.max(0, Math.min(100, Number(info.progress_pct || 0)));
    const xpInto = info.xp_into_level || 0;
    const xpNext = info.xp_for_next || 100;
    const streak = snap.streak || {};
    const daily = snap.daily || {};
    const quests = snap.quests || [];
    const badges = snap.badges || [];

    setText("top-level-chip", `Lv.${level}`);

    setText("kokpit-level-title", `Seviye ${level} · ${title}`);
    setText("kokpit-streak-pill", `🔥 ${streak.current || 0} gün`);
    setText("kokpit-xp-text", `${fmtNum(xpInto)} / ${fmtNum(xpNext)} XP`);
    setText("kokpit-quest-hint", `🎯 ${snap.quests_done || 0}/${quests.length} görev`);
    const kx = $("kokpit-xp-bar");
    if (kx) kx.style.width = `${pct}%`;

    setText("game-level-title", `Seviye ${level} · ${title}`);
    setText("game-level-sub", `${fmtNum(xpInto)} / ${fmtNum(xpNext)} XP · %${Math.round(pct)}`);
    setText("game-level-badge", `Lv.${level}`);
    const gx = $("game-xp-bar");
    if (gx) gx.style.width = `${pct}%`;
    setText("game-xp-today", `${fmtNum(daily.xp_earned || 0)}/${fmtNum(daily.xp_cap || 800)}`);
    setText("game-streak", `${streak.current || 0} gün`);
    setText("game-best-streak", `${streak.best || 0} gün`);
    setText("game-total-xp", fmtNum(snap.xp || 0));
    setText("quests-progress-pill", `${snap.quests_claimed_count || 0}/${quests.length} alındı`);
    setText("badges-pill", `${snap.badges_unlocked || 0}/${snap.badges_total || badges.length}`);

    renderQuests(quests);
    renderBadges(badges);
  }

  function floatXP(amount, opts) {
    const val = Number(amount || 0);
    if (!val) return;
    const layer = $("xp-float-layer");
    if (!layer) return;
    const options = opts || {};
    const node = mk("div", "xp-float" + (options.gold ? " gold" : "") + (options.big ? " big" : ""), `+${val} XP`);
    const x = options.x !== undefined ? options.x : window.innerWidth / 2;
    const y = options.y !== undefined ? options.y : window.innerHeight * 0.42;
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
    layer.appendChild(node);
    setTimeout(() => {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 1050);
  }

  function showLevelUpBanner(text) {
    const old = document.querySelector(".levelup-banner");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const node = mk("div", "levelup-banner", text);
    document.body.appendChild(node);
    setTimeout(() => {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 3000);
  }

  function celebrate(res, opts) {
    if (!res) return;
    const options = opts || {};
    const gained = Number(res.xp_gained || 0);
    if (gained > 0) {
      floatXP(gained, {
        x: options.x,
        y: options.y,
        gold: !!options.gold || !!res.level_up,
        big: !!res.level_up,
      });
    }
    if (res.level_up && res.level) {
      showLevelUpBanner(`🎉 Seviye ${res.level.level}! ${res.level.title}`);
      haptic("ok");
    }
    const badges = res.new_badges || [];
    if (badges.length) {
      const names = badges.map((b) => `${b.icon} ${b.title}`).join(", ");
      showToast(`🏅 Yeni rozet: ${names}`);
      haptic("ok");
    }
  }

  async function recordGameEvent(event, extra, opts) {
    try {
      const payload = Object.assign({ event }, extra || {});
      const res = await apiFetch("/api/tg_webapp/game/event", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res && res.snapshot) {
        applyGameSnapshot(res.snapshot);
        celebrate(res, opts);
      }
      return res;
    } catch (_) {
      return null;
    }
  }

  async function loadGameState() {
    try {
      const res = await apiFetch("/api/tg_webapp/game/state");
      applyGameSnapshot(res.game);
    } catch (_) {
      /* oyun durumu yüklenemezse ana akış devam eder */
    }
  }

  async function recordDailyVisit() {
    try {
      const res = await apiFetch("/api/tg_webapp/game/visit", {
        method: "POST",
        body: JSON.stringify({}),
      });
      if (res && res.snapshot) {
        applyGameSnapshot(res.snapshot);
        if (!res.already_visited && Number(res.xp_gained || 0) > 0) {
          showToast(`🎁 Günün ilk ziyareti: +${res.xp_gained || 0} XP`);
          celebrate(res);
        } else if (res.level_up || (res.new_badges || []).length) {
          celebrate(res);
        }
      }
      return res;
    } catch (_) {
      return null;
    }
  }

  async function claimQuest(questId, btn) {
    if (btn) {
      btn.disabled = true;
      btn.textContent = "...";
    }
    try {
      const res = await apiFetch("/api/tg_webapp/game/quest/claim", {
        method: "POST",
        body: JSON.stringify({ quest_id: questId }),
      });
      if (res.snapshot) applyGameSnapshot(res.snapshot);
      haptic("ok");
      showToast(`🎁 ${res.quest_title || "Görev"}: +${res.xp_gained || 0} XP`);
      celebrate(res);
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
      loadGameState();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Kokpit / Bootstrap / Trends                                         */
  /* ------------------------------------------------------------------ */

  async function loadBootstrap() {
    try {
      const data = await apiFetch("/api/tg_webapp/bootstrap", { timeoutMs: 12000 });
      const bs = data.bot_status || {};
      const st = data.today_stats || {};
      const qc = data.queue_counts || {};
      const cd = data.cooldown || {};
      const tun = data.tunnel || {};

      const dot = $("brand-status-dot");
      const badge = $("kokpit-run-badge");
      const pauseBtn = $("btn-toggle-pause");

      if (dot) dot.className = "brand-dot" + (bs.paused ? " paused" : bs.running ? " running" : "");
      if (badge) {
        badge.textContent = bs.paused ? "DURAKLATILDI" : bs.running ? "AKTİF" : "BEKLEMEDE";
        badge.className = "badge" + (bs.paused ? " paused" : bs.running ? " active" : "");
      }
      if (pauseBtn) {
        pauseBtn.dataset.ctrl = bs.paused ? "resume" : "pause";
        pauseBtn.textContent = bs.paused ? "▶️ Devam Et" : "⏸️ Duraklat";
      }

      setText("top-step-text", bs.current_step || "Hazır");
      setText("kokpit-step-detail", bs.current_step || "Sistem beklemede.");
      setText("kokpit-cycle-label", `Tur #${bs.cycle_count || 0}`);

      const cdEl = $("kokpit-cooldown-banner");
      if (cdEl) {
        if (cd && cd.active) {
          cdEl.textContent = `🧊 Soğuma Kilidi: ${cd.reason || "Aktif"} (${cd.until || ""})`;
          cdEl.classList.remove("hidden");
        } else {
          cdEl.classList.add("hidden");
        }
      }

      setText("kpi-follows", `${st.follows_sent || 0} / ${st.daily_limit || 20}`);
      setText("kpi-pending", String(qc.PENDING_HUMAN_APPROVAL || 0));
      setText("kpi-queues", `${qc.CANDIDATE || 0} / ${qc.GOLDEN_POOL || 0}`);
      setText("kpi-private", `${qc.PRIVATE_REQUEST_SENT || 0} (${qc.WITHDRAW_REQUESTED || 0}↩️)`);
      setText("kpi-scanned", String(st.profiles_scanned || 0));
      setText("kpi-total", fmtNum(st.total_profiles || 0));

      const tPill = $("kokpit-tunnel-pill");
      const tDesc = $("kokpit-tunnel-desc");
      if (tun.running && tun.webapp_url) {
        if (tPill) tPill.textContent = "Açık";
        if (tDesc) tDesc.textContent = `Aktif HTTPS (${tun.mode}): ${tun.webapp_url}`;
      } else {
        if (tPill) tPill.textContent = "Kapalı";
        if (tDesc) {
          tDesc.textContent = tun.cloudflared_found
            ? "Ayarlar'dan Cloudflare tünelini tek dokunuşla başlatabilirsin."
            : `cloudflared kurulu değil (${tun.install_hint || ""})`;
        }
      }

      if (data.has_live_shot) {
        loadLiveShot(true);
      }
    } catch (err) {
      const msg = String((err && err.message) || "Bağlantı hatası.");
      const shortMsg = msg.length > 64 ? msg.slice(0, 64) + "…" : msg;
      setText("top-step-text", `Bağlantı hatası: ${shortMsg}`);
      setText(
        "kokpit-step-detail",
        `${msg} — Uygulamayı kapatıp Telegram'dan yeniden aç veya Ayarlar'dan tünel adresini kontrol et.`
      );
      const badge = $("kokpit-run-badge");
      if (badge) {
        badge.textContent = "BAĞLANTI YOK";
        badge.className = "badge paused";
      }
      if (
        IS_STATIC_PAGE &&
        /zaman aşımına|Bağlantı hatası|Tünel yanıt vermiyor|HTTP 50[23]|HTTP 530/i.test(msg)
      ) {
        showApiSetupOverlay();
      }
      showToast(msg, true);
    }
  }

  async function loadLiveShot(silent) {
    const img = $("live-shot-img");
    const empty = $("live-shot-empty");
    if (!img || !empty) return;
    try {
      const headers = Object.assign(
        { "X-Pinggy-No-Screen": "1" },
        tg && tg.initData ? { "X-Telegram-Init-Data": tg.initData } : {}
      );
      const resp = await fetch(apiUrl(`/api/tg_webapp/live_shot?t=${Date.now()}`), { headers });
      if (!resp.ok) throw new Error("Görüntü yok");
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      if (state.liveShotUrl) {
        try {
          URL.revokeObjectURL(state.liveShotUrl);
        } catch (_) {
          /* noop */
        }
      }
      state.liveShotUrl = objUrl;
      img.src = objUrl;
      img.classList.remove("hidden");
      empty.classList.add("hidden");
    } catch (_) {
      img.classList.add("hidden");
      empty.classList.remove("hidden");
      if (!silent) showToast("Canlı tarayıcı görüntüsü yok.", true);
    }
  }

  async function loadTrends() {
    const box = $("trends-chart");
    const empty = $("trends-empty");
    try {
      const res = await apiFetch("/api/tg_webapp/trends?days=7");
      state.trendsData = res;
      if (!res.has_data) {
        if (box) box.classList.add("hidden");
        if (empty) {
          empty.textContent = "Grafik için henüz yeterli günlük veri yok.";
          empty.classList.remove("hidden");
        }
        return;
      }
      const echarts = window.echarts;
      if (!echarts || !box) {
        if (box) box.classList.add("hidden");
        if (empty) {
          empty.textContent = "Grafik kütüphanesi yüklenemedi.";
          empty.classList.remove("hidden");
        }
        return;
      }
      box.classList.remove("hidden");
      if (empty) empty.classList.add("hidden");

      if (!trendsChart) {
        trendsChart = echarts.init(box);
      }
      const series = res.series || {};
      const hintColor = cssVar("--hint", "#8b93a7");
      const gridColor = "rgba(128,128,128,0.22)";
      const option = {
        backgroundColor: "transparent",
        grid: { left: 4, right: 8, top: 16, bottom: 2, containLabel: true },
        tooltip: {
          trigger: "axis",
          backgroundColor: "rgba(15,17,23,0.92)",
          borderColor: gridColor,
          textStyle: { color: "#ffffff", fontSize: 11 },
          axisPointer: { type: "shadow" },
        },
        xAxis: {
          type: "category",
          data: res.labels || [],
          axisLine: { show: false },
          axisTick: { show: false },
          axisLabel: { color: hintColor, fontSize: 10 },
        },
        yAxis: {
          type: "value",
          minInterval: 1,
          splitLine: { lineStyle: { color: gridColor, type: "dashed" } },
          axisLabel: { color: hintColor, fontSize: 10 },
        },
        series: [
          {
            name: "Takip",
            type: "bar",
            barWidth: 10,
            data: series.follows_sent || [],
            itemStyle: {
              borderRadius: [5, 5, 0, 0],
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: "#2ea6ff" },
                { offset: 1, color: "rgba(46,166,255,0.35)" },
              ]),
            },
          },
          {
            name: "Tarama",
            type: "line",
            smooth: true,
            symbol: "circle",
            symbolSize: 6,
            data: series.profiles_scanned || [],
            lineStyle: { width: 3, color: "#10b981" },
            itemStyle: { color: "#10b981", borderColor: "#ffffff", borderWidth: 1 },
            areaStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: "rgba(16,185,129,0.34)" },
                { offset: 1, color: "rgba(16,185,129,0.02)" },
              ]),
            },
          },
        ],
      };
      trendsChart.setOption(option, true);
      requestAnimationFrame(() => {
        try {
          trendsChart.resize();
        } catch (_) {
          /* noop */
        }
      });
    } catch (_) {
      if (box) box.classList.add("hidden");
      if (empty) {
        empty.textContent = "Grafik verisi yüklenemedi.";
        empty.classList.remove("hidden");
      }
    }
  }

  async function sendControl(action) {
    try {
      haptic("tap");
      const res = await apiFetch("/api/tg_webapp/control", {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      haptic("ok");
      showToast(res.message || "Komut uygulandı.");
      recordGameEvent("control");
      await loadBootstrap();
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Deste (Telegram-Native Swipe Deck)                                  */
  /* ------------------------------------------------------------------ */

  let swipeLoadSeq = 0;

  function _clampSwipe(value, lo, hi) {
    return Math.max(lo, Math.min(hi, value));
  }

  function _swipeMetrics(cardEl) {
    const rect =
      cardEl && typeof cardEl.getBoundingClientRect === "function" ? cardEl.getBoundingClientRect() : null;
    const width = Math.max(200, (rect && rect.width) || 340);
    const height = Math.max(280, (rect && rect.height) || 430);
    return {
      width,
      height,
      hDist: Math.max(72, Math.min(132, width * 0.27)),
      upDist: Math.max(88, Math.min(138, height * 0.24)),
      hVel: 0.52,
      upVel: 0.58,
      minFlickDist: 34,
      minUpFlickDist: 42,
    };
  }

  function _swipeRotation(dx, metrics) {
    return _clampSwipe((dx / metrics.width) * 20, -22, 22);
  }

  function _swipeReleaseVelocity(samples, fallbackVx, fallbackVy, now) {
    let vx = fallbackVx;
    let vy = fallbackVy;
    if (!samples || !samples.length) return { vx: 0, vy: 0 };
    const last = samples[samples.length - 1];
    if (now - last.t > 140) return { vx: 0, vy: 0 };
    if (samples.length >= 2) {
      let first = samples[0];
      for (let i = samples.length - 1; i >= 0; i -= 1) {
        if (last.t - samples[i].t <= 110) first = samples[i];
        else break;
      }
      const dt = last.t - first.t;
      if (dt >= 6) {
        vx = (last.x - first.x) / dt;
        vy = (last.y - first.y) / dt;
      }
    }
    return {
      vx: _clampSwipe(vx, -4.5, 4.5),
      vy: _clampSwipe(vy, -4.5, 4.5),
    };
  }

  function _clearFlyVars(cardEl) {
    if (!cardEl) return;
    ["--fly-dx", "--fly-dy", "--fly-rot"].forEach((prop) => cardEl.style.removeProperty(prop));
  }

  function updateComboPill() {
    const combo = $("swipe-combo");
    if (!combo) return;
    if (state.combo >= 2) {
      combo.textContent = `🔥 Seri x${state.combo}`;
      combo.classList.remove("hidden");
    } else {
      combo.classList.add("hidden");
    }
  }

  function _getGhostEls() {
    return {
      g1: $("swipe-ghost-next"),
      g2: document.querySelector("#swipe-stage .ghost-2"),
    };
  }

  function _resetGhostCards(instant) {
    const { g1, g2 } = _getGhostEls();
    const hasNext = !!state.hasNextCard;
    [g1, g2].forEach((el) => {
      if (!el) return;
      if (instant) {
        el.style.transition = "none";
        el.style.transform = hasNext ? "" : "translate3d(0, 0, 0) scale(0.94)";
        el.style.opacity = hasNext ? "" : "0";
        void el.offsetWidth;
        el.style.transition = "";
      } else {
        el.style.transition = "";
        el.style.transform = hasNext ? "" : "translate3d(0, 0, 0) scale(0.94)";
        el.style.opacity = hasNext ? "" : "0";
      }
    });
  }

  function _promoteGhostCards() {
    const { g1, g2 } = _getGhostEls();
    if (!state.hasNextCard) {
      if (g1) {
        g1.style.transition = "";
        g1.style.opacity = "0";
      }
      if (g2) {
        g2.style.transition = "";
        g2.style.opacity = "0";
      }
      return;
    }
    if (g1) {
      g1.style.transition = "";
      g1.style.transform = "translate3d(0, 0, 0) scale(1)";
      g1.style.opacity = "1";
    }
    if (g2) {
      g2.style.transition = "";
      g2.style.transform = "translate3d(0, 12px, 0) scale(0.955)";
      g2.style.opacity = "0.72";
    }
  }

  function _resetSwipeStamps() {
    const likeSt = $("swipe-stamp-like");
    const nopeSt = $("swipe-stamp-nope");
    const superSt = $("swipe-stamp-super");
    const cardEl = $("swipe-card");
    if (likeSt) {
      likeSt.style.opacity = "0";
      likeSt.style.transform = "rotate(-12deg) scale(0.85)";
    }
    if (nopeSt) {
      nopeSt.style.opacity = "0";
      nopeSt.style.transform = "rotate(12deg) scale(0.85)";
    }
    if (superSt) {
      superSt.style.opacity = "0";
      superSt.style.transform = "scale(0.85)";
    }
    if (cardEl) {
      cardEl.style.borderColor = "";
    }
  }

  function _flashDecisionStamp(decision) {
    _resetSwipeStamps();
    const cardEl = $("swipe-card");
    if (decision === "approve") {
      const st = $("swipe-stamp-like");
      if (st) {
        st.style.opacity = "1";
        st.style.transform = "rotate(-10deg) scale(1.06)";
      }
      if (cardEl) cardEl.style.borderColor = "rgba(34, 197, 94, 0.7)";
    } else if (decision === "reject" || decision === "relative") {
      const st = $("swipe-stamp-nope");
      if (st) {
        st.style.opacity = "1";
        st.style.transform = "rotate(10deg) scale(1.06)";
      }
      if (cardEl) cardEl.style.borderColor = "rgba(239, 68, 68, 0.7)";
    } else if (decision === "golden") {
      const st = $("swipe-stamp-super");
      if (st) {
        st.style.opacity = "1";
        st.style.transform = "scale(1.08)";
      }
      if (cardEl) cardEl.style.borderColor = "rgba(251, 191, 36, 0.78)";
    }
  }

  function _updateSwipeStamps(dx, dy, metrics) {
    const m = metrics || _swipeMetrics($("swipe-card"));
    const likeSt = $("swipe-stamp-like");
    const nopeSt = $("swipe-stamp-nope");
    const superSt = $("swipe-stamp-super");
    const cardEl = $("swipe-card");

    const absX = Math.abs(dx);
    const likeRatio = dx > 0 ? _clampSwipe(dx / m.hDist, 0, 1) : 0;
    const nopeRatio = dx < 0 ? _clampSwipe(-dx / m.hDist, 0, 1) : 0;
    const upDominant = dy < 0 && -dy > absX * 0.75;
    const superRatio = upDominant ? _clampSwipe(-dy / m.upDist, 0, 1) : 0;
    const sideDamp = superRatio > 0 ? Math.max(0.05, 1 - superRatio * 0.82) : 1;
    const likeOpacity = likeRatio * sideDamp;
    const nopeOpacity = nopeRatio * sideDamp;

    if (likeSt) {
      likeSt.style.opacity = likeOpacity.toFixed(3);
      likeSt.style.transform = `rotate(${(-12 + likeRatio * 4).toFixed(1)}deg) scale(${(0.84 + likeRatio * 0.24).toFixed(3)})`;
    }
    if (nopeSt) {
      nopeSt.style.opacity = nopeOpacity.toFixed(3);
      nopeSt.style.transform = `rotate(${(12 - nopeRatio * 4).toFixed(1)}deg) scale(${(0.84 + nopeRatio * 0.24).toFixed(3)})`;
    }
    if (superSt) {
      superSt.style.opacity = superRatio.toFixed(3);
      superSt.style.transform = `scale(${(0.84 + superRatio * 0.26).toFixed(3)})`;
    }

    if (cardEl) {
      if (likeOpacity > 0.12 && likeOpacity >= nopeOpacity && likeOpacity >= superRatio) {
        cardEl.style.borderColor = `rgba(34, 197, 94, ${(0.12 + likeOpacity * 0.6).toFixed(2)})`;
      } else if (nopeOpacity > 0.12 && nopeOpacity >= superRatio) {
        cardEl.style.borderColor = `rgba(239, 68, 68, ${(0.12 + nopeOpacity * 0.6).toFixed(2)})`;
      } else if (superRatio > 0.12) {
        cardEl.style.borderColor = `rgba(251, 191, 36, ${(0.12 + superRatio * 0.65).toFixed(2)})`;
      } else {
        cardEl.style.borderColor = "";
      }
    }

    const { g1, g2 } = _getGhostEls();
    const hasNext = !!state.hasNextCard;
    const progress = _clampSwipe(Math.max(likeRatio, nopeRatio, superRatio), 0, 1);
    if (g1) {
      g1.style.transition = "none";
      const ty1 = 12 - progress * 12;
      const sc1 = 0.955 + progress * 0.045;
      g1.style.transform = `translate3d(0, ${ty1.toFixed(1)}px, 0) scale(${sc1.toFixed(3)})`;
      g1.style.opacity = hasNext ? (0.72 + progress * 0.28).toFixed(3) : "0";
    }
    if (g2) {
      g2.style.transition = "none";
      const ty2 = 22 - progress * 10;
      const sc2 = 0.91 + progress * 0.045;
      g2.style.transform = `translate3d(0, ${ty2.toFixed(1)}px, 0) scale(${sc2.toFixed(3)})`;
      g2.style.opacity = hasNext ? (0.38 + progress * 0.34).toFixed(3) : "0";
    }
  }

  function computeSwipeIntent(dx, dy, metrics) {
    const m = metrics || _swipeMetrics($("swipe-card"));
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (dy < 0 && -dy >= m.upDist && -dy > absX * 1.02) return "golden";
    if (dx >= m.hDist && absX >= absY * 0.65) return "approve";
    if (dx <= -m.hDist && absX >= absY * 0.65) return "reject";
    if (dy < 0 && -dy >= m.upDist && absX < m.hDist * 0.9) return "golden";
    return "";
  }

  function _updatePoolCounts(counts) {
    if (!counts || typeof counts !== "object") return;
    const p = Number(counts.PENDING_HUMAN_APPROVAL || 0);
    const g = Number(counts.GOLDEN_POOL || 0);
    const c = Number(counts.CANDIDATE || 0);
    setText("pool-cnt-all", String(p + g + c));
    setText("pool-cnt-pending", String(p));
    setText("pool-cnt-golden", String(g));
    setText("pool-cnt-candidate", String(c));
  }

  function _syncUndoButton() {
    const btn = $("btn-swipe-undo");
    if (btn) btn.disabled = !(state.undoStack && state.undoStack.length > 0);
  }

  async function undoLastSwipe() {
    if (state.deciding || !state.undoStack || !state.undoStack.length) return;
    const last = state.undoStack.pop();
    _syncUndoButton();
    try {
      await apiFetch("/api/tg_webapp/triage/undo", {
        method: "POST",
        body: JSON.stringify({
          username: last.card.username,
          prev_status: last.prev_status || "PENDING_HUMAN_APPROVAL",
          decision: last.decision,
        }),
      });
      haptic("ok");
      showToast(`↩️ @${last.card.username} geri alındı`);
      state.swipeOffset = 0;
      await loadNextSwipeCard({ undoFrom: last.decision });
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
    }
  }

  async function loadNextSwipeCard(opts) {
    const options = opts || {};
    const cardEl = $("swipe-card");
    const emptyEl = $("swipe-empty");
    if (!cardEl || !emptyEl) return;
    const seq = ++swipeLoadSeq;

    cardEl.classList.remove("flying-left", "flying-right", "flying-up", "dragging", "card-enter");
    cardEl.style.transition = "none";
    cardEl.style.transform = "";
    cardEl.style.opacity = "";
    cardEl.style.borderColor = "";
    _clearFlyVars(cardEl);
    _resetSwipeStamps();

    const bodyToggle = $("swipe-body-toggle");
    if (bodyToggle) bodyToggle.classList.remove("expanded");

    try {
      const res = await apiFetch(
        `/api/tg_webapp/triage/next?pool=${encodeURIComponent(state.swipePool)}&offset=${state.swipeOffset}`
      );
      if (seq !== swipeLoadSeq) return;
      _updatePoolCounts(res.remaining_counts);

      const nextImg = $("swipe-next-photo");
      state.hasNextCard = !!(res.next_card && res.next_card.username);
      if (nextImg) {
        if (state.hasNextCard && res.next_card.photo_url) {
          try {
            nextImg.decoding = "async";
          } catch (_) {
            /* noop */
          }
          try {
            nextImg.loading = "eager";
          } catch (_) {
            /* noop */
          }
          try {
            nextImg.fetchPriority = "high";
          } catch (_) {
            /* noop */
          }
          setApiImageSrc(nextImg, res.next_card.photo_url, {
            onOk: () => nextImg.classList.remove("hidden"),
            onFail: () => nextImg.classList.add("hidden"),
          });
          apiMediaObjectUrl(res.next_card.photo_url)
            .then((blobUrl) => {
              if (!blobUrl) return;
              const pre = new Image();
              try {
                pre.decoding = "async";
              } catch (_) {
                /* noop */
              }
              try {
                pre.fetchPriority = "high";
              } catch (_) {
                /* noop */
              }
              pre.src = blobUrl;
              state.preloadedNextImg = pre;
            })
            .catch(() => {});
        } else {
          nextImg.classList.add("hidden");
          nextImg.removeAttribute("src");
          nextImg.dataset.apiSrc = "";
          state.preloadedNextImg = null;
        }
      }

      const c = res.card;
      state.currentCard = c || null;
      if (!c) {
        cardEl.style.transition = "";
        cardEl.classList.add("hidden");
        emptyEl.classList.remove("hidden");
        state.hasNextCard = false;
        _resetGhostCards(true);
        return;
      }

      emptyEl.classList.add("hidden");
      cardEl.classList.remove("hidden");

      const img = $("swipe-photo");
      const ph = $("swipe-photo-placeholder");
      if (img && ph) {
        if (c.photo_url) {
          img.onerror = () => {
            img.classList.add("hidden");
            ph.classList.remove("hidden");
          };
          try {
            img.decoding = "async";
          } catch (_) {
            /* noop */
          }
          try {
            img.loading = "eager";
          } catch (_) {
            /* noop */
          }
          try {
            img.fetchPriority = "high";
          } catch (_) {
            /* noop */
          }
          setApiImageSrc(img, c.photo_url, {
            onOk: () => {
              img.classList.remove("hidden");
              ph.classList.add("hidden");
            },
            onFail: () => {
              img.classList.add("hidden");
              ph.classList.remove("hidden");
            },
          });
        } else {
          img.onerror = null;
          img.removeAttribute("src");
          img.dataset.apiSrc = "";
          img.classList.add("hidden");
          ph.classList.remove("hidden");
        }
      }

      setText("swipe-score", Number(c.ai_score || 0).toFixed(1));
      setText("swipe-status", c.status || "-");
      setText("swipe-username", `@${c.username || ""}`);
      const igLink = $("swipe-ig-link");
      if (igLink) {
        igLink.href = c.username ? `https://www.instagram.com/${encodeURIComponent(c.username)}/` : "#";
      }
      setText("swipe-fullname", c.full_name || "");
      setText(
        "swipe-meta",
        `Takipçi: ${fmtNum(c.followers_count || 0)} • Takip: ${fmtNum(c.following_count || 0)} • ` +
          `${c.is_private ? "Gizli" : "Açık"}${c.source ? ` • Kaynak: @${c.source}` : ""}`
      );
      setText("swipe-bio", c.clean_bio || c.bio_text || "(Bio yok)");
      setText("swipe-reason", c.ai_reasoning || "");
      updateComboPill();
      _syncUndoButton();

      _resetGhostCards(true);

      if (options.undoFrom && !REDUCED_MOTION) {
        const fromDir = DECISION_FLY[options.undoFrom] || "flying-left";
        const startTf =
          fromDir === "flying-right"
            ? "translate3d(115%, 14px, 0) rotate(14deg) scale(0.96)"
            : fromDir === "flying-up"
              ? "translate3d(0, -100%, 0) scale(0.94)"
              : "translate3d(-115%, 14px, 0) rotate(-14deg) scale(0.96)";
        cardEl.style.transition = "none";
        cardEl.style.transform = startTf;
        cardEl.style.opacity = "0";
        void cardEl.offsetWidth;
        cardEl.style.transition = "";
        cardEl.style.transform = "";
        cardEl.style.opacity = "";
      } else if (options.fromSwipe) {
        cardEl.style.transition = "";
        cardEl.style.transform = "";
        cardEl.style.opacity = "";
      } else {
        cardEl.style.transition = "";
        void cardEl.offsetWidth;
        cardEl.classList.add("card-enter");
      }
    } catch (err) {
      if (seq !== swipeLoadSeq) return;
      cardEl.style.transition = "";
      showToast(err.message, true);
    }
  }

  async function decideSwipe(decision, releaseState) {
    if (state.deciding || !state.currentCard || !state.currentCard.username) return;
    const card = state.currentCard;
    const uname = card.username;
    const cardEl = $("swipe-card");
    const hasRelease = !!releaseState;

    state.deciding = true;
    state.currentCard = null;
    state.swipeIntent = "";
    haptic("tap");

    const rect = cardEl ? cardEl.getBoundingClientRect() : null;
    const fx = rect ? rect.left + rect.width / 2 : undefined;
    const fy = rect ? rect.top + rect.height / 2 : undefined;

    if (cardEl) {
      const startDx = hasRelease ? Number(releaseState.dx || 0) : 0;
      const startDy = hasRelease ? Number(releaseState.dy || 0) : 0;
      const startRot = hasRelease ? Number(releaseState.rot || 0) : 0;
      const velX = hasRelease ? Number(releaseState.vx || 0) : 0;
      const velY = hasRelease ? Number(releaseState.vy || 0) : 0;

      cardEl.classList.remove("dragging", "card-enter", "flying-left", "flying-right", "flying-up");
      cardEl.style.transition = "none";
      cardEl.style.transform = `translate3d(${startDx.toFixed(1)}px, ${startDy.toFixed(1)}px, 0) rotate(${startRot.toFixed(2)}deg)`;
      cardEl.style.opacity = "1";
      _flashDecisionStamp(decision);
      // Bırakma noktasından başlayıp parmak hızı yönünde devam eden uçuş hedefi.
      const flyDx = Math.round(_clampSwipe(startDx * 0.18 + velX * 140, -160, 160));
      const flyDy = Math.round(_clampSwipe(startDy * 0.18 + velY * 120, -180, 180));
      const flyRot = _clampSwipe(startRot * 0.35, -12, 12);
      cardEl.style.setProperty("--fly-dx", `${flyDx}px`);
      cardEl.style.setProperty("--fly-dy", `${flyDy}px`);
      cardEl.style.setProperty("--fly-rot", `${flyRot.toFixed(2)}deg`);
      void cardEl.offsetWidth;
      cardEl.style.transition = "";
      const fly = DECISION_FLY[decision] || "flying-up";
      cardEl.classList.add(fly);
    }

    _promoteGhostCards();

    const animMs = REDUCED_MOTION ? 20 : 290;
    const animPromise = new Promise((resolve) => setTimeout(resolve, animMs));
    const decPromise = apiFetch("/api/tg_webapp/triage/decide", {
      method: "POST",
      body: JSON.stringify({ username: uname, decision }),
    });

    try {
      const [decRes] = await Promise.all([decPromise, animPromise]);
      haptic("ok");
      if (decision !== "skip") {
        state.undoStack.push({
          card,
          decision,
          prev_status: decRes.prev_status || card.status || "PENDING_HUMAN_APPROVAL",
        });
        if (state.undoStack.length > 25) state.undoStack.shift();
        _syncUndoButton();
      }
      let msg = `@${uname}: ${DECISION_MSG[decision] || decision}`;
      if (decision === "skip") {
        state.swipeOffset += 1;
        state.combo = 0;
        clearTimeout(state.comboTimer);
      } else {
        state.combo += 1;
        if (state.combo >= 2) msg += `  🔥x${state.combo}`;
        clearTimeout(state.comboTimer);
        state.comboTimer = setTimeout(() => {
          state.combo = 0;
          updateComboPill();
        }, 9000);
      }
      showToast(msg);

      const evName = DECISION_EVENT[decision];
      if (evName) {
        recordGameEvent(evName, { username: uname }, { x: fx, y: fy, gold: decision === "golden" });
      }
      await loadNextSwipeCard({ fromSwipe: true });
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
      if (cardEl) {
        cardEl.classList.remove("flying-left", "flying-right", "flying-up", "dragging");
        _clearFlyVars(cardEl);
        cardEl.style.transition = "";
        cardEl.style.transform = "";
        cardEl.style.opacity = "";
        cardEl.style.borderColor = "";
      }
      _resetSwipeStamps();
      _resetGhostCards(false);
      state.currentCard = card;
      updateComboPill();
    } finally {
      state.deciding = false;
      state.dragDx = 0;
      state.dragDy = 0;
    }
  }

  function bindSwipePointer(cardEl) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let dy = 0;
    let rot = 0;
    let dragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;
    let lastTime = 0;
    let vx = 0;
    let vy = 0;
    let rafId = null;
    let samples = [];

    const flushFrame = () => {
      rafId = null;
      if (!dragging) return;
      const metrics = _swipeMetrics(cardEl);
      rot = _swipeRotation(dx, metrics);
      cardEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      _updateSwipeStamps(dx, dy, metrics);

      const nextIntent = computeSwipeIntent(dx, dy, metrics);
      if (nextIntent !== state.swipeIntent) {
        state.swipeIntent = nextIntent;
        if (nextIntent) haptic("select");
      }
    };

    cardEl.addEventListener("pointerdown", (e) => {
      if (dragging || state.deciding || !state.currentCard) return;
      if (e.target && e.target.closest && e.target.closest("a, button")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      lastX = e.clientX;
      lastY = e.clientY;
      lastTime = performance.now();
      dx = 0;
      dy = 0;
      rot = 0;
      vx = 0;
      vy = 0;
      samples = [];
      movedDist = 0;
      dragging = true;
      state.dragDx = 0;
      state.dragDy = 0;
      state.swipeIntent = "";
      state.suppressNextClick = false;

      cardEl.classList.remove("flying-left", "flying-right", "flying-up", "card-enter");
      cardEl.style.transition = "";
      cardEl.classList.add("dragging");
      try {
        cardEl.setPointerCapture(pointerId);
      } catch (_) {
        /* noop */
      }
    });

    cardEl.addEventListener("pointermove", (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      const instVx = (e.clientX - lastX) / dt;
      const instVy = (e.clientY - lastY) / dt;
      vx = vx * 0.35 + instVx * 0.65;
      vy = vy * 0.35 + instVy * 0.65;
      lastX = e.clientX;
      lastY = e.clientY;
      lastTime = now;
      samples.push({ x: e.clientX, y: e.clientY, t: now });
      while (samples.length > 1 && now - samples[0].t > 160) samples.shift();
      if (samples.length > 8) samples.shift();

      dx = e.clientX - startX;
      dy = e.clientY - startY;
      movedDist = Math.max(movedDist, Math.hypot(dx, dy));
      state.dragDx = dx;
      state.dragDy = dy;

      if (rafId === null) {
        rafId = requestAnimationFrame(flushFrame);
      }
    });

    const finish = (e) => {
      if (!dragging) return;
      if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      dragging = false;
      try {
        if (pointerId !== null) cardEl.releasePointerCapture(pointerId);
      } catch (_) {
        /* noop */
      }
      pointerId = null;

      const metrics = _swipeMetrics(cardEl);
      if (movedDist > 8) {
        state.suppressNextClick = true;
        setTimeout(() => {
          state.suppressNextClick = false;
        }, 250);
      }

      const finalDx = dx;
      const finalDy = dy;
      const finalRot = _swipeRotation(finalDx, metrics);
      const now = performance.now();
      const releaseVel = _swipeReleaseVelocity(samples, vx, vy, now);

      dx = 0;
      dy = 0;
      rot = 0;
      vx = 0;
      vy = 0;
      samples = [];

      let intent = "";
      if (e && e.type !== "pointercancel") {
        intent = computeSwipeIntent(finalDx, finalDy, metrics);
        if (!intent) {
          const absVx = Math.abs(releaseVel.vx);
          const absVy = Math.abs(releaseVel.vy);
          if (releaseVel.vx > metrics.hVel && finalDx > metrics.minFlickDist && absVx >= absVy) {
            intent = "approve";
          } else if (releaseVel.vx < -metrics.hVel && finalDx < -metrics.minFlickDist && absVx >= absVy) {
            intent = "reject";
          } else if (
            releaseVel.vy < -metrics.upVel &&
            finalDy < -metrics.minUpFlickDist &&
            Math.abs(finalDx) < metrics.hDist * 0.95
          ) {
            intent = "golden";
          }
        }
      }

      if (intent) {
        decideSwipe(intent, {
          dx: finalDx,
          dy: finalDy,
          rot: finalRot,
          vx: releaseVel.vx,
          vy: releaseVel.vy,
        });
      } else {
        state.swipeIntent = "";
        state.dragDx = 0;
        state.dragDy = 0;
        cardEl.classList.remove("dragging");
        cardEl.style.transition = "";
        cardEl.style.transform = "";
        cardEl.style.borderColor = "";
        _resetSwipeStamps();
        _resetGhostCards(false);
      }
    };

    cardEl.addEventListener("pointerup", finish);
    cardEl.addEventListener("pointercancel", finish);
    cardEl.addEventListener("lostpointercapture", finish);
  }

  /* ------------------------------------------------------------------ */
  /* Dosya (Search + Dossier)                                            */
  /* ------------------------------------------------------------------ */

  async function runSearch(userInitiated) {
    const input = $("dosya-search-input");
    const q = (input && input.value ? input.value : "").trim();
    const listEl = $("dosya-results-list");
    if (!listEl) return;
    clearNode(listEl);
    try {
      const res = await apiFetch(`/api/tg_webapp/search?q=${encodeURIComponent(q)}&limit=25`);
      const items = res.items || [];
      if (userInitiated) recordGameEvent("search");
      if (!items.length) {
        listEl.appendChild(mk("div", "card muted center-msg", "Eşleşen profil bulunamadı."));
        return;
      }
      items.forEach((it) => {
        const row = mk("div", "list-item");
        const main = mk("div", "list-item-main");
        main.appendChild(mk("div", "list-item-title", `@${it.username} (${Number(it.ai_score || 0).toFixed(1)}⭐)`));
        main.appendChild(mk("div", "list-item-sub", `${it.status || "-"} • ${it.full_name || it.bio_text || ""}`));
        const btn = mk("button", "btn-mini", "Dosya");
        btn.type = "button";
        btn.addEventListener("click", () => openDossier(it.username));
        row.appendChild(main);
        row.appendChild(btn);
        listEl.appendChild(row);
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function openDossier(username) {
    try {
      const res = await apiFetch(`/api/tg_webapp/dossier/${encodeURIComponent(username)}`);
      const p = res.profile || {};
      state.dossierUser = res.username || username;

      const card = $("dosya-detail-card");
      if (card) card.classList.remove("hidden");
      setText("dossier-handle", `@${state.dossierUser} (${p.status || "-"})`);

      const pImg = $("dossier-photo");
      const sImg = $("dossier-story");
      if (pImg) {
        if (res.photo_url) {
          setApiImageSrc(pImg, res.photo_url, {
            onOk: () => pImg.classList.remove("hidden"),
            onFail: () => pImg.classList.add("hidden"),
          });
        } else {
          pImg.dataset.apiSrc = "";
          pImg.classList.add("hidden");
        }
      }
      if (sImg) {
        if (res.story_url) {
          setApiImageSrc(sImg, res.story_url, {
            onOk: () => sImg.classList.remove("hidden"),
            onFail: () => sImg.classList.add("hidden"),
          });
        } else {
          sImg.dataset.apiSrc = "";
          sImg.classList.add("hidden");
        }
      }

      setText(
        "dossier-meta",
        `${p.full_name || ""} • Puan: ${Number(p.ai_score || 0).toFixed(1)} • ` +
          `Takipçi: ${fmtNum(p.followers_count || 0)} / Takip: ${fmtNum(p.following_count || 0)}` +
          (p.source ? ` • Kaynak: @${p.source}` : "")
      );
      setText("dossier-bio", p.clean_bio || p.bio_text || "(Bio yok)");
      setText("dossier-reason", p.ai_reasoning || "");

      if (!state.viewedDossiers[state.dossierUser]) {
        state.viewedDossiers[state.dossierUser] = true;
        recordGameEvent("dossier_view", { username: state.dossierUser });
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function decideDossier(decision, btn) {
    const uname = state.dossierUser;
    if (!uname) return;
    if (btn) btn.disabled = true;
    try {
      haptic("tap");
      await apiFetch("/api/tg_webapp/triage/decide", {
        method: "POST",
        body: JSON.stringify({ username: uname, decision }),
      });
      haptic("ok");
      const evName = DECISION_EVENT[decision];
      if (evName) recordGameEvent(evName, { username: uname });
      showToast(`@${uname}: ${DECISION_MSG[decision] || decision}`);
      openDossier(uname);
      const input = $("dosya-search-input");
      if (input && input.value.trim()) runSearch(false);
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Radar                                                               */
  /* ------------------------------------------------------------------ */

  async function loadRadar() {
    try {
      const res = await apiFetch("/api/tg_webapp/radar");
      const sum = res.summary || {};
      const grid = $("radar-summary-grid");
      if (grid) {
        clearNode(grid);
        grid.appendChild(makeCompactTile("Takipçi", fmtNum(sum.followers_count || 0)));
        grid.appendChild(makeCompactTile("Takip Edilen", fmtNum(sum.following_count || 0)));
        grid.appendChild(makeCompactTile("Karşılıklı", fmtNum(sum.mutuals_count || 0)));
      }
      setText("stale-queue-pill", `${res.withdraw_queued_count || 0} kuyrukta`);

      const staleList = $("stale-list");
      if (staleList) {
        clearNode(staleList);
        const stale = res.stale_requests || [];
        if (!stale.length) {
          staleList.appendChild(mk("div", "muted small-txt", `${res.stale_days || 14} günü aşan bayat gizli istek yok.`));
        } else {
          stale.forEach((item) => {
            const row = mk("div", "list-item");
            const main = mk("div", "list-item-main");
            main.appendChild(mk("div", "list-item-title", `@${item.username}`));
            main.appendChild(
              mk(
                "div",
                "list-item-sub",
                `${item.days_pending || item.age_days || "?"} gün • ${item.outreach_requested_at || ""}`
              )
            );
            const btn = mk("button", "btn-mini", "Geri Çek");
            btn.type = "button";
            btn.addEventListener("click", () => withdrawStaleOne(item.username));
            row.appendChild(main);
            row.appendChild(btn);
            staleList.appendChild(row);
          });
        }
      }

      const evList = $("radar-events-list");
      if (evList) {
        clearNode(evList);
        const evs = res.recent_events || [];
        if (!evs.length) {
          evList.appendChild(mk("div", "muted small-txt", "Henüz radar olayı kaydedilmedi."));
        } else {
          evs.forEach((ev) => {
            const row = mk("div", "list-item");
            const main = mk("div", "list-item-main");
            main.appendChild(mk("div", "list-item-title", `@${ev.username || "?"} — ${ev.event_type || ev.type || ""}`));
            main.appendChild(mk("div", "list-item-sub", ev.detail || ev.created_at || ev.detected_at || ""));
            row.appendChild(main);
            evList.appendChild(row);
          });
        }
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function withdrawStaleOne(username) {
    try {
      haptic("tap");
      const res = await apiFetch("/api/tg_webapp/stale/withdraw", {
        method: "POST",
        body: JSON.stringify({ username }),
      });
      if (Number(res.queued || 0) > 0) recordGameEvent("radar_withdraw", { count: 1 });
      haptic("ok");
      showToast(`@${username} kuyruğa alındı.`);
      loadRadar();
    } catch (e) {
      haptic("err");
      showToast(e.message, true);
    }
  }

  async function withdrawStaleBatch(count) {
    try {
      haptic("tap");
      const res = await apiFetch("/api/tg_webapp/stale/withdraw", {
        method: "POST",
        body: JSON.stringify({ count }),
      });
      const queued = Number(res.queued || 0);
      if (queued > 0) recordGameEvent("radar_withdraw", { count: queued });
      haptic("ok");
      let msg = `${queued} bayat istek kuyruğa alındı.`;
      if (res.skipped_protected) msg += ` (${res.skipped_protected} korumalı atlandı)`;
      showToast(msg);
      loadRadar();
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
    }
  }

  /* ------------------------------------------------------------------ */
  /* ML & Graf                                                           */
  /* ------------------------------------------------------------------ */

  async function loadMlGraph() {
    try {
      const res = await apiFetch("/api/tg_webapp/ml_graph");
      const cnt = res.counts || {};
      const grid = $("ml-counts-grid");
      if (grid) {
        clearNode(grid);
        grid.appendChild(makeCompactTile("Düğümler", fmtNum(cnt.nodes || 0)));
        grid.appendChild(makeCompactTile("Kenarlar", fmtNum(cnt.edges || 0)));
        grid.appendChild(makeCompactTile("Adaylar", fmtNum(cnt.candidates || 0)));
      }

      const candList = $("ml-candidates-list");
      if (candList) {
        clearNode(candList);
        const cands = res.top_candidates || [];
        if (!cands.length) {
          candList.appendChild(mk("div", "muted small-txt", "ML aday tablosu henüz boş."));
        } else {
          cands.forEach((c) => {
            const row = mk("div", "list-item");
            const main = mk("div", "list-item-main");
            main.appendChild(
              mk("div", "list-item-title", `@${c.username || c.user_id} • ML: ${Number(c.final_score || 0).toFixed(3)}`)
            );
            main.appendChild(
              mk("div", "list-item-sub", `Heur: ${Number(c.heuristic_score || 0).toFixed(2)} • Rank #${c.rank || "-"}`)
            );
            const btn = mk("button", "btn-mini", "Aç");
            btn.type = "button";
            btn.addEventListener("click", () => {
              switchTab("dosya");
              openDossier(c.username || c.user_id);
            });
            row.appendChild(main);
            row.appendChild(btn);
            candList.appendChild(row);
          });
        }
      }

      const roiList = $("ml-seed-roi-list");
      if (roiList) {
        clearNode(roiList);
        const rois = res.seed_roi || [];
        if (!rois.length) {
          roiList.appendChild(mk("div", "muted small-txt", "Henüz Tohum ROI verisi yok."));
        } else {
          rois.forEach((r) => {
            const row = mk("div", "list-item");
            const main = mk("div", "list-item-main");
            main.appendChild(mk("div", "list-item-title", `@${r.seed_username || r.seed || "?"}`));
            main.appendChild(
              mk(
                "div",
                "list-item-sub",
                `Kabul: ${r.accepted_count || 0} / Takip: ${r.follows_sent || 0} • ROI: ${Number(r.roi_score || 0).toFixed(2)}`
              )
            );
            row.appendChild(main);
            roiList.appendChild(row);
          });
        }
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Ayarlar / Tunnel / Loglar                                           */
  /* ------------------------------------------------------------------ */

  async function loadSettingsAndLogs() {
    try {
      const [setRes, tunRes, logRes] = await Promise.all([
        apiFetch("/api/tg_webapp/settings"),
        apiFetch("/api/tg_webapp/tunnel"),
        apiFetch("/api/tg_webapp/logs?lines=70"),
      ]);
      const s = setRes.settings || {};
      const setVal = (id, val) => {
        const el = $(id);
        if (el) el.value = val;
      };
      const setChk = (id, val) => {
        const el = $(id);
        if (el) el.checked = !!val;
      };
      setVal("set-max-daily", s.max_daily_follows ?? 20);
      setVal("set-max-hourly", s.max_hourly_follows ?? 5);
      setVal("set-stale-days", s.stale_request_days ?? 14);
      setVal("set-stale-batch", s.bayat_istek_tur_limiti ?? 10);
      setChk("set-auto-follow", s.otomatik_takip_istegi_aktif);
      setChk("set-auto-discovery", s.otomatik_kesif_tarama_aktif);
      setChk("set-auto-withdraw", s.bayat_istek_oto_geri_cek_aktif);
      setChk("set-stale-first", s.bayat_istek_gunun_ilk_isi_aktif);
      setChk("set-golden-promo", s.altin_havuz_terfi_aktif);
      setVal("tunnel-custom-url", s.tg_webapp_public_url || "");

      const tun = tunRes.tunnel || {};
      const modeSel = $("tg-ui-mode-select");
      if (modeSel && tun.ui_mode) modeSel.value = tun.ui_mode;
      setText(
        "tunnel-detail-text",
        tun.running
          ? `Aktif (${tun.mode}): ${tun.webapp_url}`
          : `Durum: Kapalı | Mod: ${tun.ui_mode || "CLASSIC"} | cloudflared: ${tun.cloudflared_found ? "Hazır" : "Yok (Kur'a bas)"}`
      );
      const pre = $("logs-pre");
      if (pre) pre.textContent = (logRes.lines || []).join("\n") || "(Log kaydı yok)";
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function saveSettings() {
    try {
      const val = (id) => {
        const el = $(id);
        return el ? el.value : "";
      };
      const chk = (id) => {
        const el = $(id);
        return !!(el && el.checked);
      };
      const body = {
        max_daily_follows: parseInt(val("set-max-daily"), 10),
        max_hourly_follows: parseInt(val("set-max-hourly"), 10),
        stale_request_days: parseInt(val("set-stale-days"), 10),
        bayat_istek_tur_limiti: parseInt(val("set-stale-batch"), 10),
        otomatik_takip_istegi_aktif: chk("set-auto-follow"),
        otomatik_kesif_tarama_aktif: chk("set-auto-discovery"),
        bayat_istek_oto_geri_cek_aktif: chk("set-auto-withdraw"),
        bayat_istek_gunun_ilk_isi_aktif: chk("set-stale-first"),
        altin_havuz_terfi_aktif: chk("set-golden-promo"),
      };
      await apiFetch("/api/tg_webapp/settings", {
        method: "POST",
        body: JSON.stringify(body),
      });
      haptic("ok");
      showToast("💾 Ayarlar kaydedildi!");
      recordGameEvent("settings_save");
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
    }
  }

  async function tunnelAction(payload, okMsg) {
    try {
      haptic("tap");
      const res = await apiFetch("/api/tg_webapp/tunnel", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      haptic("ok");
      if (payload.action === "start" && res.tunnel && res.tunnel.webapp_url) {
        showToast(`Tünel açık: ${res.tunnel.webapp_url}`);
      } else {
        showToast(okMsg);
      }
      loadSettingsAndLogs();
      loadBootstrap();
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Oyun: Quiz                                                          */
  /* ------------------------------------------------------------------ */

  async function loadQuizCard() {
    const body = $("quiz-body");
    const empty = $("quiz-empty");
    try {
      const exclude = state.quizExclude.join(",");
      const url = `/api/tg_webapp/game/quiz${exclude ? `?exclude=${encodeURIComponent(exclude)}` : ""}`;
      const res = await apiFetch(url);
      const card = res.card || null;
      state.quizCard = card;
      state.quizAnswered = false;
      if (!body || !empty) return;
      if (!card) {
        body.classList.add("hidden");
        empty.classList.remove("hidden");
        return;
      }
      empty.classList.add("hidden");
      body.classList.remove("hidden");

      const img = $("quiz-photo");
      if (img) {
        if (card.photo_url) {
          setApiImageSrc(img, card.photo_url, {
            onOk: () => img.classList.remove("hidden"),
            onFail: () => img.classList.add("hidden"),
          });
        } else {
          img.dataset.apiSrc = "";
          img.classList.add("hidden");
        }
      }
      setText("quiz-username", `@${card.username || ""}`);
      setText(
        "quiz-meta",
        `${fmtNum(card.followers_count || 0)} takipçi • ${fmtNum(card.following_count || 0)} takip • ` +
          `${card.is_private ? "Gizli" : "Açık"}`
      );
      setText("quiz-bio", card.bio || "(Bio yok)");

      const slider = $("quiz-slider");
      if (slider) {
        slider.value = "5";
        slider.disabled = false;
      }
      setText("quiz-guess-val", "5.0");
      const submit = $("btn-quiz-submit");
      if (submit) {
        submit.classList.remove("hidden");
        submit.disabled = false;
        submit.textContent = "🔒 Tahminimi Kilitle";
      }
      const next = $("btn-quiz-next");
      if (next) next.classList.add("hidden");
      const result = $("quiz-result");
      if (result) {
        result.className = "quiz-result hidden";
        clearNode(result);
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function submitQuizGuess() {
    const card = state.quizCard;
    if (!card || state.quizAnswered) return;
    const slider = $("quiz-slider");
    const guess = slider ? Number(slider.value) : 5;
    const submit = $("btn-quiz-submit");
    if (submit) submit.disabled = true;
    try {
      const res = await apiFetch("/api/tg_webapp/game/quiz/answer", {
        method: "POST",
        body: JSON.stringify({ username: card.username, guess }),
      });
      state.quizAnswered = true;
      if (slider) slider.disabled = true;
      if (submit) submit.classList.add("hidden");
      if (state.quizExclude.indexOf(card.username) === -1) {
        state.quizExclude.push(card.username);
      }
      if (state.quizExclude.length > 8) {
        state.quizExclude = state.quizExclude.slice(-8);
      }

      const result = $("quiz-result");
      if (result) {
        result.className = `quiz-result ${res.rating || "miss"}`;
        clearNode(result);
        result.appendChild(
          mk(
            "div",
            "",
            `${res.label || ""} · Gerçek: ${Number(res.actual_score || 0).toFixed(1)} · ` +
              `Tahmin: ${Number(res.guess || guess).toFixed(1)} (fark ${Number(res.delta || 0).toFixed(2)})`
          )
        );
        result.appendChild(mk("span", "quiz-result-xp", `+${res.xp_gained || 0} XP`));
        result.classList.remove("hidden");
      }
      const next = $("btn-quiz-next");
      if (next) next.classList.remove("hidden");

      if (res.snapshot) applyGameSnapshot(res.snapshot);
      celebrate(res);
      haptic("ok");
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
      if (submit) submit.disabled = false;
      if (slider) slider.disabled = false;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Navigation & Tools                                                  */
  /* ------------------------------------------------------------------ */

  function switchTab(rawName) {
    const key = String(rawName || "").toLowerCase();
    const tabName = TAB_ALIASES[key] || (TABS.indexOf(key) !== -1 ? key : "kokpit");
    state.activeTab = tabName;
    syncTelegramVerticalSwipes(tabName);
    document.querySelectorAll(".view-pane").forEach((el) => {
      el.classList.toggle("active", el.id === `view-${tabName}`);
    });
    document.querySelectorAll(".bottom-nav .nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    const scrollArea = document.querySelector(".view-container");
    if (scrollArea) scrollArea.scrollTop = 0;
    haptic("tap");
    refreshCurrentTab();
    if (tabName === "kokpit" && trendsChart) {
      requestAnimationFrame(() => {
        try {
          trendsChart.resize();
        } catch (_) {
          /* noop */
        }
      });
    }
  }

  function refreshCurrentTab() {
    const tab = state.activeTab;
    if (tab === "kokpit") {
      loadBootstrap();
      loadTrends();
      loadGameState();
    } else if (tab === "deste") {
      if (!state.currentCard) loadNextSwipeCard();
    } else if (tab === "dosya") {
      if (!state.dosyaLoaded) {
        state.dosyaLoaded = true;
        runSearch(false);
      }
    } else if (tab === "radar") {
      loadRadar();
    } else if (tab === "oyun") {
      loadGameState();
      if (!state.quizAnswered && !state.quizCard) loadQuizCard();
    } else if (tab === "ml") {
      loadMlGraph();
    } else if (tab === "ayar") {
      loadSettingsAndLogs();
    } else if (tab === "yuz") {
      loadFaceStats();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Yüz Tanıma (SCRFD + ArcFace Kamera Arama & Referans Ekleme)         */
  /* ------------------------------------------------------------------ */

  let _lastFaceQueryBlob = null;
  let _faceAnglePayloads = [];
  let _faceScope = "all";
  let _faceGenderMode = "auto_strict";
  let _faceToneMode = "soft";
  let _faceDeepMode = false;
  let _lastSelectedFaceCrop = "";
  let _tgFaceMatrixCtrl = null;

  function _createFaceMatrixController(canvas) {
    const ASCII_RAMP = " .:-=+*#%@";
    const GLITCH_POOL = "01@#MWX$%*+";
    let rafId = 0;
    let activeToken = 0;
    let lastGrid = null;
    let lastBox = { cw: 240, ch: 280 };
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function _setImgHidden(hidden) {
      const prev = $("face-query-preview");
      if (prev) prev.classList.toggle("fx-hidden", Boolean(hidden));
    }

    function stop() {
      activeToken += 1;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    async function _loadImg(src, useCors) {
      if (!src) return null;
      let resolvedSrc = src;
      if (isCrossOriginUrl(apiUrl(src))) {
        try {
          resolvedSrc = await apiMediaObjectUrl(src);
        } catch (_) {
          return null;
        }
      }
      return new Promise((resolve) => {
        const im = new Image();
        if (useCors && !resolvedSrc.startsWith("data:") && !resolvedSrc.startsWith("blob:")) {
          im.crossOrigin = "anonymous";
        }
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = resolvedSrc;
      });
    }

    function _fitBox(img, maxW, maxH) {
      const iw = (img && (img.naturalWidth || img.width)) || 1;
      const ih = (img && (img.naturalHeight || img.height)) || 1;
      const scale = Math.min(maxW / iw, maxH / ih);
      return {
        cw: Math.max(130, Math.round(iw * scale)),
        ch: Math.max(130, Math.round(ih * scale)),
        iw,
        ih,
      };
    }

    function _sampleGrid(img, cw, ch) {
      const cols = Math.max(42, Math.min(72, Math.round(cw / 4.2)));
      const rows = Math.max(28, Math.min(62, Math.round(ch / 6.8)));
      const off = document.createElement("canvas");
      off.width = cols;
      off.height = rows;
      const octx = off.getContext("2d", { willReadFrequently: true });
      if (!octx) return null;
      // True natural aspect ratio — zero squishing!
      octx.drawImage(img, 0, 0, cols, rows);
      let data;
      try {
        data = octx.getImageData(0, 0, cols, rows).data;
      } catch (_) {
        return null;
      }
      const chars = new Array(cols * rows);
      const luma = new Uint8Array(cols * rows);
      const rLen = ASCII_RAMP.length;
      for (let i = 0; i < cols * rows; i++) {
        const p = i * 4;
        const y = Math.min(255, Math.max(0, Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2])));
        const boosted = Math.min(255, Math.max(0, Math.round((y - 20) * 1.18)));
        luma[i] = boosted;
        chars[i] = ASCII_RAMP[Math.min(rLen - 1, Math.floor((boosted * rLen) / 256))];
      }
      return { cols, rows, chars, luma, img };
    }

    function _drawSpyOverlay(ctx, w, h, elapsedSec, rgbStr, hexCol) {
      ctx.save();
      ctx.strokeStyle = `rgba(${rgbStr}, 0.065)`;
      ctx.lineWidth = 1;
      const step = 28;
      ctx.beginPath();
      for (let x = step; x < w; x += step) {
        ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h);
      }
      for (let y = step; y < h; y += step) {
        ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();

      const cx = w * 0.5;
      const cy = h * 0.42;
      const pulse = 1 + 0.05 * Math.sin(elapsedSec * 5.0);
      const rx = Math.min(w, h) * 0.24 * pulse;
      const ry = rx * 1.12;
      const tk = 10;
      ctx.strokeStyle = `rgba(${rgbStr}, 0.55)`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - rx, cy - ry + tk); ctx.lineTo(cx - rx, cy - ry); ctx.lineTo(cx - rx + tk, cy - ry);
      ctx.moveTo(cx + rx - tk, cy - ry); ctx.lineTo(cx + rx, cy - ry); ctx.lineTo(cx + rx, cy - ry + tk);
      ctx.moveTo(cx - rx, cy + ry - tk); ctx.lineTo(cx - rx, cy + ry); ctx.lineTo(cx - rx + tk, cy + ry);
      ctx.moveTo(cx + rx - tk, cy + ry); ctx.lineTo(cx + rx, cy + ry); ctx.lineTo(cx + rx, cy + ry - tk);
      ctx.moveTo(cx - 5, cy); ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5); ctx.lineTo(cx, cy + 5);
      ctx.stroke();

      const b = 16;
      const pad = 7;
      ctx.strokeStyle = hexCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, pad + b); ctx.lineTo(pad, pad); ctx.lineTo(pad + b, pad);
      ctx.moveTo(w - pad - b, pad); ctx.lineTo(w - pad, pad); ctx.lineTo(w - pad, pad + b);
      ctx.moveTo(pad, h - pad - b); ctx.lineTo(pad, h - pad); ctx.lineTo(pad + b, h - pad);
      ctx.moveTo(w - pad - b, h - pad); ctx.lineTo(w - pad, h - pad); ctx.lineTo(w - pad, h - pad - b);
      ctx.stroke();
      ctx.restore();
    }

    function _drawTopTelemetry(ctx, w, leftTxt, rightTxt, color) {
      ctx.save();
      ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillStyle = "rgba(4, 10, 7, 0.72)";
      ctx.fillRect(10, 10, w - 20, 15);
      ctx.fillStyle = color;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText(leftTxt, 14, 17.5);
      ctx.textAlign = "right";
      ctx.fillText(rightTxt, w - 14, 17.5);
      ctx.restore();
    }

    function _drawHud(ctx, w, h, text, color) {
      if (!text) return;
      ctx.save();
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      const tw = ctx.measureText(text).width;
      const pw = Math.min(w - 14, tw + 16);
      const ph = 20;
      const px = Math.round((w - pw) * 0.5);
      const py = h - ph - 9;
      ctx.fillStyle = "rgba(4, 10, 7, 0.86)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 5);
      else ctx.rect(px, py, pw, ph);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, w * 0.5, py + ph * 0.5 + 0.5, pw - 10);
      ctx.restore();
    }

    function _drawAscii(ctx, grid, w, h, beamY, rgbStr, jitter, clipTopPx) {
      const cellW = w / grid.cols;
      const cellH = h / grid.rows;
      const fs = Math.max(6, Math.round(cellH * 1.12));
      ctx.font = `700 ${fs}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      const startRow = Math.max(0, Math.floor((clipTopPx || 0) / cellH));
      for (let r = startRow; r < grid.rows; r++) {
        const py = r * cellH;
        const near = Math.abs(py - beamY) < cellH * 2.4;
        for (let c = 0; c < grid.cols; c++) {
          const idx = r * grid.cols + c;
          const yv = grid.luma[idx];
          if (yv < 14 && !near) continue;
          let ch = grid.chars[idx];
          if (near && Math.random() < 0.42) ch = GLITCH_POOL[(Math.random() * GLITCH_POOL.length) | 0];
          else if (jitter > 0 && Math.random() < jitter) ch = GLITCH_POOL[(Math.random() * GLITCH_POOL.length) | 0];
          if (ch === " ") continue;
          const a = near ? Math.min(1, 0.58 + (yv / 255) * 0.42) : Math.min(0.96, 0.20 + (yv / 255) * 0.78);
          ctx.fillStyle = near ? `rgba(215, 255, 232, ${a.toFixed(2)})` : `rgba(${rgbStr}, ${a.toFixed(2)})`;
          ctx.fillText(ch, c * cellW, py);
        }
      }
    }

    function _prep(w, h) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cw = Math.max(130, Math.round(w || 240));
      const ch = Math.max(130, Math.round(h || 280));
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      canvas.style.width = cw + "px";
      canvas.style.height = ch + "px";
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, cw, ch };
    }

    async function startScan(imgSrc, hudText) {
      stop();
      const tok = activeToken;
      _setImgHidden(true);
      canvas.classList.remove("hidden");
      canvas.style.opacity = "1";

      const im = await _loadImg(imgSrc, true);
      if (tok !== activeToken) return;
      const fit = _fitBox(im, 268, 360);
      lastBox = { cw: fit.cw, ch: fit.ch };
      const { ctx, cw, ch } = _prep(fit.cw, fit.ch);
      if (!ctx) return;

      const grid = im ? _sampleGrid(im, cw, ch) : null;
      lastGrid = grid;
      const resTag = `${fit.iw}x${fit.ih}`;
      const t0 = performance.now();

      function tick(now) {
        if (tok !== activeToken) return;
        const elapsed = (now - t0) / 1000;
        const beamY = (0.5 - 0.5 * Math.cos(elapsed * 2.9)) * ch;
        const pct = Math.min(99, Math.round((elapsed * 45) % 100));
        ctx.fillStyle = "#030806";
        ctx.fillRect(0, 0, cw, ch);
        if (grid) {
          ctx.save();
          ctx.globalAlpha = 0.10;
          ctx.drawImage(grid.img, 0, 0, cw, ch);
          ctx.restore();
          _drawAscii(ctx, grid, cw, ch, beamY, "0, 255, 102", reducedMotion ? 0 : 0.045, 0);
        }
        const g = ctx.createLinearGradient(0, Math.max(0, beamY - 22), 0, Math.min(ch, beamY + 14));
        g.addColorStop(0, "rgba(0, 255, 102, 0)");
        g.addColorStop(0.65, "rgba(0, 255, 102, 0.26)");
        g.addColorStop(0.86, "rgba(190, 255, 220, 0.92)");
        g.addColorStop(1, "rgba(0, 255, 102, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, Math.max(0, beamY - 22), cw, 36);
        _drawSpyOverlay(ctx, cw, ch, elapsed, "0, 255, 102", "#00ff66");
        _drawTopTelemetry(ctx, cw, `BIO-SCAN // ${pct}%`, resTag, "#34d399");
        _drawHud(ctx, cw, ch, hudText || "DECRYPTING · SCRFD + R50 + R100", "#34d399");
        if (!reducedMotion) rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    }

    async function revealResult(matchImgSrc, matched, label) {
      stop();
      const tok = activeToken;
      _setImgHidden(true);
      canvas.classList.remove("hidden");
      canvas.style.opacity = "1";
      const accentHex = matched ? "#10b981" : "#f59e0b";
      const accentRgb = matched ? "16, 255, 128" : "245, 158, 11";
      const dur = reducedMotion ? 220 : 720;

      let mImg = null;
      let mGrid = null;
      let cw = lastBox.cw;
      let ch = lastBox.ch;

      if (matched && matchImgSrc) {
        mImg = await _loadImg(matchImgSrc, true);
        if (!mImg) mImg = await _loadImg(matchImgSrc, false);
        if (tok !== activeToken) return;
        if (mImg) {
          const fit = _fitBox(mImg, 268, 360);
          cw = fit.cw;
          ch = fit.ch;
          lastBox = { cw, ch };
          mGrid = _sampleGrid(mImg, cw, ch);
        }
      }

      const { ctx } = _prep(cw, ch);
      if (!ctx) return;
      const grid = mGrid || lastGrid;
      const t0 = performance.now();

      function tick(now) {
        if (tok !== activeToken) return;
        const p = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - p, 3);
        const wipeY = ease * ch;
        ctx.fillStyle = "#030806";
        ctx.fillRect(0, 0, cw, ch);
        if (matched && mImg) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, cw, wipeY);
          ctx.clip();
          ctx.drawImage(mImg, 0, 0, cw, ch);
          ctx.restore();
        } else if (grid) {
          ctx.save();
          ctx.globalAlpha = 0.20 + 0.65 * ease;
          ctx.drawImage(grid.img, 0, 0, cw, ch);
          ctx.restore();
        }
        if (grid && wipeY < ch - 2) {
          _drawAscii(ctx, grid, cw, ch, wipeY, accentRgb, 0.14, wipeY);
        }
        if (p < 0.98) {
          const g = ctx.createLinearGradient(0, Math.max(0, wipeY - 14), 0, Math.min(ch, wipeY + 14));
          g.addColorStop(0, `rgba(${accentRgb}, 0)`);
          g.addColorStop(0.5, "rgba(225, 255, 238, 0.95)");
          g.addColorStop(1, `rgba(${accentRgb}, 0)`);
          ctx.fillStyle = g;
          ctx.fillRect(0, Math.max(0, wipeY - 14), cw, 28);
        }
        _drawSpyOverlay(ctx, cw, ch, p * 2.0, accentRgb, accentHex);
        _drawTopTelemetry(ctx, cw, matched ? "MATCH LOCKED" : "OPEN-SET REJECT", matched ? "OK" : "WARN", accentHex);
        _drawHud(ctx, cw, ch, label || (matched ? "IDENTITY LOCKED" : "NO DB MATCH"), accentHex);
        if (p < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          rafId = 0;
          if (!matched) {
            setTimeout(() => {
              if (tok === activeToken) {
                canvas.style.opacity = "0";
                setTimeout(() => {
                  if (tok === activeToken) {
                    canvas.classList.add("hidden");
                    _setImgHidden(false);
                  }
                }, 320);
              }
            }, 900);
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    function hide() {
      stop();
      canvas.classList.add("hidden");
      _setImgHidden(false);
    }

    return { startScan, revealResult, stop, hide };
  }

  function _getTgFaceMatrixCtrl() {
    if (_tgFaceMatrixCtrl) return _tgFaceMatrixCtrl;
    const c = $("face-matrix-canvas");
    if (!c) return null;
    _tgFaceMatrixCtrl = _createFaceMatrixController(c);
    return _tgFaceMatrixCtrl;
  }

  function _resizeImageFileToJpegBlob(file, maxDim, quality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Fotoğraf okunamadı"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Görsel açılamadı"));
        img.onload = () => {
          const cap = maxDim || 480;
          const q = typeof quality === "number" ? quality : 0.75;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > cap || h > cap) {
            const sc = Math.min(cap / w, cap / h);
            w = Math.max(1, Math.round(w * sc));
            h = Math.max(1, Math.round(h * sc));
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          const previewDataUrl = canvas.toDataURL("image/jpeg", q);
          if (typeof canvas.toBlob === "function") {
            canvas.toBlob(
              (blob) => {
                if (blob) {
                  resolve({ blob, previewDataUrl });
                } else {
                  resolve({ blob: null, previewDataUrl });
                }
              },
              "image/jpeg",
              q
            );
          } else {
            resolve({ blob: null, previewDataUrl });
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const TG_WEBAPP_UI_VER = "20261225a";

  async function loadFaceStats() {
    try {
      const res = await apiFetch("/api/tg_webapp/face/stats");
      const st = res.stats || {};
      const gpuTag = st.provider && st.provider.using_gpu ? "GPU" : "CPU";
      const qInfo = st.quarantined_count ? ` • Karantina: ${fmtNum(st.quarantined_count)}` : "";
      const seedInfo = st.seeds_total ? ` • Tohum: ${fmtNum(st.seeds_indexed || 0)}/${fmtNum(st.seeds_total)}` : "";
      const relInfo = st.relations_total ? ` • Çevre: ${fmtNum(st.relations_indexed || 0)}/${fmtNum(st.relations_total)}` : "";
      let hostTag = "yerel";
      try {
        const rawBase = API_BASE || (typeof window !== "undefined" && window.location && window.location.origin) || "";
        if (rawBase) hostTag = new URL(rawBase).hostname;
      } catch (_e) {
        hostTag = "?";
      }
      setText(
        "face-stats-text",
        `İndeksli: ${fmtNum(st.indexed_profiles || 0)} profil (${fmtNum(st.total_samples || 0)} örnek) • ` +
          `Model: ${st.active_model || "w600k_mbf"} (${gpuTag})${relInfo}${seedInfo}${qInfo} • ` +
          `Toplam DB: ${fmtNum(st.total_profiles || 0)} • UI: v${TG_WEBAPP_UI_VER} • API: ${hostTag}`
      );
      if ($("face-model-badge") && !$("face-model-badge").textContent) {
        setText("face-model-badge", st.active_model || "");
      }
      const uIn = $("face-enroll-username");
      if (uIn && !uIn.value && res.my_username) {
        uIn.value = res.my_username;
      }
    } catch (err) {
      setText("face-stats-text", err.message || "İndeks bilgisi alınamadı.");
    }
  }

  function _renderFaceAnalysis(qa) {
    const card = $("face-analysis-card");
    const grid = $("face-analysis-grid");
    const gradeEl = $("face-analysis-grade");
    const warnEl = $("face-analysis-warnings");
    if (!card || !grid) return;
    if (!qa || Object.keys(qa).length === 0) {
      card.classList.add("hidden");
      return;
    }
    card.classList.remove("hidden");
    const qPct = qa.quality_pct !== undefined ? `${qa.quality_pct}%` : "-";
    const gMap = { yuksek: "high", orta: "medium", dusuk: "low" };
    if (gradeEl) {
      gradeEl.className = `face-tier face-tier-${gMap[qa.quality_grade] || "medium"}`;
      gradeEl.textContent = `Kalite ${qPct}`;
    }
    const poseMap = { duz: "Düz", acili: "Açılı", yan_profil: "Yan Profil" };
    const lightMap = { ideal: "İdeal", karanlik: "Karanlık", asiri_parlak: "Parlak", dusuk_kontrast: "Düşük Kontrast" };
    const genTxt =
      qa.pred_gender === "M" ? `Erkek (${Math.round((qa.gender_conf || 0) * 100)}%)` :
      qa.pred_gender === "F" ? `Kadın (${Math.round((qa.gender_conf || 0) * 100)}%)` : "-";
    const metrics = [
      ["Keskinlik (Blur)", `${qa.blur_score !== undefined ? qa.blur_score : "-"}`],
      ["Poz / Yaw", `${poseMap[qa.pose_label] || "-"} (${qa.yaw_deg_est || 0}°)`],
      ["Eğim (Roll)", `${qa.roll_deg || 0}°`],
      ["Işık Durumu", `${lightMap[qa.lighting_label] || "-"}`],
      ["Yüz Boyutu", `${qa.face_px || 0}px`],
      ["Şekil / Simetri", `${qa.face_shape_est || "-"} (%${qa.symmetry_score || 0})`],
      ["Tahmini Yaş / Cinsiyet", `${qa.pred_age || "-"} • ${genTxt}`],
      ["Göz Bölgesi Risk", `${qa.eye_occlusion_risk || "-"}`],
    ];
    grid.innerHTML = "";
    metrics.forEach(([k, v]) => {
      const cell = document.createElement("div");
      cell.className = "face-metric-cell";
      const kEl = document.createElement("span");
      kEl.className = "face-metric-k";
      kEl.textContent = k;
      const vEl = document.createElement("span");
      vEl.className = "face-metric-v";
      vEl.textContent = v;
      cell.appendChild(kEl);
      cell.appendChild(vEl);
      grid.appendChild(cell);
    });
    if (warnEl) {
      const ws = qa.warnings_tr || [];
      if (ws.length) {
        warnEl.textContent = "⚠️ " + ws.join(" • ");
        warnEl.classList.remove("hidden");
      } else {
        warnEl.classList.add("hidden");
      }
    }
  }

  function _renderFaceMatches(res) {
    const card = $("face-results-card");
    const list = $("face-results-list");
    const strip = $("face-detected-strip");
    const warnEl = $("face-openset-warn");
    const modelBadge = $("face-model-badge");
    if (!card || !list) return;

    if (modelBadge) {
      const ens = res.ensemble_used ? " + Ensemble" : "";
      const ang = res.angles_used > 1 ? ` · ${res.angles_used} açı` : "";
      const occ = (res.occlusion_compensated || res.deep_mode_active) ? " · 🕶️ Gözlük/Derin" : "";
      modelBadge.textContent = `${res.model_id || ""}${ens}${ang}${occ}`;
    }

    _renderFaceAnalysis(res.query_analysis || null);
    _lastSelectedFaceCrop = "";
    if (strip) {
      strip.innerHTML = "";
      (res.faces || []).forEach((f) => {
        if (f.index === res.selected_face_index && f.crop_b64) {
          _lastSelectedFaceCrop = f.crop_b64;
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "face-chip-btn" + (f.index === res.selected_face_index ? " active" : "");
        if (f.crop_b64) {
          const im = document.createElement("img");
          im.src = f.crop_b64;
          im.alt = `Yüz ${f.index + 1}`;
          btn.appendChild(im);
        }
        const sp = document.createElement("span");
        sp.textContent = `Yüz ${f.index + 1}`;
        btn.appendChild(sp);
        btn.addEventListener("click", () => {
          if (_faceAnglePayloads.length) runFaceSearchPayloads(_faceAnglePayloads, f.index);
        });
        strip.appendChild(btn);
      });
    }

    if (warnEl) {
      if (res.match_found === false && res.open_set_warning) {
        warnEl.textContent = `⚠️ ${res.open_set_warning}`;
        warnEl.classList.remove("hidden");
      } else {
        warnEl.classList.add("hidden");
      }
    }
    const fbEl = $("face-fallback-notice");
    if (fbEl) {
      if (res.filter_relaxed_notice) {
        fbEl.textContent = `ℹ️ ${res.filter_relaxed_notice}`;
        fbEl.classList.remove("hidden");
      } else {
        fbEl.classList.add("hidden");
      }
    }

    list.innerHTML = "";
    const matches = res.matches || [];
    card.classList.remove("hidden");
    if (!matches.length) {
      const empty = document.createElement("div");
      empty.className = "muted small-txt";
      empty.textContent = "Eşleşen yüz bulunamadı.";
      list.appendChild(empty);
      return;
    }

    matches.forEach((m, idx) => {
      const item = document.createElement("div");
      item.className = "face-match-item" + (idx === 0 && res.match_found ? " is-top-locked" : "");

      const pair = document.createElement("div");
      pair.className = "face-compare-pair";
      if (_lastSelectedFaceCrop) {
        const qImg = document.createElement("img");
        qImg.className = "face-compare-query";
        qImg.src = _lastSelectedFaceCrop;
        qImg.alt = "Sorgu";
        pair.appendChild(qImg);
      }
      if (m.photo_url) {
        const img = document.createElement("img");
        img.className = "face-match-avatar";
        setApiImageSrc(img, m.photo_url);
        img.alt = `@${m.username}`;
        pair.appendChild(img);
      }
      item.appendChild(pair);

      const probPct = m.match_prob_pct !== undefined ? m.match_prob_pct : m.similarity_pct;
      const body = document.createElement("div");
      body.className = "list-item-main";
      const title = document.createElement("div");
      title.className = "list-item-title";
      title.textContent = `@${m.username} • %${probPct}`;
      const circleLabels = { mutual: "Karşılıklı", following: "Takip Ediyorsun", follower: "Takipçin" };
      if (m.in_social_circle && circleLabels[m.in_social_circle]) {
        const cp = document.createElement("span");
        cp.className = "face-circle-pill";
        cp.textContent = circleLabels[m.in_social_circle];
        title.appendChild(cp);
      }
      const sub = document.createElement("div");
      sub.className = "list-item-sub";
      const cosTxt = m.raw_cosine !== undefined ? `cos:${m.raw_cosine}` : "";
      const zTxt = m.snorm_z !== undefined ? ` z:${m.snorm_z}` : "";
      const attrParts = [];
      if (m.pred_gender === "M" || m.pred_gender === "F") attrParts.push(m.pred_gender === "M" ? "E" : "K");
      if (m.pred_age > 0) attrParts.push(`~${m.pred_age}`);
      const attrTxt = attrParts.length ? ` · ${attrParts.join("/")}` : "";
      sub.textContent = `${m.full_name || "-"} • ${m.sample_count} foto • ${cosTxt}${zTxt}${attrTxt}`;
      const bio = document.createElement("div");
      bio.className = "face-match-bio";
      bio.textContent = m.bio || "";
      body.appendChild(title);
      body.appendChild(sub);
      if (m.bio) body.appendChild(bio);
      const hasAlts = Array.isArray(m.alt_face_accounts) && m.alt_face_accounts.length > 0;
      const hasTags = Array.isArray(m.tagged_in_posts) && m.tagged_in_posts.length > 0;
      const hasExt = Boolean(m.external_url);
      if (hasAlts || hasTags || hasExt) {
        const xs = document.createElement("div");
        xs.className = "face-cross-signals";
        if (hasAlts) {
          const al = document.createElement("div");
          al.textContent = "🪞 Benzer/Yan hesap: " + m.alt_face_accounts.map((a) => `@${a.username} (${Math.round((a.similarity || 0) * 100)}%)`).join(", ");
          xs.appendChild(al);
        }
        if (hasTags) {
          const tg = document.createElement("div");
          tg.textContent = "🏷️ Birlikte etiketli: " + m.tagged_in_posts.map((u) => `@${u}`).join(", ");
          xs.appendChild(tg);
        }
        if (hasExt) {
          const extA = document.createElement("a");
          const rawUrl = String(m.external_url).split(" | ")[0].trim();
          extA.href = rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
          extA.target = "_blank";
          extA.rel = "noopener";
          extA.textContent = `🔗 ${rawUrl}`;
          xs.appendChild(extA);
        }
        body.appendChild(xs);
      }
      item.appendChild(body);

      const badge = document.createElement("span");
      badge.className = `face-tier face-tier-${m.confidence || "low"}`;
      badge.textContent = `%${probPct}`;
      item.appendChild(badge);

      const actions = document.createElement("div");
      actions.className = "face-match-actions";
      const confirmBtn = document.createElement("button");
      confirmBtn.type = "button";
      confirmBtn.className = "btn-mini btn-confirm-face";
      confirmBtn.textContent = "✅ Doğru";
      confirmBtn.addEventListener("click", async () => {
        if (!_lastFaceQueryBlob) return;
        try {
          confirmBtn.disabled = true;
          confirmBtn.textContent = "...";
          let opts;
          if (_lastFaceQueryBlob.blob && typeof FormData !== "undefined") {
            const fd = new FormData();
            fd.append("username", m.username);
            fd.append("photo", _lastFaceQueryBlob.blob, "confirm.jpg");
            opts = { method: "POST", timeoutMs: 35000, body: fd };
          } else {
            opts = {
              method: "POST",
              timeoutMs: 35000,
              body: JSON.stringify({ username: m.username, image_b64: _lastFaceQueryBlob.previewDataUrl }),
            };
          }
          await apiFetch("/api/tg_webapp/face/confirm_match", opts);
          confirmBtn.textContent = "Kaydedildi ✓";
          showToast(`@${m.username} referans olarak eklendi!`);
          haptic("ok");
          loadFaceStats();
        } catch (err) {
          confirmBtn.disabled = false;
          confirmBtn.textContent = "✅ Doğru";
          showToast(err.message, true);
          haptic("err");
        }
      });
      const dosBtn = document.createElement("button");
      dosBtn.type = "button";
      dosBtn.className = "btn-mini";
      dosBtn.textContent = "Dosya";
      dosBtn.addEventListener("click", () => {
        switchTab("dosya");
        openDossier(m.username);
      });
      const igA = document.createElement("a");
      igA.className = "btn-mini";
      igA.href = `https://www.instagram.com/${encodeURIComponent(m.username)}/`;
      igA.target = "_blank";
      igA.rel = "noopener";
      igA.textContent = "IG";
      actions.appendChild(confirmBtn);
      actions.appendChild(dosBtn);
      actions.appendChild(igA);
      item.appendChild(actions);
      list.appendChild(item);
    });
  }

  function _updateAnglesBar() {
    const bar = $("face-angles-bar");
    const cntEl = $("face-angles-count");
    if (!bar) return;
    if (_faceAnglePayloads.length > 0) {
      bar.classList.remove("hidden");
      if (cntEl) cntEl.textContent = `${_faceAnglePayloads.length}/3 açı yüklendi`;
    } else {
      bar.classList.add("hidden");
    }
  }

  function _isLhrTunnelBase() {
    const target = String(API_BASE || (typeof window !== "undefined" && window.location && window.location.origin) || "").toLowerCase();
    return target.includes("lhr.life") || target.includes("localhost.run");
  }

  async function _uploadDataUrlInChunks(dataUrl) {
    const raw = String(dataUrl || "");
    const b64 = raw.includes(",") && raw.startsWith("data:") ? raw.split(",", 2)[1] : raw;
    const CHUNK = 6000;
    const total = Math.max(1, Math.ceil(b64.length / CHUNK));
    const uid = `u_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const tasks = [];
    for (let i = 0; i < total; i++) {
      const part = b64.slice(i * CHUNK, (i + 1) * CHUNK);
      tasks.push(() =>
        apiFetch("/api/tg_webapp/face/upload_chunk", {
          method: "POST",
          timeoutMs: 20000,
          body: JSON.stringify({ upload_id: uid, chunk_index: i, chunk_total: total, chunk_b64: part }),
        })
      );
    }
    // Send max 2 concurrent chunks so SSH reverse tunnel stays smooth without head-of-line stalls
    for (let s = 0; s < tasks.length; s += 2) {
      await Promise.all(tasks.slice(s, s + 2).map((fn) => fn()));
    }
    return uid;
  }

  async function runFaceSearchPayloads(payloads, faceIndex) {
    const statusEl = $("face-search-status");
    const arr = (payloads || []).slice(0, 3);
    if (!arr.length) return;
    if (statusEl) {
      statusEl.textContent = "🔍 Matrix ASCII tarama + çoklu model eşleştirmesi yapılıyor...";
      statusEl.classList.remove("hidden");
    }
    const fx = _getTgFaceMatrixCtrl();
    const scanSrc = (arr[0] && arr[0].previewDataUrl) || ($("face-query-preview") && $("face-query-preview").src) || "";
    if (fx && scanSrc) {
      fx.startScan(scanSrc, _faceDeepMode ? "DEEP DECRYPT · R50 + R100" : "DECRYPTING · SCRFD + R50 + R100");
    }
    try {
      let res;
      if (_isLhrTunnelBase()) {
        // localhost.run (lhr.life) drops POST bodies >~12KB; upload tiny 6KB chunks then trigger search!
        if (statusEl) statusEl.textContent = "📤 Tünel-güvenli parçalı yükleme yapılıyor...";
        const uids = [];
        for (let i = 0; i < arr.length; i++) {
          const dUrl = (arr[i] && arr[i].previewDataUrl) || "";
          if (dUrl) uids.push(await _uploadDataUrlInChunks(dUrl));
        }
        res = await apiFetch("/api/tg_webapp/face/search", {
          method: "POST",
          timeoutMs: 60000,
          body: JSON.stringify({
            upload_ids: uids,
            face_index: faceIndex || 0,
            top_k: _faceDeepMode ? 8 : 5,
            scope: _faceScope,
            gender_mode: _faceGenderMode,
            tone_mode: _faceToneMode,
            deep_mode: _faceDeepMode,
          }),
        });
      } else {
        let fetchOpts;
        if (arr[0] && arr[0].blob && typeof FormData !== "undefined") {
          const fd = new FormData();
          arr.forEach((p, idx) => fd.append("photos", p.blob, `face_${idx}.jpg`));
          fd.append("face_index", String(faceIndex || 0));
          fd.append("top_k", _faceDeepMode ? "8" : "5");
          fd.append("scope", _faceScope);
          fd.append("gender_mode", _faceGenderMode);
          fd.append("tone_mode", _faceToneMode);
          fd.append("deep_mode", _faceDeepMode ? "1" : "0");
          fetchOpts = { method: "POST", timeoutMs: 60000, body: fd };
        } else {
          fetchOpts = {
            method: "POST",
            timeoutMs: 60000,
            body: JSON.stringify({
              images_b64: arr.map((p) => (p && p.previewDataUrl) || "").filter(Boolean),
              face_index: faceIndex || 0,
              top_k: _faceDeepMode ? 8 : 5,
              scope: _faceScope,
              gender_mode: _faceGenderMode,
              tone_mode: _faceToneMode,
              deep_mode: _faceDeepMode,
            }),
          };
        }
        res = await apiFetch("/api/tg_webapp/face/search", fetchOpts);
      }
      _renderFaceMatches(res);
      if (fx) {
        const top = (res.matches || [])[0] || null;
        const matched = Boolean(res.match_found && top);
        const topPct = top ? (top.match_prob_pct !== undefined ? top.match_prob_pct : top.similarity_pct) : 0;
        fx.revealResult(
          matched && top.photo_url ? mediaUrl(top.photo_url) : "",
          matched,
          matched ? `LOCKED · @${top.username} (%${topPct})` : "NO VERIFIED MATCH"
        );
      }
      if (statusEl) {
        const msTxt = res.elapsed_ms !== undefined ? ` · ${res.elapsed_ms} ms` : "";
        const angTxt = res.angles_used > 1 ? ` · ${res.angles_used} açı birleşti` : "";
        const tag = res.match_found ? "✅ Eşleşme bulundu" : "⚠️ Kesin eşleşme yok";
        statusEl.textContent = `${tag} · ${res.faces_detected || 1} yüz${angTxt}${msTxt} · ${(res.matches || []).length} aday.`;
      }
      haptic("ok");
    } catch (err) {
      if (fx) fx.hide();
      const rawMsg = String((err && err.message) || err || "Bilinmeyen hata");
      const hint = /zaman|timeout|abort/i.test(rawMsg)
        ? " (Tünel yüklemesi zaman aşımına uğradı — fotoğrafı doğrudan sohbetten /yuz yazarak gönderebilirsin.)"
        : "";
      if (statusEl) statusEl.textContent = `⚠️ ${rawMsg}${hint}`;
      haptic("err");
      showToast(rawMsg, true);
    }
  }

  async function runFaceSearchPayload(payload, faceIndex) {
    return runFaceSearchPayloads([payload], faceIndex);
  }

  async function handleFaceFileSelected(file, isExtraAngle) {
    if (!file) return;
    try {
      const prepared = await _resizeImageFileToJpegBlob(file, 440, 0.72);
      if (isExtraAngle && _faceAnglePayloads.length > 0 && _faceAnglePayloads.length < 3) {
        _faceAnglePayloads.push(prepared);
      } else {
        _faceAnglePayloads = [prepared];
        _lastFaceQueryBlob = prepared;
        const wrap = $("face-preview-wrap");
        const prev = $("face-query-preview");
        if (prev && prepared.previewDataUrl) prev.src = prepared.previewDataUrl;
        if (wrap) wrap.classList.remove("hidden");
      }
      _updateAnglesBar();
      await runFaceSearchPayloads(_faceAnglePayloads, 0);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function handleFaceEnrollFile(file) {
    if (!file) return;
    const uIn = $("face-enroll-username");
    const statusEl = $("face-enroll-status");
    const uname = uIn ? uIn.value.trim() : "";
    if (statusEl) {
      statusEl.textContent = "⏳ Referans yüz çıkarılıp kaydediliyor...";
      statusEl.classList.remove("hidden");
    }
    try {
      const prepared = await _resizeImageFileToJpegBlob(file, 480, 0.78);
      let fetchOpts;
      if (prepared && prepared.blob && typeof FormData !== "undefined") {
        const fd = new FormData();
        fd.append("username", uname);
        fd.append("photo", prepared.blob, "ref.jpg");
        fetchOpts = { method: "POST", timeoutMs: 35000, body: fd };
      } else {
        fetchOpts = {
          method: "POST",
          timeoutMs: 35000,
          body: JSON.stringify({ username: uname, image_b64: prepared.previewDataUrl }),
        };
      }
      const res = await apiFetch("/api/tg_webapp/face/enroll", fetchOpts);
      if (statusEl) {
        statusEl.textContent = `✅ @${res.username} referans yüzü kaydedildi (${res.detector}, skor: ${res.det_score}). Artık kamerayla test edebilirsin!`;
      }
      haptic("ok");
      loadFaceStats();
    } catch (err) {
      if (statusEl) statusEl.textContent = `⚠️ ${err.message}`;
      haptic("err");
      showToast(err.message, true);
    }
  }

  function openTools() {
    const bd = $("tools-sheet-backdrop");
    if (bd) bd.classList.remove("hidden");
    haptic("tap");
  }

  function closeTools() {
    const bd = $("tools-sheet-backdrop");
    if (bd) bd.classList.add("hidden");
  }

  function resolveStartTab(raw) {
    const p = String(raw || "").trim().toLowerCase();
    if (!p) return "";
    const clean = p.split(/[?&=]/)[0];
    if (TAB_ALIASES[clean]) return TAB_ALIASES[clean];
    const head = clean.split(/[_:-]/)[0];
    return TAB_ALIASES[head] || "";
  }

  function getStartParam() {
    let raw = "";
    if (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) {
      raw = String(tg.initDataUnsafe.start_param);
    }
    if (!raw) {
      try {
        const params = new URLSearchParams(window.location.search);
        raw = params.get("tgWebAppStartParam") || params.get("startapp") || "";
      } catch (_) {
        raw = "";
      }
    }
    return raw;
  }

  /* ------------------------------------------------------------------ */
  /* Event Binding                                                       */
  /* ------------------------------------------------------------------ */

  function bindEvents() {
    document.querySelectorAll(".bottom-nav .nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    const refreshBtn = $("btn-global-refresh");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => {
        haptic("tap");
        refreshCurrentTab();
      });
    }

    const chip = $("top-level-chip");
    if (chip) chip.addEventListener("click", () => switchTab("oyun"));

    const levelCard = $("kokpit-level-card");
    if (levelCard) {
      levelCard.addEventListener("click", () => switchTab("oyun"));
      levelCard.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          switchTab("oyun");
        }
      });
    }

    const openToolsBtn = $("btn-open-tools");
    if (openToolsBtn) openToolsBtn.addEventListener("click", openTools);
    const openFaceBtn = $("btn-open-face");
    if (openFaceBtn) openFaceBtn.addEventListener("click", () => switchTab("yuz"));
    document.querySelectorAll(".face-file-btn").forEach((lbl) => {
      lbl.addEventListener("click", () => {
        state.filePickerUntil = Date.now() + 60000;
      });
    });
    ["face-input-rear", "face-input-front", "face-input-gallery"].forEach((id) => {
      const inp = $(id);
      if (inp) {
        inp.addEventListener("click", () => {
          state.filePickerUntil = Date.now() + 60000;
        });
        inp.addEventListener("change", () => {
          state.filePickerUntil = 0;
          const f = inp.files && inp.files[0];
          inp.value = "";
          if (f) handleFaceFileSelected(f);
        });
      }
    });
    const pasteBtn = $("btn-face-paste");
    if (pasteBtn) {
      pasteBtn.addEventListener("click", async () => {
        try {
          if (navigator.clipboard && typeof navigator.clipboard.read === "function") {
            const items = await navigator.clipboard.read();
            for (const item of items) {
              const imgType = (item.types || []).find((t) => t.startsWith("image/"));
              if (imgType) {
                const blob = await item.getType(imgType);
                if (blob) {
                  await handleFaceFileSelected(blob);
                  return;
                }
              }
            }
            showToast("Panoda fotoğraf bulunamadı. Önce Fotoğraflar'da Kopyala yap.", true);
            return;
          }
        } catch (_) {
          /* Safari/WebView permission fallback */
        }
        showToast("Fotoğrafı kopyalayıp ekrana yapıştır veya Sohbetten /yuz kullan.");
      });
    }
    const viaChatBtn = $("btn-face-via-chat");
    if (viaChatBtn) {
      viaChatBtn.addEventListener("click", () => {
        showToast("Sohbette 📎 ataçtan fotoğraf seçip açıklamaya /yuz yaz!");
        if (tg && typeof tg.close === "function") {
          setTimeout(() => {
            try {
              tg.close();
            } catch (_) {
              /* noop */
            }
          }, 900);
        }
      });
    }
    window.addEventListener("paste", (ev) => {
      if (state.activeTab !== "yuz") return;
      const items = (ev.clipboardData && ev.clipboardData.items) || [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it && it.type && it.type.startsWith("image/")) {
          const blob = it.getAsFile();
          if (blob) {
            ev.preventDefault();
            handleFaceFileSelected(blob);
            return;
          }
        }
      }
    });
    const extraAngleInp = $("face-input-extra-angle");
    if (extraAngleInp) {
      extraAngleInp.addEventListener("click", () => {
        state.filePickerUntil = Date.now() + 60000;
      });
      extraAngleInp.addEventListener("change", () => {
        state.filePickerUntil = 0;
        const f = extraAngleInp.files && extraAngleInp.files[0];
        extraAngleInp.value = "";
        if (f) handleFaceFileSelected(f, true);
      });
    }
    const clearAnglesBtn = $("btn-face-clear-angles");
    if (clearAnglesBtn) {
      clearAnglesBtn.addEventListener("click", () => {
        const fx = _getTgFaceMatrixCtrl();
        if (fx) fx.hide();
        _faceAnglePayloads = [];
        _lastFaceQueryBlob = null;
        _updateAnglesBar();
        const wrap = $("face-preview-wrap");
        if (wrap) wrap.classList.add("hidden");
        const ac = $("face-analysis-card");
        if (ac) ac.classList.add("hidden");
        const rc = $("face-results-card");
        if (rc) rc.classList.add("hidden");
        const stEl = $("face-search-status");
        if (stEl) stEl.classList.add("hidden");
      });
    }
    document.querySelectorAll("[data-face-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _faceScope = btn.getAttribute("data-face-scope") || "all";
        document.querySelectorAll("[data-face-scope]").forEach((b) => b.classList.toggle("active", b === btn));
        if (_faceAnglePayloads.length) runFaceSearchPayloads(_faceAnglePayloads, 0);
      });
    });
    document.querySelectorAll("[data-face-gender]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _faceGenderMode = btn.getAttribute("data-face-gender") || "auto_strict";
        document.querySelectorAll("[data-face-gender]").forEach((b) => b.classList.toggle("active", b === btn));
        if (_faceAnglePayloads.length) runFaceSearchPayloads(_faceAnglePayloads, 0);
      });
    });
    document.querySelectorAll("[data-face-tone]").forEach((btn) => {
      btn.addEventListener("click", () => {
        _faceToneMode = btn.getAttribute("data-face-tone") || "soft";
        document.querySelectorAll("[data-face-tone]").forEach((b) => b.classList.toggle("active", b === btn));
        if (_faceAnglePayloads.length) runFaceSearchPayloads(_faceAnglePayloads, 0);
      });
    });
    const deepModeBtn = $("btn-face-deep-mode");
    if (deepModeBtn) {
      deepModeBtn.addEventListener("click", () => {
        _faceDeepMode = !_faceDeepMode;
        deepModeBtn.classList.toggle("active", _faceDeepMode);
        deepModeBtn.setAttribute("data-face-deep", _faceDeepMode ? "1" : "0");
        if (_faceAnglePayloads.length) runFaceSearchPayloads(_faceAnglePayloads, 0);
      });
    }
    const enrollInp = $("face-enroll-input");
    if (enrollInp) {
      enrollInp.addEventListener("click", () => {
        state.filePickerUntil = Date.now() + 60000;
      });
      enrollInp.addEventListener("change", () => {
        state.filePickerUntil = 0;
        const f = enrollInp.files && enrollInp.files[0];
        enrollInp.value = "";
        if (f) handleFaceEnrollFile(f);
      });
    }
    const reindexBtn = $("btn-face-reindex");
    if (reindexBtn) {
      reindexBtn.addEventListener("click", async () => {
        try {
          const res = await apiFetch("/api/tg_webapp/face/reindex", { method: "POST" });
          showToast(res.message || "İndeksleme başlatıldı.");
          setTimeout(loadFaceStats, 2500);
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
    const closeToolsBtn = $("btn-close-tools");
    if (closeToolsBtn) closeToolsBtn.addEventListener("click", closeTools);
    const sheetBackdrop = $("tools-sheet-backdrop");
    if (sheetBackdrop) {
      sheetBackdrop.addEventListener("click", (e) => {
        if (e.target === sheetBackdrop) closeTools();
      });
    }
    document.querySelectorAll("[data-open-arcade]").forEach((btn) => {
      btn.addEventListener("click", () => openArcade());
    });
    document.querySelectorAll("[data-open-view]").forEach((item) => {
      item.addEventListener("click", () => {
        const view = item.dataset.openView || "kokpit";
        const scrollId = item.dataset.scroll || "";
        closeTools();
        switchTab(view);
        if (scrollId) {
          setTimeout(() => {
            const target = $(scrollId);
            if (target && target.scrollIntoView) {
              target.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }, 260);
        }
      });
    });
    document.querySelectorAll("[data-back]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab("kokpit"));
    });

    const liveRefresh = $("btn-refresh-live-shot");
    if (liveRefresh) liveRefresh.addEventListener("click", () => loadLiveShot(false));
    const liveAuto = $("btn-toggle-live-auto");
    if (liveAuto) {
      liveAuto.addEventListener("click", () => {
        if (state.liveAutoTimer) {
          clearInterval(state.liveAutoTimer);
          state.liveAutoTimer = null;
          liveAuto.textContent = "▶ Oto Akış";
        } else {
          loadLiveShot(true);
          state.liveAutoTimer = setInterval(() => loadLiveShot(true), 2500);
          liveAuto.textContent = "⏹ Durdur";
        }
      });
    }

    document.querySelectorAll("[data-ctrl]").forEach((btn) => {
      btn.addEventListener("click", () => sendControl(btn.dataset.ctrl));
    });

    document.querySelectorAll("#swipe-pool-filters .chip").forEach((chipBtn) => {
      chipBtn.addEventListener("click", () => {
        document.querySelectorAll("#swipe-pool-filters .chip").forEach((c) => c.classList.remove("active"));
        chipBtn.classList.add("active");
        state.swipePool = chipBtn.dataset.pool || "ALL";
        state.swipeOffset = 0;
        state.combo = 0;
        state.currentCard = null;
        clearTimeout(state.comboTimer);
        updateComboPill();
        loadNextSwipeCard();
      });
    });

    document.querySelectorAll("[data-decide]").forEach((btn) => {
      btn.addEventListener("click", () => decideSwipe(btn.dataset.decide));
    });
    const swipeReload = $("btn-swipe-reload");
    if (swipeReload) {
      swipeReload.addEventListener("click", () => {
        state.swipeOffset = 0;
        state.currentCard = null;
        loadNextSwipeCard();
      });
    }
    const swipeCard = $("swipe-card");
    if (swipeCard) bindSwipePointer(swipeCard);
    const swipeUndo = $("btn-swipe-undo");
    if (swipeUndo) swipeUndo.addEventListener("click", undoLastSwipe);
    const swipeBody = $("swipe-body-toggle");
    if (swipeBody) {
      swipeBody.addEventListener("click", (e) => {
        if (state.suppressNextClick) {
          state.suppressNextClick = false;
          return;
        }
        if (e.target && e.target.closest && e.target.closest("a")) return;
        swipeBody.classList.toggle("expanded");
      });
    }

    const searchBtn = $("btn-dosya-search");
    if (searchBtn) searchBtn.addEventListener("click", () => runSearch(true));
    const searchInput = $("dosya-search-input");
    if (searchInput) {
      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") runSearch(true);
      });
    }
    const dossierClose = $("btn-dossier-close");
    if (dossierClose) {
      dossierClose.addEventListener("click", () => {
        const card = $("dosya-detail-card");
        if (card) card.classList.add("hidden");
      });
    }
    document.querySelectorAll("[data-dossier-decide]").forEach((btn) => {
      btn.addEventListener("click", () => decideDossier(btn.dataset.dossierDecide, btn));
    });

    const radarRefresh = $("btn-radar-refresh");
    if (radarRefresh) radarRefresh.addEventListener("click", loadRadar);
    document.querySelectorAll("[data-stale-batch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cnt = parseInt(btn.dataset.staleBatch || "10", 10);
        withdrawStaleBatch(cnt);
      });
    });

    const mlRefresh = $("btn-ml-refresh");
    if (mlRefresh) mlRefresh.addEventListener("click", loadMlGraph);
    const logsRefresh = $("btn-logs-refresh");
    if (logsRefresh) logsRefresh.addEventListener("click", loadSettingsAndLogs);

    const saveBtn = $("btn-save-settings");
    if (saveBtn) saveBtn.addEventListener("click", saveSettings);

    const tunnelStart = $("btn-tunnel-start");
    if (tunnelStart) tunnelStart.addEventListener("click", () => tunnelAction({ action: "start", auto_install: true }, "Tünel başlatıldı."));
    const tunnelInstall = $("btn-tunnel-install");
    if (tunnelInstall) tunnelInstall.addEventListener("click", () => tunnelAction({ action: "install" }, "cloudflared kuruldu."));
    const tunnelStop = $("btn-tunnel-stop");
    if (tunnelStop) tunnelStop.addEventListener("click", () => tunnelAction({ action: "stop" }, "Tünel durduruldu."));
    const tgModeSel = $("tg-ui-mode-select");
    if (tgModeSel) {
      tgModeSel.addEventListener("change", () => {
        tunnelAction({ action: "set_mode", mode: tgModeSel.value }, `Telegram modu: ${tgModeSel.value}`);
      });
    }
    const tunnelSave = $("btn-tunnel-save-url");
    if (tunnelSave) {
      tunnelSave.addEventListener("click", () => {
        const urlEl = $("tunnel-custom-url");
        const url = (urlEl && urlEl.value ? urlEl.value : "").trim();
        tunnelAction({ action: "set_url", url }, "Tünel URL kaydedildi.");
      });
    }

    const quizSlider = $("quiz-slider");
    if (quizSlider) {
      quizSlider.addEventListener("input", () => {
        setText("quiz-guess-val", Number(quizSlider.value).toFixed(1));
      });
    }
    const quizSubmit = $("btn-quiz-submit");
    if (quizSubmit) quizSubmit.addEventListener("click", submitQuizGuess);
    const quizNext = $("btn-quiz-next");
    if (quizNext) {
      quizNext.addEventListener("click", () => {
        state.quizCard = null;
        state.quizAnswered = false;
        loadQuizCard();
      });
    }

    window.addEventListener("resize", () => {
      if (trendsChart) {
        try {
          trendsChart.resize();
        } catch (_) {
          /* noop */
        }
      }
    });

    if (tg && typeof tg.onEvent === "function") {
      try {
        tg.onEvent("themeChanged", () => {
          if (state.activeTab === "kokpit") loadTrends();
        });
      } catch (_) {
        /* noop */
      }
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible" || !state.bootstrapped) return;
      // Avoid dismissing iOS WKWebView PHPicker when returning from Face ID auth
      if (state.filePickerUntil && Date.now() < state.filePickerUntil) return;
      recordDailyVisit();
      refreshCurrentTab();
    });
  }

  async function initApp() {
    if (IS_STATIC_PAGE && !API_BASE) {
      showApiSetupOverlay();
      return;
    }
    bindEvents();
    const startTab = resolveStartTab(getStartParam());
    syncTelegramVerticalSwipes(startTab || "kokpit");
    await Promise.allSettled([loadBootstrap(), loadTrends(), loadGameState()]);
    await recordDailyVisit();
    state.bootstrapped = true;
    if (startTab && startTab !== "kokpit" && TABS.indexOf(startTab) !== -1) {
      switchTab(startTab);
    }
  }

  function openArcade() {
    haptic("tap");
    closeTools();
    requestTelegramFullscreen();
    try {
      window.sessionStorage.setItem("emergency_return_url", window.location.href);
    } catch (_) {
      /* noop */
    }
    var target = new URL("static/arcade/index.html", window.location.href).href + "?v=" + encodeURIComponent(TG_WEBAPP_UI_VER);
    window.location.assign(target);
  }

  function initPanicMode() {
    function openGame() {
      try {
        window.sessionStorage.setItem("emergency_return_url", window.location.href);
      } catch (_) {
        /* noop */
      }
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          var res = document.documentElement.requestFullscreen();
          if (res && typeof res.catch === "function") res.catch(function () {});
        }
      } catch (_) {
        /* noop */
      }
      var target = new URL("static/arcade/index.html", window.location.href).href + "?v=" + encodeURIComponent(TG_WEBAPP_UI_VER);
      window.location.replace(target);
    }
    if (!window._tgPanicKeyBound) {
      window._tgPanicKeyBound = true;
      document.addEventListener(
        "keydown",
        function (e) {
          if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey || e.repeat) return;
          var key = String(e.key || "").toLowerCase();
          if (e.code === "KeyH" || key === "h") {
            e.preventDefault();
            openGame();
          }
        },
        true
      );
    }
  }

  function bootApp() {
    bindTelegramSafeArea();
    bindTelegramFullscreenGesture();
    initPanicMode();
    initApp();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootApp);
  } else {
    bootApp();
  }
})();