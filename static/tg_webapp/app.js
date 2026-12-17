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

  const TABS = ["kokpit", "deste", "dosya", "radar", "oyun", "ml", "ayar"];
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
    golden: "flying-right",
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
    deciding: false,
    combo: 0,
    comboTimer: null,
    undoStack: [],
    dragDx: 0,
    dragDy: 0,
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
    const headers = Object.assign({}, options.headers || {});
    if (tg && tg.initData) {
      headers["X-Telegram-Init-Data"] = tg.initData;
    }
    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    options.headers = headers;
    let resp;
    try {
      resp = await fetch(apiUrl(path), options);
    } catch (_) {
      throw new Error("Bağlantı hatası. İnternetini kontrol et.");
    }
    let data = {};
    try {
      data = await resp.json();
    } catch (_) {
      data = {};
    }
    if (!resp.ok || data.ok === false) {
      if (resp.status === 401) {
        throw new Error(data.error || "Bu uygulama Telegram içinden açılmalı.");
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
      const data = await apiFetch("/api/tg_webapp/bootstrap");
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
      showToast(err.message, true);
    }
  }

  async function loadLiveShot(silent) {
    const img = $("live-shot-img");
    const empty = $("live-shot-empty");
    if (!img || !empty) return;
    try {
      const headers = tg && tg.initData ? { "X-Telegram-Init-Data": tg.initData } : {};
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
  /* Deste (Swipe Game)                                                  */
  /* ------------------------------------------------------------------ */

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

  function _resetSwipeStamps() {
    const likeSt = $("swipe-stamp-like");
    const nopeSt = $("swipe-stamp-nope");
    const superSt = $("swipe-stamp-super");
    if (likeSt) { likeSt.style.opacity = "0"; likeSt.style.transform = "rotate(-16deg) scale(0.85)"; }
    if (nopeSt) { nopeSt.style.opacity = "0"; nopeSt.style.transform = "rotate(16deg) scale(0.85)"; }
    if (superSt) { superSt.style.opacity = "0"; superSt.style.transform = "scale(0.85)"; }
    const ghost = $("swipe-ghost-next");
    if (ghost) ghost.style.transform = "";
  }

  function _updateSwipeStamps(dx, dy) {
    const likeSt = $("swipe-stamp-like");
    const nopeSt = $("swipe-stamp-nope");
    const superSt = $("swipe-stamp-super");
    const likeRatio = dx > 12 ? Math.min(1, dx / 95) : 0;
    const nopeRatio = dx < -12 ? Math.min(1, -dx / 95) : 0;
    const superRatio = (dy < -18 && Math.abs(dx) < 80) ? Math.min(1, -dy / 105) : 0;
    if (likeSt) {
      likeSt.style.opacity = String(likeRatio);
      likeSt.style.transform = `rotate(-16deg) scale(${0.85 + likeRatio * 0.25})`;
    }
    if (nopeSt) {
      nopeSt.style.opacity = String(nopeRatio);
      nopeSt.style.transform = `rotate(16deg) scale(${0.85 + nopeRatio * 0.25})`;
    }
    if (superSt) {
      superSt.style.opacity = String(superRatio);
      superSt.style.transform = `scale(${0.85 + superRatio * 0.25})`;
    }
    const ghost = $("swipe-ghost-next");
    if (ghost) {
      const ratio = Math.max(likeRatio, nopeRatio, superRatio);
      const sc = 0.96 + ratio * 0.035;
      const ty = 10 - ratio * 8;
      ghost.style.transform = `translateY(${ty.toFixed(1)}px) scale(${sc.toFixed(3)})`;
    }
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
      await loadNextSwipeCard();
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
    }
  }

  async function loadNextSwipeCard() {
    const cardEl = $("swipe-card");
    const emptyEl = $("swipe-empty");
    if (!cardEl || !emptyEl) return;
    cardEl.classList.remove("flying-left", "flying-right", "flying-up", "dragging", "card-enter");
    cardEl.style.transform = "";
    cardEl.style.opacity = "";
    _resetSwipeStamps();
    const bodyToggle = $("swipe-body-toggle");
    if (bodyToggle) bodyToggle.classList.remove("expanded");
    try {
      const res = await apiFetch(
        `/api/tg_webapp/triage/next?pool=${encodeURIComponent(state.swipePool)}&offset=${state.swipeOffset}`
      );
      _updatePoolCounts(res.remaining_counts);
      const nextImg = $("swipe-next-photo");
      if (nextImg) {
        if (res.next_card && res.next_card.photo_url) {
          nextImg.src = mediaUrl(res.next_card.photo_url);
          nextImg.classList.remove("hidden");
        } else {
          nextImg.classList.add("hidden");
        }
      }
      const c = res.card;
      state.currentCard = c || null;
      if (!c) {
        cardEl.classList.add("hidden");
        emptyEl.classList.remove("hidden");
        return;
      }
      emptyEl.classList.add("hidden");
      cardEl.classList.remove("hidden");

      const img = $("swipe-photo");
      const ph = $("swipe-photo-placeholder");
      if (img && ph) {
        if (c.photo_url) {
          img.src = mediaUrl(c.photo_url);
          img.classList.remove("hidden");
          ph.classList.add("hidden");
        } else {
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

      cardEl.classList.remove("card-enter");
      void cardEl.offsetWidth;
      cardEl.classList.add("card-enter");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function decideSwipe(decision) {
    if (state.deciding || !state.currentCard || !state.currentCard.username) return;
    const card = state.currentCard;
    const uname = card.username;
    const cardEl = $("swipe-card");
    state.deciding = true;
    state.currentCard = null;
    haptic("tap");

    const rect = cardEl ? cardEl.getBoundingClientRect() : null;
    const fx = rect ? rect.left + rect.width / 2 : undefined;
    const fy = rect ? rect.top + rect.height / 2 : undefined;

    if (cardEl) {
      cardEl.classList.remove("dragging", "flying-left", "flying-right", "flying-up");
      cardEl.style.transform = "";
      const fly = DECISION_FLY[decision] || "flying-up";
      if (fly === "flying-up") {
        cardEl.style.transform = `translateY(${Math.min(0, state.dragDy || 0)}px)`;
      }
      void cardEl.offsetWidth;
      cardEl.classList.add(fly);
    }

    try {
      const decRes = await apiFetch("/api/tg_webapp/triage/decide", {
        method: "POST",
        body: JSON.stringify({ username: uname, decision }),
      });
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
      await new Promise((resolve) => setTimeout(resolve, 190));
      await loadNextSwipeCard();
    } catch (err) {
      haptic("err");
      showToast(err.message, true);
      if (cardEl) {
        cardEl.classList.remove("flying-left", "flying-right", "flying-up", "dragging");
        cardEl.style.transform = "";
      }
      _resetSwipeStamps();
      state.currentCard = card;
      updateComboPill();
    } finally {
      state.deciding = false;
    }
  }

  function bindSwipePointer(cardEl) {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let dx = 0;
    let dy = 0;
    let dragging = false;

    cardEl.addEventListener("pointerdown", (e) => {
      if (state.deciding || !state.currentCard) return;
      if (e.target && e.target.closest && e.target.closest("a, button")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      dx = 0;
      dy = 0;
      dragging = true;
      state.dragDx = 0;
      state.dragDy = 0;
      cardEl.classList.add("dragging");
      try {
        cardEl.setPointerCapture(pointerId);
      } catch (_) {
        /* noop */
      }
    });

    cardEl.addEventListener("pointermove", (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      dx = e.clientX - startX;
      dy = e.clientY - startY;
      state.dragDx = dx;
      state.dragDy = dy;
      const rot = Math.max(-16, Math.min(16, dx / 12));
      cardEl.style.transform = `translate(${dx}px, ${dy * 0.35}px) rotate(${rot}deg)`;
      _updateSwipeStamps(dx, dy);
    });

    const finish = (e) => {
      if (!dragging) return;
      if (e && e.pointerId !== undefined && e.pointerId !== pointerId) return;
      dragging = false;
      try {
        if (pointerId !== null) cardEl.releasePointerCapture(pointerId);
      } catch (_) {
        /* noop */
      }
      pointerId = null;
      cardEl.classList.remove("dragging");
      cardEl.style.transform = "";
      _resetSwipeStamps();
      const finalDx = dx;
      const finalDy = dy;
      dx = 0;
      dy = 0;
      state.dragDx = 0;
      state.dragDy = 0;
      if (finalDx > 82) decideSwipe("approve");
      else if (finalDx < -82) decideSwipe("reject");
      else if (finalDy < -100 && Math.abs(finalDx) < 82) decideSwipe("golden");
    };

    cardEl.addEventListener("pointerup", finish);
    cardEl.addEventListener("pointercancel", finish);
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
          pImg.src = mediaUrl(res.photo_url);
          pImg.classList.remove("hidden");
        } else {
          pImg.classList.add("hidden");
        }
      }
      if (sImg) {
        if (res.story_url) {
          sImg.src = mediaUrl(res.story_url);
          sImg.classList.remove("hidden");
        } else {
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
          img.src = mediaUrl(card.photo_url);
          img.classList.remove("hidden");
        } else {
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
    const closeToolsBtn = $("btn-close-tools");
    if (closeToolsBtn) closeToolsBtn.addEventListener("click", closeTools);
    const sheetBackdrop = $("tools-sheet-backdrop");
    if (sheetBackdrop) {
      sheetBackdrop.addEventListener("click", (e) => {
        if (e.target === sheetBackdrop) closeTools();
      });
    }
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
    await Promise.allSettled([loadBootstrap(), loadTrends(), loadGameState()]);
    await recordDailyVisit();
    state.bootstrapped = true;
    if (startTab && startTab !== "kokpit" && TABS.indexOf(startTab) !== -1) {
      switchTab(startTab);
    }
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
      var target = new URL("static/arcade/index.html", window.location.href).href;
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
    initPanicMode();
    initApp();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootApp);
  } else {
    bootApp();
  }
})();
