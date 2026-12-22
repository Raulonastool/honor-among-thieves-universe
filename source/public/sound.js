/* Sound: synthesized effects + the theme music (The Rogue's Waltz). Volumes and mute persist. */
(function () {
  'use strict';
  var ctx = null, master = null;
  var muted = localStorage.getItem('hat:muted') === '1';
  var vol = { music: 0.6, sfx: 0.8 };
  try { var sv = JSON.parse(localStorage.getItem('hat:vol') || 'null'); if (sv) { vol.music = clamp(sv.music); vol.sfx = clamp(sv.sfx); } } catch (e) {}
  function clamp(x) { x = Number(x); return isFinite(x) ? Math.max(0, Math.min(1, x)) : 0.6; }
  var music = null, musicGain = null, musicNode = null, duck = 1, listeners = [];
  function saveVol() { try { localStorage.setItem('hat:vol', JSON.stringify(vol)); } catch (e) {} listeners.forEach(function (f) { f(); }); }

  function recoverStalledAudio(c) {
    var last = -1, restarting = false, resuming = false;
    var timer = setInterval(async function () {
      if (c.state === 'closed') { clearInterval(timer); return; }
      if (document.hidden) { last = -1; return; }
      if (restarting) {
        if (resuming) return;
        resuming = true; last = -1;
        try { await c.resume(); restarting = false; } catch (e) {} finally { resuming = false; }
        return;
      }
      if (c.state !== 'running') { last = -1; return; }
      if (c.currentTime === last) { restarting = true; await c.suspend(); return; }
      last = c.currentTime;
    }, 1000);
  }

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5 * vol.sfx;
    master.connect(ctx.destination);
    recoverStalledAudio(ctx);
    return ctx;
  }

  /* ---- theme music: an <audio> element routed through Web Audio so volume works on iPhone too ---- */
  function musicTarget() { return muted ? 0 : 0.55 * vol.music * vol.music * duck; }
  function applyMusic(fadeS) {
    if (!music) return;
    var t = musicTarget();
    if (musicGain && ctx) {
      var now = ctx.currentTime;
      musicGain.gain.cancelScheduledValues(now);
      musicGain.gain.setValueAtTime(musicGain.gain.value, now);
      musicGain.gain.linearRampToValueAtTime(t, now + (fadeS == null ? 0.4 : fadeS));
    } else music.volume = Math.min(1, t * 1.6);
    if (t > 0 && !document.hidden) { var p = music.play(); if (p && p.catch) p.catch(function () {}); }
    else if (t === 0) setTimeout(function () { if (musicTarget() === 0 && music) music.pause(); }, ((fadeS == null ? 0.4 : fadeS) * 1000) + 50);
  }
  function startMusic() {
    if (muted || vol.music === 0) return;
    if (!music) {
      music = new Audio('audio/rogues-waltz.mp3');
      music.loop = true; music.preload = 'auto';
      try {
        if (ensure() && ctx.createMediaElementSource) {
          musicNode = ctx.createMediaElementSource(music);
          musicGain = ctx.createGain(); musicGain.gain.value = 0;
          musicNode.connect(musicGain); musicGain.connect(ctx.destination);
        }
      } catch (e) { musicGain = null; }
      applyMusic(2.5); // gentle fade-in
      return;
    }
    applyMusic();
  }
  document.addEventListener('visibilitychange', function () {
    if (!music) return;
    if (document.hidden) music.pause(); else if (musicTarget() > 0) applyMusic(1);
  });
  ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { if (!muted) { ensure(); startMusic(); } }, { passive: true }); });

  function tone(freq, start, dur, type, vol, glide) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, start);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(master);
    o.start(start); o.stop(start + dur + 0.05);
  }
  function noise(start, dur, vol, freq, q) {
    var len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq || 1800; f.Q.value = q || 0.8;
    g.gain.value = vol || 0.25;
    src.connect(f); f.connect(g); g.connect(master); src.start(start);
  }

  var S = {
    coin: function (t) { tone(1568, t, 0.09, 'square', 0.08); tone(2093, t + 0.06, 0.22, 'triangle', 0.14); },
    coins: function (t) { for (var i = 0; i < 4; i++) S.coin(t + i * 0.07); },
    slide: function (t) { noise(t, 0.18, 0.22, 900, 0.6); },
    paper: function (t) { noise(t, 0.12, 0.2, 2600, 1.2); noise(t + 0.1, 0.16, 0.16, 1900, 1); },
    thunk: function (t) { tone(140, t, 0.18, 'sine', 0.4, 70); noise(t, 0.06, 0.2, 500, 1); },
    click: function (t) { tone(660, t, 0.05, 'triangle', 0.08); },
    lock: function (t) { tone(330, t, 0.06, 'square', 0.08); tone(220, t + 0.07, 0.12, 'square', 0.1); noise(t + 0.06, 0.05, 0.2, 3000, 2); },
    sting: function (t) { [196, 233, 277, 311].forEach(function (f, i) { tone(f, t + i * 0.13, 0.35, 'triangle', 0.13); }); tone(156, t + 0.55, 0.6, 'sawtooth', 0.05); },
    flourish: function (t) { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, t + i * 0.09, 0.3, 'triangle', 0.14); }); tone(1319, t + 0.4, 0.6, 'sine', 0.1); },
    sad: function (t) { [392, 370, 349].forEach(function (f, i) { tone(f, t + i * 0.32, 0.34, 'sawtooth', 0.06); }); tone(330, t + 0.96, 0.9, 'sawtooth', 0.06, 300); },
    pop: function (t) { tone(520, t, 0.08, 'sine', 0.15, 900); },
    chest: function (t) { tone(95, t, 0.5, 'sawtooth', 0.05, 160); noise(t, 0.35, 0.14, 700, 4); noise(t + 0.3, 0.08, 0.2, 400, 1);
      [1319, 1568, 1976, 2637].forEach(function (f, i) { tone(f, t + 0.42 + i * 0.07, 0.5, 'sine', 0.06); }); },
    chime: function (t) { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, t + i * 0.11, 1.4, 'sine', 0.07); tone(f * 2, t + i * 0.11, 0.6, 'sine', 0.02); }); },
    crackle: function (t) { for (var i = 0; i < 3; i++) noise(t + Math.random() * 0.25, 0.015 + Math.random() * 0.03, 0.05 + Math.random() * 0.08, 1800 + Math.random() * 2500, 3); }
  };

  window.HATSound = {
    play: function (name, delay) {
      if (muted || vol.sfx === 0 || !S[name]) return;
      if (!ensure()) return;
      try { S[name](ctx.currentTime + (delay || 0) / 1000 + 0.01); } catch (e) {}
    },
    isMuted: function () { return muted; },
    setMuted: function (m) {
      muted = !!m; localStorage.setItem('hat:muted', muted ? '1' : '0');
      if (!muted) { ensure(); startMusic(); }
      if (master) master.gain.value = muted ? 0 : 0.5 * vol.sfx;
      applyMusic(); saveVol();
    },
    getVolume: function () { return { music: vol.music, sfx: vol.sfx }; },
    setVolume: function (kind, v) {
      if (kind !== 'music' && kind !== 'sfx') return;
      vol[kind] = clamp(v);
      if (vol[kind] > 0 && muted) { muted = false; localStorage.setItem('hat:muted', '0'); }
      if (master) master.gain.value = muted ? 0 : 0.5 * vol.sfx;
      if (kind === 'music') { if (!music) startMusic(); else applyMusic(0.15); }
      saveVol();
    },
    /** Lower the music under dramatic moments (the reveal). */
    duck: function (on) { duck = on ? 0.4 : 1; applyMusic(on ? 0.6 : 1.5); },
    onChange: function (f) { listeners.push(f); },
    /** Quiet fireplace crackle while in the tavern (home and lobby). Follows the effects volume. */
    ambience: function (on) {
      clearInterval(this._amb); this._amb = null;
      if (!on) return;
      var self = this;
      this._amb = setInterval(function () {
        if (muted || vol.sfx === 0 || document.hidden || !ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.55) try { S.crackle(ctx.currentTime + 0.01); } catch (e) {}
      }, 420);
    },
    musicState: function () { return music ? { playing: !music.paused, time: Math.round(music.currentTime * 10) / 10, gain: musicGain ? Math.round(musicGain.gain.value * 100) / 100 : null } : null; }
  };
})();
