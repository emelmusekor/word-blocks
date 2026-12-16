/* 단어 블록 — 문제 만들기 (content.js 의 낱말·문장·묻고 답하기에서만 만들어요) */
(function (root) {
'use strict';
var C = root.ENG_CONTENT;

/* 판 정의. kinds: 블록 종류, cols: 칸 수, goal: 지울 줄(보스는 체력), v: 처음 떨어지는 빠르기(칸/초), P: 밀려 올라오는 간격(초) */
var R4 = [
  { id: 'pic', name: '그림 블록', kinds: ['pic'], cols: 3, goal: 30, v: 0.62, P: 5.0, hint: '그림 칸에 떨어뜨려요' },
  { id: 'mean', name: '뜻 블록', kinds: ['mean'], cols: 3, goal: 32, v: 0.66, P: 5.0, hint: '뜻 칸에 떨어뜨려요' },
  { id: 'listen', name: '소리 블록', kinds: ['listen'], cols: 3, goal: 32, v: 0.66, P: 5.0, hint: '듣고 낱말 칸으로!' },
  { id: 'rev', name: '거꾸로 블록', kinds: ['rev'], cols: 4, goal: 35, v: 0.7, P: 5.0, hint: '알맞은 낱말 칸으로!' },
  { id: 'smean', name: '문장 블록', kinds: ['smean'], cols: 3, goal: 30, v: 0.6, P: 6.4, hint: '문장 뜻 칸으로!' },
  { id: 'boss', name: '구름 대장', kinds: ['pic', 'mean', 'listen', 'rev', 'smean'], cols: 3, goal: 32, v: 0.68, P: 5.6, boss: 1, hint: '구름 대장을 맞혀요!' }
];
var R6 = [
  { id: 'mean', name: '뜻 블록', kinds: ['mean'], cols: 4, goal: 35, v: 0.72, P: 5.0, hint: '뜻 칸에 떨어뜨려요' },
  { id: 'smean', name: '문장 블록', kinds: ['smean'], cols: 3, goal: 30, v: 0.56, P: 6.4, hint: '문장 뜻 칸으로!' },
  { id: 'blank', name: '빈칸 블록', kinds: ['blank'], cols: 3, goal: 30, v: 0.58, P: 5.0, hint: '빈칸에 맞는 문장으로!' },
  { id: 'qa', name: '묻고 답하기', kinds: ['qa'], cols: 3, goal: 30, v: 0.56, P: 6.2, hint: '알맞은 대답 칸으로!' },
  { id: 'slisten', name: '듣고 쌓기', kinds: ['slisten'], cols: 3, goal: 30, v: 0.58, P: 7.2, hint: '들은 문장 칸으로!' },
  { id: 'boss', name: '폭풍 구름', kinds: ['mean', 'smean', 'blank', 'qa', 'slisten'], cols: 3, goal: 32, v: 0.62, P: 6.9, boss: 1, hint: '폭풍 구름을 맞혀요!' }
];
var MIX = {
  4: { id: 'mix', name: '섞어 도전', kinds: ['pic', 'mean', 'rev', 'smean'], cols: 4, goal: 40, v: 0.72, P: 5.4, mix: 1, hint: '여러 단원이 섞여요!' },
  6: { id: 'mix', name: '섞어 도전', kinds: ['mean', 'smean', 'qa', 'blank'], cols: 3, goal: 38, v: 0.62, P: 5.4, mix: 1, hint: '여러 단원이 섞여요!' }
};
var ROUNDS = { 4: R4, 6: R6 };

function rng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(a, R) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function unitOf(g, u) { return C['g' + g][u - 1]; }

/* 뜻 토큰: 괄호 빼고 쉼표로 나눔 → 한쪽이 다른 쪽을 품으면 겹치는 뜻 */
function koTokens(ko) { return String(ko).replace(/\([^)]*\)/g, ' ').split(/[,·]/).map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean); }
function koClash(a, b) {
  for (var i = 0; i < a.length; i++) for (var j = 0; j < b.length; j++) {
    var x = a[i], y = b[j]; if (x === y) return true;
    if (x.length >= 2 && y.length >= 2 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0)) return true;
  }
  return false;
}
function stripEnd(s) { return String(s).replace(/[.?!]+$/, '').trim(); }
var STOP = ' the you your are what how can get about does did would like have think it\'s its is to for and that this with i\'m don\'t not too so there here was were will i we a an my me of at on in do ';
function content(s) { return String(s).toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 3 && STOP.indexOf(' ' + w + ' ') < 0; }); }
function first2(s) { return String(s).toLowerCase().split(/\s+/).slice(0, 2).join(' '); }

