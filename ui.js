/* 단어 블록 — 화면 흐름(시작·단원·판·결과), 저장, 반 기록 */
(function () {
'use strict';
var $ = function (s) { return document.querySelector(s); };
var qs = new URLSearchParams(location.search);
var AUTO = qs.get('auto') !== null ? (qs.get('auto') || 'good') : null;
var KEY = 'word-blocks' + (AUTO ? '-auto' : '');
var SKINS = [{ id: 'candy', name: '사탕', need: 0, col: '#ff6b5a' }, { id: 'gem', name: '보석', need: 10, col: '#9a6bff' }, { id: 'wood', name: '나무', need: 25, col: '#c98a4a' }, { id: 'neon', name: '네온', need: 45, col: '#4de6ff' }];
var store = (function () {
  var d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  return { get: function (k, v) { return d[k] !== undefined ? d[k] : v; }, set: function (k, v) { d[k] = v; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} } };
})();
var sel = store.get('sel', { g: 4, u: 1 });
var G = { screen: 'title', g: sel.g, u: sel.u, ri: 0, mix: false };
WB.snd = store.get('snd', true); WB.nosnd = store.get('nosnd', false) || qs.has('nosound'); WB.auto = AUTO; WB.fast = +qs.get('fast') || 1;
if (qs.has('mute')) WB.snd = false;

function prog(g, u) { var all = store.get('prog', {}), k = g + '-' + u; return all[k] || { st: [], best: [], learned: {} }; }
function saveProg(g, u, p) { var all = store.get('prog', {}); all[g + '-' + u] = p; store.set('prog', all); }
function starSum(g, u) { return prog(g, u).st.reduce(function (a, b) { return a + (b || 0); }, 0); }
function cleared(g, u) { return prog(g, u).st.filter(function (x) { return x > 0; }).length; }
function learnedN(g, u) { var p = prog(g, u), ks = QG.keysOf(g, u); return ks.filter(function (k) { return p.learned[k]; }).length; }
function medal(g, u) { var p = prog(g, u), n = QG.ROUNDS[g].length, s = starSum(g, u); if (!p.st[n - 1]) return ''; if (cleared(g, u) >= n && s >= 16) return '🥇'; if (cleared(g, u) >= n && s >= 12) return '🥈'; return '🥉'; }
function gradeStars(g) { var t = 0; for (var u = 1; u <= 12; u++) t += starSum(g, u); return t; }
function show(id) { document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('show', s.id === id); }); G.screen = id; if (id === 'title') seeUnit(G.u); }
/* 목록이 길어 넘겨 볼 때, 고른 단원이 보이게 */
function seeUnit(u) { var g = $('#unitGrid'), b = g.querySelector('[data-u="' + u + '"]'); if (!b || g.scrollHeight <= g.clientHeight + 4) return; g.scrollTop += b.getBoundingClientRect().top - g.getBoundingClientRect().top - (g.clientHeight - b.offsetHeight) / 2; }
function setGrade(g) { G.g = g; WB.grade = g; document.body.className = 'g' + g + (document.body.classList.contains('port') ? ' port' : ''); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
function saveSel() { sel = { g: G.g, u: G.u }; store.set('sel', sel); }

/* ---------- 시작 화면 ---------- */
function renderTitle() {
  setGrade(G.g);
  var lg = $('#logo'); if (!lg.innerHTML) {
    var ch = ['단', '어', '블', '록'], rot = [-6, 4, -3, 7];
    lg.innerHTML = ch.map(function (c, i) { return '<span class="lb' + (i === 2 ? ' gap' : '') + '" style="background:' + WB.PAL[i] + ';--r:' + rot[i] + 'deg;animation-delay:' + (i * 0.12) + 's">' + c + '</span>'; }).join('');
  }
  document.querySelectorAll('.gradeRow .gb').forEach(function (b) { b.classList.toggle('on', +b.dataset.g === G.g); });
  var units = QG.units(G.g), h = '';
  units.forEach(function (U, i) {
    var u = i + 1, n = QG.ROUNDS[G.g].length;
    h += '<button class="uc' + (u === G.u ? ' sel' : '') + '" data-u="' + u + '"><span class="n" style="background:' + WB.PAL[i % 6] + '">' + u + '</span><b>' + esc(U.titleKo) + '</b><small>' + esc(U.title) + '</small><small class="ss">★ ' + starSum(G.g, u) + '/' + (n * 3) + '</small><span class="md">' + medal(G.g, u) + '</span></button>';
  });
  $('#unitGrid').innerHTML = h;
  var mu = mixUnits(G.g), mb = $('#bMix');
  mb.classList.toggle('lock', mu.length < 2);
  mb.innerHTML = mu.length < 2 ? '섞어 도전 · 단원 두 개의 첫 판을 깨면 열려요' : '섞어 도전 · ' + mu.length + '개 단원' + (prog(G.g, 'mix').best[0] ? ' · 최고 ' + prog(G.g, 'mix').best[0] : '');
  var ts = gradeStars(G.g), cur = store.get('skin', 'candy');
  if (!SKINS.some(function (s) { return s.id === cur && ts >= s.need; })) cur = 'candy';
  WB.skin = cur;
  $('#skins').innerHTML = '<small style="font-weight:800;font-size:13px">블록 ★' + ts + '</small>' + SKINS.map(function (s) {
    var lock = ts < s.need; return '<button class="sk' + (s.id === cur ? ' on' : '') + (lock ? ' lock' : '') + '" data-sk="' + s.id + '" aria-label="' + s.name + '"><canvas width="80" height="80" data-skc="' + s.id + '" style="width:40px;height:40px"></canvas>' + (lock ? '<i>★' + s.need + '</i>' : '<i>' + s.name + '</i>') + '</button>';
  }).join('');
  document.querySelectorAll('[data-skc]').forEach(function (c) { var x = c.getContext('2d'); x.scale(2, 2); WB.brick(x, 2, 4, 36, 32, SKINS.filter(function (s) { return s.id === c.dataset.skc; })[0].col, c.dataset.skc); });
  refreshSnd();
}
function mixUnits(g) { var a = []; for (var u = 1; u <= 12; u++) if (prog(g, u).st[0]) a.push(u); return a; }
$('.gradeRow').addEventListener('click', function (e) { var b = e.target.closest('.gb'); if (!b || b.dataset.t) return; G.g = +b.dataset.g; saveSel(); renderTitle(); WB.sfx.move(); });
$('#unitGrid').addEventListener('click', function (e) { var b = e.target.closest('.uc'); if (!b) return; G.u = +b.dataset.u; saveSel(); openRounds(G.u); });
$('#skins').addEventListener('click', function (e) { var b = e.target.closest('.sk'); if (!b || b.classList.contains('lock')) return; store.set('skin', b.dataset.sk); renderTitle(); WB.sfx.move(); });
$('#bMix').addEventListener('click', function () { var mu = mixUnits(G.g); if (mu.length < 2) return; G.mix = true; play(G.g, 0, 'mix'); });
function refreshSnd() {
  var on = WB.snd, svg = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/>' + (on ? '<path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>' : '<path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>') + '</svg>';
  $('#bSound').innerHTML = svg; $('#bSound').classList.toggle('off', !on); $('#pSound').textContent = on ? '소리 끄기' : '소리 켜기';
}
$('#bSound').addEventListener('click', function () { WB.snd = !WB.snd; store.set('snd', WB.snd); refreshSnd(); });
$('#pSound').addEventListener('click', function () { WB.snd = !WB.snd; store.set('snd', WB.snd); refreshSnd(); updNoSnd(); });

/* ---------- 판 고르기 ---------- */
var ICON = {
  pic: '<rect x="4" y="10" width="26" height="22" rx="5" fill="#ff6b5a"/><circle cx="17" cy="21" r="6" fill="#fff"/><rect x="36" y="10" width="26" height="22" rx="5" fill="#3fb8ff"/>',
  mean: '<rect x="4" y="10" width="26" height="22" rx="5" fill="#43c46b"/><rect x="36" y="10" width="26" height="22" rx="5" fill="#ffb13c"/><path d="M42 21h14" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  listen: '<rect x="4" y="10" width="26" height="22" rx="5" fill="#9a6bff"/><path d="M10 18v6h4l5 4V14l-5 4z" fill="#fff"/><rect x="36" y="10" width="26" height="22" rx="5" fill="#3fb8ff"/>',
  rev: '<rect x="36" y="10" width="26" height="22" rx="5" fill="#ff6b5a"/><rect x="4" y="10" width="26" height="22" rx="5" fill="#43c46b"/><path d="M24 21h-12m4-5-5 5 5 5" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>',
  smean: '<rect x="2" y="12" width="62" height="20" rx="5" fill="#ffb13c"/><path d="M10 22h46" stroke="#fff" stroke-width="4" stroke-dasharray="8 4" stroke-linecap="round"/>',
  blank: '<rect x="2" y="12" width="62" height="20" rx="5" fill="#3fb8ff"/><rect x="24" y="17" width="18" height="10" rx="3" fill="#fff"/>',
  qa: '<rect x="2" y="6" width="38" height="16" rx="5" fill="#ff5fa8"/><rect x="26" y="24" width="38" height="16" rx="5" fill="#43c46b"/>',
  slisten: '<rect x="2" y="12" width="62" height="20" rx="5" fill="#9a6bff"/><path d="M10 19v6h4l5 4V15l-5 4z" fill="#fff"/><path d="M26 22h30" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  boss: '<g fill="#eef" stroke="#2b2f55" stroke-width="2.5"><circle cx="20" cy="24" r="11"/><circle cx="34" cy="17" r="14"/><circle cx="48" cy="24" r="11"/></g><circle cx="29" cy="21" r="2.5" fill="#2b2f55"/><circle cx="39" cy="21" r="2.5" fill="#2b2f55"/>'
};
function openRounds(u) {
  G.u = u; G.mix = false; setGrade(G.g); saveSel();
  var U = QG.units(G.g)[u - 1], p = prog(G.g, u), R = QG.ROUNDS[G.g];
  $('#rTitle').textContent = u + '. ' + U.titleKo; $('#rMedal').textContent = medal(G.g, u);
  $('#rInfo').innerHTML = '<span>' + esc(U.title) + '</span><span>익힌 낱말·표현 🌟 ' + learnedN(G.g, u) + '/' + QG.total(G.g, u) + '</span>';
  var h = '';
  R.forEach(function (d, i) {
    var open = i === 0 || p.st[i - 1] > 0 || qs.has('solo') || AUTO, st = p.st[i] || 0;
    h += '<button class="rc' + (d.boss ? ' boss' : '') + (open ? '' : ' lock') + '" data-r="' + i + '"' + (open ? '' : ' disabled') + '><svg class="ico" viewBox="0 0 66 44">' + (ICON[d.boss ? 'boss' : d.kinds[0]] || '') + '</svg><b>' + (i + 1) + '. ' + d.name + '</b><span class="st">' + [1, 2, 3].map(function (k) { return '<span' + (k > st ? ' class="e"' : '') + '>★</span>'; }).join('') + '</span><small>' + (open ? (p.best[i] ? '최고 ' + p.best[i] : d.hint) : '앞 판을 깨면 열려요') + '</small></button>';
  });
  $('#rGrid').innerHTML = h;
  show('rounds');
  try { window.CL && CL.open({ grade: G.g, unit: u, done: cleared(G.g, u), starSum: starSum(G.g, u), learned: learnedN(G.g, u), total: QG.total(G.g, u) }); } catch (e) {}
}
$('#rBack').addEventListener('click', function () { renderTitle(); show('title'); });
$('#rGrid').addEventListener('click', function (e) { var b = e.target.closest('.rc'); if (!b || b.disabled) return; play(G.g, G.u, +b.dataset.r); });

/* ---------- 판 ---------- */
var hud = {};
function play(g, u, ri, opts) {
  opts = opts || {};
  setGrade(g); G.ri = ri; G.mix = ri === 'mix';
  var fails = store.get('fails', {}), fk = g + '-' + u + '-' + ri;
  var o = { g: g, u: u || 1, ri: ri, help: fails[fk] >= 2 ? fails[fk] - 1 : 0 };
  if (opts.seed != null) o.seed = opts.seed;
  if (G.mix) o.units = mixUnits(g).length >= 2 ? mixUnits(g) : [1, 2, 3];
  WB.reset(); WB.S = CORE.newState(o); WB.S.wait = 1.6; WB.paused = false;
  WB.bot = AUTO ? CORE.botNew(AUTO, WB.S) : null;
  hud = {}; show('game'); WB.layout();
  $('#rName').textContent = WB.S.def.name; $('#combo').classList.remove('on'); $('#result').classList.remove('show'); $('#pauseBox').classList.remove('show');
  $('#nx').innerHTML = ''; updNoSnd();
  WB.banner((G.mix ? '' : (typeof ri === 'number' ? (ri + 1) + '. ' : '')) + WB.S.def.name, WB.S.help ? WB.S.def.hint + ' · 조금 느리게' : WB.S.def.hint, 1700);
  try { window.CL && CL.begin(); } catch (e) {}
}
WB.onSpawn = function (S) {
  var n = S.next, nx = $('#nx');
  nx.innerHTML = WB.nextHTML(n);
  var lc = S.cur && S.cur.cells.filter(function (x) { return x.it && x.k === 'a' && x.it.block.listen; })[0], listen = !!lc;
  $('#bSay').classList.toggle('on', listen); WB.fitTop();
  if (listen && !WB.mute()) $('#bNoSnd').classList.add('on');
};
WB.onTick = function (S) {
  var pr = S.prog / S.goal, left = S.goal - S.prog;
  if (hud.p !== S.prog) { hud.p = S.prog; $('#gFill').style.width = Math.round(pr * 100) + '%'; $('#gTxt').textContent = S.boss ? '구름 체력 ' + left : '남은 짝 ' + left; }
  if (hud.s !== S.score) { hud.s = S.score; $('#sc').textContent = S.score; }
  if (hud.l !== S.level) { hud.l = S.level; $('#lv').textContent = S.level; }
};
function updNoSnd() {
  var b = $('#bNoSnd'), S = WB.S, listenRound = S && S.def.kinds.some(function (k) { return k === 'listen' || k === 'slisten'; });
  b.classList.toggle('on', !!listenRound);
  b.textContent = WB.mute() ? '소리로 듣기' : '소리가 안 나요';
  if (S && S.next && !S.over) { $('#nx').innerHTML = WB.nextHTML(S.next); WB.fitTop(); }
}
WB.onNoSnd = function (v, auto) { if (!auto) store.set('nosnd', v); updNoSnd(); };
$('#bNoSnd').addEventListener('click', function () { var v = !WB.mute(); if (!v && !WB.snd) { WB.snd = true; store.set('snd', true); refreshSnd(); } WB.setNoSnd(v); if (WB.S) WB.onSpawn(WB.S); });
$('#bSay').addEventListener('click', function () { var S = WB.S; if (!S || !S.cur) return; var cl = S.cur.cells.filter(function (x) { return x.it && x.k === 'a' && x.it.block.listen; })[0]; if (cl) WB.say(cl.it.block.say, true); });
function pause(on) { if (!WB.S || WB.S.over) return; WB.paused = on; $('#pauseBox').classList.toggle('show', on); }
$('#bPause').addEventListener('click', function () { pause(true); });
$('#pResume').addEventListener('click', function () { pause(false); });
function leave() { pause(false); $('#result').classList.remove('show'); WB.S = null; if (G.mix) { renderTitle(); show('title'); } else openRounds(G.u); }
$('#pQuit').addEventListener('click', leave);
/* 태블릿 '뒤로': 판에서는 멈춤, 그 밖에는 한 단계 앞 화면 */
function goBack() {
  if (G.screen === 'game') { if (WB.S && !WB.S.over && !WB.paused) pause(true); else leave(); return true; }
  if (G.screen === 'rounds') { renderTitle(); show('title'); return true; }
  return false;
}
addEventListener('keydown', function (e) { if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && G.screen === 'game' && WB.S && !WB.S.over) pause(!WB.paused); });
document.addEventListener('visibilitychange', function () { if (document.hidden && G.screen === 'game' && WB.S && !WB.S.over && !AUTO) pause(true); });

