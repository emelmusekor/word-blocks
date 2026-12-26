/* 단어 블록 문제 검사: node tools/validate.js  (오류 0 이어야 함)
 * 1) 묻고 답하기: 같은 질문형(첫 두 낱말이 같음)인데 다른 대답도 말이 되는 짝이 한 판에 같이 놓일 수 있으면 오류.
 *    같이 놓일 수 있는 짝은 "대답이 자기 질문에만 있는 낱말을 담고 있을 때"뿐(예: How often do you eat breakfast? → I eat breakfast every day.)
 * 2) 빈칸: 서로의 낱말을 바꿔 넣으면 자료에 있는 문장이 되는 짝이 같이 놓일 수 있으면 오류.
 * 3) 모든 학년·단원·판을 봇으로 돌리며, 판 위에 짝 없이 열려 있는 문항끼리 겹치면(뜻·그림·대답) 오류.
 * 4) 판마다 꼭 필요한 문항 수가 있는지. */
global.window = global;
var D = __dirname + '/../';
require(D + 'content.js'); require(D + 'qgen.js'); require(D + 'core.js');
var err = 0, notes = [];
function bad(m) { err++; if (notes.length < 40) notes.push(m); }
var STOP = ' the you your are what how can get about does did would like have think it\'s its is to for and that this with i\'m don\'t not too so there here was were will i we a an my me of at on in do ';
function words(s) { return String(s).toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 3 && STOP.indexOf(' ' + w + ' ') < 0; }); }
function f2(s) { return String(s).toLowerCase().split(/\s+/).slice(0, 2).join(' '); }
// 1) 묻고 답하기
var qa = []; for (var u = 1; u <= 12; u++) qa = qa.concat(QG.itemsOf(6, u, 'qa'));
var pairsChecked = 0;
for (var i = 0; i < qa.length; i++) for (var j = 0; j < qa.length; j++) {
  if (i === j) continue; var A = qa[i], B = qa[j];
  if (f2(A.q) !== f2(B.q) && A.a.toLowerCase() !== B.a.toLowerCase()) continue;
  pairsChecked++;
  if (QG.clash(6, A, B) || (A.grp && A.grp === B.grp)) continue; // 묶음은 어느 것끼리 붙어도 짝
  // 같이 놓일 수 있다면, B 의 대답은 A 의 질문에 없는 B 질문의 낱말을 담아야 해요
  var own = words(B.q).filter(function (w) { return words(A.q).indexOf(w) < 0; });
  if (!own.some(function (w) { return words(B.a).indexOf(w) >= 0; })) bad('정답 둘: "' + A.q + '" 에 "' + B.a + '" 도 맞음 (u' + A.unit + '/u' + B.unit + ')');
}
// 알려진 사례: 6학년 8단원 Why are you upset? / sad?
var u8 = QG.itemsOf(6, 8, 'qa'), up = u8.filter(function (x) { return /upset/.test(x.q); })[0], sd = u8.filter(function (x) { return /sad/.test(x.q); })[0];
if (up && sd && !QG.clash(6, up, sd)) bad('6-8 Why are you upset?/sad? 가 같이 놓임');
// 1-2) 그림 짝: 서로 바꿔도 말이 되는 그림(웃는 얼굴 등)·같은 그림·뜻이 겹치는 낱말은 같이 놓이면 오류
[4, 6].forEach(function (g) { for (var u = 1; u <= 12; u++) ['pic', 'listen'].forEach(function (k) { var it = QG.itemsOf(g, u, k);
  it.forEach(function (A) { it.forEach(function (B) { if (A === B || QG.clash(g, A, B)) return;
    if (A.emoji && B.emoji && (A.emoji === B.emoji || QG.lookalike(A.emoji, B.emoji))) bad('그림 짝 헷갈림 g' + g + 'u' + u + ': ' + A.en + A.emoji + ' / ' + B.en + B.emoji); }); }); }); });
var p41 = QG.itemsOf(4, 1, 'pic'), gr = p41.filter(function (x) { return x.en === 'great'; })[0], gd = p41.filter(function (x) { return x.en === 'good'; })[0];
if (gr && gd && !QG.clash(4, gr, gd)) bad('4-1 great/good 그림이 같이 놓임');
// 2) 빈칸
[4, 6].forEach(function (g) { var bl = []; for (var u = 1; u <= 12; u++) bl = bl.concat(QG.itemsOf(g, u, 'blank'));
  var sent = {}; QG.units(g).forEach(function (U) { U.sentences.forEach(function (x) { sent[x.en.replace(/[.?!]+$/, '').toLowerCase()] = 1; }); });
  bl.forEach(function (A) { bl.forEach(function (B) { if (A === B || QG.clash(g, A, B)) return; var s = B.tpl.replace('___', A.word).replace(/[.?!]+$/, '').toLowerCase(); if (sent[s]) bad('빈칸 정답 둘: ' + B.tpl + ' ← ' + A.word); }); }); });
// 3) 봇으로 돌리며 열린 문항 겹침
var runs = 0;
[4, 6].forEach(function (g) {
  for (var u = 1; u <= 12; u++) QG.ROUNDS[g].concat([QG.MIX[g]]).forEach(function (d, ri) {
    var o = { g: g, u: u, ri: d.mix ? 'mix' : ri, seed: u * 7 + ri }; if (d.mix) o.units = [u, (u % 12) + 1, ((u + 1) % 12) + 1];
    var S = CORE.newState(o), bot = CORE.botNew('mid', S);
    while (!S.over && S.t < 600) {
      CORE.botTick(bot, S, 0.05); CORE.step(S, 0.05); S.ev.length = 0;
      var ks = Object.keys(S.open);
      for (var a = 0; a < ks.length; a++) for (var b = a + 1; b < ks.length; b++) if (QG.clash(g, S.open[ks[a]].it, S.open[ks[b]].it)) { bad('겹침 g' + g + 'u' + u + ' ' + d.id + ': ' + S.open[ks[a]].it.label.text + ' / ' + S.open[ks[b]].it.label.text); a = ks.length; break; }
    }
    runs++;
  });
});
// 4) 문항 수
[4, 6].forEach(function (g) { for (var u = 1; u <= 12; u++) QG.ROUNDS[g].forEach(function (d) { d.kinds.forEach(function (k) { if (QG.itemsOf(g, u, k).length < 2) notes.push('참고: g' + g + 'u' + u + ' ' + d.id + '/' + k + ' 문항 ' + QG.itemsOf(g, u, k).length + '개(다른 종류로 채움)'); }); }); });
console.log(notes.join('\n'));
console.log('묻고 답하기 짝 검사 ' + pairsChecked + '쌍, 봇 판 ' + runs + '개, 오류 ' + err);
process.exit(err ? 1 : 0);