/* ---------- 문항(블록 하나 + 정답 칸 하나) ---------- */
function wordItems(g, u, kind) {
  var U = unitOf(g, u), out = [];
  U.words.forEach(function (w) {
    if (kind === 'pic' && !w.emoji) return;
    var it = { key: 'w:' + w.en.toLowerCase(), kind: kind, unit: u, en: w.en, ko: w.ko, emoji: w.emoji, kt: koTokens(w.ko) };
    if (kind === 'pic') { it.block = { text: w.en, say: w.en }; it.label = { t: 'emoji', text: w.emoji }; }
    else if (kind === 'mean') { it.block = { text: w.en, say: w.en }; it.label = { t: 'ko', text: w.ko }; }
    else if (kind === 'listen') { it.block = { listen: 1, say: w.en, alt: w.emoji || w.ko }; it.label = { t: 'en', text: w.en }; }
    else if (kind === 'rev') { it.block = w.emoji ? { emoji: w.emoji, sub: w.ko } : { ko: w.ko }; it.label = { t: 'en', text: w.en }; }
    out.push(it);
  });
  return out;
}
function sentItems(g, u, kind) {
  var U = unitOf(g, u), out = [];
  U.sentences.forEach(function (s) {
    if (g === 4 && kind === 'smean' && s.en.split(/\s+/).length > 6) return;
    var it = { key: 's:' + s.en, kind: kind, unit: u, en: s.en, ko: s.ko };
    if (kind === 'smean') { it.block = { text: s.en, say: s.en, long: 1 }; it.label = { t: 'ko', text: stripEnd(s.ko) }; }
    else { it.block = { listen: 1, say: s.en, alt: s.ko, long: 1 }; it.label = { t: 'en', text: stripEnd(s.en) }; }
    out.push(it);
  });
  return out;
}
function blankItems(g, u) {
  var U = unitOf(g, u), out = [];
  var ws = U.words.map(function (w) { return w.en; }).sort(function (a, b) { return b.length - a.length; });
  U.sentences.forEach(function (s) {
    for (var i = 0; i < ws.length; i++) {
      var re = new RegExp('(^|[^A-Za-z\'])(' + ws[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![A-Za-z\'])', 'i');
      var m = re.exec(s.en); if (!m) continue;
      var at = m.index + m[1].length; if (at === 0) continue; // 맨 앞 낱말은 대문자라 빼요
      var word = s.en.substr(at, m[2].length);
      var wko = ''; U.words.forEach(function (w) { if (w.en.toLowerCase() === word.toLowerCase()) wko = w.ko; });
      var kt = koTokens(wko), last = kt.length ? kt[kt.length - 1] : '', ch = last.charCodeAt(last.length - 1) - 0xAC00;
      var left = s.en.slice(0, at).trim().split(/\s+/).pop().toLowerCase();
      out.push({ key: 's:' + s.en, kind: 'blank', unit: u, en: s.en, ko: s.ko, word: word, left: left, adj: ch >= 0 && ch < 11172 && ch % 28 === 4, tpl: s.en.slice(0, at) + '___' + s.en.slice(at + word.length),
        block: { text: word, say: word }, label: { t: 'en', text: s.en.slice(0, at) + '___' + s.en.slice(at + word.length) } });
      break;
    }
  });
  return out;
}
function qaItems(g, u) {
  var U = unitOf(g, u), out = [], seen = {};
  U.qa.forEach(function (x) {
    var k = x.q + '|' + x.a; if (seen[k]) return; seen[k] = 1;
    out.push({ key: 'q:' + k, kind: 'qa', unit: u, q: x.q, a: x.a, ko: x.ko, block: { text: x.q, say: x.q, long: 1 }, label: { t: 'en', text: x.a } });
  });
  return out;
}
function itemsOf(g, u, kind) {
  if (kind === 'pic' || kind === 'mean' || kind === 'listen' || kind === 'rev') return wordItems(g, u, kind);
  if (kind === 'smean' || kind === 'slisten') return sentItems(g, u, kind);
  if (kind === 'blank') return blankItems(g, u);
  if (kind === 'qa') return qaItems(g, u);
  return [];
}

/* ---------- 한 판에 같이 놓으면 안 되는 짝 ---------- */
var allSent = {};
function sentSet(g) {
  if (allSent[g]) return allSent[g];
  var s = {}; C['g' + g].forEach(function (U) { U.sentences.forEach(function (x) { s[stripEnd(x.en).toLowerCase()] = 1; }); U.qa.forEach(function (x) { s[stripEnd(x.q).toLowerCase()] = 1; s[stripEnd(x.a).toLowerCase()] = 1; }); });
  return (allSent[g] = s);
}
function qaPlaus(A, B) { // B 의 대답이 A 의 질문에도 말이 되나
  if (A.q.toLowerCase() === B.q.toLowerCase()) return true;
  if (first2(A.q) !== first2(B.q)) return false;
  if (/^why are you/i.test(A.q) && /^why are you/i.test(B.q)) return false;
  var own = content(B.q).filter(function (w) { return content(A.q).indexOf(w) < 0; });
  var ans = content(B.a);
  return !own.some(function (w) { return ans.indexOf(w) >= 0; });
}
function clash(g, A, B) {
  if (A.key === B.key) return true;
  if (A.label.text.toLowerCase() === B.label.text.toLowerCase()) return true;
  if (A.en && B.en && A.en.toLowerCase() === B.en.toLowerCase()) return true;
  if (A.kt && B.kt && koClash(A.kt, B.kt)) return true;
  if (A.emoji && B.emoji && A.emoji === B.emoji) return true;
  if (A.ko && B.ko && A.ko === B.ko) return true;
  if (A.kind === 'blank' && B.kind === 'blank') {
    if (A.word.toLowerCase() === B.word.toLowerCase()) return true;
    var ss = sentSet(g);
    if (ss[stripEnd(B.tpl.replace('___', A.word)).toLowerCase()] || ss[stripEnd(A.tpl.replace('___', B.word)).toLowerCase()]) return true;
    if (A.tpl.toLowerCase() === B.tpl.toLowerCase()) return true;
    if (A.left === B.left) return true;                       // 빈칸 앞 낱말이 같으면 서로 바꿔 넣어도 말이 될 수 있어요
    if (A.adj && B.adj) return true;                          // 꾸미는 말(뜻이 ~ㄴ 으로 끝남)끼리는 같이 놓지 않아요
    if (/er$/i.test(A.word) && /er$/i.test(B.word)) return true;
  }
  if (A.kind === 'qa' && B.kind === 'qa') {
    if (A.a.toLowerCase() === B.a.toLowerCase()) return true;
    if (qaPlaus(A, B) || qaPlaus(B, A)) return true;
  }
  return false;
}

/* ---------- 판 하나의 문제 더미: 칸(보드)을 채우고, 맞히면 그 칸만 새 문항으로 ---------- */
function Deck(g, units, def, seed, kindIdx) {
  this.g = g; this.units = units; this.def = def; this.R = rng(seed); this.cols = def.cols;
  this.setKind(kindIdx || 0);
}
Deck.prototype.setKind = function (ki) {
  var g = this.g, def = this.def, self = this;
  var kinds = def.kinds; this.ki = ki % kinds.length; var kind = kinds[this.ki];
  var pool = [];
  this.units.forEach(function (u) { pool = pool.concat(itemsOf(g, u, kind)); });
  // 같은 낱말이 여러 단원에 있으면 하나만
  var seen = {}; pool = pool.filter(function (it) { if (seen[it.key]) return false; seen[it.key] = 1; return true; });
  if (pool.length < 2 && kind !== 'mean') { // 자료가 모자라면 뜻 블록으로
    pool = []; this.units.forEach(function (u) { pool = pool.concat(itemsOf(g, u, 'mean')); }); kind = 'mean';
  }
  this.kind = kind; this.pool = shuffle(pool, this.R); this.pi = 0;
  // 칸을 다 못 채우면 같은 학년 다른 단원에서 '채움 칸'(묻지 않음)
  var fill = [];
  if (!this.def.mix) for (var u = 1; u <= 12; u++) if (this.units.indexOf(u) < 0) fill = fill.concat(itemsOf(g, u, kind));
  this.fill = shuffle(fill, this.R);
  this.board = [];
  for (var c = 0; c < this.cols; c++) this.board.push(null);
  for (c = 0; c < this.cols; c++) this.board[c] = this.pickFor(c);
};
Deck.prototype.ok = function (it, c) {
  for (var i = 0; i < this.cols; i++) if (i !== c && this.board[i] && clash(this.g, it, this.board[i])) return false;
  return true;
};
Deck.prototype.pickFor = function (c, avoidKey) {
  var n = this.pool.length;
  for (var k = 0; k < n; k++) {
    var it = this.pool[(this.pi + k) % n];
    if (it.key === avoidKey && n > this.cols) continue;
    if (this.ok(it, c)) { this.pi = (this.pi + k + 1) % n; if (this.pi === 0) shuffle(this.pool, this.R); return it; }
  }
  for (k = 0; k < this.fill.length; k++) {
    var f = this.fill[k];
    if (this.ok(f, c)) { this.fill.push(this.fill.splice(k, 1)[0]); var o = Object.create(f); o.filler = 1; return o; }
  }
  return null;
};
Deck.prototype.replace = function (c) {
  var old = this.board[c], i, S = [c], keep = {};
  // 채움 칸은 비우고 정답이 될 칸부터 다시 뽑아요(바뀐 칸끼리 자리를 섞어 정답 칸이 늘 같은 자리에 오지 않게)
  for (i = 0; i < this.cols; i++) if (i !== c && this.board[i] && this.board[i].filler) { keep[i] = this.board[i]; this.board[i] = null; S.push(i); }
  this.board[c] = null; this.board[c] = this.pickFor(c, old && old.key) || old;
  for (i = 0; i < this.cols; i++) if (keep[i]) this.board[i] = this.pickFor(i) || keep[i];
  if (S.length > 1) { var items = S.map(function (j) { return this.board[j]; }, this); shuffle(items, this.R); S.forEach(function (j, k) { this.board[j] = items[k]; }, this); }
};
Deck.prototype.askable = function (c) { var it = this.board[c]; return it && !it.filler; };

function total(g, u) { return keysOf(g, u).length; }
function keysOf(g, u) {
  var U = unitOf(g, u), ks = [];
  U.words.forEach(function (w) { ks.push('w:' + w.en.toLowerCase()); });
  U.sentences.forEach(function (s) { if (g === 6 || s.en.split(/\s+/).length <= 6) ks.push('s:' + s.en); });
  if (g === 6) U.qa.forEach(function (x) { var k = 'q:' + x.q + '|' + x.a; if (ks.indexOf(k) < 0) ks.push(k); });
  return ks;
}

root.QG = { ROUNDS: ROUNDS, MIX: MIX, Deck: Deck, itemsOf: itemsOf, clash: clash, total: total, keysOf: keysOf, rng: rng, shuffle: shuffle, units: function (g) { return C['g' + g]; } };
})(typeof window !== 'undefined' ? window : global);
