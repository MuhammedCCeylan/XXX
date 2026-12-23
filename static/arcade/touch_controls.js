/**
 * Arcade dokunmatik kumanda katmanı: klavye odaklı oyunlara ekran üstü D-pad ve
 * aksiyon tuşları ekler; olayları aynı kökenli oyun iframe'ine klavye/fare olayı
 * olarak iletir. Oyun başına profil tanımlıdır; bilinmeyen oyunlarda genel profil
 * kullanılır ve kumanda yalnızca kullanıcı isterse açılır.
 */
(function () {
  "use strict";

  var KEY_DEFS = {
    ArrowUp: { key: "ArrowUp", code: "ArrowUp", keyCode: 38 },
    ArrowDown: { key: "ArrowDown", code: "ArrowDown", keyCode: 40 },
    ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft", keyCode: 37 },
    ArrowRight: { key: "ArrowRight", code: "ArrowRight", keyCode: 39 },
    KeyW: { key: "w", code: "KeyW", keyCode: 87 },
    KeyA: { key: "a", code: "KeyA", keyCode: 65 },
    KeyS: { key: "s", code: "KeyS", keyCode: 83 },
    KeyD: { key: "d", code: "KeyD", keyCode: 68 },
    Space: { key: " ", code: "Space", keyCode: 32 },
    Enter: { key: "Enter", code: "Enter", keyCode: 13 },
    KeyP: { key: "p", code: "KeyP", keyCode: 80 },
    KeyQ: { key: "q", code: "KeyQ", keyCode: 81 },
    KeyL: { key: "l", code: "KeyL", keyCode: 76 },
    Digit0: { key: "0", code: "Digit0", keyCode: 48 },
    Digit1: { key: "1", code: "Digit1", keyCode: 49 },
    Digit2: { key: "2", code: "Digit2", keyCode: 50 },
    ControlLeft: { key: "Control", code: "ControlLeft", keyCode: 17 },
    ShiftLeft: { key: "Shift", code: "ShiftLeft", keyCode: 16 }
  };

  var DIR_KEYS = {
    up: ["ArrowUp", "KeyW"],
    down: ["ArrowDown", "KeyS"],
    left: ["ArrowLeft", "KeyA"],
    right: ["ArrowRight", "KeyD"]
  };

  var REPEATABLE = {
    ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1,
    KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1
  };

  var DEFAULT_PROFILE = {
    dpad: "all",
    actions: [
      { label: "A", keys: ["Space"], cls: "tc-jump" },
      { label: "B", keys: ["ControlLeft"], cls: "tc-fire" },
      { label: "P", keys: ["KeyP"], cls: "tc-pause" }
    ]
  };

  var TOUCH_PROFILES = {
    pacman: {
      dpad: "all",
      actions: [
        { label: "Başlat", keys: ["Enter"], cls: "tc-jump" },
        { label: "P", keys: ["KeyP"], cls: "tc-pause" }
      ]
    },
    tetris: {
      dpad: "all",
      actions: [
        { label: "A", keys: ["Space"], cls: "tc-jump" },
        { label: "P", keys: ["KeyP"], cls: "tc-pause" }
      ]
    },
    breakout: {
      dpad: "all",
      actions: [{ label: "A", keys: ["Space"], cls: "tc-jump" }]
    },
    pong: {
      dpad: "none",
      actions: [
        { label: "1P", keys: ["Digit1"], cls: "tc-jump" },
        { label: "2P", keys: ["Digit2"] },
        { label: "Q ↑", keys: ["KeyQ"] },
        { label: "A ↓", keys: ["KeyA"] },
        { label: "P ↑", keys: ["KeyP"] },
        { label: "L ↓", keys: ["KeyL"] }
      ]
    },
    snakes: {
      dpad: "all",
      actions: [
        { label: "A", keys: ["Space", "Enter"], cls: "tc-jump" },
        { label: "P", keys: ["KeyP"], cls: "tc-pause" }
      ]
    },
    trex: {
      dpad: "ud",
      actions: [{ label: "A", keys: ["Space", "Enter"], cls: "tc-jump" }]
    },
    racer: { dpad: "all", actions: [] },
    hexgl: {
      dpad: "all",
      actions: [{ label: "Boost", keys: ["Space"], cls: "tc-jump" }]
    },
    astray: { dpad: "all", actions: [] },
    freedoom1: {
      dpad: "all",
      actions: [
        { label: "Ateş", keys: ["ControlLeft"], cls: "tc-fire" },
        { label: "Kullan", keys: ["Space"], cls: "tc-jump" },
        { label: "Koş", keys: ["ShiftLeft"], cls: "tc-pause" }
      ]
    },
    freedoom2: {
      dpad: "all",
      actions: [
        { label: "Ateş", keys: ["ControlLeft"], cls: "tc-fire" },
        { label: "Kullan", keys: ["Space"], cls: "tc-jump" },
        { label: "Koş", keys: ["ShiftLeft"], cls: "tc-pause" }
      ]
    },
    q1k3: {
      dpad: "all",
      look: true,
      actions: [
        { label: "Ateş", mouse: 0, cls: "tc-fire" },
        { label: "Zıpla", keys: ["Space"], cls: "tc-jump" },
        { label: "Silah", keys: ["KeyQ"], cls: "tc-pause" }
      ]
    },
    spacehuggers: {
      dpad: "all",
      look: true,
      actions: [{ label: "Ateş", keys: ["Space"], cls: "tc-jump" }]
    }
  };

  var state = {
    active: false,
    visible: false,
    iframe: null,
    profile: null,
    keyCounts: {},
    repeatTimers: {}
  };

  var els = {};

  function isTouchDevice() {
    try {
      if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return true;
    } catch (_) {
      /* noop */
    }
    return (navigator.maxTouchPoints || 0) > 0 || "ontouchstart" in window;
  }

  function vibrate(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (_) {
      /* noop */
    }
  }

  function frameDoc() {
    if (!state.iframe) return null;
    try {
      return state.iframe.contentDocument || null;
    } catch (_) {
      return null;
    }
  }

  function frameWin() {
    if (!state.iframe) return null;
    try {
      return state.iframe.contentWindow || null;
    } catch (_) {
      return null;
    }
  }

  function keyTarget(doc) {
    if (!doc) return null;
    return doc.querySelector("canvas") || doc.body || doc.documentElement || null;
  }

  function dispatchKey(code, down, repeat) {
    var doc = frameDoc();
    var win = frameWin();
    var def = KEY_DEFS[code];
    var target = keyTarget(doc);
    if (!doc || !win || !def || !target) return;
    var type = down ? "keydown" : "keyup";
    var ev = null;
    try {
      ev = new win.KeyboardEvent(type, {
        key: def.key,
        code: def.code,
        keyCode: def.keyCode,
        which: def.keyCode,
        bubbles: true,
        cancelable: true,
        repeat: Boolean(repeat),
        view: win
      });
    } catch (_) {
      ev = null;
    }
    if (!ev) return;
    if (ev.keyCode !== def.keyCode) {
      try {
        Object.defineProperty(ev, "keyCode", { get: function () { return def.keyCode; } });
        Object.defineProperty(ev, "which", { get: function () { return def.keyCode; } });
      } catch (_) {
        /* noop */
      }
    }
    try {
      target.dispatchEvent(ev);
    } catch (_) {
      /* noop */
    }
    if (down && (code === "Space" || code === "Enter")) {
      try {
        var press = new win.KeyboardEvent("keypress", {
          key: def.key,
          code: def.code,
          keyCode: def.keyCode,
          which: def.keyCode,
          charCode: code === "Enter" ? 13 : 32,
          bubbles: true,
          cancelable: true,
          view: win
        });
        if (press.keyCode !== def.keyCode) {
          Object.defineProperty(press, "keyCode", { get: function () { return def.keyCode; } });
          Object.defineProperty(press, "which", { get: function () { return def.keyCode; } });
        }
        target.dispatchEvent(press);
      } catch (_) {
        /* noop */
      }
    }
  }

  function pressKey(code) {
    var count = state.keyCounts[code] || 0;
    state.keyCounts[code] = count + 1;
    if (count > 0) return;
    dispatchKey(code, true, false);
    if (REPEATABLE[code]) {
      var entry = { first: 0, interval: 0 };
      entry.first = window.setTimeout(function () {
        entry.interval = window.setInterval(function () {
          dispatchKey(code, true, true);
        }, 85);
      }, 260);
      state.repeatTimers[code] = entry;
    }
  }

  function releaseKey(code) {
    var count = state.keyCounts[code] || 0;
    if (count <= 0) return;
    count -= 1;
    if (count > 0) {
      state.keyCounts[code] = count;
      return;
    }
    delete state.keyCounts[code];
    var timers = state.repeatTimers[code];
    if (timers) {
      window.clearTimeout(timers.first);
      if (timers.interval) window.clearInterval(timers.interval);
      delete state.repeatTimers[code];
    }
    dispatchKey(code, false, false);
  }

  function releaseAllKeys() {
    var codes = Object.keys(state.keyCounts);
    for (var i = 0; i < codes.length; i++) {
      var code = codes[i];
      state.keyCounts[code] = 1;
      releaseKey(code);
    }
    var timerCodes = Object.keys(state.repeatTimers);
    for (var j = 0; j < timerCodes.length; j++) {
      var t = state.repeatTimers[timerCodes[j]];
      if (t) {
        window.clearTimeout(t.first);
        if (t.interval) window.clearInterval(t.interval);
      }
    }
    state.repeatTimers = {};
    state.keyCounts = {};
  }

  function dispatchMouse(down, button) {
    var doc = frameDoc();
    var win = frameWin();
    if (!doc || !win) return;
    var target = doc.querySelector("canvas") || doc.body;
    if (!target) return;
    try {
      var ev = new win.MouseEvent(down ? "mousedown" : "mouseup", {
        bubbles: true,
        cancelable: true,
        button: Number(button) || 0,
        buttons: down ? 1 : 0,
        view: win
      });
      target.dispatchEvent(ev);
    } catch (_) {
      /* noop */
    }
  }

  function bindButton(btn, action) {
    var pointers = {};
    var active = false;

    function start() {
      if (active) return;
      active = true;
      if (action.mouse !== undefined) {
        dispatchMouse(true, action.mouse);
      } else {
        var keys = action.keys || [];
        for (var i = 0; i < keys.length; i++) pressKey(keys[i]);
      }
      btn.classList.add("is-pressed");
      vibrate(8);
    }

    function stop() {
      if (!active) return;
      active = false;
      if (action.mouse !== undefined) {
        dispatchMouse(false, action.mouse);
      } else {
        var keys = action.keys || [];
        for (var i = keys.length - 1; i >= 0; i--) releaseKey(keys[i]);
      }
      btn.classList.remove("is-pressed");
    }

    btn.addEventListener("pointerdown", function (e) {
      e.preventDefault();
      try {
        btn.setPointerCapture(e.pointerId);
      } catch (_) {
        /* noop */
      }
      pointers[e.pointerId] = true;
      start();
    });
    function endPointer(e) {
      if (!pointers[e.pointerId]) return;
      delete pointers[e.pointerId];
      if (!Object.keys(pointers).length) stop();
    }
    btn.addEventListener("pointerup", endPointer);
    btn.addEventListener("pointercancel", endPointer);
    btn.addEventListener("lostpointercapture", endPointer);
    btn.addEventListener("contextmenu", function (e) {
      e.preventDefault();
    });
  }

  function configureDpad(mode) {
    var dirs = ["up", "down", "left", "right"];
    var allowed = {
      up: mode !== "none" && mode !== "lr",
      down: mode !== "none" && mode !== "lr",
      left: mode !== "none" && mode !== "ud",
      right: mode !== "none" && mode !== "ud"
    };
    for (var i = 0; i < dirs.length; i++) {
      var btn = els.dpad ? els.dpad.querySelector('[data-tc-dir="' + dirs[i] + '"]') : null;
      if (btn) btn.hidden = !allowed[dirs[i]];
    }
    if (els.dpad) els.dpad.hidden = mode === "none";
  }

  function buildActions(profile) {
    if (!els.actions) return;
    els.actions.replaceChildren();
    var actions = (profile && profile.actions) || [];
    for (var i = 0; i < actions.length; i++) {
      var action = actions[i];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tc-btn tc-action" + (action.cls ? " " + action.cls : "");
      btn.textContent = action.label || "A";
      btn.dataset.tcAction = action.label || "action";
      btn.setAttribute("aria-label", action.label || "Aksiyon");
      bindButton(btn, action);
      els.actions.appendChild(btn);
    }
    els.actions.hidden = actions.length === 0;
  }

  function bindLookForwarding(iframe) {
    var doc = null;
    var win = null;
    try {
      doc = iframe.contentDocument;
      win = iframe.contentWindow;
    } catch (_) {
      return;
    }
    if (!doc || !win || doc.__arcadeLookBound) return;
    doc.__arcadeLookBound = true;
    var active = false;
    var lastX = 0;
    var lastY = 0;
    var canvas = doc.querySelector("canvas");

    doc.addEventListener("touchstart", function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      active = true;
      lastX = e.touches[0].clientX;
      lastY = e.touches[0].clientY;
    }, { passive: true });

    doc.addEventListener("touchmove", function (e) {
      if (!active || !e.touches || e.touches.length !== 1) return;
      var t = e.touches[0];
      var dx = t.clientX - lastX;
      var dy = t.clientY - lastY;
      lastX = t.clientX;
      lastY = t.clientY;
      if (!canvas || (!dx && !dy)) return;
      if (e.cancelable) e.preventDefault();
      try {
        var ev = new win.MouseEvent("mousemove", {
          bubbles: true,
          cancelable: true,
          clientX: t.clientX,
          clientY: t.clientY,
          movementX: dx,
          movementY: dy
        });
        if (ev.movementX === 0 && dx !== 0) {
          Object.defineProperty(ev, "movementX", { get: function () { return dx; } });
          Object.defineProperty(ev, "movementY", { get: function () { return dy; } });
        }
        canvas.dispatchEvent(ev);
      } catch (_) {
        /* noop */
      }
    }, { passive: false });

    function endTouch() {
      active = false;
    }
    doc.addEventListener("touchend", endTouch, { passive: true });
    doc.addEventListener("touchcancel", endTouch, { passive: true });
  }

  function setVisible(on) {
    state.visible = Boolean(on);
    if (els.root) els.root.hidden = !state.visible;
    document.body.classList.toggle("touch-gamepad", state.visible);
    if (els.toggle) els.toggle.setAttribute("aria-pressed", state.visible ? "true" : "false");
    if (!state.visible) releaseAllKeys();
  }

  function showForGame(game, iframe) {
    state.active = true;
    state.iframe = iframe || null;
    state.gameId = game && game.id ? game.id : "";
    // EmulatorJS kendi sanal gamepad'ini kullanır; Arcade katmanı onunla çakışmamalı.
    if (state.gameId === "emulatorjs") {
      state.profile = null;
      releaseAllKeys();
      setVisible(false);
      if (els.toggle) els.toggle.hidden = true;
      return;
    }
    var profile = TOUCH_PROFILES[state.gameId] || null;
    state.profile = profile || DEFAULT_PROFILE;
    configureDpad(state.profile.dpad || "all");
    buildActions(state.profile);
    var touch = isTouchDevice();
    if (els.toggle) els.toggle.hidden = !touch;
    var autoShow = Boolean(touch && profile);
    setVisible(autoShow);
    if (profile && profile.look && iframe) bindLookForwarding(iframe);
  }

  function hide() {
    state.active = false;
    state.iframe = null;
    state.profile = null;
    releaseAllKeys();
    setVisible(false);
    if (els.toggle) els.toggle.hidden = true;
  }

  function toggle() {
    if (!state.active) return;
    setVisible(!state.visible);
  }

  function init() {
    els.root = document.getElementById("touch-controls");
    els.dpad = document.getElementById("tc-dpad");
    els.actions = document.getElementById("tc-actions");
    els.toggle = document.getElementById("player-gamepad-toggle");
    if (!els.root || !els.dpad || !els.actions) return;
    var dirs = ["up", "down", "left", "right"];
    for (var i = 0; i < dirs.length; i++) {
      var btn = els.dpad.querySelector('[data-tc-dir="' + dirs[i] + '"]');
      if (btn) bindButton(btn, { keys: DIR_KEYS[dirs[i]] });
    }
    if (els.toggle) {
      els.toggle.addEventListener("click", toggle);
    }
    window.addEventListener("blur", releaseAllKeys);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) releaseAllKeys();
    });
  }

  window.__arcadeTouch = {
    init: init,
    showForGame: showForGame,
    hide: hide,
    toggle: toggle,
    isTouchDevice: isTouchDevice,
    profiles: TOUCH_PROFILES
  };
})();
