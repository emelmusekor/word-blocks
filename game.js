/* 단어 블록 — 그리기·소리·입력 */
(function () {
'use strict';
var ROWS = CORE.ROWS;
var cv = document.getElementById('cv'), ctx = cv.getContext('2d');
var bgc = document.getElementById('bg'), bctx = bgc.getContext('2d');
var DPR = 1, W = 0, H = 0, L = {};
var WB = window.WB = { S: null, skin: 'candy', grade: 4, snd: true, nosnd: false, auto: null, fast: 1, onEnd: null, paused: false, bot: null };
var fx = [], texts = [], flashes = [], shake = 0, streak = null, clearBand = 0, bossHit = 0, bolt = 0, mood = { t: 0, k: 'idle' }, tNow = 0;
var PAL = ['#ff6b5a', '#ffb13c', '#43c46b', '#3fb8ff', '#9a6bff', '#ff5fa8'];

/* ---------------- 소리 ---------------- */
var AC = null;
function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } } if (AC && AC.state === 'suspended') AC.resume(); return AC; }
function tone(f, d, type, vol, f2, when) {
  if (!WB.snd || WB.auto) return; var a = ac(); if (!a) return;
  var t = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.02);
}
function noise(d, vol, lp) {
  if (!WB.snd || WB.auto) return; var a = ac(); if (!a) return;
  var n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0);
  for (var i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n);
  var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); f.type = 'lowpass'; f.frequency.value = lp || 600;
  g.gain.value = vol || 0.25; s.buffer = b; s.connect(f); f.connect(g); g.connect(a.destination); s.start();
}
var SFX = {
  move: function () { tone(740, 0.04, 'square', 0.05); },
  drop: function () { tone(170, 0.12, 'sine', 0.3, 60); noise(0.08, 0.12, 900); },
  ok: function (c) { var b = 523 * Math.pow(2, Math.min(c, 12) / 12); tone(b, 0.12, 'triangle', 0.2); tone(b * 1.25, 0.12, 'triangle', 0.18, 0, 0.07); tone(b * 1.5, 0.2, 'triangle', 0.16, 0, 0.14); },
  bad: function () { tone(200, 0.28, 'sawtooth', 0.12, 110); tone(150, 0.3, 'square', 0.06, 90); },
  garbage: function () { noise(0.35, 0.35, 260); tone(90, 0.3, 'sine', 0.25, 50); },
  level: function () { tone(440, 0.3, 'triangle', 0.15, 880); },
  warn: function () { tone(880, 0.09, 'square', 0.08); tone(880, 0.09, 'square', 0.08, 0, 0.16); },
  win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.25, 'triangle', 0.2, 0, i * 0.12); }); },
  lose: function () { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0.3, 'triangle', 0.16, 0, i * 0.16); }); },
  beat: function () { tone(70, 0.12, 'sine', 0.3, 45); },
  rot: function () { tone(520, 0.05, 'triangle', 0.08, 780); },
  crack: function () { noise(0.2, 0.3, 1500); },
  gold: function () { [1047, 1319, 1568].forEach(function (f, i) { tone(f, 0.12, 'sine', 0.12, 0, i * 0.05); }); }
};
WB.sfx = SFX;

/* ---------------- 영어 읽어 주기 ---------------- */
var voice = null, voiceOK = !!window.speechSynthesis, noVoice = false, sayN = 0, heardN = 0;
WB.mute = function () { return WB.nosnd || !WB.snd; }; // 소리를 못 듣는 때: 듣기 블록을 글자로
function pickVoice() { try { var vs = speechSynthesis.getVoices(); voice = vs.filter(function (v) { return /^en(-|_)US/i.test(v.lang); })[0] || vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null; } catch (e) {} if (voice && noVoice) { noVoice = false; WB.setNoSnd(false, true); } }
if (voiceOK) { pickVoice(); try { speechSynthesis.onvoiceschanged = pickVoice; } catch (e) {} }
setTimeout(function () { pickVoice(); if (!voice && !WB.auto && !WB.nosnd) { WB.setNoSnd(true, true); noVoice = true; } }, 2500);
/* ask: 학생이 '다시 듣기'를 누른 때. 소리를 껐으면 저절로 읽지 않아요 */
WB.say = function (t, ask) {
  if (!t || !voiceOK || WB.auto || (!WB.snd && !ask)) return;
  var my = ++sayN;
  try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.onstart = function () { heardN = my; }; u.lang = 'en-US'; u.rate = WB.grade === 4 ? 0.8 : 0.9; if (voice) u.voice = voice; speechSynthesis.speak(u); } catch (e) {}
  return my;
};
/* 듣기 블록: 3초가 지나도 소리가 시작되지 않는 기기면 글자로 바꿔요 */
function sayListen(t) { var my = WB.say(t); if (my) setTimeout(function () { if (my === sayN && heardN !== my && !document.hidden && !WB.mute()) WB.setNoSnd(true, true); }, 3000); }
WB.voiceOK = function () { return voiceOK && !!voice; };

