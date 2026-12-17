/**
 * Arcade iframe köprüsü: oyun içindeki Esc, pointer-lock çıkışı ve fullscreen çıkışını
 * launcher'a iletir. Aynı kökenli ise doğrudan launcher fonksiyonunu çağırır ve oyunun
 * Esc'yi kendi menüsü için kullanmasını engeller; değilse postMessage yedeği kullanılır.
 */
(function () {
  "use strict";

  if (window.__arcadeBridgeInstalled) return;
  if (window.parent === window) return;
  window.__arcadeBridgeInstalled = true;

  var lastPostAt = 0;
  var lastKeyDownAt = 0;
  var launcherEscape = null;
  try {
    var parentWin = window.parent;
    if (parentWin && parentWin.__arcadeLauncherActive && typeof parentWin.__arcadeHandleEscape === "function") {
      launcherEscape = parentWin.__arcadeHandleEscape;
    }
  } catch (_) {
    launcherEscape = null;
  }

  function post(reason) {
    var now = Date.now();
    if (now - lastPostAt < 120) return;
    lastPostAt = now;
    try {
      window.parent.postMessage({ source: "arcade-bridge", type: "escape", reason: reason }, "*");
    } catch (_) {
      /* noop */
    }
  }

  function notify(reason) {
    if (launcherEscape) {
      try {
        launcherEscape("iframe");
        return;
      } catch (_) {
        launcherEscape = null;
      }
    }
    post(reason);
  }

  function isEscape(e) {
    return Boolean(e) && (e.key === "Escape" || e.key === "Esc" || e.keyCode === 27 || e.which === 27);
  }

  function swallow(e) {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    if (e && typeof e.stopPropagation === "function") e.stopPropagation();
    if (e && typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
  }

  window.addEventListener(
    "keydown",
    function (e) {
      if (!isEscape(e)) return;
      swallow(e);
      lastKeyDownAt = Date.now();
      notify("keydown");
    },
    true
  );

  // Bazı WebView'lerde (pointer lock/fullscreen geçişi) keydown yutulabilir; keyup yedeği.
  window.addEventListener(
    "keyup",
    function (e) {
      if (!isEscape(e)) return;
      swallow(e);
      if (launcherEscape) return;
      if (Date.now() - lastKeyDownAt < 500) return;
      post("keyup");
    },
    true
  );

  var hadPointerLock = false;
  document.addEventListener(
    "pointerlockchange",
    function () {
      var locked = Boolean(document.pointerLockElement);
      if (hadPointerLock && !locked) post("pointerlock");
      hadPointerLock = locked;
    },
    true
  );

  var hadFullscreen = false;
  document.addEventListener(
    "fullscreenchange",
    function () {
      var active = Boolean(document.fullscreenElement);
      if (hadFullscreen && !active) post("fullscreen");
      hadFullscreen = active;
    },
    true
  );
})();
