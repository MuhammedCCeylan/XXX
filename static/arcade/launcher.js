/**
 * Arcade launcher: manifest tabanlı oyun kartları, arama/filtre, lazy iframe oynatıcı.
 * Esc: oyundan menüye döner. Çift Esc: arcade'den çıkıp kaydedilen panele döner.
 * Masaüstü (pywebview) kabuğunda native tam ekran/başlık/tepsi köprüsü kullanılır.
 */
(function () {
  "use strict";

  window.__arcadeLauncherActive = true;

  var RETURN_KEY = "emergency_return_url";
  var ESC_WINDOW_MS = 650;
  var LOADER_HINT_MS = 9000;
  var TOAST_MS = 2400;
  var HINT_VISIBLE_MS = 4200;
  var PACK_API = "../../api/arcade/packs";
  var PACK_POLL_MS = 650;
  var ARCADE_ASSET_VER = "20261223b";

  var state = {
    games: [],
    allGames: [],
    packsVisible: false,
    filter: "all",
    query: "",
    activeGame: null,
    iframe: null,
    lastEscAt: 0,
    lastDirectEscAt: 0,
    suppressFsEscape: false,
    immersive: false,
    exiting: false,
    toastTimer: 0,
    loaderTimer: 0,
    hintTimer: 0,
    pendingNative: null,
    packsAvailable: false,
    packStatuses: {},
    packPollTimer: 0,
    packPollBusy: false,
    csrfToken: ""
  };

  var els = {
    grid: document.getElementById("grid"),
    empty: document.getElementById("empty"),
    filters: document.getElementById("filters"),
    stats: document.getElementById("stats"),
    search: document.getElementById("search"),
    player: document.getElementById("player"),
    stage: document.getElementById("stage"),
    loader: document.getElementById("loader"),
    loaderTitle: document.getElementById("loader-title"),
    loaderSub: document.getElementById("loader-sub"),
    playerHint: document.getElementById("player-hint"),
    playerBack: document.getElementById("player-back"),
    playerExit: document.getElementById("player-exit"),
    gamepadToggle: document.getElementById("player-gamepad-toggle"),
    fullscreenBtn: document.getElementById("player-fullscreen"),
    playerFsExit: document.getElementById("player-fs-exit"),
    exitArcadeBtn: document.getElementById("exit-arcade"),
    toast: document.getElementById("toast")
  };

  /* ------------------------------------------------------------ native köprü */

  function getNativeApi() {
    try {
      var api = window.pywebview && window.pywebview.api;
      if (api && typeof api.set_game_mode === "function") return api;
    } catch (_) {
      /* noop */
    }
    return null;
  }

  function setNativeMode(enabled, title) {
    var api = getNativeApi();
    if (!api) {
      state.pendingNative = { enabled: Boolean(enabled), title: title || null };
      return null;
    }
    state.pendingNative = null;
    try {
      var res = api.set_game_mode(Boolean(enabled), String(title || (enabled ? "Arcade" : "OSINT Studio")));
      if (res && typeof res.catch === "function") res.catch(function () {});
      return res;
    } catch (_) {
      return null;
    }
  }

  function onPywebviewReady() {
    var pending = state.pendingNative || { enabled: true, title: "Arcade" };
    if (pending.enabled) {
      setNativeMode(true, state.activeGame ? state.activeGame.title : pending.title || "Arcade");
    } else {
      setNativeMode(false, pending.title || "OSINT Studio");
    }
    if (!state.packsVisible && state.allGames.length && getNativeApi()) {
      applyManifestGames(state.allGames);
      renderStats();
      renderFilters();
      render();
      loadPacks();
    }
  }

  /* --------------------------------------------------------------- yardımcı */

  function formatSize(bytes) {
    var n = Number(bytes) || 0;
    if (n >= 1048576) return (n / 1048576).toFixed(n >= 10 * 1048576 ? 0 : 1).replace(".", ",") + " MB";
    if (n >= 1024) return Math.round(n / 1024) + " KB";
    return n + " B";
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    if (state.toastTimer) window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(function () {
      els.toast.classList.remove("is-visible");
    }, TOAST_MS);
  }

  function isFullscreenActive() {
    return Boolean(state.immersive) || Boolean(document.fullscreenElement);
  }

  function requestFullscreenSafe() {
    if (getNativeApi()) return;
    // CSS tabanlı immersive mod her ortamda çalışır; native Fullscreen API
    // WebView/iOS tarafından reddedilse bile üst barlar gizlenip oyun alanı büyür.
    state.immersive = true;
    syncFullscreenUi();
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        var res = document.documentElement.requestFullscreen();
        if (res && typeof res.catch === "function") res.catch(function () {});
      }
    } catch (_) {
      /* noop */
    }
  }

  function exitFullscreenSafe() {
    state.immersive = false;
    syncFullscreenUi();
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        var res = document.exitFullscreen();
        if (res && typeof res.catch === "function") res.catch(function () {});
      }
    } catch (_) {
      /* noop */
    }
  }

  function toggleFullscreenSafe() {
    if (getNativeApi()) return;
    if (isFullscreenActive()) exitFullscreenSafe();
    else requestFullscreenSafe();
  }

  function syncFrameFullscreenClass() {
    var active = isFullscreenActive();
    try {
      document.documentElement.classList.toggle("arcade-fullscreen", active);
    } catch (_) {
      /* noop */
    }
    if (!state.iframe) return;
    try {
      var frameDoc = state.iframe.contentDocument;
      if (frameDoc && frameDoc.documentElement) {
        frameDoc.documentElement.classList.toggle("arcade-parent-fullscreen", active);
      }
    } catch (_) {
      /* noop */
    }
  }

  function syncFullscreenUi() {
    syncFrameFullscreenClass();
    if (!els.fullscreenBtn) return;
    var active = isFullscreenActive();
    els.fullscreenBtn.setAttribute("aria-pressed", active ? "true" : "false");
    els.fullscreenBtn.title = active ? "Tam ekrandan çık" : "Tam ekran";
    els.fullscreenBtn.innerHTML =
      (active ? "⤢" : "⛶") + '<span class="hud-label"> ' + (active ? "Küçült" : "Tam ekran") + "</span>";
  }

  function safeReturnUrl() {
    var fallback = new URL("../../", window.location.href).href;
    var saved = null;
    try {
      saved = window.sessionStorage.getItem(RETURN_KEY);
    } catch (_) {
      saved = null;
    }
    if (!saved) return fallback;
    try {
      var url = new URL(saved, window.location.href);
      if (url.origin !== window.location.origin) return fallback;
      if (url.href === window.location.href) return fallback;
      try {
        window.sessionStorage.removeItem(RETURN_KEY);
      } catch (_) {
        /* noop */
      }
      return url.href;
    } catch (_) {
      return fallback;
    }
  }

  /* ---------------------------------------------------------- manifest & UI */

  function isNativeDesktop() {
    return Boolean(getNativeApi());
  }

  function applyManifestGames(list) {
    var native = isNativeDesktop();
    var visible = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].packId && !native) continue;
      visible.push(list[i]);
    }
    state.allGames = list;
    state.games = visible;
    state.packsVisible = native;
  }

  function loadGames() {
    els.grid.replaceChildren();
    fetch("games.json", { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) throw new Error("games.json HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        var list = Array.isArray(data) ? data : data && Array.isArray(data.games) ? data.games : [];
        if (!list.length) throw new Error("Oyun manifesti boş");
        applyManifestGames(list);
        renderStats();
        renderFilters();
        render();
        if (isNativeDesktop()) loadPacks();
      })
      .catch(function (err) {
        var box = el("div", "load-error");
        box.appendChild(el("strong", "", "Oyun kütüphanesi yüklenemedi"));
        box.appendChild(el("p", "", String((err && err.message) || err)));
        var retry = el("button", "retry-btn", "Tekrar Dene");
        retry.type = "button";
        retry.addEventListener("click", loadGames);
        box.appendChild(retry);
        els.grid.replaceChildren(box);
      });
  }

  function renderStats() {
    var totalSize = 0;
    var bigCount = 0;
    for (var i = 0; i < state.games.length; i++) {
      totalSize += Number(state.games[i].size) || 0;
      if (state.games[i].big) bigCount += 1;
    }
    var items = [
      [String(state.games.length), "oyun"],
      [String(bigCount), "büyük oyun"],
      [formatSize(totalSize), "toplam boyut"]
    ];
    var frag = document.createDocumentFragment();
    for (var j = 0; j < items.length; j++) {
      var stat = el("div", "stat");
      stat.appendChild(el("strong", "", items[j][0]));
      stat.appendChild(el("span", "", items[j][1]));
      frag.appendChild(stat);
    }
    els.stats.replaceChildren(frag);
  }

  function categoryCounts() {
    var counts = {};
    for (var i = 0; i < state.games.length; i++) {
      var cat = state.games[i].category || "Diğer";
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }

  function renderFilters() {
    var counts = categoryCounts();
    var cats = Object.keys(counts);
    var defs = [{ id: "all", label: "Tümü", count: state.games.length }];
    var bigCount = 0;
    for (var i = 0; i < state.games.length; i++) if (state.games[i].big) bigCount += 1;
    defs.push({ id: "__big", label: "Büyük oyunlar", count: bigCount });
    for (var j = 0; j < cats.length; j++) {
      defs.push({ id: cats[j], label: cats[j], count: counts[cats[j]] });
    }
    var frag = document.createDocumentFragment();
    for (var k = 0; k < defs.length; k++) {
      var def = defs[k];
      var btn = el("button", "filter-btn" + (state.filter === def.id ? " is-active" : ""));
      btn.type = "button";
      btn.dataset.filter = def.id;
      btn.setAttribute("aria-pressed", state.filter === def.id ? "true" : "false");
      btn.appendChild(el("span", "", def.label));
      btn.appendChild(el("span", "count", String(def.count)));
      frag.appendChild(btn);
    }
    els.filters.replaceChildren(frag);
  }

  function filteredGames() {
    var tokens = state.query ? state.query.split(/\s+/).filter(Boolean) : [];
    var out = [];
    for (var i = 0; i < state.games.length; i++) {
      var game = state.games[i];
      if (state.filter === "__big" && !game.big) continue;
      if (state.filter !== "all" && state.filter !== "__big" && game.category !== state.filter) continue;
      if (tokens.length) {
        var hay = [
          game.title,
          game.category,
          game.tagline,
          game.description,
          game.controls,
          game.source,
          game.license,
          Array.isArray(game.tags) ? game.tags.join(" ") : ""
        ]
          .join(" ")
          .toLowerCase();
        var ok = true;
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) === -1) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
      }
      out.push(game);
    }
    return out;
  }

  function buildCard(game) {
    var card = el(
      "article",
      "game-card" + (game.big ? " is-big" : "") + (game.packId ? " is-pack" : "")
    );
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.dataset.gameId = game.id;
    if (game.packId) card.dataset.packId = game.packId;
    card.setAttribute(
      "aria-label",
      game.packId ? game.title + " oyununu indir ve oyna" : game.title + " oyununu başlat"
    );

    var cover = el("div", "card-cover");
    var img = document.createElement("img");
    img.src = game.cover;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.width = 640;
    img.height = 360;
    cover.appendChild(img);
    if (game.packId) cover.appendChild(el("span", "card-badge card-badge-pack", "İndirilebilir"));
    else if (game.big) cover.appendChild(el("span", "card-badge", "Büyük oyun"));
    cover.appendChild(el("span", "card-duration", "⏱ " + (game.duration || "")));
    cover.appendChild(el("span", "card-icon", game.icon || "🎮"));
    card.appendChild(cover);

    var body = el("div", "card-body");
    var titleRow = el("div", "card-title-row");
    titleRow.appendChild(el("h3", "card-title", game.title));
    titleRow.appendChild(el("span", "card-source", game.source || ""));
    body.appendChild(titleRow);
    body.appendChild(el("p", "card-tagline", game.tagline || ""));
    body.appendChild(el("p", "card-desc", game.description || ""));

    var tags = el("div", "card-tags");
    tags.appendChild(el("span", "tag tag-genre", game.category || "Oyun"));
    tags.appendChild(el("span", "tag tag-license", game.license || ""));
    var gameTags = Array.isArray(game.tags) ? game.tags : [];
    for (var i = 0; i < gameTags.length && i < 2; i++) {
      if (gameTags[i] === game.category) continue;
      tags.appendChild(el("span", "tag", gameTags[i]));
    }
    body.appendChild(tags);

    var controls = el("div", "card-controls");
    controls.appendChild(el("strong", "", "Kontroller"));
    controls.appendChild(document.createTextNode(game.controls || ""));
    body.appendChild(controls);

    var foot = el("div", "card-foot");
    foot.appendChild(el("span", "card-size", formatSize(game.size)));
    var action = el("span", "card-play", game.packId ? "İndir ve Oyna ⬇" : "Oyna →");
    if (game.packId) action.dataset.packAction = "1";
    foot.appendChild(action);
    body.appendChild(foot);

    if (game.packId) {
      var progress = el("div", "pack-progress");
      progress.hidden = true;
      progress.appendChild(el("span", "pack-progress-bar"));
      body.appendChild(progress);
      var status = el("div", "pack-status", "Masaüstü paket durumu yükleniyor…");
      status.dataset.packStatus = "1";
      body.appendChild(status);
    }

    card.appendChild(body);
    return card;
  }

  function render() {
    var games = filteredGames();
    els.empty.hidden = games.length > 0;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < games.length; i++) frag.appendChild(buildCard(games[i]));
    els.grid.replaceChildren(frag);
    updatePackUi();
  }

  function findGame(id) {
    for (var i = 0; i < state.games.length; i++) {
      if (state.games[i].id === id) return state.games[i];
    }
    return null;
  }

  /* ------------------------------------------------------- indirilebilir paketler */

  function packStatus(packId) {
    return state.packStatuses[packId] || null;
  }

  function packErrorMessage(payload, fallback) {
    return payload && payload.message ? String(payload.message) : fallback;
  }

  function updatePackCard(card) {
    var game = findGame(card.dataset.gameId);
    if (!game || !game.packId) return;
    var status = packStatus(game.packId);
    var action = card.querySelector("[data-pack-action]");
    var statusEl = card.querySelector("[data-pack-status]");
    var progressEl = card.querySelector(".pack-progress");
    var barEl = card.querySelector(".pack-progress-bar");
    if (!action || !statusEl) return;
    action.classList.remove("is-installing", "is-installed", "is-error", "is-static", "is-native");
    if (progressEl) progressEl.hidden = true;

    if (!state.packsAvailable) {
      action.textContent = "Masaüstü gerekli";
      action.classList.add("is-static");
      statusEl.textContent = "Büyük oyun: masaüstü uygulamasında tek tıkla indirilir.";
      return;
    }
    if (!status) {
      action.textContent = "İndir ve Oyna ⬇";
      statusEl.textContent = "Paket durumu bekleniyor…";
      return;
    }
    var pct = Math.round(Number(status.progress) || 0);
    if (status.installing) {
      var label = status.phase === "extracting" ? "Arşiv açılıyor" : "İndiriliyor";
      action.textContent = label + " %" + pct + " · İptal";
      action.classList.add("is-installing");
      if (progressEl && barEl) {
        progressEl.hidden = false;
        barEl.style.width = Math.max(2, pct) + "%";
      }
      statusEl.textContent =
        formatSize(status.downloadedBytes || 0) + " / " + formatSize(status.totalBytes || game.size);
      return;
    }
    if (status.phase === "error" && !status.installed) {
      action.textContent = "Tekrar Dene ↻";
      action.classList.add("is-error");
      statusEl.textContent = status.error || "Kurulum başarısız oldu.";
      return;
    }
    if (status.installed) {
      action.textContent = status.kind === "web" ? "Oyna ▶" : "Başlat ▶";
      action.classList.add("is-installed");
      if (status.kind === "native") action.classList.add("is-native");
      statusEl.textContent =
        "Kurulu • sürüm " +
        (status.version || "") +
        (status.kind === "native" ? " • ayrı pencerede açılır" : "");
      return;
    }
    action.textContent = "İndir ve Oyna ⬇";
    statusEl.textContent = "Resmi kaynaktan indirilir, SHA-256 ile doğrulanır.";
  }

  function updatePackUi() {
    if (!els.grid) return;
    var cards = els.grid.querySelectorAll(".game-card[data-pack-id]");
    for (var i = 0; i < cards.length; i++) updatePackCard(cards[i]);
  }

  function hasInstallingPack() {
    var ids = Object.keys(state.packStatuses);
    for (var i = 0; i < ids.length; i++) {
      if (state.packStatuses[ids[i]] && state.packStatuses[ids[i]].installing) return true;
    }
    return false;
  }

  function fetchPackList() {
    return fetch(PACK_API, { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    });
  }

  function loadCsrfToken() {
    if (state.csrfToken) return;
    fetch("../../api/csrf_token", { cache: "no-store" })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (data) {
        if (data && data.csrf_token) state.csrfToken = String(data.csrf_token);
      })
      .catch(function () {
        /* opsiyonel: aynı köken Origin başlığı yeterli */
      });
  }

  function schedulePackPoll() {
    if (state.packPollTimer) return;
    state.packPollTimer = window.setTimeout(function () {
      state.packPollTimer = 0;
      pollPacks();
    }, PACK_POLL_MS);
  }

  function applyPackList(data) {
    var packs = data && Array.isArray(data.packs) ? data.packs : [];
    var next = {};
    for (var i = 0; i < packs.length; i++) {
      if (packs[i] && packs[i].id) next[packs[i].id] = packs[i];
    }
    state.packStatuses = next;
    updatePackUi();
    if (hasInstallingPack()) schedulePackPoll();
  }

  function pollPacks() {
    if (state.packPollBusy) {
      schedulePackPoll();
      return;
    }
    state.packPollBusy = true;
    fetchPackList()
      .then(function (data) {
        state.packPollBusy = false;
        state.packsAvailable = true;
        applyPackList(data);
      })
      .catch(function () {
        state.packPollBusy = false;
        if (hasInstallingPack()) schedulePackPoll();
      });
  }

  function loadPacks() {
    fetchPackList()
      .then(function (data) {
        state.packsAvailable = true;
        loadCsrfToken();
        applyPackList(data);
      })
      .catch(function () {
        state.packsAvailable = false;
        state.packStatuses = {};
        updatePackUi();
      });
  }

  function postPackAction(packId, action) {
    var headers = { "Content-Type": "application/json" };
    if (state.csrfToken) headers["X-CSRF-Token"] = state.csrfToken;
    return fetch(PACK_API + "/" + encodeURIComponent(packId) + "/" + action, {
      method: "POST",
      headers: headers,
      body: "{}"
    }).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          return { ok: res.ok, status: res.status, data: data };
        });
    });
  }

  function installPack(game) {
    showToast(game.title + " indiriliyor…");
    postPackAction(game.packId, "install")
      .then(function (result) {
        if (!result.ok) {
          showToast(packErrorMessage(result.data, "İndirme başlatılamadı."));
          loadPacks();
          return;
        }
        if (result.data.pack) {
          state.packStatuses[result.data.pack.id] = result.data.pack;
          updatePackUi();
        }
        schedulePackPoll();
      })
      .catch(function () {
        showToast("Masaüstü paket servisine ulaşılamadı.");
      });
  }

  function cancelPack(game) {
    showToast("İndirme iptal ediliyor…");
    postPackAction(game.packId, "cancel")
      .then(function (result) {
        if (result.data.pack) {
          state.packStatuses[result.data.pack.id] = result.data.pack;
          updatePackUi();
        }
        if (!result.ok) showToast(packErrorMessage(result.data, "İndirme iptal edilemedi."));
      })
      .catch(function () {
        showToast("Masaüstü paket servisine ulaşılamadı.");
      });
  }

  function launchNativePack(game) {
    postPackAction(game.packId, "launch")
      .then(function (result) {
        if (!result.ok) {
          showToast(packErrorMessage(result.data, "Oyun başlatılamadı."));
          return;
        }
        exitFullscreenSafe();
        showToast(game.title + " ayrı pencerede başlatıldı.");
      })
      .catch(function () {
        showToast("Masaüstü paket servisine ulaşılamadı.");
      });
  }

  function handlePackClick(game) {
    if (!state.packsAvailable) {
      showToast("Bu oyun büyük olduğu için masaüstü uygulamasında tek tıkla indirilir.");
      return;
    }
    var status = packStatus(game.packId);
    if (!status) {
      showToast("Paket durumu henüz yüklenmedi.");
      return;
    }
    if (status.installing) {
      cancelPack(game);
      return;
    }
    if (status.installed) {
      if (status.kind === "web" && status.entryUrl) openGame(game, status.entryUrl);
      else launchNativePack(game);
      return;
    }
    installPack(game);
  }

  /* ------------------------------------------------------- oynatıcı & Esc */

  function attachFrameKeys(iframe) {
    try {
      var cw = iframe.contentWindow;
      if (cw && !cw.__arcadeEscBound) {
        cw.__arcadeEscBound = true;
        cw.addEventListener("keydown", onKeydownCapture, true);
      }
    } catch (_) {
      /* same-origin değilse üst pencere dinleyicisi devreye girer */
    }
  }

  function openGame(game, entryOverride) {
    if (!game || state.exiting) return;
    if (state.iframe) removeFrame();
    state.lastEscAt = 0;
    state.lastDirectEscAt = 0;

    state.activeGame = game;
    document.body.classList.add("playing");
    els.player.hidden = false;
    els.player.title = entryOverride ? "İndirilen paket oynatıcısı" : "";
    els.playerHint.classList.remove("dim");
    els.loader.hidden = false;
    els.loaderTitle.textContent = game.title;
    els.loaderSub.textContent = entryOverride
      ? "İndirilen paket dosyaları yükleniyor..."
      : "Yükleniyor... Yerel dosyalar hazırlanıyor.";

    if (state.loaderTimer) window.clearTimeout(state.loaderTimer);
    state.loaderTimer = window.setTimeout(function () {
      if (state.iframe) {
        els.loaderSub.textContent = "Büyük oyun dosyaları yükleniyor; bu birkaç saniye sürebilir...";
      }
    }, LOADER_HINT_MS);

    var iframe = document.createElement("iframe");
    iframe.className = "game-frame";
    iframe.id = "game-frame";
    iframe.title = game.title;
    iframe.dataset.gameId = game.id;
    iframe.setAttribute("allow", "autoplay; fullscreen; pointer-lock; gamepad");
    iframe.setAttribute("allowfullscreen", "");

    var loaded = false;
    iframe.addEventListener("load", function () {
      if (state.iframe !== iframe || loaded) return;
      loaded = true;
      if (state.loaderTimer) window.clearTimeout(state.loaderTimer);
      els.loader.hidden = true;
      attachFrameKeys(iframe);
      syncFrameFullscreenClass();
      if (window.__arcadeTouch && typeof window.__arcadeTouch.showForGame === "function") {
        window.__arcadeTouch.showForGame(state.activeGame, iframe);
      }
      try {
        if (iframe.contentWindow) iframe.contentWindow.focus();
      } catch (_) {
        /* noop */
      }
    });

    state.iframe = iframe;
    els.stage.replaceChildren(iframe);
    document.title = game.title;
    setNativeMode(true, game.title);
    iframe.src = entryOverride || game.entry;
    // Cache-busting: aynı köken içinde sürüm parametresi ekle (test sözleşmesi satırı korunur).
    try {
      var bustUrl = new URL(iframe.src, window.location.href);
      if (bustUrl.origin === window.location.origin) {
        bustUrl.searchParams.set("v", ARCADE_ASSET_VER);
        iframe.src = bustUrl.href;
      }
    } catch (_) {
      /* noop */
    }
    requestFullscreenSafe();
    showPlayerHint();
  }

  function showPlayerHint() {
    els.playerHint.classList.remove("dim");
    if (state.hintTimer) window.clearTimeout(state.hintTimer);
    state.hintTimer = window.setTimeout(function () {
      els.playerHint.classList.add("dim");
    }, HINT_VISIBLE_MS);
  }

  function removeFrame() {
    if (state.loaderTimer) window.clearTimeout(state.loaderTimer);
    state.loaderTimer = 0;
    if (state.hintTimer) window.clearTimeout(state.hintTimer);
    state.hintTimer = 0;
    if (window.__arcadeTouch && typeof window.__arcadeTouch.hide === "function") {
      window.__arcadeTouch.hide();
    }
    state.iframe = null;
    els.stage.replaceChildren();
    els.loader.hidden = true;
    els.loaderSub.textContent = "Yerel dosyalar hazırlanıyor...";
  }

  function closeGame(announce, keepNative) {
    var previous = state.activeGame;
    removeFrame();
    if (!document.fullscreenElement && state.immersive) exitFullscreenSafe();
    state.activeGame = null;
    els.player.hidden = true;
    els.player.classList.remove("is-ready");
    document.body.classList.remove("playing");
    document.title = "Arcade";
    if (!keepNative) setNativeMode(true, "Arcade");
    if (previous) {
      var card = els.grid.querySelector('.game-card[data-game-id="' + previous.id + '"]');
      if (card && typeof card.focus === "function") {
        try {
          card.focus({ preventScroll: true });
        } catch (_) {
          /* noop */
        }
      }
    }
    if (announce) showToast("Arcade menüsü · Çıkmak için çift Esc");
  }

  function exitArcade() {
    if (state.exiting) return;
    state.exiting = true;
    if (state.activeGame) closeGame(false, true);
    var target = safeReturnUrl();
    var finished = false;
    function navigate() {
      if (finished) return;
      finished = true;
      window.location.replace(target);
    }
    exitFullscreenSafe();
    var api = getNativeApi();
    if (!api) {
      navigate();
      return;
    }
    try {
      var res = api.set_game_mode(false, "OSINT Studio");
      if (res && typeof res.then === "function") {
        res.then(navigate, navigate);
        window.setTimeout(navigate, 900);
      } else {
        navigate();
      }
    } catch (_) {
      navigate();
    }
    window.setTimeout(navigate, 1400);
  }

  function handleEscape(origin) {
    if (state.exiting) return;
    var now = Date.now();
    if (origin === "message" && state.lastDirectEscAt && now - state.lastDirectEscAt < 350) return;
    var doubleEsc = state.lastEscAt > 0 && now - state.lastEscAt <= ESC_WINDOW_MS;
    if (doubleEsc) {
      state.lastEscAt = 0;
      exitArcade();
      return;
    }
    state.lastEscAt = now;
    if (state.activeGame) {
      closeGame(true, false);
    } else {
      showToast("Çıkmak için Esc'ye iki kez bas");
    }
  }

  function onKeydownCapture(e) {
    if (!e || (e.key !== "Escape" && e.key !== "Esc" && e.keyCode !== 27)) return;
    e.preventDefault();
    if (typeof e.stopPropagation === "function") e.stopPropagation();
    if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
    state.lastDirectEscAt = Date.now();
    handleEscape("keydown");
  }

  function onBridgeMessage(event) {
    var data = event && event.data;
    if (!data || typeof data !== "object" || data.source !== "arcade-bridge" || data.type !== "escape") return;
    if (!state.activeGame || !state.iframe) return;
    try {
      if (state.iframe.contentWindow && event.source !== state.iframe.contentWindow) return;
    } catch (_) {
      /* noop */
    }
    handleEscape("message");
  }

  // Aynı kökenli oyun iframe'leri (arcade_bridge.js) Esc'yi doğrudan buraya iletir.
  window.__arcadeHandleEscape = function (source) {
    if (source === "iframe") {
      state.lastDirectEscAt = Date.now();
      handleEscape("iframe");
      return;
    }
    handleEscape(String(source || "external"));
  };

  /* ------------------------------------------------------------ olaylar */

  els.search.addEventListener("input", function () {
    state.query = String(els.search.value || "").trim().toLowerCase();
    render();
  });

  els.filters.addEventListener("click", function (event) {
    var target = event.target;
    while (target && target !== els.filters && !(target.dataset && target.dataset.filter)) {
      target = target.parentElement;
    }
    if (!target || target === els.filters) return;
    state.filter = target.dataset.filter || "all";
    renderFilters();
    render();
  });

  function activateCard(card) {
    if (!card) return;
    var game = findGame(card.dataset.gameId);
    if (!game) return;
    if (game.packId) handlePackClick(game);
    else openGame(game);
  }

  els.grid.addEventListener("click", function (event) {
    var target = event.target;
    while (target && target !== els.grid && !(target.classList && target.classList.contains("game-card"))) {
      target = target.parentElement;
    }
    if (!target || target === els.grid) return;
    activateCard(target);
  });

  els.grid.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
    var target = event.target;
    while (target && target !== els.grid && !(target.classList && target.classList.contains("game-card"))) {
      target = target.parentElement;
    }
    if (!target || target === els.grid) return;
    event.preventDefault();
    activateCard(target);
  });

  els.playerBack.addEventListener("click", function () {
    if (!state.activeGame) return;
    state.lastEscAt = 0;
    state.lastDirectEscAt = 0;
    closeGame(true, false);
  });

  els.playerExit.addEventListener("click", function () {
    exitArcade();
  });

  if (els.exitArcadeBtn) {
    els.exitArcadeBtn.addEventListener("click", function () {
      exitArcade();
    });
  }

  if (els.fullscreenBtn) {
    els.fullscreenBtn.addEventListener("click", function () {
      toggleFullscreenSafe();
    });
  }

  if (els.playerFsExit) {
    els.playerFsExit.addEventListener("click", function () {
      state.suppressFsEscape = true;
      exitFullscreenSafe();
      window.setTimeout(function () {
        state.suppressFsEscape = false;
      }, 900);
    });
  }

  if (window.__arcadeTouch && typeof window.__arcadeTouch.init === "function") {
    window.__arcadeTouch.init();
  }
  syncFullscreenUi();

  var hadWindowFullscreen = false;
  document.addEventListener("fullscreenchange", function () {
    var nativeActive = Boolean(document.fullscreenElement);
    syncFullscreenUi();
    if (hadWindowFullscreen && !nativeActive && !state.exiting) {
      state.immersive = false;
      syncFullscreenUi();
      if (!state.suppressFsEscape && Date.now() - state.lastDirectEscAt > 350) {
        handleEscape("fullscreen");
      }
      state.suppressFsEscape = false;
    }
    hadWindowFullscreen = nativeActive;
  });

  window.addEventListener("keydown", onKeydownCapture, true);
  window.addEventListener("message", onBridgeMessage);
  window.addEventListener("pywebviewready", onPywebviewReady);

  setNativeMode(true, "Arcade");
  loadGames();
})();