/* ---------------- 배치 ---------------- */
var LONGK = { smean: 1, blank: 1, qa: 1, slisten: 1 };
function isLong(S) { return S.def.kinds.some(function (k) { return LONGK[k]; }); }
function height(S) { for (var r = 0; r < ROWS; r++) for (var c = 0; c < S.cols; c++) if (S.grid[r][c]) return ROWS - r; return 0; }
WB.height = height;
WB.layout = function () {
  W = innerWidth; H = innerHeight; DPR = Math.min(2, window.devicePixelRatio || 1);
  [cv, bgc].forEach(function (c) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); });
  var S = WB.S, port = W < H * 1.05 || (W < 700 && H > 480);
  document.body.classList.toggle('port', port);
  L.port = port;
  if (!S) { drawBg(bctx, true); return; }
  var cols = S.cols, long = isLong(S);
  var side = port ? 0 : Math.max(170, Math.min(260, W * 0.2));
  var top = port ? (S.boss ? 140 : 94) : 14, bot = port ? (H < 700 ? 74 : 86) : 14, avail = W - 2 * side - (port ? 16 : 30);
  var ch = Math.floor((H - top - bot) / ROWS);
  var cw = Math.min(avail / cols, ch * (long ? 3.2 : 2.2));
  if (port) cw = avail / cols;
  L.side = side; L.ch = ch; L.cw = cw; L.cols = cols; L.top = top;
  L.bx = Math.round((W - cw * cols) / 2); L.by = top; L.wh = ROWS * ch;
  var pl = document.getElementById('pl'), pr = document.getElementById('pr'), ct = document.getElementById('ctl');
  if (port) { pr.style.cssText = 'right:8px;top:8px;width:auto'; pl.style.cssText = 'left:8px;top:8px;width:auto'; ct.style.cssText = 'left:8px;right:8px;bottom:8px;height:' + (bot - 16) + 'px'; }
  else { var pw = side - 24; pl.style.cssText = 'left:12px;top:14px;width:' + pw + 'px'; pr.style.cssText = 'right:12px;top:14px;width:' + pw + 'px'; ct.style.cssText = 'right:12px;bottom:14px;width:' + pw + 'px;height:' + Math.min(170, pw * 0.8) + 'px'; }
  WB.fitTop();
  drawBg(bctx, true);
};
/* 위쪽 띠: 왼쪽 칸이 오른쪽 칸에 가리지 않게, 다음 블록 글자는 칸에 들어가는 가장 큰 크기로 */
WB.fitTop = function () {
  if (L.port) document.getElementById('pl').style.right = document.getElementById('pr').offsetWidth + 14 + 'px';
  document.querySelectorAll('#nx .mb').forEach(function (m) {
    if (m.firstElementChild) return;
    for (var f = 17; f >= 9; f--) { m.style.fontSize = f + 'px'; if (m.scrollHeight <= m.clientHeight && m.scrollWidth <= m.clientWidth) break; }
  });
};
addEventListener('resize', function () { WB.layout(); });

/* ---------------- 배경 ---------------- */
function drawBg(c, full) {
  var w = W, h = H; c.setTransform(DPR, 0, 0, DPR, 0, 0);
  var g6 = WB.grade === 6, t = tNow;
  var gr = c.createLinearGradient(0, 0, 0, h);
  if (g6) { gr.addColorStop(0, '#0d1238'); gr.addColorStop(0.6, '#2a2366'); gr.addColorStop(1, '#4a2a6e'); }
  else { gr.addColorStop(0, '#6fcbff'); gr.addColorStop(0.65, '#bfeaff'); gr.addColorStop(1, '#fff3c9'); }
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
  if (g6) {
    for (var i = 0; i < 70; i++) { var sx = (i * 137.5) % w, sy = (i * 71.3) % (h * 0.6); c.globalAlpha = 0.35 + 0.35 * Math.sin(t * 2 + i); c.fillStyle = '#fff'; c.fillRect(sx, sy, 2, 2); }
    c.globalAlpha = 1;
    c.fillStyle = '#f7f0c8'; c.beginPath(); c.arc(w * 0.82, h * 0.16, Math.min(w, h) * 0.06, 0, 7); c.fill();
    c.fillStyle = '#2a2366'; c.beginPath(); c.arc(w * 0.82 + Math.min(w, h) * 0.025, h * 0.16 - 6, Math.min(w, h) * 0.055, 0, 7); c.fill();
    // 블록 도시
    var bw = Math.max(36, w / 22);
    for (var k = 0; k < w / bw + 1; k++) {
      var bh = h * (0.16 + ((k * 53) % 7) / 26), x = k * bw;
      c.fillStyle = k % 2 ? '#1b1748' : '#221c57'; c.fillRect(x, h - bh, bw - 3, bh);
      for (var yy = h - bh + 10; yy < h - 10; yy += 18) for (var xx = x + 6; xx < x + bw - 12; xx += 12) {
        if (((xx * 7 + yy * 3 + k) % 5) < 2) { c.fillStyle = ((xx + yy + k) % 3) ? '#ffd84a' : '#4de6ff'; c.globalAlpha = 0.55; c.fillRect(xx, yy, 6, 8); }
      }
      c.globalAlpha = 1;
    }
  } else {
    // 구름
    for (var q = 0; q < 5; q++) {
      var cx = ((q * 260 + t * (8 + q * 3)) % (w + 300)) - 150, cy = 40 + q * 37 % 140;
      c.fillStyle = 'rgba(255,255,255,.85)';
      c.beginPath(); c.arc(cx, cy, 26, 0, 7); c.arc(cx + 28, cy - 12, 30, 0, 7); c.arc(cx + 58, cy, 24, 0, 7); c.fill();
    }
    // 언덕
    c.fillStyle = '#8fdc7a'; c.beginPath(); c.moveTo(0, h); for (var x2 = 0; x2 <= w; x2 += 20) c.lineTo(x2, h * 0.82 + Math.sin(x2 / 140) * 24); c.lineTo(w, h); c.fill();
    c.fillStyle = '#62c46a'; c.beginPath(); c.moveTo(0, h); for (x2 = 0; x2 <= w; x2 += 20) c.lineTo(x2, h * 0.9 + Math.sin(x2 / 90 + 2) * 16); c.lineTo(w, h); c.fill();
    // 쌓아 놓은 장난감 블록
    var bs = Math.max(22, Math.min(40, w / 36));
    [[0.04, 3], [0.11, 2], [0.9, 4], [0.96, 2]].forEach(function (p, j) {
      for (var r = 0; r < p[1]; r++) { var px = w * p[0] - bs / 2 + (r % 2) * 4, py = h * 0.86 - (r + 1) * bs; brick(c, px, py, bs, bs, PAL[(j * 2 + r) % 6], 'candy', 0.9); }
    });
  }
}

