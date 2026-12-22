/* Honor Among Thieves — original SVG illustrations (characters, treasures, icons). */
(function () {
  'use strict';
  var INK = '#2b2420';
  var SW = 2.2;
  var P = {
    parch: '#f3e7cc', parchDk: '#e3cfa4', burg: '#7d2a2e', burgLt: '#9a3a3c', forest: '#2f5a3e', forestLt: '#4b7a56',
    mustard: '#c99a2e', gold: '#d9a93a', goldLt: '#f0cf6b', goldDk: '#a87b22', mid: '#1f2a44', char: '#3a3330', cream: '#f4ecdc', pink: '#d79c96'
  };

  function st(fill, extra) { var sw = extra && /stroke-width/.test(extra) ? '' : ' stroke-width="' + SW + '"'; return 'fill="' + fill + '" stroke="' + INK + '"' + sw + ' stroke-linejoin="round" stroke-linecap="round"' + (extra ? ' ' + extra : ''); }
  // Later attributes win; duplicate attributes break standalone SVG images.
  function dedupe(svg) {
    return svg.replace(/<([a-zA-Z]+)((?:\s+[a-zA-Z:-]+="[^"]*")+)\s*(\/?)>/g, function (m, tag, attrs, close) {
      var seen = {}, list = [];
      attrs.replace(/([a-zA-Z:-]+)="([^"]*)"/g, function (_, k, v) { if (!(k in seen)) list.push(k); seen[k] = v; return ''; });
      return '<' + tag + list.map(function (k) { return ' ' + k + '="' + seen[k] + '"'; }).join('') + (close ? '/' : '') + '>';
    });
  }
  function mirror(d) { return '<g transform="translate(120 0) scale(-1 1)">' + d + '</g>'; }
  function both(d) { return d + mirror(d); }

  var DEFS =
    '<filter id="hat-ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="n"/>' +
    '<feDisplacementMap in="SourceGraphic" in2="n" scale="1.8" xChannelSelector="R" yChannelSelector="G"/></filter>' +
    '<radialGradient id="hat-shade" cx="42%" cy="35%" r="70%"><stop offset="55%" stop-color="#3b1d0c" stop-opacity="0"/><stop offset="100%" stop-color="#3b1d0c" stop-opacity="0.28"/></radialGradient>' +
    '<radialGradient id="hat-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fff6d6" stop-opacity="0.9"/><stop offset="100%" stop-color="#fff6d6" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="hat-goldg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d77a"/><stop offset=".55" stop-color="#d9a93a"/><stop offset="1" stop-color="#a87b22"/></linearGradient>';

  /* ---------- faces ---------- */
  function brows(o, expr) {
    var c = o.browColor || INK, y = o.browY, w = o.er + 2.5, s = '';
    [[o.lx, 1], [o.rx, -1]].forEach(function (e) {
      var x = e[0], dir = e[1]; // dir 1 = left eye (inner end on the right)
      var a, b;
      if (expr === 'angry') { a = [x - w * dir, y - 3]; b = [x + w * dir, y + 2.5]; }
      else if (expr === 'sad') { a = [x - w * dir, y + 2]; b = [x + w * dir, y - 3]; }
      else if (expr === 'shocked') { a = [x - w * dir, y - 4]; b = [x + w * dir, y - 5]; }
      else if (expr === 'smug') { a = dir === 1 ? [x - w, y + 1] : [x + w, y - 4]; b = dir === 1 ? [x + w, y + 1] : [x - w, y - 3]; }
      else { a = [x - w * dir, y]; b = [x + w * dir, y - 1]; }
      s += '<path d="M' + a[0] + ' ' + a[1] + ' Q' + x + ' ' + (Math.min(a[1], b[1]) - 2) + ' ' + b[0] + ' ' + b[1] + '" fill="none" stroke="' + c + '" stroke-width="2.6" stroke-linecap="round"/>';
    });
    return s;
  }

  function eyes(o, expr) {
    var s = '', r = o.er, look = o.look || 0;
    [o.lx, o.rx].forEach(function (x) {
      var y = o.ey;
      if (expr === 'happy') {
        s += '<path d="M' + (x - r - 1) + ' ' + (y + 1) + ' Q' + x + ' ' + (y - r - 3) + ' ' + (x + r + 1) + ' ' + (y + 1) + '" fill="none" stroke="' + (o.lineColor || INK) + '" stroke-width="2.6" stroke-linecap="round"/>';
        return;
      }
      if (o.cat) {
        if (expr === 'shocked') {
          s += '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 1) + '" ' + st('#d8cf52') + '/><circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.6) + '" fill="' + INK + '"/>';
        } else {
          s += '<path d="M' + (x - r - 2) + ' ' + y + ' Q' + x + ' ' + (y - r - 1) + ' ' + (x + r + 2) + ' ' + y + ' Q' + x + ' ' + (y + r + 1) + ' ' + (x - r - 2) + ' ' + y + 'Z" ' + st('#cfc44a') + '/>' +
            '<ellipse cx="' + (x + look) + '" cy="' + y + '" rx="1.3" ry="' + (r - 0.5) + '" fill="' + INK + '"/>';
          if (expr === 'smug') s += '<path d="M' + (x - r - 2.5) + ' ' + (y - 0.5) + ' Q' + x + ' ' + (y - r - 2) + ' ' + (x + r + 2.5) + ' ' + (y - 0.5) + 'Z" fill="' + o.lid + '" stroke="' + INK + '" stroke-width="' + SW + '"/>';
        }
      } else if (o.sclera || expr === 'shocked') {
        var rr = expr === 'shocked' ? r + 2.5 : r + 1.6;
        var pr = expr === 'shocked' ? r * 0.45 : r * 0.7;
        s += '<circle cx="' + x + '" cy="' + y + '" r="' + rr + '" ' + st('#fbf6ea') + '/>' +
          '<circle cx="' + (x + look) + '" cy="' + (y + (expr === 'sad' ? 1 : 0)) + '" r="' + pr + '" fill="' + INK + '"/>' +
          '<circle cx="' + (x + look + pr * 0.35) + '" cy="' + (y - pr * 0.4) + '" r="' + (pr * 0.35) + '" fill="#fff"/>';
        if (expr === 'smug') s += '<path d="M' + (x - rr - 0.5) + ' ' + (y + 0.3) + ' A' + rr + ' ' + rr + ' 0 0 1 ' + (x + rr + 0.5) + ' ' + (y + 0.3) + 'Z" fill="' + o.lid + '" stroke="' + INK + '" stroke-width="' + SW + '"/>';
      } else {
        s += '<ellipse cx="' + (x + look) + '" cy="' + (y + (expr === 'sad' ? 1 : 0)) + '" rx="' + r + '" ry="' + (r * 1.15) + '" fill="' + INK + '"/>' +
          '<circle cx="' + (x + look + r * 0.35) + '" cy="' + (y - r * 0.45) + '" r="' + (r * 0.32) + '" fill="#fff"/>';
        if (expr === 'smug') s += '<path d="M' + (x - r - 1.5) + ' ' + (y + 0.5) + ' A' + (r + 1.5) + ' ' + (r + 1.5) + ' 0 0 1 ' + (x + r + 1.5) + ' ' + (y + 0.5) + 'Z" fill="' + o.lid + '" stroke="' + INK + '" stroke-width="1.6"/>';
      }
    });
    if (expr === 'sad') s += '<path d="M' + (o.rx + r) + ' ' + (o.ey + r + 2) + ' q2 4 0 6 q-2 -2 0 -6Z" fill="#8fc3d9" stroke="' + INK + '" stroke-width="1.2"/>';
    return s;
  }

  function mouth(o, expr) {
    var x = o.mx, y = o.my, w = o.mw, h = w / 2;
    switch (expr) {
      case 'happy':
        return '<path d="M' + (x - h) + ' ' + y + ' Q' + x + ' ' + (y + w * 0.85) + ' ' + (x + h) + ' ' + y + 'Z" ' + st('#7a2626') + '/>' +
          '<path d="M' + (x - h * 0.45) + ' ' + (y + w * 0.32) + ' Q' + x + ' ' + (y + w * 0.2) + ' ' + (x + h * 0.45) + ' ' + (y + w * 0.32) + ' Q' + x + ' ' + (y + w * 0.5) + ' ' + (x - h * 0.45) + ' ' + (y + w * 0.32) + 'Z" fill="#d46a6a"/>';
      case 'shocked':
        return '<ellipse cx="' + x + '" cy="' + (y + 2) + '" rx="' + Math.max(2.5, w * 0.22) + '" ry="' + Math.max(3.5, w * 0.3) + '" ' + st('#5a1d1d') + '/>';
      case 'angry':
        return '<path d="M' + (x - h) + ' ' + (y + 2) + ' Q' + x + ' ' + (y - 3) + ' ' + (x + h) + ' ' + (y + 2) + '" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>';
      case 'sad':
        return '<path d="M' + (x - h * 0.8) + ' ' + (y + 3) + ' Q' + x + ' ' + (y - 2) + ' ' + (x + h * 0.8) + ' ' + (y + 3) + '" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>';
      case 'smug':
        return '<path d="M' + (x - h) + ' ' + (y + 1) + ' Q' + (x + h * 0.3) + ' ' + (y + 3.5) + ' ' + (x + h) + ' ' + (y - 3) + '" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>';
      default:
        return '<path d="M' + (x - h) + ' ' + y + ' Q' + x + ' ' + (y + 3.5) + ' ' + (x + h) + ' ' + y + '" fill="none" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>';
    }
  }

  function face(o, expr) { return eyes(o, expr) + brows(o, expr) + (o.noMouth ? '' : mouth(o, expr)); }
  function whiskers(x, y, len, spread) {
    var s = '';
    [-1, 1].forEach(function (d) {
      [-spread, 0, spread].forEach(function (k) {
        s += '<path d="M' + (x + d * 6) + ' ' + y + ' Q' + (x + d * (6 + len / 2)) + ' ' + (y + k * 0.6 - 1) + ' ' + (x + d * (6 + len)) + ' ' + (y + k) + '" fill="none" stroke="' + INK + '" stroke-width="1.1" opacity=".75"/>';
      });
    });
    return s;
  }
  function shade(d) { return '<path d="' + d + '" fill="url(#hat-shade)"/>'; }

  /* ---------- characters ---------- */
  var C = {};

  C.finch = function (e) {
    var fur = '#c8652f', cream = P.cream;
    var head = 'M24 48 C24 28 40 20 60 20 C80 20 96 28 96 48 C96 60 86 68 74 74 L60 90 L46 74 C34 68 24 60 24 48Z';
    return '' +
      '<g transform="rotate(28 98 92)"><rect x="95" y="70" width="6" height="22" rx="2" ' + st('#5a3a22') + '/><rect x="90" y="88" width="16" height="5" rx="2" ' + st(P.goldLt) + '/><circle cx="98" cy="68" r="3.4" ' + st(P.goldLt) + '/></g>' +
      '<path d="M8 122 C8 104 20 92 40 88 C50 96 70 96 80 88 C100 92 112 104 112 122Z" ' + st('#24483a') + '/>' +
      '<path d="M12 122 C14 100 28 90 46 88 L60 100 L74 88 C92 90 106 100 108 122Z" ' + st(P.burg) + '/>' +
      '<path d="M30 90 C40 84 50 92 60 94 C70 92 80 84 90 90 C82 98 70 100 60 100 C50 100 38 98 30 90Z" ' + st('#2f5a48') + '/>' +
      '<path d="M84 92 L44 122 L52 122 L90 96Z" ' + st('#6b4426') + '/><circle cx="66" cy="108" r="2.6" ' + st(P.goldLt) + ' stroke-width="1.2"/>' +
      '<path d="M46 88 L60 100 L74 88 L60 92Z" ' + st(cream) + '/>' +
      both('<path d="M46 88 L56 106 L49 122 L37 122 L34 96Z" ' + st(P.burgLt) + '/>') +
      '<path d="M55 95 L65 95 L63 107 L60 110 L57 107Z" ' + st(P.mustard) + '/>' +
      '<circle cx="47" cy="113" r="2.4" ' + st(P.goldLt) + '/><circle cx="73" cy="113" r="2.4" ' + st(P.goldLt) + '/>' +
      both('<path d="M30 44 L28 8 L54 28Z" ' + st(fur) + '/><path d="M34 37 L33 17 L47 29Z" fill="#5a2a1a"/>') +
      both('<path d="M27 50 L15 58 L26 59 L19 67 L31 63Z" ' + st(fur) + '/>') +
      '<path d="' + head + '" ' + st(fur) + '/>' + shade(head) +
      '<path d="M28 54 C40 56 52 62 60 74 C68 62 80 56 92 54 C90 64 80 70 74 74 L60 91 L46 74 C40 70 30 64 28 54Z" ' + st(cream) + '/>' +
      '<path d="M50 24 Q60 30 70 24" fill="none" stroke="#8a3f1c" stroke-width="2" opacity=".6"/>' +
      '<ellipse cx="60" cy="79" rx="5.2" ry="3.6" fill="' + INK + '"/><circle cx="58.5" cy="78" r="1.1" fill="#fff" opacity=".7"/>' +
      '<circle cx="86" cy="30" r="3" fill="none" stroke="' + P.goldLt + '" stroke-width="1.8"/>' +
      face({ lx: 46, rx: 74, ey: 48, er: 3.6, browY: 40, mx: 60, my: 84, mw: 10, lid: fur }, e);
  };

  C.brick = function (e) {
    var grey = '#8f8a84', dark = '#2e2a28', white = '#f2ead8';
    var head = 'M24 56 C24 32 40 22 60 22 C80 22 96 32 96 56 C96 76 80 90 60 90 C40 90 24 76 24 56Z';
    return '' +
      '<path d="M4 122 C6 98 26 86 60 86 C94 86 114 98 116 122Z" ' + st('#9aa0a8') + '/>' +
      '<path d="M10 110 Q60 100 110 110 M8 118 Q60 108 112 118 M14 102 Q60 92 106 102" fill="none" stroke="#6f757d" stroke-width="1.3" stroke-dasharray="2 2.2"/>' +
      '<path d="M34 92 L86 92 L84 122 L36 122Z" ' + st('#7d2a2e') + '/><path d="M60 96 V122" stroke="#5e1d21" stroke-width="2"/>' +
      both('<path d="M6 104 C8 90 20 86 34 88 C36 96 32 104 26 108 C18 110 10 108 6 104Z" ' + st('#a6adb6') + '/><circle cx="16" cy="98" r="1.6" fill="' + INK + '"/><circle cx="26" cy="96" r="1.6" fill="' + INK + '"/>') +
      '<g transform="rotate(-8 74 104)"><rect x="68" y="96" width="12" height="15" rx="1.5" ' + st(P.burg) + '/><path d="M71 101 H77 M71 104 H77 M71 107 H75" stroke="' + P.parch + '" stroke-width="1"/></g>' +
      '<path d="M52 88 Q60 94 68 88" fill="none" stroke="' + INK + '" stroke-width="1.6"/>' +
      both('<circle cx="30" cy="30" r="9" ' + st(grey) + '/><circle cx="30" cy="30" r="4.5" fill="' + dark + '"/>') +
      '<path d="' + head + '" ' + st(white) + '/>' +
      both('<path d="M25 52 C25 36 33 28 39 26 L44 60 C42 74 46 84 53 89 C37 86 25 72 25 52Z" fill="' + grey + '"/>') +
      both('<path d="M41 25 C45 22 50 23 52 28 L57 70 C55 75 48 75 46 70Z" fill="' + dark + '"/>') +
      shade(head) + '<path d="' + head + '" fill="none" stroke="' + INK + '" stroke-width="' + SW + '"/>' +
      '<ellipse cx="60" cy="74" rx="7.5" ry="5" fill="' + dark + '"/><circle cx="57.5" cy="72.5" r="1.4" fill="#fff" opacity=".6"/>' +
      '<path d="M27 37 C27 17 42 10 60 10 C78 10 93 17 93 37 Z" ' + st('#a6adb6') + '/>' +
      '<path d="M40 16 C46 13 52 12 58 12" fill="none" stroke="#e6ebf0" stroke-width="2.4" opacity=".8"/>' +
      '<path d="M73 15 l3 4 l-4 1" fill="none" stroke="#6f757d" stroke-width="1.4"/>' +
      '<path d="M24 36 L96 36 L94 41 L26 41Z" ' + st('#7f868f') + '/>' +
      [32, 44, 56, 68, 80, 90].map(function (x) { return '<circle cx="' + x + '" cy="38.5" r="1.2" fill="' + INK + '"/>'; }).join('') +
      '<path d="M60 10 L60 3" stroke="' + INK + '" stroke-width="2.4"/><path d="M60 4 C66 -2 74 2 72 8 C70 4 64 4 60 7Z" ' + st(P.burg) + ' stroke-width="1.4"/>' +
      face({ lx: 49, rx: 71, ey: 50, er: 3, sclera: true, browY: 45, browColor: white, mx: 60, my: 82, mw: 12, lid: dark }, e);
  };

  C.mags = function (e) {
    var blk = '#26252e', blue = '#3f5f92', white = '#f4efe4';
    var head = 'M30 52 C30 32 44 22 60 22 C76 22 90 32 90 52 C90 70 76 82 60 82 C44 82 30 70 30 52Z';
    var beakClosed = '<path d="M51 58 L69 58 L60 74Z" ' + st('#4a4a55') + '/><path d="M54 60 L60 70" stroke="#8a8a99" stroke-width="1.2"/>';
    var beakOpen = '<path d="M53 69 L67 69 L60 80Z" ' + st('#4a4a55') + '/><path d="M53 66 L67 66 L60 74Z" fill="#a33"/><path d="M51 57 L69 57 L60 68Z" ' + st('#4a4a55') + '/>';
    var beak = (e === 'happy' || e === 'shocked') ? beakOpen : beakClosed;
    if (e === 'angry' || e === 'sad') beak = '<g transform="rotate(' + (e === 'sad' ? 6 : -4) + ' 60 64)">' + beakClosed + '</g>';
    return '' +
      '<g transform="rotate(-24 96 98)"><rect x="93" y="44" width="7" height="52" rx="2" ' + st('#8a5a33') + '/><rect x="91" y="38" width="11" height="9" rx="2" ' + st('#5a3a22') + '/>' +
      '<circle cx="90" cy="41" r="1.6" ' + st(P.goldLt) + ' stroke-width="1"/><circle cx="103" cy="41" r="1.6" ' + st(P.goldLt) + ' stroke-width="1"/></g>' +
      '<path d="M14 122 C16 98 34 86 60 86 C86 86 104 98 106 122Z" ' + st(blk) + '/>' +
      both('<path d="M15 120 C17 104 24 96 34 91 L30 122Z" fill="' + blue + '" opacity=".85"/>') +
      '<path d="M44 90 C52 88 68 88 76 90 C82 104 78 116 74 122 L46 122 C42 116 38 104 44 90Z" ' + st(white) + '/>' +
      '<path d="M42 90 Q60 108 78 90" fill="none" stroke="' + P.goldDk + '" stroke-width="1.6"/>' +
      '<circle cx="52" cy="99" r="3" fill="none" stroke="' + P.gold + '" stroke-width="2"/>' +
      '<circle cx="60" cy="103" r="4" ' + st(P.goldLt) + '/><path d="M58.5 101.5 h3" stroke="' + P.goldDk + '" stroke-width="1"/>' +
      '<path d="M67 99 l4 5 l-2 1.5 l-4 -5Z M66 98 a2.5 2.5 0 1 1 0.1 0" ' + st('#c9c9d2') + ' stroke-width="1.2"/>' +
      '<path d="M84 96 l1.5 3.5 l3.5 1.5 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1.5Z" fill="' + P.goldLt + '"/>' +
      '<path d="M57 25 C54 14 48 9 42 9 C49 13 52 18 54 25Z" ' + st(blk) + '/><path d="M62 24 C62 12 66 6 72 4 C68 10 67 16 66 24Z" ' + st(blk) + '/>' +
      '<path d="' + head + '" ' + st(blk) + '/>' + shade(head) +
      '<path d="M38 38 C44 28 56 24 68 25 C58 28 48 32 42 41Z" fill="' + blue + '" opacity=".8"/>' +
      both('<path d="M32 58 C36 66 42 72 48 74" fill="none" stroke="' + blue + '" stroke-width="2" opacity=".7"/>') +
      beak +
      '<path d="M66 18 C76 2 98 -2 106 8 C98 4 84 8 74 18Z" ' + st('#d79c96') + ' stroke-width="1.6"/><path d="M72 15 C82 6 94 4 102 7" fill="none" stroke="#a8645f" stroke-width="1.2"/>' +
      '<path d="M34 28 C38 14 58 8 76 12 C88 15 92 22 88 28 C74 24 50 24 34 28Z" ' + st(P.burg) + '/>' +
      '<path d="M36 28 C52 23 72 23 88 28" fill="none" stroke="' + P.goldLt + '" stroke-width="2.4"/><circle cx="62" cy="10" r="3" ' + st(P.goldLt) + ' stroke-width="1.2"/>' +
      face({ lx: 47, rx: 73, ey: 48, er: 4, sclera: true, browY: 38, browColor: white, lineColor: white, noMouth: true, lid: blk, look: 1 }, e);
  };

  C.pip = function (e) {
    var fur = '#a89a8a', pink = '#d9a3a0';
    var head = 'M36 60 C36 42 46 34 60 34 C74 34 84 42 84 60 C84 76 72 88 60 92 C48 88 36 76 36 60Z';
    return '' +
      '<path d="M28 122 C30 104 42 94 60 94 C78 94 90 104 92 122Z" ' + st('#2a3a66') + '/>' +
      '<path d="M38 112 l1.2 2.6 2.8.4 -2 2 .5 2.8 -2.5 -1.3 -2.5 1.3 .5 -2.8 -2 -2 2.8 -.4Z M80 106 l1 2 2.2.3 -1.6 1.6 .4 2.2 -2 -1 -2 1 .4 -2.2 -1.6 -1.6 2.2 -.3Z" fill="' + P.goldLt + '"/>' +
      '<path d="M52 94 L60 106 L68 94Z" ' + st(P.cream) + '/>' +
      both('<circle cx="40" cy="108" r="1.6" ' + st(P.goldLt) + ' stroke-width="1"/>') +
      '<path d="M55 97 Q58 106 60 110" fill="none" stroke="' + P.goldDk + '" stroke-width="1.2"/>' +
      '<g transform="rotate(20 61 114)"><circle cx="61" cy="112" r="3" fill="none" stroke="' + P.gold + '" stroke-width="2"/><path d="M61 115 V121 M61 118 h2.5 M61 120.5 h2" stroke="' + P.gold + '" stroke-width="2"/></g>' +
      both('<circle cx="30" cy="32" r="21" ' + st(fur) + '/><circle cx="31" cy="33" r="13.5" fill="' + pink + '"/>') +
      '<path d="' + head + '" ' + st(fur) + '/>' + shade(head) +
      '<ellipse cx="60" cy="79" rx="12" ry="9" fill="#cbbfae"/>' +
      '<circle cx="60" cy="81" r="3.6" ' + st(pink) + ' stroke-width="1.6"/>' +
      whiskers(60, 82, 18, 4) +
      face({ lx: 50, rx: 70, ey: 59, er: 2.8, browY: 45, mx: 60, my: 87, mw: 7, lid: fur }, e) +
      both('<circle cx="50" cy="59" r="9.5" fill="#e9f1ee" fill-opacity=".28" stroke="' + P.goldDk + '" stroke-width="2.6"/><path d="M40.5 58 L36 54" stroke="' + P.goldDk + '" stroke-width="2"/>') +
      '<path d="M58.5 58 Q60 55 61.5 58" fill="none" stroke="' + P.goldDk + '" stroke-width="2.4"/>' +
      '<path d="M38 41 C46 30 52 18 56 4 C58 -1 66 -1 70 6 C66 4 63 6 64 12 C68 22 76 32 84 41Z" ' + st('#2a3a66') + '/>' +
      '<path d="M50 26 l1 2.2 2.4.3 -1.8 1.6 .5 2.4 -2.1 -1.2 -2.1 1.2 .5 -2.4 -1.8 -1.6 2.4 -.3Z M64 18 l.8 1.6 1.8.2 -1.3 1.2 .3 1.8 -1.6 -.9 -1.6 .9 .3 -1.8 -1.3 -1.2 1.8 -.2Z" fill="' + P.goldLt + '"/>' +
      '<path d="M34 42 C46 36 74 36 86 42 L84 46 C72 41 48 41 36 46Z" ' + st(P.goldLt) + '/>' +
      both('<path d="M44 53 q3 -2 6 -1" stroke="#fff" stroke-width="1.4" fill="none" opacity=".8"/>');
  };

  C.velvet = function (e) {
    var fur = '#4f4d63', cream = '#e8dccb';
    var head = 'M24 52 C24 32 40 24 60 24 C80 24 96 32 96 52 C96 66 90 76 80 82 C74 86 66 88 60 88 C54 88 46 86 40 82 C30 76 24 66 24 52Z';
    var pearls = '';
    for (var i = 0; i <= 10; i++) {
      var t = i / 10, x = 44 + 32 * t, y = 90 + 12 * Math.sin(Math.PI * t);
      pearls += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.4" fill="#f8f2e6" stroke="' + INK + '" stroke-width=".9"/>';
    }
    return '' +
      '<path d="M12 122 C14 100 30 90 60 90 C90 90 106 100 108 122Z" ' + st('#6b2232') + '/>' +
      '<path d="M42 92 L60 116 L78 92 C70 90 50 90 42 92Z" ' + st(P.mid) + '/>' +
      both('<path d="M14 118 C20 104 30 96 42 92" fill="none" stroke="#8a3446" stroke-width="3" opacity=".7"/>') +
      pearls +
      '<circle cx="30" cy="106" r="4" ' + st(P.goldLt) + '/><circle cx="30" cy="106" r="1.6" fill="' + P.burg + '"/>' +
      both('<path d="M28 44 L29 10 L53 28Z" ' + st(fur) + '/><path d="M33 37 L33 19 L46 29Z" fill="#c98a8f"/>') +
      both('<path d="M26 56 L14 62 L27 66Z" ' + st(fur) + '/>') +
      '<path d="' + head + '" ' + st(fur) + '/>' + shade(head) +
      '<path d="M47 70 C51 65 69 65 73 70 C75 78 68 84 60 84 C52 84 45 78 47 70Z" fill="' + cream + '"/>' +
      '<path d="M56 69.5 L64 69.5 L60 74Z" ' + st('#c98a8f') + ' stroke-width="1.4"/>' +
      whiskers(60, 74, 22, 4) +
      '<circle cx="79" cy="64" r="1.3" fill="' + INK + '"/>' +
      both('<path d="M38 47 l-3 -3 M41 45.5 l-2 -3.5" stroke="' + INK + '" stroke-width="1.4"/>') +
      '<path d="M30 38 Q60 26 90 38" fill="none" stroke="' + INK + '" stroke-width="4.6" stroke-linecap="round"/><path d="M30 38 Q60 26 90 38" fill="none" stroke="' + P.goldLt + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M60 26 L65 32 L60 38 L55 32Z" ' + st('#d79c96') + ' stroke-width="1.6"/><path d="M58.5 29.5 l2 -1" stroke="#fff" stroke-width="1.2"/>' +
      face({ lx: 45, rx: 75, ey: 52, er: 4.5, cat: true, browY: 42, browColor: '#c9c3dc', mx: 60, my: 78, mw: 9, lid: fur }, e);
  };

  C.boom = function (e) {
    var skin = '#7f8f48', spot = '#5d6b33', belly = '#d9cf96', soot = '#2a2522';
    var head = 'M12 66 C12 46 30 40 60 40 C90 40 108 46 108 66 C108 82 90 92 60 92 C30 92 12 82 12 66Z';
    return '' +
      '<path d="M8 122 C10 102 28 92 60 92 C92 92 110 102 112 122Z" ' + st('#6b4a2e') + '/>' +
      '<path d="M40 100 L80 100 L82 122 L38 122Z" ' + st('#8a6440') + '/>' +
      '<circle cx="48" cy="112" r="6" ' + st(P.char) + '/><path d="M51 107 q3 -4 6 -3" fill="none" stroke="' + P.goldDk + '" stroke-width="1.6"/>' +
      '<path d="M57.5 103.5 l1 -2 l1 2 l2 1 l-2 1 l-1 2 l-1 -2 l-2 -1Z" fill="' + P.goldLt + '"/>' +
      '<path d="M34 92 C46 99 74 99 86 92 L88 99 C74 106 46 106 32 99Z" ' + st(P.mustard) + '/>' +
      '<path d="M76 101 L86 118 L78 119 L71 103Z" ' + st(P.mustard) + '/>' +
      [[64, '#6fbf73'], [71, '#d79c96'], [92, '#7fb3d5']].map(function (v) { return '<rect x="' + v[0] + '" y="106" width="6" height="11" rx="2.5" ' + st(v[1]) + ' stroke-width="1.4"/><rect x="' + (v[0] + 1) + '" y="103" width="4" height="4" fill="#8a6440" stroke="' + INK + '" stroke-width="1"/>'; }).join('') +
      '<path d="M95 101 q-3 -5 1 -9 q3 -4 0 -8" fill="none" stroke="#b9b2a6" stroke-width="1.6" opacity=".7"/>' +
      '<path d="' + head + '" ' + st(skin) + '/>' +
      '<path d="M22 74 C36 88 84 88 98 74 C92 88 78 92 60 92 C42 92 28 88 22 74Z" fill="' + belly + '"/>' +
      shade(head) + '<path d="' + head + '" fill="none" stroke="' + INK + '" stroke-width="' + SW + '"/>' +
      '<circle cx="34" cy="44" r="13" ' + st(skin) + '/><circle cx="86" cy="44" r="13" ' + st(skin) + '/>' +
      '<path d="M40 34 Q60 28 80 34" fill="none" stroke="' + P.char + '" stroke-width="4"/>' +
      both('<circle cx="51" cy="31" r="7.5" ' + st(P.goldDk) + '/><circle cx="51" cy="31" r="4.6" fill="#a9c4c2" stroke="' + INK + '" stroke-width="1.2"/><path d="M49 29 l2 -1.5" stroke="#fff" stroke-width="1.2"/>') +
      '<circle cx="28" cy="70" r="2.5" fill="' + spot + '"/><circle cx="92" cy="64" r="3" fill="' + spot + '"/><circle cx="98" cy="72" r="1.8" fill="' + spot + '"/><circle cx="22" cy="60" r="1.8" fill="' + spot + '"/>' +
      '<ellipse cx="26" cy="58" rx="7" ry="3.5" fill="' + soot + '" opacity=".4"/><ellipse cx="92" cy="54" rx="5" ry="2.5" fill="' + soot + '" opacity=".35"/><ellipse cx="64" cy="48" rx="4" ry="2" fill="' + soot + '" opacity=".35"/>' +
      '<circle cx="55" cy="60" r="1.4" fill="' + INK + '"/><circle cx="65" cy="60" r="1.4" fill="' + INK + '"/>' +
      face({ lx: 34, rx: 86, ey: 45, er: 4.4, sclera: true, browY: 34, browColor: P.char, mx: 60, my: 70, mw: 40, lid: skin }, e);
  };

  C.nibbles = function (e) {
    var fur = '#d8c3a0', pink = '#d79c96', white = '#f6eedf', tweed = '#7a6234';
    var head = 'M32 62 C32 44 44 36 60 36 C76 36 88 44 88 62 C88 80 76 92 60 92 C44 92 32 80 32 62Z';
    var teeth = (e === 'shocked' || e === 'happy') ? '' : '<rect x="57" y="78" width="3" height="4.5" rx=".6" ' + st('#fff') + ' stroke-width="1"/><rect x="60" y="78" width="3" height="4.5" rx=".6" ' + st('#fff') + ' stroke-width="1"/>';
    return '' +
      '<path d="M14 122 C16 104 32 94 60 94 C88 94 104 104 106 122Z" ' + st('#efe6d2') + '/>' +
      '<path d="M18 122 C22 110 30 102 40 98 M102 122 C98 110 90 102 80 98" fill="none" stroke="' + P.goldDk + '" stroke-width="2"/>' +
      '<path d="M60 104 V112" stroke="' + P.goldDk + '" stroke-width="1.6"/><circle cx="60" cy="116" r="4.6" ' + st(P.goldLt) + ' stroke-width="1.4"/>' +
      [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) { var r = a * Math.PI / 180; return '<path d="M' + (60 + 6 * Math.cos(r)).toFixed(1) + ' ' + (116 + 6 * Math.sin(r)).toFixed(1) + ' L' + (60 + 8.5 * Math.cos(r)).toFixed(1) + ' ' + (116 + 8.5 * Math.sin(r)).toFixed(1) + '" stroke="' + P.goldDk + '" stroke-width="1.4"/>'; }).join('') +
      '<path d="M42 42 C33 26 32 6 41 3 C50 0 55 22 53 42Z" ' + st(fur) + '/><path d="M44 37 C39 25 38 11 42 8 C46 7 49 22 49 37Z" fill="' + pink + '"/>' +
      '<path d="M67 42 C69 22 76 6 85 8 C94 10 87 28 78 44Z" ' + st(fur) + '/><path d="M70 39 C73 25 78 13 83 13 C87 15 82 29 76 40Z" fill="' + pink + '"/>' +
      '<path d="' + head + '" ' + st(fur) + '/>' + shade(head) +
      '<path d="M34 47 C36 36 48 30 60 30 C72 30 84 36 86 47 C76 43 44 43 34 47Z" ' + st('#efe6d2') + '/>' +
      '<path d="M35 46 C46 42 74 42 85 46" fill="none" stroke="' + P.goldDk + '" stroke-width="2.2"/>' +
      '<circle cx="60" cy="37" r="3.4" ' + st(P.goldLt) + ' stroke-width="1.2"/>' +
      '<ellipse cx="60" cy="76" rx="13" ry="10" fill="' + white + '"/>' +
      '<path d="M57 70 L63 70 L60 73.5Z" ' + st(pink) + ' stroke-width="1.4"/>' +
      whiskers(60, 74, 16, 3) + teeth +
      face({ lx: 48, rx: 72, ey: 59, er: 3.4, browY: 52, mx: 60, my: 77, mw: 9, lid: fur }, e) +
      '<path d="M36 92 C48 99 72 99 84 92 L86 100 C72 106 48 106 34 100Z" ' + st('#24483a') + '/>' +
      '<path d="M40 100 L36 122 L46 122 L48 103Z M80 100 L84 122 L74 122 L72 103Z" ' + st('#24483a') + '/>' +
      '<path d="M39 112 h8 M73 112 h8" stroke="' + P.goldLt + '" stroke-width="2"/>';
  };

  C.squeak = function (e) {
    var fur = '#7b7570', pink = '#cf9a96', coat = '#8a5a33', hat = '#4a3426';
    var head = 'M34 58 C34 44 46 38 60 38 C74 38 86 44 86 58 C86 68 76 76 70 82 L63 90 L57 90 L50 82 C44 76 34 68 34 58Z';
    var teeth = (e === 'shocked') ? '' : '<rect x="57.3" y="91" width="2.6" height="4" rx=".5" ' + st('#fff') + ' stroke-width="1"/><rect x="60" y="91" width="2.6" height="4" rx=".5" ' + st('#fff') + ' stroke-width="1"/>';
    return '' +
      '<path d="M12 122 C14 102 30 92 60 92 C90 92 106 102 108 122Z" ' + st(coat) + '/>' +
      '<path d="M57 96 L63 96 L63 122 L57 122Z" fill="#9c8048"/>' +
      '<circle cx="66" cy="104" r="2" ' + st('#6b5530') + '/>' +
      both('<path d="M34 96 L44 76 L57 98 L46 104Z" ' + st('#a06a3e') + '/>') +
      '<path d="M16 112 Q60 104 104 112 L104 118 Q60 110 16 118Z" ' + st('#3a2418') + '/><rect x="55" y="108" width="10" height="8" rx="1.5" fill="none" stroke="' + P.goldLt + '" stroke-width="2"/>' +
      '<path d="M26 114 C22 116 22 122 26 122 L36 122 C40 122 40 116 36 114Z" ' + st('#c99a6a') + ' stroke-width="1.6"/><path d="M84 114 C80 116 80 122 84 122 L94 122 C98 122 98 116 94 114Z" ' + st('#c99a6a') + ' stroke-width="1.6"/>' +
      '<circle cx="31" cy="117" r="1.6" fill="' + P.goldLt + '"/><circle cx="89" cy="117" r="1.6" fill="' + P.goldLt + '"/>' +
      both('<circle cx="32" cy="44" r="12" ' + st(fur) + '/><circle cx="32" cy="44" r="7" fill="' + pink + '"/>') +
      '<path d="' + head + '" ' + st(fur) + '/>' + shade(head) +
      '<path d="M50 76 C54 72 66 72 70 76 L63 90 L57 90Z" fill="#9a948e"/>' +
      '<circle cx="60" cy="88" r="3.6" ' + st(pink) + ' stroke-width="1.5"/>' +
      whiskers(60, 86, 22, 5) +
      face({ lx: 50, rx: 70, ey: 56, er: 3, browY: 49, mx: 60, my: 92, mw: 7, lid: fur, look: e === 'neutral' ? 1.5 : 0, noMouth: true }, e) + teeth +
      (e === 'happy' || e === 'shocked' ? mouth({ mx: 60, my: 93, mw: 7 }, e) : '') +
      '<path d="M37 39 C37 24 46 17 60 17 C74 17 83 24 83 39Z" ' + st(hat) + '/>' +
      '<path d="M52 19 Q60 25 68 19" fill="none" stroke="#1f1a18" stroke-width="1.6"/>' +
      '<path d="M37 32 L83 32 L83 39 L37 39Z" fill="' + P.burg + '" stroke="' + INK + '" stroke-width="1.6"/>' +
      '<g transform="rotate(14 74 26)"><rect x="69" y="17" width="12" height="15" ' + st(P.parch) + ' stroke-width="1.4"/><path d="M71.5 21 h7 M71.5 24 h7 M71.5 27 h5" stroke="' + P.burg + '" stroke-width="1"/></g>' +
      '<ellipse cx="60" cy="40" rx="34" ry="5.5" ' + st(hat) + '/>' +
      '<path d="M40 34 C30 22 34 6 46 2 C42 10 42 22 46 32Z" ' + st('#24483a') + ' stroke-width="1.6"/><path d="M42 30 C38 20 40 10 45 5" fill="none" stroke="#4b7a56" stroke-width="1.2"/>';
  };

  var EXPRS = ['neutral', 'happy', 'shocked', 'angry', 'smug', 'sad'];

  function charSVG(id, expr, opts) {
    opts = opts || {};
    var f = C[id] || C.finch;
    var body = f(EXPRS.indexOf(expr) >= 0 ? expr : 'neutral');
    var defs = opts.standalone ? '<defs>' + DEFS + '</defs>' : '';
    var filt = opts.flat ? '' : ' filter="url(#hat-ink)"';
    return dedupe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 122" class="char ' + (opts.cls || '') + '" aria-hidden="true">' + defs + '<g' + filt + '>' + body + '</g></svg>');
  }

  /* ---------- treasures (viewBox 0 0 160 120) ---------- */
  function sparkle(x, y, r) {
    return '<path d="M' + x + ' ' + (y - r) + ' Q' + (x + r * 0.2) + ' ' + (y - r * 0.2) + ' ' + (x + r) + ' ' + y + ' Q' + (x + r * 0.2) + ' ' + (y + r * 0.2) + ' ' + x + ' ' + (y + r) +
      ' Q' + (x - r * 0.2) + ' ' + (y + r * 0.2) + ' ' + (x - r) + ' ' + y + ' Q' + (x - r * 0.2) + ' ' + (y - r * 0.2) + ' ' + x + ' ' + (y - r) + 'Z" fill="#fff4c2" stroke="' + P.goldDk + '" stroke-width="1"/>';
  }
  var G = 'url(#hat-goldg)';
  var T = {};
  T.flush =
    '<ellipse cx="80" cy="110" rx="46" ry="6" fill="#000" opacity=".15"/>' +
    '<rect x="58" y="16" width="46" height="36" rx="5" ' + st(G) + '/>' +
    '<rect x="96" y="24" width="12" height="4" rx="2" ' + st(P.goldLt) + '/>' +
    '<path d="M66 16 L69 3 L76 10 L81 0 L86 10 L93 3 L96 16Z" ' + st(P.goldLt) + '/>' +
    '<circle cx="81" cy="10" r="2" fill="' + P.burg + '"/><circle cx="70" cy="11" r="1.5" fill="' + P.forest + '"/><circle cx="92" cy="11" r="1.5" fill="' + P.forest + '"/>' +
    '<path d="M66 92 L94 92 L102 108 L58 108Z" ' + st(G) + '/>' +
    '<path d="M36 58 L124 58 C124 82 106 96 80 96 C54 96 36 82 36 58Z" ' + st(G) + '/>' +
    '<ellipse cx="80" cy="58" rx="45" ry="9" ' + st(P.goldLt) + '/>' +
    '<ellipse cx="80" cy="58" rx="33" ry="5" fill="#8f6a1e" stroke="' + INK + '" stroke-width="1.6"/>' +
    '<path d="M50 68 Q56 84 72 88" fill="none" stroke="#fff6c8" stroke-width="3" opacity=".7"/>' +
    sparkle(30, 30, 7) + sparkle(130, 50, 5) + sparkle(116, 16, 4);
  T.tub =
    '<ellipse cx="80" cy="110" rx="62" ry="6" fill="#000" opacity=".15"/>' +
    '<circle cx="46" cy="38" r="7" fill="#fff" fill-opacity=".6" stroke="#8fb7c9" stroke-width="1.5"/><circle cx="62" cy="30" r="10" fill="#fff" fill-opacity=".6" stroke="#8fb7c9" stroke-width="1.5"/><circle cx="82" cy="34" r="8" fill="#fff" fill-opacity=".6" stroke="#8fb7c9" stroke-width="1.5"/><circle cx="100" cy="28" r="6" fill="#fff" fill-opacity=".6" stroke="#8fb7c9" stroke-width="1.5"/><circle cx="74" cy="18" r="4" fill="#fff" fill-opacity=".6" stroke="#8fb7c9" stroke-width="1.5"/>' +
    '<path d="M124 46 L124 22 Q124 14 132 14 L138 14" fill="none" stroke="' + P.goldDk + '" stroke-width="5" stroke-linecap="round"/><path d="M124 46 L124 22 Q124 14 132 14 L138 14" fill="none" stroke="' + P.goldLt + '" stroke-width="2.5" stroke-linecap="round"/>' +
    '<path d="M16 48 L144 48 C144 80 122 96 80 96 C38 96 16 80 16 48Z" ' + st(G) + '/>' +
    '<rect x="12" y="42" width="136" height="10" rx="5" ' + st(P.goldLt) + '/>' +
    both('') +
    '<path d="M30 92 Q24 100 22 108 L34 108 Q36 100 40 94Z" ' + st(P.goldLt) + '/><path d="M130 92 Q136 100 138 108 L126 108 Q124 100 120 94Z" ' + st(P.goldLt) + '/>' +
    '<g transform="translate(36 30)"><path d="M0 12 C0 4 8 2 12 6 C14 0 22 0 22 6 C22 10 18 12 16 12Z" ' + st('#f2cf3d') + ' stroke-width="1.6"/><path d="M22 5 L28 6 L22 8Z" fill="#e07b2a" stroke="' + INK + '" stroke-width="1"/><circle cx="18" cy="4" r="1" fill="' + INK + '"/></g>' +
    '<path d="M34 62 Q44 82 66 88" fill="none" stroke="#fff6c8" stroke-width="3" opacity=".7"/>' + sparkle(140, 70, 5);
  T.cheese =
    '<ellipse cx="80" cy="108" rx="62" ry="7" fill="#000" opacity=".15"/>' +
    '<path d="M20 56 L20 84 C20 100 140 100 140 84 L140 56Z" ' + st('#e2ad3e') + '/>' +
    '<ellipse cx="80" cy="56" rx="60" ry="17" ' + st('#f3cd5e') + '/>' +
    '<path d="M80 56 L120 44 L132 64 Z" fill="#c98f26" stroke="' + INK + '" stroke-width="' + SW + '"/>' +
    '<path d="M120 44 L120 72 L132 92 L132 64Z" fill="#e2ad3e" stroke="' + INK + '" stroke-width="' + SW + '"/>' +
    '<path d="M80 56 L80 86 L120 72 L120 44Z" fill="#f0c454" stroke="' + INK + '" stroke-width="' + SW + '"/>' +
    '<ellipse cx="94" cy="64" rx="4" ry="3" fill="#c98f26"/><ellipse cx="108" cy="58" rx="3" ry="2.5" fill="#c98f26"/><ellipse cx="100" cy="76" rx="2.5" ry="2" fill="#c98f26"/>' +
    '<ellipse cx="44" cy="54" rx="6" ry="3" fill="#d89f35"/><ellipse cx="62" cy="62" rx="4" ry="2" fill="#d89f35"/><ellipse cx="40" cy="80" rx="4" ry="5" fill="#c98f26"/><ellipse cx="60" cy="88" rx="3" ry="4" fill="#c98f26"/>' +
    '<path d="M20 70 Q80 104 140 70" fill="none" stroke="#6e6a66" stroke-width="3" stroke-dasharray="6 3"/>' +
    '<g transform="translate(70 80)"><rect x="0" y="6" width="18" height="14" rx="2" ' + st('#8c8a86') + '/><path d="M4 6 V2 a5 5 0 0 1 10 0 V6" fill="none" stroke="' + INK + '" stroke-width="2.4"/><circle cx="9" cy="13" r="2" fill="' + INK + '"/></g>' +
    '<path d="M30 24 q4 -8 0 -14 M44 20 q4 -8 0 -14" fill="none" stroke="#9aa86a" stroke-width="2" opacity=".7"/>' + sparkle(134, 30, 5);
  T.goose =
    '<ellipse cx="80" cy="110" rx="44" ry="6" fill="#000" opacity=".15"/>' +
    '<path d="M70 108 l-6 0 l3 -10 M90 108 l6 0 l-3 -10" fill="#e07b2a" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M40 74 C40 58 60 52 82 56 C100 58 118 64 124 76 C118 74 112 76 110 80 C106 94 88 100 70 98 C52 96 40 88 40 74Z" ' + st('#f8f4ea') + '/>' +
    '<path d="M62 70 C74 64 92 66 104 76" fill="none" stroke="#cfc7b4" stroke-width="2"/>' +
    '<path d="M54 64 C52 46 56 30 64 24 C70 20 78 22 80 28" fill="none" stroke="' + INK + '" stroke-width="15" stroke-linecap="round"/>' +
    '<path d="M54 64 C52 46 56 30 64 24 C70 20 78 22 80 28" fill="none" stroke="#f8f4ea" stroke-width="10.6" stroke-linecap="round"/>' +
    '<path d="M78 24 L96 28 L80 34Z" fill="#e07b2a" stroke="' + INK + '" stroke-width="2" stroke-linejoin="round"/><path d="M80 30 L92 30" stroke="' + INK + '" stroke-width="1.2"/>' +
    '<circle cx="72" cy="24" r="2" fill="' + INK + '"/><path d="M67 18 L76 21" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M62 18 L64 8 L68 14 L71 6 L74 14 L78 9 L77 19Z" ' + st(P.goldLt) + ' stroke-width="1.6"/>' +
    '<path d="M102 20 l10 -6 M104 28 l12 0 M102 36 l10 6" stroke="' + INK + '" stroke-width="2.2" stroke-linecap="round"/>' +
    '<ellipse cx="128" cy="100" rx="7" ry="9" ' + st(G) + '/>' + sparkle(140, 86, 4);
  T.pants =
    '<path d="M4 18 Q80 30 156 18" fill="none" stroke="#6e6a66" stroke-width="1.8"/>' +
    '<path d="M38 26 L122 26 L128 96 L90 96 L80 66 L70 96 L32 96Z" ' + st(P.cream) + '/>' +
    '<rect x="38" y="24" width="84" height="12" ' + st(P.burg) + '/>' +
    '<path d="M50 50 c-3 -4 -9 0 -5 5 l5 4 l5 -4 c4 -5 -2 -9 -5 -5Z" fill="' + P.burg + '"/><path d="M104 72 c-3 -4 -9 0 -5 5 l5 4 l5 -4 c4 -5 -2 -9 -5 -5Z" fill="' + P.burg + '"/><path d="M86 48 c-2 -3 -6 0 -3.5 3.5 l3.5 2.5 l3.5 -2.5 c2.5 -3.5 -1.5 -6.5 -3.5 -3.5Z" fill="' + P.burg + '"/><path d="M46 80 c-2 -3 -6 0 -3.5 3.5 l3.5 2.5 l3.5 -2.5 c2.5 -3.5 -1.5 -6.5 -3.5 -3.5Z" fill="' + P.burg + '"/>' +
    '<path d="M66 50 L68 44 L71 48 L73 43 L75 48 L78 44 L80 50Z" fill="' + P.gold + '" stroke="' + INK + '" stroke-width="1"/><path d="M106 44 L108 38 L111 42 L113 37 L115 42 L118 38 L120 44Z" fill="' + P.gold + '" stroke="' + INK + '" stroke-width="1"/>' +
    '<rect x="46" y="14" width="6" height="18" rx="2" ' + st('#b08a5a') + ' stroke-width="1.6"/><rect x="108" y="14" width="6" height="18" rx="2" ' + st('#b08a5a') + ' stroke-width="1.6"/>' +
    '<path d="M60 36 L60 30 M100 36 L100 30" stroke="' + P.goldLt + '" stroke-width="2"/>' + sparkle(20, 60, 5) + sparkle(142, 50, 6);
  T.bread =
    '<g opacity=".8">' + [0, 30, 60, 90, 120, 150].map(function (a) { return '<path d="M80 62 L' + (80 + 70 * Math.cos(a * Math.PI / 180)).toFixed(1) + ' ' + (62 - 52 * Math.sin(a * Math.PI / 180)).toFixed(1) + '" stroke="#f3d77a" stroke-width="5" opacity=".55"/>'; }).join('') + '</g>' +
    '<ellipse cx="80" cy="66" rx="64" ry="40" fill="url(#hat-glow)"/>' +
    '<path d="M22 92 C22 80 40 74 80 74 C120 74 138 80 138 92 C138 104 120 108 80 108 C40 108 22 104 22 92Z" ' + st(P.burg) + '/>' +
    '<path d="M22 92 l-6 10 M138 92 l6 10" stroke="' + P.gold + '" stroke-width="3" stroke-linecap="round"/><circle cx="15" cy="104" r="3" fill="' + P.gold + '"/><circle cx="145" cy="104" r="3" fill="' + P.gold + '"/>' +
    '<path d="M32 80 C32 50 52 38 80 38 C108 38 128 50 128 80 C128 88 32 88 32 80Z" ' + st('#c48a3e') + '/>' +
    '<path d="M52 52 L60 62 M70 46 L78 58 M90 46 L96 58 M108 52 L112 62" stroke="#8a5a24" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M46 56 Q60 44 78 44" fill="none" stroke="#e8b66a" stroke-width="3" opacity=".8"/>' +
    '<path d="M80 80 L68 70 L68 90Z M80 80 L92 70 L92 90Z" ' + st(P.gold) + ' stroke-width="1.6"/><circle cx="80" cy="80" r="3.5" ' + st(P.goldLt) + ' stroke-width="1.4"/>' +
    sparkle(30, 30, 6) + sparkle(132, 28, 5);

  var LOOT = { crown: 'loot/crown.webp', dagger: 'loot/dagger.webp', goblet: 'loot/goblet.webp', boots: 'loot/boots.webp', rock: 'loot/rock.webp',
    bread: 'loot/bread.webp', hourglass: 'loot/hourglass.webp', sword: 'loot/sword.webp', rose: 'loot/rose.webp' };
  function treasureSVG(id, cls) {
    if (LOOT[id]) return '<span class="lootcard ' + id + ' ' + (cls || '') + '"><img src="' + LOOT[id] + '" alt="" draggable="false"></span>';
    return dedupe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" class="treasure ' + (cls || '') + '" aria-hidden="true"><g filter="url(#hat-ink)">' + (T[id] || T.flush) + '</g></svg>');
  }

  /* ---------- action icons (viewBox 0 0 64 64) ---------- */
  var I = {};
  I.HELP =
    '<path d="M32 6 L54 14 C54 34 46 50 32 58 C18 50 10 34 10 14Z" ' + st(P.forestLt) + '/>' +
    '<path d="M32 12 L48 18 C48 34 42 46 32 52 C22 46 16 34 16 18Z" fill="none" stroke="#a8c7a0" stroke-width="1.6"/>' +
    '<path d="M32 42 C20 33 22 22 28 22 C30.5 22 32 24 32 26 C32 24 33.5 22 36 22 C42 22 44 33 32 42Z" ' + st('#f3e7cc') + '/>';
  I.STEAL =
    '<path d="M18 30 C14 38 14 52 22 56 C30 60 42 60 48 54 C54 46 50 34 44 30Z" ' + st('#a0703f') + '/>' +
    '<path d="M20 30 C24 26 40 26 44 30" fill="none" stroke="' + INK + '" stroke-width="2.4"/><path d="M26 27 L22 20 L30 24 L32 18 L36 24 L42 20 L38 27" ' + st('#a0703f') + '/>' +
    '<text x="31" y="49" font-family="Georgia,serif" font-size="13" font-weight="700" text-anchor="middle" fill="' + P.goldLt + '" stroke="' + INK + '" stroke-width=".6">G</text>' +
    '<path d="M60 8 C52 10 46 16 44 22 L40 22 C38 22 36 26 40 28 L48 30 C52 30 56 24 58 18Z" ' + st(P.burg) + '/>' +
    '<path d="M40 22 q-4 1 -3 4 M42 25 q-4 1 -3 4" fill="none" stroke="' + INK + '" stroke-width="1.6"/>';
  I.GUARD =
    '<path d="M16 34 C12 42 12 54 20 58 C28 62 40 62 46 56 C52 48 50 38 44 34Z" ' + st('#a0703f') + '/>' +
    '<path d="M18 34 C22 30 38 30 44 34" fill="none" stroke="' + INK + '" stroke-width="2.4"/>' +
    '<path d="M36 22 V14 a10 10 0 0 1 20 0 V22" fill="none" stroke="' + INK + '" stroke-width="6"/><path d="M36 22 V14 a10 10 0 0 1 20 0 V22" fill="none" stroke="#8b93a8" stroke-width="3"/>' +
    '<rect x="30" y="22" width="32" height="26" rx="4" ' + st('#3c4c72') + '/>' +
    '<circle cx="46" cy="33" r="3.5" fill="' + INK + '"/><path d="M46 35 V42" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>';
  I.FORFEIT =
    '<rect x="10" y="18" width="44" height="30" rx="3" ' + st(P.parch) + '/><path d="M10 18 L32 36 L54 18" fill="none" stroke="' + INK + '" stroke-width="2.2"/>' +
    '<path d="M20 52 L44 12" stroke="' + P.burg + '" stroke-width="4" stroke-linecap="round"/>';
  I.SEAL =
    '<rect x="8" y="16" width="48" height="32" rx="3" ' + st(P.parch) + '/><path d="M8 16 L32 34 L56 16" fill="none" stroke="' + INK + '" stroke-width="2.2"/>' +
    '<circle cx="32" cy="36" r="8" ' + st(P.burg) + '/><path d="M28 36 h8 M32 32 v8" stroke="#c46a6a" stroke-width="1.6"/>';
  I.COIN = '<circle cx="32" cy="32" r="24" ' + st(G) + '/><circle cx="32" cy="32" r="17" fill="none" stroke="' + P.goldDk + '" stroke-width="2"/><text x="32" y="40" font-family="Georgia,serif" font-size="22" font-weight="700" text-anchor="middle" fill="' + P.goldDk + '">C</text>';
  I.SHIELD = '<path d="M32 4 L56 12 C56 34 48 52 32 60 C16 52 8 34 8 12Z" ' + st('#a8b7d4') + ' stroke-width="3"/><path d="M32 12 L48 18 C48 34 42 46 32 52 C22 46 16 34 16 18Z" fill="#dbe3f0" opacity=".8"/>';
  I.PAW = '<path d="M8 40 C14 26 30 22 44 26 L56 22 C60 22 62 28 56 30 L48 34 C52 36 54 42 48 44 L30 46 C20 48 12 46 8 40Z" ' + st('#3a3330') + '/>';
  I.SOUND_ON = '<path d="M12 24 H22 L34 14 V50 L22 40 H12Z" ' + st(P.parch) + '/><path d="M42 22 Q48 32 42 42 M48 16 Q58 32 48 48" fill="none" stroke="' + INK + '" stroke-width="3" stroke-linecap="round"/>';
  I.SOUND_OFF = '<path d="M12 24 H22 L34 14 V50 L22 40 H12Z" ' + st(P.parch) + '/><path d="M42 24 L56 40 M56 24 L42 40" stroke="' + INK + '" stroke-width="3.4" stroke-linecap="round"/>';

  function iconSVG(id, cls) {
    return dedupe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" class="icon ' + (cls || '') + '" aria-hidden="true">' + (I[id] || '') + '</svg>');
  }

  function installDefs() {
    if (document.getElementById('hat-defs')) return;
    var d = document.createElement('div');
    d.id = 'hat-defs';
    d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    d.innerHTML = '<svg width="0" height="0"><defs>' + DEFS + '</defs></svg>';
    document.body.appendChild(d);
  }

  /* Painted portraits (public/portraits/<id>-<expr>.webp). happy maps to smug, sad to shocked. */
  var PEXPR = { neutral: 'neutral', smug: 'smug', happy: 'smug', shocked: 'shocked', sad: 'shocked', angry: 'angry' };
  var PIDS = ['finch', 'brick', 'mags', 'pip', 'velvet', 'boom', 'nibbles', 'squeak'];
  function portraitURL(id, expr) { return 'portraits/' + (PIDS.indexOf(id) >= 0 ? id : 'finch') + '-' + (PEXPR[expr] || 'neutral') + '.webp'; }
  function portrait(id, expr, cls) { return '<img class="port ' + (cls || '') + '" src="' + portraitURL(id, expr) + '" alt="" draggable="false" decoding="async">'; }
  function allPortraits() { var o = []; PIDS.forEach(function (c) { ['neutral', 'smug', 'shocked', 'angry'].forEach(function (e) { o.push('portraits/' + c + '-' + e + '.webp'); }); }); return o; }
  window.HATArt = { portrait: portrait, portraitURL: portraitURL, allPortraits: allPortraits, charSVG: charSVG, treasureSVG: treasureSVG, iconSVG: iconSVG, installDefs: installDefs, LOOT: LOOT, DEFS: DEFS, PALETTE: P, EXPRS: EXPRS, TREASURE_BODY: T, CHAR_BODY: C };
})();
