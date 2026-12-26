/* 단어 블록 — 문제 만들기 (content.js 의 낱말·문장·묻고 답하기에서만 만들어요) */
(function (root) {
'use strict';
var C = root.ENG_CONTENT;

/* 판 정의. kinds: 블록 짝 종류, cols: 칸 수, goal: 맞출 짝 수(보스는 체력), v: 처음 떨어지는 빠르기(칸/초), P: 밀려 올라오는 간격(초) */
var R4 = [
  { id: 'pic', name: '그림 짝', kinds: ['pic'], cols: 5, goal: 30, v: 1.05, P: 10, hint: '낱말을 그림 옆에 붙여요' },
  { id: 'mean', name: '뜻 짝', kinds: ['mean'], cols: 5, goal: 30, v: 1.0, P: 10, hint: '낱말을 뜻 옆에 붙여요' },
  { id: 'listen', name: '소리 짝', kinds: ['listen'], cols: 5, goal: 26, v: 0.85, P: 11, hint: '듣고 그림·뜻 옆에 붙여요' },
  { id: 'pm', name: '짝 많이', kinds: ['pic', 'mean'], cols: 5, goal: 30, v: 1.0, P: 10, hint: '그림도 뜻도 나와요' },
  { id: 'smean', name: '문장 짝', kinds: ['smean'], cols: 4, goal: 22, v: 0.75, P: 12, hint: '문장을 뜻 옆에 붙여요' },
  { id: 'boss', name: '구름 대장', kinds: ['pic', 'mean', 'listen', 'smean'], cols: 4, goal: 22, v: 0.7, P: 13, boss: 1, hint: '짝을 맞혀 구름을 쫓아요!' }
];
var R6 = [
  { id: 'mean', name: '뜻 짝', kinds: ['mean'], cols: 5, goal: 28, v: 0.95, P: 10, hint: '낱말을 뜻 옆에 붙여요' },
  { id: 'smean', name: '문장 짝', kinds: ['smean'], cols: 4, goal: 24, v: 0.75, P: 13, hint: '문장을 뜻 옆에 붙여요' },
  { id: 'blank', name: '빈칸 짝', kinds: ['blank'], cols: 4, goal: 24, v: 0.75, P: 13, hint: '낱말을 빈칸 문장 옆에!' },
  { id: 'qa', name: '묻고 답하기', kinds: ['qa'], cols: 4, goal: 24, v: 0.7, P: 14, hint: '질문과 대답을 붙여요' },
  { id: 'slisten', name: '듣고 짝', kinds: ['slisten'], cols: 4, goal: 24, v: 0.72, P: 13, hint: '듣고 뜻 옆에 붙여요' },
  { id: 'boss', name: '폭풍 구름', kinds: ['smean', 'blank', 'qa', 'slisten'], cols: 4, goal: 22, v: 0.7, P: 16, boss: 1, hint: '짝을 맞혀 구름을 쫓아요!' }
];
var MIX = {
  4: { id: 'mix', name: '섞어 도전', kinds: ['pic', 'mean', 'smean'], cols: 4, goal: 22, v: 0.7, P: 14, mix: 1, hint: '여러 단원이 섞여요!' },
  6: { id: 'mix', name: '섞어 도전', kinds: ['mean', 'smean', 'qa', 'blank'], cols: 4, goal: 22, v: 0.7, P: 15, mix: 1, hint: '여러 단원이 섞여요!' }
};
var ROUNDS = { 4: R4, 6: R6 };

function rng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle(a, R) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function unitOf(g, u) { return C['g' + g][u - 1]; }
/* 그림으로 뜻이 잘 안 보이는 낱말은 그림 짝에서 빼요(뜻 글자로) */
var NO_PIC = { hungry: 1 };
function emojiOf(w) { return NO_PIC[w.en.toLowerCase()] ? '' : w.emoji; }
/* 서로 바꿔도 말이 되는 그림 묶음: 같은 판에 같이 놓지 않아요 */
var LOOKALIKE = [['😄', '🙂', '😀', '😃', '😁', '😊', '☺️', '😆']];
function lookalike(a, b) { if (!a || !b) return false; for (var i = 0; i < LOOKALIKE.length; i++) if (LOOKALIKE[i].indexOf(a) >= 0 && LOOKALIKE[i].indexOf(b) >= 0) return true; return false; }
/* 어색한 우리말 다듬기(자료 원문은 그대로 두고 화면에만) */
var KO_FIX = { '너는 왜 걱정스럽니?': '너는 왜 걱정하니?' };
function koFix(k) { return KO_FIX[k] || k; }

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
  U.words.forEach(function (w0) {
    var w = { en: w0.en, ko: w0.ko, emoji: emojiOf(w0) };
    if (kind === 'pic' && !w.emoji) return;
    var it = { key: 'w:' + w.en.toLowerCase(), kind: kind, unit: u, en: w.en, ko: w.ko, emoji: w.emoji, kt: koTokens(w.ko) };
    if (kind === 'pic') { it.block = { text: w.en, say: w.en }; it.label = { t: 'emoji', text: w.emoji }; }
    else if (kind === 'mean') { it.block = { text: w.en, say: w.en }; it.label = { t: 'ko', text: w.ko }; }
    else if (kind === 'listen') { it.block = { listen: 1, say: w.en, alt: w.en }; it.label = w.emoji ? { t: 'emoji', text: w.emoji } : { t: 'ko', text: w.ko }; }
    else if (kind === 'rev') { it.block = w.emoji ? { emoji: w.emoji, sub: w.ko } : { ko: w.ko }; it.label = { t: 'en', text: w.en }; }
    out.push(it);
  });
  return out;
}
function sentItems(g, u, kind) {
  var U = unitOf(g, u), out = [];
  U.sentences.forEach(function (s0) {
    var s = { en: s0.en, ko: koFix(s0.ko) };
    if (g === 4 && kind === 'smean' && s.en.split(/\s+/).length > 6) return;
    var it = { key: 's:' + s.en, kind: kind, unit: u, en: s.en, ko: s.ko };
    if (kind === 'smean') { it.block = { text: s.en, say: s.en, long: 1 }; it.label = { t: 'ko', text: stripEnd(s.ko) }; }
    else { it.block = { listen: 1, say: s.en, alt: s.en, long: 1 }; it.label = { t: 'ko', text: stripEnd(s.ko) }; }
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
  // 묶음(grp): 같은 물음에 다 맞는 대답들, 같은 대답이 다 맞는 물음들. 묶음 안에서는 어느 것끼리 붙어도 짝이에요
  var gq = function (q) { var m = /^(What can we do|How can I get to)\b/i.exec(q); return (m ? m[1] : q).toLowerCase(); };
  var nq = {}, na = {}, once = {};
  U.qa.forEach(function (x) { var k = x.q + '|' + x.a; if (once[k]) return; once[k] = 1; nq[gq(x.q)] = (nq[gq(x.q)] || 0) + 1; na[x.a] = (na[x.a] || 0) + 1; });
  U.qa.forEach(function (x) {
    var k = x.q + '|' + x.a; if (seen[k]) return; seen[k] = 1;
    out.push({ key: 'q:' + k, grp: nq[gq(x.q)] > 1 ? 'q' + u + ':' + gq(x.q) : na[x.a] > 1 ? 'a' + u + ':' + x.a : '', kind: 'qa', unit: u, q: x.q, a: x.a, ko: x.ko.map(koFix), block: { text: x.q, say: x.q, long: 1 }, label: { t: 'en', text: x.a } });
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
/* 물음 꼴이 달라도 그 대답이 맞을 수 있는 묶음(물음, 그 물음에도 맞는 대답) */
var QA_CLASH = [
  [/^How (are|about) you\b/i, /^(I'm (great|fine|good|okay|sad|happy|angry)\b|Not |No, I'm not|Yes, I am)/i],
  [/^How('s| is) your\b/i, /^It's (sweet|salty|sour|spicy|delicious|good|great)\b/i],
  [/^(Are|Is|Can|Do|Does|Would|Will|May|Let's)\b/i, /^(Yes|No|Sure|Sorry|Sounds|Okay|Not |I'm (great|fine|good|okay|sad|happy|angry)\b)/i],
  [/^Do you know anything about\b/i, /^It's (sweet|salty|delicious)\b/i],
  [/\bWhere is\b|^Where's\b/i, /^It's (on|in|under|behind|next to|near|by) (the|front)\b/i],
  [/^How can I get\b/i, /^(Take |It's in front)/i],
  [/^(What can we do|How about)\b/i, /^(How about|We should)\b/i],
  [/^When is\b/i, /^It's on\b/i],
  [/^How often\b/i, /^((One|Two|Three|Four|Five|Six) times|Once|Twice|Every)\b/i],
  [/^Why are you (?!happy)/i, /^(Because (?!I won)|I have a )/i],
  [/^(What|Where) are you going\b/i, /^I'm going to\b/i],
  [/^Can you help me\b/i, /^Drink this\b/i]
];
function qaClash(q, a) {
  if (/What do you think\?$/i.test(q) && /^I (don't )?think\b/i.test(a)) return !(/\bshe's\b/i.test(a) !== /\bshe's\b/i.test(q) && !/^I think so/i.test(a));
  return QA_CLASH.some(function (r) { return r[0].test(q) && r[1].test(a); });
}
function qaPlaus(A, B) { // B 의 대답이 A 의 질문에도 말이 되나
  if (A.q.toLowerCase() === B.q.toLowerCase()) return true;
  if (first2(A.q) !== first2(B.q)) return false;
  var own = content(B.q).filter(function (w) { return content(A.q).indexOf(w) < 0; });
  var ans = content(B.a);
  return !own.some(function (w) { return ans.indexOf(w) >= 0; });
}
/* 문장 블록(뜻 짝·빈칸)의 영어가 묻고 답하기 블록의 대답이나 물음으로도 말이 되나 */
function qaSent(g, Q, s) {
  if (qaClash(Q.q, s) || qaClash(s, Q.a)) return true;
  return C['g' + g].some(function (U) { return U.qa.some(function (x) { return (x.a === s && first2(x.q) === first2(Q.q)) || (x.q === s && x.a === Q.a); }); });
}
function faces(it) {
  var b = it.block, out = [it.label.text, b.text, b.alt, b.ko, b.say, it.en, it.q, it.a, it.ko && typeof it.ko === 'string' ? it.ko : ''];
  return out.filter(Boolean).map(function (x) { return stripEnd(String(x)).toLowerCase().replace(/\s+/g, ' '); });
}
/* 두 칸(x, y)이 짝인가 */
function mate(x, y) { return !!(x && y && x.it && y.it && x.k !== y.k && (x.key === y.key || (x.it.grp && x.it.grp === y.it.grp))); }
function clash(g, A, B) {
  if (A.key === B.key) return true;
  if (A.grp && A.grp === B.grp) return false;
  var fa = faces(A), fb = faces(B); // 보이는 글자가 같은 블록이 다른 짝으로 같이 있으면 헷갈려요
  for (var i = 0; i < fa.length; i++) if (fb.indexOf(fa[i]) >= 0) return true;
  if (A.label.text.toLowerCase() === B.label.text.toLowerCase()) return true;
  if (A.en && B.en && A.en.toLowerCase() === B.en.toLowerCase()) return true;
  if (A.kt && B.kt && koClash(A.kt, B.kt)) return true;
  if (A.emoji && B.emoji && (A.emoji === B.emoji || lookalike(A.emoji, B.emoji))) return true;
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
  if (A.kind === 'qa' && B.en && /^s:/.test(B.key) && qaSent(g, A, B.en)) return true;
  if (B.kind === 'qa' && A.en && /^s:/.test(A.key) && qaSent(g, B, A.en)) return true;
  if (A.kind === 'qa' && B.kind === 'qa') {
    if (A.a.toLowerCase() === B.a.toLowerCase()) return true;
    if (qaPlaus(A, B) || qaPlaus(B, A) || qaClash(A.q, B.a) || qaClash(B.q, A.a)) return true;
  }
  return false;
}

function total(g, u) { return keysOf(g, u).length; }
function keysOf(g, u) {
  var U = unitOf(g, u), ks = [];
  U.words.forEach(function (w) { ks.push('w:' + w.en.toLowerCase()); });
  U.sentences.forEach(function (s) { if (g === 6 || s.en.split(/\s+/).length <= 6) ks.push('s:' + s.en); });
  if (g === 6) U.qa.forEach(function (x) { var k = 'q:' + x.q + '|' + x.a; if (ks.indexOf(k) < 0) ks.push(k); });
  return ks;
}

root.QG = { lookalike: lookalike, ROUNDS: ROUNDS, MIX: MIX, itemsOf: itemsOf, clash: clash, mate: mate, total: total, keysOf: keysOf, rng: rng, shuffle: shuffle, units: function (g) { return C['g' + g]; } };
})(typeof window !== 'undefined' ? window : global);