/* ---------------- 블록 그리기 ---------------- */
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function shade(hex, k) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; var f = function (v) { return Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); }; return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')'; }
function brick(c, x, y, w, h, col, skin, alpha) {
  c.save(); if (alpha != null) c.globalAlpha = alpha;
  var r = Math.min(12, h * 0.22), line = WB.grade === 6 ? '#0b0f2a' : '#2b2f55';
  if (skin === 'neon') {
    rr(c, x + 2, y + 2, w - 4, h - 4, r); c.fillStyle = 'rgba(10,10,40,.85)'; c.fill();
    c.shadowColor = col; c.shadowBlur = 14; c.strokeStyle = col; c.lineWidth = 3; c.stroke(); c.shadowBlur = 0;
    c.restore(); return;
  }
  rr(c, x + 1.5, y + 1.5, w - 3, h - 3, r);
  if (skin === 'wood') {
    var gw = c.createLinearGradient(x, y, x, y + h); gw.addColorStop(0, shade(col, 0.25)); gw.addColorStop(1, shade(col, -0.15)); c.fillStyle = gw; c.fill();
    c.save(); c.clip(); c.strokeStyle = 'rgba(80,40,10,.22)'; c.lineWidth = 2;
    for (var i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x, y + h * (0.2 + i * 0.2)); c.bezierCurveTo(x + w * 0.3, y + h * (0.1 + i * 0.2), x + w * 0.6, y + h * (0.3 + i * 0.2), x + w, y + h * (0.2 + i * 0.2)); c.stroke(); }
    c.restore();
  } else if (skin === 'gem') {
    c.fillStyle = shade(col, -0.1); c.fill();
    var ins = Math.min(w, h) * 0.18; rr(c, x + ins, y + ins, w - ins * 2, h - ins * 2, r * 0.5); c.fillStyle = shade(col, 0.18); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(x + 4, y + 4); c.lineTo(x + ins, y + ins); c.lineTo(x + w - ins, y + ins); c.lineTo(x + w - 4, y + 4); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(x + 4, y + h - 4); c.lineTo(x + ins, y + h - ins); c.lineTo(x + w - ins, y + h - ins); c.lineTo(x + w - 4, y + h - 4); c.fill();
  } else {
    var g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, shade(col, 0.22)); g.addColorStop(1, shade(col, -0.12)); c.fillStyle = g; c.fill();
    c.fillStyle = 'rgba(0,0,0,.16)'; rr(c, x + 1.5, y + h - h * 0.2, w - 3, h * 0.2 - 1.5, r * 0.6); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, x + 7, y + 5, w * 0.4, Math.max(4, h * 0.12), 4); c.fill();
  }
  rr(c, x + 1.5, y + 1.5, w - 3, h - 3, r); c.strokeStyle = line; c.lineWidth = 3; c.stroke();
  c.restore();
}
function wrap(c, text, maxW, maxH, big, minF, weight) {
  var f = big, lines;
  for (; f >= minF; f -= 1) {
    c.font = (weight || '800') + ' ' + f + 'px "Malgun Gothic","Apple SD Gothic Neo",sans-serif';
    lines = []; var words = String(text).split(/\s+/), cur = '';
    for (var i = 0; i < words.length; i++) { var t = cur ? cur + ' ' + words[i] : words[i]; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = t; }
    if (cur) lines.push(cur);
    var wide = lines.some(function (l) { return c.measureText(l).width > maxW; });
    if (lines.length * f * 1.15 <= maxH && !wide) break;
  }
  return { f: Math.max(f, minF), lines: lines };
}
function textIn(c, text, x, y, w, h, big, color, stroke, minF) {
  var r = wrap(c, text, w - 10, h - Math.max(5, Math.min(11, h * 0.16)), big, minF || 10);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  var lh = r.f * 1.15, y0 = y + h / 2 - (r.lines.length - 1) * lh / 2;
  r.lines.forEach(function (l, i) {
    if (stroke) { c.lineJoin = 'round'; c.lineWidth = Math.max(3, r.f * 0.22); c.strokeStyle = stroke; c.strokeText(l, x + w / 2, y0 + i * lh); }
    c.fillStyle = color; c.fillText(l, x + w / 2, y0 + i * lh);
  });
}
function emojiIn(c, e, x, y, w, h, k) { var s = Math.min(w, h) * (k || 0.7); c.font = s + 'px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(e, x + w / 2, y + h / 2 + s * 0.05); }
function speaker(c, x, y, s, col) {
  c.save(); c.translate(x, y); c.scale(s / 24, s / 24); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(3, 9); c.lineTo(7, 9); c.lineTo(12, 5); c.lineTo(12, 19); c.lineTo(7, 15); c.lineTo(3, 15); c.closePath(); c.fill();
  var p = 0.5 + 0.5 * Math.sin(tNow * 6);
  c.globalAlpha = 0.5 + p * 0.5; c.beginPath(); c.arc(13, 12, 4, -1, 1); c.stroke(); c.beginPath(); c.arc(13, 12, 8, -1, 1); c.stroke(); c.restore();
}
var WARM = ['#ff6b5a', '#ff9f2e', '#ff5fa8'], COOL = ['#3fb8ff', '#38b86a', '#8a63f2'];
function cellColor(cl) { if (cl.k === 'g') return WB.grade === 6 ? '#5a5f86' : '#8d93a8'; return (cl.k === 'a' ? WARM : COOL)[cl.id % 3]; }
function cellFace(c, cl, x, y, w, h, falling) {
  var white = '#fff', st = 'rgba(20,20,50,.75)';
  if (cl.k === 'g') return;
  var it = cl.it, b = cl.k === 'a' ? it.block : null, lab = cl.k === 'b' ? it.label : null;
  if (b) {
    if (b.listen) { if (falling && !WB.mute()) speaker(c, x + w / 2 - h * 0.3, y + h * 0.2, h * 0.6, white); else textIn(c, b.alt, x, y, w, h, Math.round(h * 0.4), white, st, 8); }
    else if (b.emoji) emojiIn(c, b.emoji, x, y, w, h, 0.66);
    else textIn(c, b.ko || b.text, x, y, w, h, Math.round(h * 0.42), white, st, 8);
  } else if (lab.t === 'emoji') emojiIn(c, lab.text, x, y, w, h, 0.7);
  else textIn(c, lab.text, x, y, w, h, Math.round(h * 0.4), white, st, 8);
}
function miniHTML(cl) {
  if (!cl) return '';
  var t;
  if (cl.k === 'g') t = '';
  else if (cl.k === 'a') { var b = cl.it.block; t = b.listen ? (WB.mute() ? esc(b.alt) : '🔊') : b.emoji ? '<span style="font-size:24px">' + b.emoji + '</span>' : esc(b.ko || b.text); }
  else { var l = cl.it.label; t = l.t === 'emoji' ? '<span style="font-size:24px">' + l.text + '</span>' : esc(l.text); }
  var plain = String(t).replace(/<[^>]+>/g, ''), fs = plain.length > 30 ? 12 : plain.length > 16 ? 14 : 17;
  return '<span class="mb" style="background:' + cellColor(cl) + ';font-size:' + fs + 'px">' + t + '</span>';
}
WB.nextHTML = function (pc) { return pc ? pc.cells.map(miniHTML).join('') : '?'; };
function esc(s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }

/* ---------------- 효과 ---------------- */
function burst(x, y, col, n, sp) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, v = (sp || 240) * (0.4 + Math.random()); fx.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 0.7 + Math.random() * 0.4, t: 0, col: col, s: 5 + Math.random() * 7, rot: Math.random() * 6 }); } }
function floatText(x, y, s, col, size) { texts.push({ x: x, y: y, s: s, col: col, size: size || 26, t: 0 }); }
function colX(c) { return L.bx + c * L.cw; }
function rowY(r) { return L.by + r * L.ch; }