/* ---------- 결과 ---------- */
/* 결과 화면 '다시 볼 말': 틀린 것을 최대 세 개, 누르면 읽어 줘요 */
function revHtml(g, keys) {
  var out = [], seen = {}, C = window.ENG_CONTENT['g' + g];
  (keys || []).forEach(function (k) {
    var p = k.slice(2), hit = null;
    C.forEach(function (U) {
      if (hit) return;
      if (k[0] === 'w') U.words.forEach(function (w) { if (!hit && w.en.toLowerCase() === p.toLowerCase()) hit = [w.en, w.ko]; });
      else if (k[0] === 's') U.sentences.forEach(function (s) { if (!hit && s.en === p) hit = [s.en, s.ko]; });
      else U.qa.forEach(function (q) { if (!hit && q.q + '|' + q.a === p) hit = [q.a, q.ko[1]]; });
    });
    if (hit && !seen[hit[0]] && out.length < 3) { seen[hit[0]] = 1; out.push(hit); }
  });
  return out.length ? '<div class="rev"><b>다시 볼 말</b>' + out.map(function (w) { return '<button data-say="' + esc(w[0]) + '"><span>' + esc(w[0]) + '</span><small>' + esc(w[1]) + '</small></button>'; }).join('') + '</div>' : '';
}
WB.onEnd = function (S) {
  var g = S.g, u = G.mix ? 'mix' : S.u, ri = G.mix ? 0 : S.ri, st = CORE.stars(S), p = prog(g, u);
  var oldBest = p.best[ri] || 0, newBest = S.win && S.score > oldBest;
  var beforeL = G.mix ? 0 : learnedN(g, u);
  Object.keys(S.learned).forEach(function (k) { p.learned[k] = 1; });
  // 섞어 도전에서 익힌 것도 각 단원에 넣어요
  if (G.mix) S.units.forEach(function (uu) { var pu = prog(g, uu), ks = QG.keysOf(g, uu), ch = false; Object.keys(S.learned).forEach(function (k) { if (ks.indexOf(k) >= 0 && !pu.learned[k]) { pu.learned[k] = 1; ch = true; } }); if (ch) saveProg(g, uu, pu); });
  if (S.win) { p.st[ri] = Math.max(p.st[ri] || 0, st); if (newBest) p.best[ri] = S.score; }
  saveProg(g, u, p);
  var fails = store.get('fails', {}), fk = g + '-' + (G.mix ? 0 : S.u) + '-' + S.ri;
  if (S.win) delete fails[fk]; else fails[fk] = (fails[fk] || 0) + 1; store.set('fails', fails);
  var afterL = G.mix ? 0 : learnedN(g, u);
  if (!G.mix) { try { window.CL && CL.round({ grade: g, unit: u, round: ri + 1, stars: st, done: cleared(g, u), starSum: starSum(g, u), learned: afterL, total: QG.total(g, u), redo: S.redo }); } catch (e) {} }
  if (AUTO) document.title = 'END ' + (S.win ? 'win' : 'lose') + ' g' + g + 'u' + u + 'r' + (G.mix ? 'mix' : ri + 1) + ' st' + st + ' t' + Math.round(S.t) + ' miss' + S.miss + ' chances' + S.chances + ' pops' + S.pops + ' sc' + S.score;
  (window.__res = window.__res || []).push({ win: S.win, t: S.t, st: st, ri: ri, miss: S.miss });
  var R = QG.ROUNDS[g], hasNext = !G.mix && S.win && ri + 1 < R.length;
  var h = '<h2>' + (S.win ? (S.boss ? '구름을 물리쳤어요!' : '성공!') : '블록이 꼭대기에 닿았어요') + '</h2>';
  h += '<div class="rstars">' + [1, 2, 3].map(function (k) { return '<span' + (k > st ? ' class="e"' : '') + ' style="animation-delay:' + (0.15 + k * 0.18) + 's">★</span>'; }).join('') + '</div>';
  h += '<div class="rrow"><span>점수 ' + S.score + (newBest && oldBest ? ' <em class="newb">최고!</em>' : '') + '</span><span>최고 연속 ' + S.maxCombo + '</span>' + (G.mix ? '' : '<span>익힌 낱말·표현 🌟 ' + afterL + '/' + QG.total(g, u) + (afterL > beforeL ? ' <em class="newb">+' + (afterL - beforeL) + '</em>' : '') + '</span>') + '</div>';
  var msg = S.win ? (S.redo ? '틀렸던 것 ' + S.redo + '개를 다시 맞혔어요. 멋져요!' : (st === 3 ? '짝을 거의 놓치지 않았어요!' : '짝 옆에 바로 붙일수록 별이 늘어요.')) : (fails[fk] >= 2 ? '다음에는 조금 느리게 시작해요. 다시 해 봐요!' : '좋아요, 한 번 더!');
  if (S.win && hasNext && !p.st[ri + 1]) msg += ' 다음 판이 열렸어요.';
  h += '<div class="rmsg">' + msg + '</div>' + revHtml(g, S.again) + '<div class="rbtns">';
  if (hasNext) h += '<button class="big" data-a="next">다음 판</button>';
  h += '<button class="' + (hasNext ? 'pill' : 'big') + '" data-a="again">다시</button><button class="pill" data-a="back">' + (G.mix ? '처음으로' : '판 고르기') + '</button></div>';
  $('#resCard').innerHTML = h; $('#result').classList.add('show');
  if (AUTO && qs.has('all')) setTimeout(autoNext, 200);
};
$('#resCard').addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return; if (b.dataset.say) { WB.say(b.dataset.say, true); return; } var a = b.dataset.a;
  $('#result').classList.remove('show');
  if (a === 'next') play(G.g, G.u, G.ri + 1);
  else if (a === 'again') play(G.g, G.u, G.ri);
  else { WB.S = null; if (G.mix) { renderTitle(); show('title'); } else openRounds(G.u); }
});
function autoNext() {
  var r = window.__res, n = r.length, R = QG.ROUNDS[G.g];
  if (G.mix || G.ri + 1 >= R.length || n >= 12) { document.title = 'ALLDONE g' + G.g + 'u' + G.u + ' n=' + n + ' wins=' + r.filter(function (x) { return x.win; }).length + ' time=' + Math.round(r.reduce(function (a, x) { return a + x.t; }, 0)) + ' err=' + window.__err.length; return; }
  play(G.g, G.u, G.ri + 1);
}

/* ---------- 시작 ---------- */
(function init() {
  var g = +qs.get('g'); if (g === 4 || g === 6) { G.g = g; saveSel(); }
  WB.grade = G.g;
  renderTitle(); show('title'); WB.layout();
  try { CL.mount($('#clHost')); CL.ready(function (i) { if (i.grade && !qs.get('g') && (i.grade === 4 || i.grade === 6)) { G.g = i.grade; saveSel(); if (G.screen === 'title') renderTitle(); } }); CL.back(goBack); } catch (e) {}
  window.__wb = { G: G, play: play, openRounds: openRounds, WB: WB, store: store };
  var u = +qs.get('u');
  if (u >= 1 && u <= 12) { G.u = u; saveSel(); openRounds(u); }
  var rr = qs.get('round');
  if (rr === 'mix') play(G.g, u || 1, 'mix');
  else if (rr !== null && u >= 1) play(G.g, u, Math.max(0, Math.min(QG.ROUNDS[G.g].length - 1, +rr - 1)), { seed: qs.has('seed') ? +qs.get('seed') : undefined });
  else if (qs.has('all') && u >= 1) play(G.g, u, 0);
})();
})();
