/* Basit satranç arayüzü: chess.js motoru + materyal/yapı değerlendirmeli minimax. */
(function () {
  "use strict";

  var FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
  var GLYPHS = {
    k: "\u265A",
    q: "\u265B",
    r: "\u265C",
    b: "\u265D",
    n: "\u265E",
    p: "\u265F"
  };
  var PIECE_NAMES = {
    k: "şah",
    q: "vezir",
    r: "kale",
    b: "fil",
    n: "at",
    p: "piyon"
  };
  var VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

  var game = new Chess();
  var boardEl = document.getElementById("board");
  var statusEl = document.getElementById("status");
  var movesEl = document.getElementById("moves");
  var newBtn = document.getElementById("new-game");
  var undoBtn = document.getElementById("undo");
  var flipBtn = document.getElementById("flip");

  var selected = null;
  var legalTargets = {};
  var lastMove = null;
  var flipped = false;
  var aiTimer = null;
  var aiThinking = false;

  function pieceMap() {
    var board = game.board();
    var map = {};
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var piece = board[r][c];
        if (piece) {
          map[FILES[c] + String(8 - r)] = piece;
        }
      }
    }
    return map;
  }

  function moveSpec(move) {
    var spec = { from: move.from, to: move.to };
    if (move.promotion) spec.promotion = move.promotion;
    return spec;
  }

  function findKing(color, map) {
    for (var sq in map) {
      if (Object.prototype.hasOwnProperty.call(map, sq)) {
        var p = map[sq];
        if (p.type === "k" && p.color === color) return sq;
      }
    }
    return null;
  }

  function renderStatus() {
    var text;
    if (game.in_checkmate()) {
      text = "Mat! Kazanan: " + (game.turn() === "w" ? "Siyah" : "Beyaz");
    } else if (game.in_stalemate()) {
      text = "Beraberlik — pat";
    } else if (game.in_draw()) {
      text = "Beraberlik";
    } else if (aiThinking) {
      text = "Siyah düşünüyor...";
    } else {
      text = (game.turn() === "w" ? "Beyaz" : "Siyah") + " oynuyor";
      if (game.in_check()) text += " · Şah!";
    }
    statusEl.textContent = text;
  }

  function renderMoves() {
    var hist = game.history();
    if (!hist.length) {
      movesEl.textContent = "Henüz hamle yok";
      return;
    }
    var parts = [];
    for (var i = 0; i < hist.length; i += 2) {
      var num = i / 2 + 1;
      var pair = num + ". " + hist[i];
      if (i + 1 < hist.length) pair += " " + hist[i + 1];
      parts.push(pair);
    }
    movesEl.textContent = parts.slice(-8).join("  ");
  }

  function renderBoard() {
    var map = pieceMap();
    var ranks = flipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
    var files = flipped ? FILES.slice().reverse() : FILES;
    var checkSquare = game.in_check() ? findKing(game.turn(), map) : null;
    var frag = document.createDocumentFragment();

    for (var ri = 0; ri < ranks.length; ri++) {
      var rank = ranks[ri];
      for (var fi = 0; fi < files.length; fi++) {
        var fileIndex = FILES.indexOf(files[fi]);
        var sq = files[fi] + String(rank);
        var piece = map[sq] || null;
        var isDark = (fileIndex + (rank - 1)) % 2 === 0;

        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sq " + (isDark ? "dark" : "light");
        btn.dataset.square = sq;
        btn.setAttribute("role", "gridcell");
        btn.setAttribute(
          "aria-label",
          sq + " " + (piece ? (piece.color === "w" ? "beyaz " : "siyah ") + PIECE_NAMES[piece.type] : "boş")
        );

        if (selected === sq) btn.classList.add("selected");
        if (lastMove && (lastMove.from === sq || lastMove.to === sq)) btn.classList.add("last");
        if (checkSquare === sq) btn.classList.add("in-check");
        if (Object.prototype.hasOwnProperty.call(legalTargets, sq)) {
          btn.classList.add("legal");
          if (map[sq]) btn.classList.add("capture");
        }
        if (selected === sq) btn.setAttribute("aria-pressed", "true");

        if (piece) {
          var span = document.createElement("span");
          span.className = "piece " + piece.color;
          span.setAttribute("aria-hidden", "true");
          span.textContent = GLYPHS[piece.type];
          btn.appendChild(span);
        }
        frag.appendChild(btn);
      }
    }
    boardEl.replaceChildren(frag);
  }

  function render() {
    renderBoard();
    renderStatus();
    renderMoves();
    undoBtn.disabled = game.history().length === 0;
  }

  function selectSquare(sq) {
    var moves = game.moves({ square: sq, verbose: true });
    if (!moves.length) {
      selected = null;
      legalTargets = {};
      render();
      return;
    }
    selected = sq;
    legalTargets = {};
    for (var i = 0; i < moves.length; i++) {
      var to = moves[i].to;
      if (!legalTargets[to]) legalTargets[to] = [];
      legalTargets[to].push(moves[i]);
    }
    render();
  }

  function evalWhite() {
    var board = game.board();
    var score = 0;
    for (var r = 0; r < 8; r++) {
      for (var c = 0; c < 8; c++) {
        var p = board[r][c];
        if (!p) continue;
        var v = VALUES[p.type] || 0;
        var center = 3.5 - Math.abs(c - 3.5) + (3.5 - Math.abs(r - 3.5));
        v += center * (p.type === "p" ? 2 : 6);
        if (p.type === "p") v += p.color === "w" ? (6 - r) * 4 : r * 4;
        score += p.color === "w" ? v : -v;
      }
    }
    return score;
  }

  function bestWhiteReply() {
    var replies = game.moves({ verbose: true });
    if (!replies.length) {
      return game.in_checkmate() ? 100000 : 0;
    }
    var best = -Infinity;
    for (var i = 0; i < replies.length; i++) {
      game.move(moveSpec(replies[i]));
      var score;
      if (game.in_checkmate()) score = 100000;
      else if (game.in_stalemate() || game.in_draw()) score = 0;
      else score = evalWhite();
      game.undo();
      if (score > best) best = score;
    }
    return best;
  }

  function pickAiMove() {
    var moves = game.moves({ verbose: true });
    if (!moves.length) return null;
    moves.sort(function (a, b) {
      var av = a.captured ? VALUES[a.captured] || 0 : 0;
      var bv = b.captured ? VALUES[b.captured] || 0 : 0;
      return bv - av;
    });

    var bestScore = Infinity;
    var bestMoves = [];
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      game.move(moveSpec(m));
      var whiteScore;
      if (game.in_checkmate()) {
        whiteScore = -100000;
      } else if (game.in_stalemate() || game.in_draw()) {
        whiteScore = 0;
      } else {
        whiteScore = bestWhiteReply();
      }
      game.undo();

      if (whiteScore < bestScore - 0.5) {
        bestScore = whiteScore;
        bestMoves = [m];
      } else if (Math.abs(whiteScore - bestScore) <= 0.5) {
        bestMoves.push(m);
      }
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)] || null;
  }

  function runAi() {
    aiTimer = null;
    if (game.game_over() || game.turn() !== "b") {
      aiThinking = false;
      render();
      return;
    }
    var move = pickAiMove();
    aiThinking = false;
    if (move) {
      var res = game.move(moveSpec(move));
      if (res) lastMove = { from: res.from, to: res.to };
    }
    render();
  }

  function scheduleAiIfNeeded() {
    if (game.game_over() || game.turn() !== "b") {
      render();
      return;
    }
    aiThinking = true;
    render();
    aiTimer = window.setTimeout(runAi, 200);
  }

  function makeMove(from, to) {
    var options = legalTargets[to] || [];
    var chosen = null;
    for (var i = 0; i < options.length; i++) {
      if (options[i].promotion === "q") chosen = options[i];
    }
    if (!chosen) chosen = options[0];
    if (!chosen) return;
    var res = game.move(moveSpec(chosen));
    if (!res) return;
    selected = null;
    legalTargets = {};
    lastMove = { from: res.from, to: res.to };
    scheduleAiIfNeeded();
  }

  function onSquareClick(sq) {
    if (aiThinking || game.game_over() || game.turn() !== "w") return;
    var map = pieceMap();
    var piece = map[sq] || null;

    if (selected) {
      if (sq === selected) {
        selected = null;
        legalTargets = {};
        render();
        return;
      }
      if (Object.prototype.hasOwnProperty.call(legalTargets, sq)) {
        makeMove(selected, sq);
        return;
      }
      if (piece && piece.color === "w") {
        selectSquare(sq);
        return;
      }
      selected = null;
      legalTargets = {};
      render();
      return;
    }

    if (piece && piece.color === "w") {
      selectSquare(sq);
    }
  }

  boardEl.addEventListener("click", function (event) {
    var target = event.target;
    while (target && target !== boardEl && !(target.dataset && target.dataset.square)) {
      target = target.parentElement;
    }
    if (target && target !== boardEl && target.dataset.square) {
      onSquareClick(target.dataset.square);
    }
  });

  newBtn.addEventListener("click", function () {
    if (aiTimer) window.clearTimeout(aiTimer);
    aiTimer = null;
    aiThinking = false;
    game = new Chess();
    selected = null;
    legalTargets = {};
    lastMove = null;
    render();
  });

  undoBtn.addEventListener("click", function () {
    if (aiTimer) window.clearTimeout(aiTimer);
    aiTimer = null;
    aiThinking = false;
    if (!game.history().length) return;
    var plies = game.turn() === "w" && game.history().length >= 2 ? 2 : 1;
    for (var i = 0; i < plies; i++) game.undo();
    selected = null;
    legalTargets = {};
    lastMove = null;
    if (game.turn() === "b") {
      scheduleAiIfNeeded();
    } else {
      render();
    }
  });

  flipBtn.addEventListener("click", function () {
    flipped = !flipped;
    renderBoard();
  });

  render();
})();