function cellXY(S, id) { for (var r = 0; r < ROWS; r++) for (var c = 0; c < S.cols; c++) { var x = S.grid[r][c]; if (x && x.id === id) return [r, c]; } return null; }
WB.handleEvents = function (S) {
  var E = S.ev; S.ev = [];
  E.forEach(function (e) {
    var x, y;
    if (e.t === 'spawn') {
      e.p.cells.forEach(function (cl) { if (cl.it && cl.k === 'a' && cl.it.block.listen && !WB.mute()) setTimeout(function () { if (S.cur === e.p) sayListen(cl.it.block.say); }, 200); });
      if (WB.onSpawn) WB.onSpawn(S);
    } else if (e.t === 'move') SFX.move();
    else if (e.t === 'rot') SFX.rot();
    else if (e.t === 'hard') { var p = CORE.pos(e.p); streak = { c0: Math.min(p[0][1], p[1][1]), c1: Math.max(p[0][1], p[1][1]), to: Math.max(p[0][0], p[1][0]), n: e.n, t: 0 }; }
    else if (e.t === 'lock') { SFX.drop(); }
    else if (e.t === 'pop' || e.t === 'extra') {
      var pts = e.t === 'pop' ? [e.a, e.b] : [[e.r, e.c, e.cell]];
      pts.forEach(function (q) { x = colX(q[1]) + L.cw / 2; y = rowY(q[0]) + L.ch / 2; burst(x, y, cellColor(q[2]), 16); burst(x, y, '#fff', 6, 150); });
      if (e.t === 'pop') {
        x = (colX(e.a[1]) + colX(e.b[1])) / 2 + L.cw / 2; y = (rowY(e.a[0]) + rowY(e.b[0])) / 2 + L.ch / 2;
        links.push({ x1: colX(e.a[1]) + L.cw / 2, y1: rowY(e.a[0]) + L.ch / 2, x2: colX(e.b[1]) + L.cw / 2, y2: rowY(e.b[0]) + L.ch / 2, t: 0 });
        floatText(x, y - 6, '+' + e.pts, '#fff', 28);
        if (e.redo) floatText(x, y - 44, '다시 맞혔어요!', '#7dffb0', 24);
        SFX.ok(e.combo + e.chain * 2); var it = e.it; setTimeout(function () { WB.say(it.block.say || it.en || it.q); }, 150);
        mood = { t: 1.2, k: 'joy' }; if (S.boss) bossHit = 1;
      }
    } else if (e.t === 'stones') { e.list.forEach(function (q) { burst(colX(q[1]) + L.cw / 2, rowY(q[0]) + L.ch / 2, '#9aa', 10, 200); }); SFX.crack(); }
    else if (e.t === 'chain') { shake = 6; floatText(L.bx + L.cw * S.cols / 2, L.by + L.wh * 0.35, e.n + '연쇄!', '#ffd84a', 40); }
    else if (e.t === 'miss') { misses.push({ id1: e.cell.id, id2: e.mate.cell.id, t: 0 }); SFX.bad(); mood = { t: 1.3, k: 'sad' }; shake = 5; }
    else if (e.t === 'garbage') { shake = 9; SFX.garbage(); if (e.why === 'boss') bolt = 1; for (var c = 0; c < S.cols; c++) burst(colX(c) + L.cw / 2, L.by + L.wh, '#9aa', 3, 140); }
    else if (e.t === 'level') { SFX.level(); floatText(L.bx + L.cw * S.cols / 2, L.by + L.wh * 0.36, '빨라져요!', '#fff', 34); }
    else if (e.t === 'warn') SFX.warn();
    else if (e.t === 'sleepy') floatText(L.bx + L.cw * S.cols / 2, L.by + L.wh * 0.2, '블록이 밀려 와요!', '#ff8a7a', 28);
    else if (e.t === 'phase') WB.banner(S.def.name, '짝 종류가 바뀌었어요!', 1300);
    else if (e.t === 'win') { SFX.win(); for (var k = 0; k < 6; k++) burst(L.bx + Math.random() * L.cw * S.cols, L.by + Math.random() * L.wh, PAL[k], 18); }
    else if (e.t === 'lose') { SFX.lose(); shake = 16; }
  });
  var cb = document.getElementById('combo');
  if (S.combo >= 2) { var t = '연속 ' + S.combo + '!'; if (cb.textContent !== t) { cb.textContent = t; cb.classList.remove('on'); void cb.offsetWidth; cb.classList.add('on'); } } else cb.classList.remove('on');
};

