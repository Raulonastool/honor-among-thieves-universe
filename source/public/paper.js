/* The Daily Vine: HTML edition + shareable PNG edition. */
(function () {
  'use strict';
  var Story = window.HATStory, Art = window.HATArt;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function build(view) {
    var names = view.seats.map(function (s) { return s.name; });
    var chars = view.seats.map(function (s) { return s.character; });
    return Story.newspaper({ history: view.history, scores: view.scores, names: names, chars: chars, gameId: view.gameId });
  }

  function standings(view, paper) {
    return [0, 1, 2, 3].map(function (i) { return i; }).sort(function (a, b) { return view.scores[b] - view.scores[a] || a - b; });
  }

  function exprFor(paper, seat) {
    if (paper.winners.indexOf(seat) >= 0) return 'smug';
    var st = paper.stats[seat];
    if (st.robbed >= 2) return 'sad';
    if (st.failed >= 2) return 'angry';
    return 'neutral';
  }

  function html(view, paper) {
    var leadSeat = paper.lead.seats[0] !== undefined ? paper.lead.seats[0] : paper.winners[0];
    var lead = paper.lead;
    var order = standings(view, paper);
    var h = '<article class="paper" id="the-paper">' +
      '<header class="mast"><div class="meta"><span>No. ' + paper.edition + '</span><span>The Crooked Spoon, closing time</span><span>Price: one stolen coin</span></div>' +
      '<h1>The Daily Vine</h1><div class="motto">Heard it through the grapevine &middot; ' + esc(paper.weather) + '</div></header>' +
      '<section class="lead"><h2>' + esc(lead.headline) + '</h2><div class="deck">' + esc(lead.deck) + '</div>' +
      '<div class="leadbody"><div class="ill">' + Art.portrait(view.seats[leadSeat].character, lead === paper.lead && paper.winners.indexOf(leadSeat) >= 0 ? 'smug' : exprFor(paper, leadSeat)) + '</div>' +
      '<p>' + esc(lead.body) + '</p></div></section>';
    if (paper.secondary.length) {
      h += '<section class="cols">' + paper.secondary.map(function (s) { return '<div><h4>' + esc(s.headline) + '</h4><p>' + esc(s.body) + '</p></div>'; }).join('') + '</section>';
    }
    h += '<section class="ledger"><h4>The Ledger</h4>' + order.map(function (i, rank) {
      return '<div class="l">' + Art.portrait(view.seats[i].character, exprFor(paper, i)) +
        '<span>' + (rank + 1) + '. ' + esc(view.seats[i].name) + ' <i>&mdash; ' + esc(paper.titles[i]) + '</i></span><b>' + view.scores[i] + 'g</b></div>';
    }).join('') + '</section>';
    h += '<section class="blotter"><b>Lost &amp; Found.</b> ' + paper.blotter.map(esc).join(' &bull; ') + '</section>';
    h += '<section class="blotter"><b>Classifieds.</b> ' + esc(paper.classified) + '</section>';
    h += '<footer class="foot"><span>Honor Among Thieves</span><span>Good friends. Bad people.</span></footer></article>';
    return h;
  }

  /* ---------- canvas edition ---------- */
  function wrap(ctx, text, x, y, maxW, lh, align) {
    var words = String(text).split(' '), line = '', lines = [];
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    });
    if (line) lines.push(line);
    lines.forEach(function (l, i) {
      var lx = align === 'center' ? x + maxW / 2 : x;
      ctx.textAlign = align === 'center' ? 'center' : 'left';
      ctx.fillText(l, lx, y + i * lh);
    });
    ctx.textAlign = 'left';
    return y + lines.length * lh;
  }
  function urlImage(src) {
    return new Promise(function (resolve) { var i = new Image(); i.onload = function () { resolve(i); }; i.onerror = function () { resolve(null); }; i.src = src; });
  }
  function svgImage(svg) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  async function image(view, paper) {
    try { await document.fonts.ready; } catch (e) {}
    var W = 1080, H = 2600, c = document.createElement('canvas');
    c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = '#efe4c9'; x.fillRect(0, 0, W, H);
    // paper grain
    for (var i = 0; i < 2600; i++) {
      x.fillStyle = 'rgba(110,80,40,' + (Math.random() * 0.06).toFixed(3) + ')';
      x.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
    var ink = '#1d1814', M = 60;
    x.fillStyle = ink; x.strokeStyle = ink;
    x.font = '24px "IM Fell English"';
    x.fillText('No. ' + paper.edition, M, 70);
    x.textAlign = 'center'; x.fillText('The Crooked Spoon, closing time', W / 2, 70);
    x.textAlign = 'right'; x.fillText('Price: one stolen coin', W - M, 70); x.textAlign = 'left';
    x.lineWidth = 2; x.beginPath(); x.moveTo(M, 84); x.lineTo(W - M, 84); x.stroke();
    x.font = '128px "UnifrakturMaguntia"'; x.textAlign = 'center'; x.fillText('The Daily Vine', W / 2, 205);
    x.font = 'italic 26px "IM Fell English"'; x.fillText("Heard it through the grapevine  ·  " + paper.weather, W / 2, 248);
    x.textAlign = 'left';
    x.lineWidth = 3; x.beginPath(); x.moveTo(M, 266); x.lineTo(W - M, 266); x.stroke();
    x.lineWidth = 1.5; x.beginPath(); x.moveTo(M, 273); x.lineTo(W - M, 273); x.stroke();

    var lead = paper.lead, leadSeat = lead.seats[0] !== undefined ? lead.seats[0] : paper.winners[0];
    x.font = '72px "IM Fell English SC"';
    var y = wrap(x, lead.headline, M, 350, W - 2 * M, 70, 'center');
    x.font = 'italic 34px "IM Fell English"';
    y = wrap(x, lead.deck, M, y + 4, W - 2 * M, 40, 'center');
    y += 16;
    var portrait = await urlImage(Art.portraitURL(view.seats[leadSeat].character, paper.winners.indexOf(leadSeat) >= 0 ? 'smug' : exprFor(paper, leadSeat)));
    var pw = 340, ph = 346;
    x.fillStyle = '#e3d5b2'; x.fillRect(M, y, pw, ph); x.lineWidth = 3; x.strokeRect(M, y, pw, ph);
    if (portrait) { x.filter = 'grayscale(1) sepia(.45) contrast(1.15)'; x.drawImage(portrait, 18, 0, portrait.width - 36, portrait.height, M + 6, y + 6, pw - 12, ph - 12); x.filter = 'none'; }
    x.fillStyle = ink; x.font = 'italic 22px "IM Fell English"';
    x.fillText(view.seats[leadSeat].name + ', pictured, allegedly', M, y + ph + 28);
    x.font = '31px "Alegreya"';
    var by = wrap(x, lead.body, M + pw + 26, y + 30, W - 2 * M - pw - 26, 40);
    y = Math.max(by, y + ph + 40) + 16;

    x.lineWidth = 3; x.beginPath(); x.moveTo(M, y); x.lineTo(W - M, y); x.stroke();
    y += 50;
    var colW = (W - 2 * M - 30) / 2, sy = y;
    paper.secondary.forEach(function (s, k) {
      var cx = M + k * (colW + 30);
      x.font = '34px "IM Fell English SC"';
      var yy = wrap(x, s.headline, cx, sy, colW, 36);
      x.font = '25px "Alegreya"';
      yy = wrap(x, s.body, cx, yy + 6, colW, 31);
      y = Math.max(y, yy);
    });
    if (paper.secondary.length) { x.lineWidth = 1.5; x.beginPath(); x.moveTo(W / 2, sy - 30); x.lineTo(W / 2, y - 10); x.stroke(); }
    y += 30;

    // Ledger
    var order = standings(view, paper), lh = 74, boxH = 64 + order.length * lh;
    x.lineWidth = 3; x.strokeRect(M, y, W - 2 * M, boxH);
    x.font = '36px "IM Fell English SC"'; x.textAlign = 'center'; x.fillText('The Ledger', W / 2, y + 44); x.textAlign = 'left';
    for (var r = 0; r < order.length; r++) {
      var s = order[r], ry = y + 62 + r * lh;
      var img = await urlImage(Art.portraitURL(view.seats[s].character, exprFor(paper, s)));
      if (img) { x.save(); x.filter = 'grayscale(1) sepia(.45) contrast(1.1)'; x.beginPath(); x.arc(M + 48, ry + 32, 32, 0, Math.PI * 2); x.clip(); x.drawImage(img, M + 16, ry, 64, 64); x.restore(); }
      x.fillStyle = ink; x.font = '32px "Alegreya"';
      x.fillText((r + 1) + '. ' + view.seats[s].name, M + 96, ry + 34);
      x.font = 'italic 24px "IM Fell English"'; x.fillStyle = '#5a4c40';
      x.fillText(paper.titles[s], M + 96, ry + 62);
      x.fillStyle = ink; x.font = 'bold 36px "Alegreya"'; x.textAlign = 'right';
      x.fillText(view.scores[s] + ' gold', W - M - 20, ry + 44); x.textAlign = 'left';
    }
    var FH = Math.max(1350, y + boxH + 110);
    x.lineWidth = 3; x.beginPath(); x.moveTo(M, FH - 70); x.lineTo(W - M, FH - 70); x.stroke();
    x.font = 'italic 26px "IM Fell English"';
    x.fillText('Honor Among Thieves', M, FH - 34);
    x.textAlign = 'right'; x.fillText('Good friends. Bad people.', W - M, FH - 34);
    var out = document.createElement('canvas'); out.width = W; out.height = FH;
    var ox = out.getContext('2d'); ox.drawImage(c, 0, 0);
    var g2 = ox.createRadialGradient(W / 2, FH / 2, FH * 0.3, W / 2, FH / 2, FH * 0.75);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(120,80,30,.18)');
    ox.fillStyle = g2; ox.fillRect(0, 0, W, FH);
    return new Promise(function (res) { out.toBlob(function (b) { res(b); }, 'image/png'); });
  }

  window.HATPaper = { build: build, html: html, image: image };
})();
