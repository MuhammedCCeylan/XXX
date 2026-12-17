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

  var state = {
    games: [],
    filter: "all",
    query: "",
    activeGame: null,
    iframe: null,
    lastEscAt: 0,
    lastDirectEscAt: 0,
    exiting: false,
    toastTimer: 0,
    loaderTimer: 0,
    hintTimer: 0,
    pendingNative: null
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

  function requestFullscreenSafe() {
    if (getNativeApi()) return;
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
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        var res = document.exitFullscreen();
        if (res && typeof res.catch === "function") res.catch(function () {});
      }
    } catch (_) {
      /* noop */
    }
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
        state.games = list;
        renderStats();
        renderFilters();
        render();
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
    var card = el("article", "game-card" + (game.big ? " is-big" : ""));
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.dataset.gameId = game.id;
    card.setAttribute("aria-label", game.title + " oyununu başlat");

    var cover = el("div", "card-cover");
    var img = document.createElement("img");
    img.src = game.cover;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.width = 640;
    img.height = 360;
    cover.appendChild(img);
    if (game.big) cover.appendChild(el("span", "card-badge", "Büyük oyun"));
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
    foot.appendChild(el("span", "card-play", "Oyna →"));
    body.appendChild(foot);

    card.appendChild(body);
    return card;
  }

  function render() {
    var games = filteredGames();
    els.empty.hidden = games.length > 0;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < games.length; i++) frag.appendChild(buildCard(games[i]));
    els.grid.replaceChildren(frag);
  }

  function findGame(id) {
    for (var i = 0; i < state.games.length; i++) {
      if (state.games[i].id === id) return state.games[i];
    }
    return null;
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

  function openGame(game) {
    if (!game || state.exiting) return;
    if (state.iframe) removeFrame();
    state.lastEscAt = 0;
    state.lastDirectEscAt = 0;

    state.activeGame = game;
    document.body.classList.add("playing");
    els.player.hidden = false;
    els.playerHint.classList.remove("dim");
    els.loader.hidden = false;
    els.loaderTitle.textContent = game.title;
    els.loaderSub.textContent = "Yükleniyor... Yerel dosyalar hazırlanıyor.";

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
    iframe.src = game.entry;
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
    state.iframe = null;
    els.stage.replaceChildren();
    els.loader.hidden = true;
    els.loaderSub.textContent = "Yerel dosyalar hazırlanıyor...";
  }

  function closeGame(announce, keepNative) {
    var previous = state.activeGame;
    removeFrame();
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

  els.grid.addEventListener("click", function (event) {
    var target = event.target;
    while (target && target !== els.grid && !(target.classList && target.classList.contains("game-card"))) {
      target = target.parentElement;
    }
    if (!target || target === els.grid) return;
    openGame(findGame(target.dataset.gameId));
  });

  els.grid.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
    var target = event.target;
    while (target && target !== els.grid && !(target.classList && target.classList.contains("game-card"))) {
      target = target.parentElement;
    }
    if (!target || target === els.grid) return;
    event.preventDefault();
    openGame(findGame(target.dataset.gameId));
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

  var hadWindowFullscreen = false;
  document.addEventListener("fullscreenchange", function () {
    var active = Boolean(document.fullscreenElement);
    if (hadWindowFullscreen && !active && !state.exiting) {
      if (Date.now() - state.lastDirectEscAt > 350) {
        handleEscape("fullscreen");
      }
    }
    hadWindowFullscreen = active;
  });

  window.addEventListener("keydown", onKeydownCapture, true);
  window.addEventListener("message", onBridgeMessage);
  window.addEventListener("pywebviewready", onPywebviewReady);

  setNativeMode(true, "Arcade");
  loadGames();
})();