/* ---------------- 그리기 ---------------- */
var beatT = 0, links = [], misses = [];
function drawCell(c, cl, x, y, falling, alpha) {
  var cw = L.cw, ch = L.ch;
  brick(c, x + 2, y + 2, cw - 4, ch - 4, cellColor(cl), cl.k === 'g' ? 'candy' : WB.skin, alpha);
  if (cl.k === 'g') { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + cw * 0.5, y + 5); c.lineTo(x + cw * 0.5, y + ch * 0.48); c.moveTo(x + 6, y + ch * 0.48); c.lineTo(x + cw - 6, y + ch * 0.48); c.moveTo(x + cw * 0.25, y + ch * 0.48); c.lineTo(x + cw * 0.25, y + ch - 6); c.moveTo(x + cw * 0.75, y + ch * 0.48); c.lineTo(x + cw * 0.75, y + ch - 6); c.stroke(); return; }
  if (alpha != null) { c.save(); c.globalAlpha = alpha; }
  cellFace(c, cl, x + 2, y + 2, cw - 4, ch - 4, falling);
  if (alpha != null) c.restore();
}
function draw(dt) {
  var S = WB.S; if (!S) return;
  var c = ctx; c.setTransform(DPR, 0, 0, DPR, 0, 0); c.clearRect(0, 0, W, H);
  var sx = 0, sy = 0; if (shake > 0) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; shake = Math.max(0, shake - dt * 40); }
  c.save(); c.translate(sx, sy);
  var g6 = WB.grade === 6, line = g6 ? '#0b0f2a' : '#2b2f55', bx = L.bx, by = L.by, cw = L.cw, ch = L.ch, cols = S.cols, hh = height(S);
  rr(c, bx - 10, by - 10, cw * cols + 20, L.wh + 20, 18);
  c.fillStyle = g6 ? 'rgba(12,14,46,.85)' : 'rgba(255,250,235,.9)'; c.fill(); c.lineWidth = 4; c.strokeStyle = line; c.stroke();
  // 칸 무늬
  c.fillStyle = g6 ? 'rgba(255,255,255,.035)' : 'rgba(43,47,85,.045)';
  for (var r = 1; r < ROWS; r++) for (var i = 0; i < cols; i++) if ((r + i) % 2) c.fillRect(bx + i * cw, by + r * ch, cw, ch);
  // 위험선
  var dang = hh >= ROWS - 3, pulse = 0.5 + 0.5 * Math.sin(tNow * (dang ? 10 : 3));
  c.strokeStyle = dang ? 'rgba(255,70,70,' + (0.5 + pulse * 0.5) + ')' : 'rgba(255,90,120,.35)';
  c.lineWidth = dang ? 4 : 2; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(bx, by + ch); c.lineTo(bx + cw * cols, by + ch); c.stroke(); c.setLineDash([]);
  if (dang && !WB.auto) { c.fillStyle = 'rgba(255,60,60,' + (0.05 + pulse * 0.07) + ')'; c.fillRect(bx, by, cw * cols, L.wh); beatT -= dt; if (beatT <= 0) { beatT = 0.75; SFX.beat(); } }
  // 밀림 게이지
  var gp = Math.max(0, Math.min(1, 1 - S.gt / S.P));
  c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, bx + cw * cols + 3, by, 6, L.wh, 3); c.fill();
  c.fillStyle = gp > 0.75 ? '#ff5a5a' : (g6 ? '#ff5fa8' : '#ff9a3c'); rr(c, bx + cw * cols + 3, by + L.wh * (1 - gp), 6, L.wh * gp, 3); c.fill();
  // 쌓인 블록(떨어지는 모습은 부드럽게)
  for (r = 0; r < ROWS; r++) for (i = 0; i < cols; i++) {
    var cl = S.grid[r][i]; if (!cl) continue;
    if (cl.vy == null || cl.vy > r) cl.vy = r; cl.vy += (r - cl.vy) * Math.min(1, dt * 16); if (Math.abs(r - cl.vy) < 0.02) cl.vy = r;
    drawCell(c, cl, bx + i * cw, by + cl.vy * ch);
  }
  // 놓친 짝 보여 주기
  misses = misses.filter(function (m) { m.t += dt; return m.t < 1.6; });
  misses.forEach(function (m) {
    var p1 = cellXY(S, m.id1), p2 = cellXY(S, m.id2); if (!p2) return;
    var a = 0.6 + 0.4 * Math.sin(m.t * 14);
    c.save(); c.globalAlpha = Math.min(1, (1.6 - m.t) * 2);
    c.strokeStyle = '#ffc93c'; c.lineWidth = 5; rr(c, bx + p2[1] * cw + 1, by + p2[0] * ch + 1, cw - 2, ch - 2, 12); c.stroke();
    if (p1) { c.setLineDash([8, 6]); c.lineWidth = 3; c.beginPath(); c.moveTo(bx + p1[1] * cw + cw / 2, by + p1[0] * ch + ch / 2); c.lineTo(bx + p2[1] * cw + cw / 2, by + p2[0] * ch + ch / 2); c.stroke(); c.setLineDash([]); }
    c.font = '900 ' + Math.round(ch * 0.32) + 'px "Malgun Gothic",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = line; c.globalAlpha *= a;
    c.strokeText('짝!', bx + p2[1] * cw + cw / 2, by + p2[0] * ch - 6); c.fillStyle = '#ffc93c'; c.fillText('짝!', bx + p2[1] * cw + cw / 2, by + p2[0] * ch - 6);
    c.restore();
  });
  // 떨어지는 블록 + 그림자
  var P = S.cur;
  if (P && !S.over) {
    var G = CORE.ghost(S), gp2 = CORE.pos(G), pp = CORE.pos(P);
    c.setLineDash([6, 6]); c.strokeStyle = g6 ? 'rgba(255,255,255,.5)' : 'rgba(43,47,85,.45)'; c.lineWidth = 2;
    gp2.forEach(function (q) { if (q[0] >= 0) { rr(c, bx + q[1] * cw + 5, by + q[0] * ch + 5, cw - 10, ch - 10, 10); c.stroke(); } }); c.setLineDash([]);
    var frac = Math.min(0.9, S.fallT) * 0.35;
    for (var k = 0; k < 2; k++) {
      var q = pp[k], cl2 = P.cells[k]; if (q[0] < 0) continue;
      if (cl2.dx == null) { cl2.dx = q[1]; cl2.dy = q[0]; }
      cl2.dx += (q[1] - cl2.dx) * Math.min(1, dt * 24); cl2.dy += (q[0] + frac - cl2.dy) * Math.min(1, dt * 24);
      drawCell(c, cl2, bx + cl2.dx * cw, by + cl2.dy * ch, true);
    }
    // 두 칸 이음 표시
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath();
    var a0 = P.cells[0], a1 = P.cells[1];
    c.moveTo(bx + a0.dx * cw + cw / 2, by + a0.dy * ch + ch / 2); c.lineTo(bx + a1.dx * cw + cw / 2, by + a1.dy * ch + ch / 2); c.globalAlpha = 0.25; c.stroke(); c.globalAlpha = 1;
    if (S.missed[a0.key] || S.missed[a1.key]) { var rc = S.missed[a0.key] ? a0 : a1; rr(c, bx + rc.dx * cw + cw - 64, by + rc.dy * ch - 12, 60, 26, 13); c.fillStyle = '#ff3d55'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = line; c.stroke(); c.font = '900 16px "Malgun Gothic",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('다시!', bx + rc.dx * cw + cw - 34, by + rc.dy * ch + 1); }
  }
  if (streak) { streak.t += dt; var a2 = 1 - streak.t / 0.2; if (a2 <= 0) streak = null; else { var y0 = by + (streak.to - streak.n) * ch, y1 = by + (streak.to + 1) * ch, sg = c.createLinearGradient(0, y0, 0, y1); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(255,255,255,' + 0.6 * a2 + ')'); c.fillStyle = sg; c.fillRect(bx + streak.c0 * cw + cw * 0.15, y0, (streak.c1 - streak.c0 + 0.7) * cw, y1 - y0); } }
  links = links.filter(function (l) { l.t += dt; if (l.t > 0.4) return false; c.save(); c.globalAlpha = 1 - l.t / 0.4; c.strokeStyle = '#fff'; c.lineWidth = 10 * (1 - l.t / 0.4) + 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(l.x1, l.y1); c.lineTo(l.x2, l.y2); c.stroke(); c.beginPath(); c.arc((l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2, 20 + l.t * 160, 0, 7); c.lineWidth = 4; c.strokeStyle = '#ffd84a'; c.stroke(); c.restore(); return true; });
  if (S.boss) drawBoss(c, S, dt);
  if (!L.port && !(S.boss && H < 480)) drawMascot(c, S, dt);
  fx = fx.filter(function (p) { p.t += dt; if (p.t > p.life) return false; p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 6; c.save(); c.globalAlpha = 1 - p.t / p.life; c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.col; c.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); c.restore(); return true; });
  texts = texts.filter(function (t) { t.t += dt; if (t.t > 1.1) return false; c.save(); c.globalAlpha = Math.min(1, (1.1 - t.t) * 3); c.font = '900 ' + t.size + 'px "Malgun Gothic",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = line; var yy2 = t.y - t.t * 60, hw = c.measureText(t.s).width / 2 + 8, xx2 = Math.max(hw, Math.min(W - hw, t.x)); c.strokeText(t.s, xx2, yy2); c.fillStyle = t.col; c.fillText(t.s, xx2, yy2); c.restore(); return true; });
  c.restore();
}
function drawBoss(c, S, dt) {
  var g6 = WB.grade === 6, x, y, s;
  if (L.port) { x = W / 2; y = 104; s = 0.34; } else { x = L.side / 2; y = H * 0.5; s = Math.min(1, L.side / 220); if (H < 480) { y = H * 0.76; s *= 0.62; } }
  var bo = S.boss, angry = bo.warned, hit = bossHit;
  bossHit = Math.max(0, bossHit - dt * 2.5);
  c.save(); c.translate(x + (hit ? (Math.random() - 0.5) * 10 : 0), y + Math.sin(tNow * 2) * 6); c.scale(s, s);
  var body = angry ? (g6 ? '#6d2a6e' : '#7b6f8f') : (g6 ? '#5a4fa8' : '#f4f6ff');
  if (hit) body = '#fff7b0';
  c.fillStyle = body; c.strokeStyle = g6 ? '#0b0f2a' : '#2b2f55'; c.lineWidth = 5;
  c.beginPath(); c.arc(-50, 10, 38, 0, 7); c.arc(0, -10, 52, 0, 7); c.arc(52, 8, 40, 0, 7); c.arc(0, 30, 44, 0, 7); c.fill(); c.stroke();
  c.fillStyle = body; c.beginPath(); c.arc(-50, 10, 34, 0, 7); c.arc(0, -10, 48, 0, 7); c.arc(52, 8, 36, 0, 7); c.arc(0, 30, 40, 0, 7); c.fill();
  // 얼굴
  c.fillStyle = '#2b2f55';
  if (hit) { c.lineWidth = 4; c.strokeStyle = '#2b2f55'; c.beginPath(); c.moveTo(-28, -2); c.lineTo(-14, 8); c.moveTo(-28, 8); c.lineTo(-14, -2); c.moveTo(14, -2); c.lineTo(28, 8); c.moveTo(14, 8); c.lineTo(28, -2); c.stroke(); }
  else { c.beginPath(); c.arc(-20, 4, 7, 0, 7); c.arc(20, 4, 7, 0, 7); c.fill(); if (angry) { c.lineWidth = 5; c.strokeStyle = '#2b2f55'; c.beginPath(); c.moveTo(-32, -12); c.lineTo(-10, -4); c.moveTo(32, -12); c.lineTo(10, -4); c.stroke(); } }
  c.beginPath(); c.lineWidth = 4; c.strokeStyle = '#2b2f55'; if (angry) { c.moveTo(-14, 32); c.quadraticCurveTo(0, 22, 14, 32); } else { c.moveTo(-12, 26); c.quadraticCurveTo(0, 34, 12, 26); } c.stroke();
  // 체력
  var hw = 150, hp = bo.hp / bo.max;
  c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, -hw / 2, 82, hw, 16, 8); c.fill();
  c.fillStyle = '#ff5a6a'; rr(c, -hw / 2, 82, hw * hp, 16, 8); c.fill(); c.lineWidth = 3; c.strokeStyle = '#2b2f55'; rr(c, -hw / 2, 82, hw, 16, 8); c.stroke();
  if (angry) { c.font = '900 26px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ff5a5a'; c.fillText('!!', 70, -50); }
  c.restore();
  if (bolt > 0) { bolt = Math.max(0, bolt - dt * 2.5); c.save(); c.globalAlpha = bolt; c.strokeStyle = '#ffe14a'; c.lineWidth = 6; c.beginPath(); var tx = L.bx + L.cw * S.cols / 2, ty = L.by + L.wh; c.moveTo(x, y + 40 * s); for (var k = 1; k <= 6; k++) c.lineTo(x + (tx - x) * k / 6 + (k < 6 ? (Math.random() - 0.5) * 50 : 0), y + (ty - y) * k / 6); c.stroke(); c.restore(); }
}
function drawMascot(c, S, dt) {
  var x = L.side / 2, base = H - 30, s = Math.min(1.1, L.side / 200), dang = height(S) >= ROWS - 3;
  mood.t -= dt; var k = mood.t > 0 ? mood.k : (dang ? 'worry' : 'idle');
  var jump = k === 'joy' ? Math.abs(Math.sin(tNow * 12)) * 26 : 0, sq = k === 'sad' ? 0.9 : 1;
  c.save(); c.translate(x, base - jump); c.scale(s, s * sq);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 4 + jump / s, 46 - jump * 0.4, 9, 0, 0, 7); c.fill();
  brick(c, -44, -88, 88, 88, WB.grade === 6 ? '#4de6ff' : '#ff6b5a', WB.skin === 'neon' ? 'candy' : WB.skin);
  // 꼭지
  c.fillStyle = WB.grade === 6 ? '#4de6ff' : '#ff6b5a'; c.strokeStyle = '#2b2f55'; c.lineWidth = 3;
  [-22, 22].forEach(function (px) { rr(c, px - 12, -100, 24, 14, 5); c.fill(); c.stroke(); });
  c.fillStyle = '#2b2f55';
  var ey = -52, blink = (tNow % 3.2) < 0.12;
  if (k === 'joy') { c.lineWidth = 4; c.beginPath(); c.arc(-16, ey + 4, 8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.beginPath(); c.arc(16, ey + 4, 8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
  else if (blink) { c.fillRect(-24, ey, 16, 3); c.fillRect(8, ey, 16, 3); }
  else { c.beginPath(); c.arc(-16, ey, 7, 0, 7); c.arc(16, ey, 7, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-14, ey - 2, 2.5, 0, 7); c.arc(18, ey - 2, 2.5, 0, 7); c.fill(); }
  c.strokeStyle = '#2b2f55'; c.lineWidth = 4; c.beginPath();
  if (k === 'sad') { c.moveTo(-12, -24); c.quadraticCurveTo(0, -34, 12, -24); } else if (k === 'worry') { c.moveTo(-10, -28); c.lineTo(10, -28); } else { c.moveTo(-14, -32); c.quadraticCurveTo(0, -18, 14, -32); }
  c.stroke();
  if (k === 'worry') { c.fillStyle = '#7fd6ff'; c.beginPath(); c.moveTo(34, -80); c.quadraticCurveTo(42, -66, 34, -62); c.quadraticCurveTo(26, -66, 34, -80); c.fill(); }
  c.fillStyle = 'rgba(255,120,140,.5)'; c.beginPath(); c.ellipse(-28, -38, 8, 5, 0, 0, 7); c.ellipse(28, -38, 8, 5, 0, 0, 7); c.fill();
  c.restore();
}

/* ---------------- 입력: 끌어서 옮기기, 톡 눌러 돌리기, 아래로 쓸어 내리기 ---------------- */
var drag = null;
function playing() { var S = WB.S; return S && !S.over && !WB.paused && !WB.auto && S.cur && document.getElementById('game').classList.contains('show'); }
// 휙 끌고 바로 다른 단추를 눌러도 그 누름이 사라지지 않게
cv.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
cv.addEventListener('pointerdown', function (e) {
  if (!playing()) return; ac();
  if (e.clientX < L.bx - 30 || e.clientX > L.bx + L.cw * WB.S.cols + 30) return;
  CORE.poke(WB.S);
  drag = { x0: e.clientX, y0: e.clientY, t0: performance.now(), c0: WB.S.cur.c, p: WB.S.cur, moved: false, dropped: false, id: e.pointerId };
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
});
cv.addEventListener('pointermove', function (e) {
  if (!drag || drag.dropped || !playing() || e.pointerId !== drag.id) return;
  var S = WB.S;
  if (S.cur !== drag.p) { drag.p = S.cur; drag.c0 = S.cur.c; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.moved = true; } // 다음 블록은 지금 손가락 자리부터
  var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  if (Math.abs(dx) > 12) drag.moved = true;
  var tc = Math.max(0, Math.min(S.cols - 1, drag.c0 + Math.round(dx / L.cw)));
  if (tc !== S.cur.c) { CORE.poke(S); CORE.moveTo(S, tc); }
  if (!drag.dropped && dy > L.ch * 1.3 && dy > Math.abs(dx) * 1.2) { drag.dropped = true; drag.moved = true; CORE.drop(S); }
});
function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return; var d = drag; drag = null;
  if (!playing() || d.p !== WB.S.cur) return;
  if (!d.moved && performance.now() - d.t0 < 350 && Math.abs(e.clientY - d.y0) < 14) { CORE.poke(WB.S); if (!CORE.rotate(WB.S, 1)) shake = 3; }
}
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', function () { drag = null; });
document.getElementById('ctl').addEventListener('pointerdown', function (e) {
  var b = e.target.closest('button'); if (!b || !playing()) return; e.preventDefault(); ac();
  var S = WB.S, a = b.dataset.k; CORE.poke(S);
  if (a === 'l') { if (!CORE.move(S, -1)) shake = 3; } else if (a === 'r') { if (!CORE.move(S, 1)) shake = 3; } else if (a === 'rot') { if (!CORE.rotate(S, 1)) shake = 3; } else if (a === 'drop') CORE.drop(S);
});
addEventListener('keydown', function (e) {
  if (!playing()) return;
  var S = WB.S, k = e.key; ac();
  var mv = function (d) { e.preventDefault(); CORE.poke(S); if (!CORE.move(S, d)) shake = 3; };
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') mv(-1);
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') mv(1);
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'x' || k === 'X') { e.preventDefault(); CORE.poke(S); if (!CORE.rotate(S, 1)) shake = 3; }
  else if (k === 'z' || k === 'Z') { CORE.poke(S); if (!CORE.rotate(S, -1)) shake = 3; }
  else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); CORE.poke(S); S.soft = true; }
  else if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!e.repeat) { CORE.poke(S); CORE.drop(S); } }
  else if (k === 'r' || k === 'R') { var cl = S.cur.cells.filter(function (x) { return x.it && x.k === 'a'; })[0]; if (cl) WB.say(cl.it.block.say || cl.it.en, true); }
});
addEventListener('keyup', function (e) { if (WB.S && (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S')) WB.S.soft = false; });

/* ---------------- 반복 ---------------- */
var last = 0;
function loop(ts) {
  var dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts; tNow += dt;
  var S = WB.S;
  if (S && !WB.paused && document.getElementById('game').classList.contains('show')) {
    var n = WB.auto ? Math.max(1, Math.round(WB.fast)) : 1;
    for (var i = 0; i < n && !S.over; i++) {
      if (WB.bot) CORE.botTick(WB.bot, S, dt);
      CORE.step(S, dt);
      if (S.ev.length) WB.handleEvents(S);
    }
    if (S.over && !S.ended) { S.ended = true; setTimeout(function () { if (WB.onEnd) WB.onEnd(S); }, WB.auto ? 60 : 900); }
    if (WB.onTick) WB.onTick(S);
    draw(dt);
  } else if (S && document.getElementById('game').classList.contains('show')) draw(0);
  if (!S || !document.getElementById('game').classList.contains('show')) { if (!WB.auto || Math.floor(tNow * 4) !== Math.floor((tNow - dt) * 4)) drawBg(bctx); }
  else if (WB.grade === 6 || Math.floor(tNow * 10) !== Math.floor((tNow - dt) * 10)) drawBg(bctx);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

WB.banner = function (a, b, ms) {
  var el = document.getElementById('banner'); el.innerHTML = '<b>' + esc(a) + '</b>' + (b ? '<small>' + esc(b) + '</small>' : '');
  el.classList.add('on'); clearTimeout(WB._bt); WB._bt = setTimeout(function () { el.classList.remove('on'); }, ms || 1800);
};
WB.setNoSnd = function (v, auto) { WB.nosnd = v; if (!auto) noVoice = false; if (WB.onNoSnd) WB.onNoSnd(v, auto); };
WB.reset = function () { fx = []; texts = []; links = []; misses = []; drag = null; shake = 0; streak = null; clearBand = 0; bossHit = 0; bolt = 0; mood = { t: 0, k: 'idle' }; };
WB.brick = brick; WB.PAL = PAL; WB.L = L;
})();
