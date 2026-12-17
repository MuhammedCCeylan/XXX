(function () {
  "use strict";

  function setTitle() {
    try {
      document.title = "HexGL";
    } catch (_) {
      /* noop */
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setTitle);
  } else {
    setTitle();
  }
})();
