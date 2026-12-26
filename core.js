/* 단어 블록 — 판 규칙(화면 없이 돌아가요: 자동 시험·시뮬레이션에도 그대로 씀)
 * 두 칸짜리 블록이 떨어져요. 옮기고 돌려서 쌓다가, 영어 블록이 짝(그림·뜻·대답…) 블록과 맞닿으면 둘 다 터져요.
 * 터지면 위 블록이 내려오고, 또 짝이 닿으면 연쇄. 짝 옆 회색 돌도 같이 깨져요. 쌓인 블록이 꼭대기에 닿으면 실패. */
(function (root) {
'use strict';
var QG = root.QG;
var ROWS = 10;
var OFF = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // 둘째 칸 위치(돌리기 0~3)

function defOf(g, ri) { return ri === 'mix' ? QG.MIX[g] : QG.ROUNDS[g][ri]; }

function newState(o) {
  var def = defOf(o.g, o.ri), seed = o.seed != null ? o.seed : Math.floor(Math.random() * 1e9);
  var help = Math.min(2, o.help || 0), units = o.units || [o.u];
  var S = {
    g: o.g, u: o.u, ri: o.ri, def: def, units: units, seed: seed, R: QG.rng(seed + 7), cols: def.cols,
    grid: [], cur: null, next: null, open: {}, stuck: {}, recent: [], pools: {}, nid: 1,
    v: def.v * (1 - 0.12 * help), P: def.P + help * 2, gt: 0, fallT: 0, lockT: 0,
    prog: 0, goal: def.goal, pops: 0, chances: 0, miss: 0, missed: {}, again: [], combo: 0, maxCombo: 0, score: 0, t: 0, level: 1,
    over: false, win: false, wait: 0.9, ev: [], learned: {}, redo: 0, spawnN: 0, help: help, soft: false,
    idleT: 0, sleepy: false, pace: 0.7, phase: 0, kindsNow: def.boss ? [def.kinds[0]] : def.kinds,
    boss: def.boss ? { hp: def.goal, max: def.goal, every: o.g === 6 ? 30 : 26, bt: o.g === 6 ? 30 : 26, warned: false } : null
  };
  S.gt = S.P;
  for (var r = 0; r < ROWS; r++) { var row = []; for (var c = 0; c < S.cols; c++) row.push(null); S.grid.push(row); }
  seedBoard(S);
  S.next = makePiece(S);
  return S;
}
/* 판을 시작할 때 맨 아랫줄에 블록 몇 개를 놓아 두어, 첫 블록부터 붙일 짝이 보이게 해요 */
function seedBoard(S) {
  var cs = S.cols >= 5 ? [0, 2, 4] : [0, 3];
  cs.forEach(function (c) {
    var it = newItem(S); if (!it) return;
    var side = S.R() < 0.5 ? 'a' : 'b';
    S.grid[ROWS - 1][c] = cellOf(S, it, side); addOpen(S, it, side);
  });
}
function ev(S, e) { S.ev.push(e); }

/* ---------- 블록 만들기: 판 위에 짝 없는 블록의 짝을 먼저 보내요 ---------- */
function poolOf(S, kind) {
  if (!S.pools[kind]) { var a = []; S.units.forEach(function (u) { a = a.concat(QG.itemsOf(S.g, u, kind)); }); var seen = {}; a = a.filter(function (it) { if (seen[it.key]) return false; seen[it.key] = 1; return true; }); S.pools[kind] = { list: QG.shuffle(a, S.R), i: 0 }; }
  return S.pools[kind];
}
function clashOpen(S, it) {
  for (var k in S.open) { var o = S.open[k]; if (k === it.key || (it.grp && it.grp === o.it.grp) || QG.clash(S.g, it, o.it)) return true; } // 같은 묶음은 한 번에 하나: 아무 데나 놓아도 터지지 않게
  return false;
}
function newItem(S) {
  var kinds = S.kindsNow, fallback = kinds.indexOf('qa') >= 0 ? ['mean', 'smean', 'pic'] : ['smean', 'mean', 'pic']; // 문장 블록이 물음 블록의 자리를 막지 않게
  var order = QG.shuffle(kinds.slice(), S.R).concat(fallback);
  for (var t = 0; t < order.length; t++) {
    var P = poolOf(S, order[t]), n = P.list.length;
    for (var pass = 0; pass < 2; pass++) for (var k = 0; k < n; k++) {
      var it = P.list[(P.i + k) % n];
      if (pass === 0 && S.recent.indexOf(it.key) >= 0) continue;
      if (clashOpen(S, it)) continue;
      P.i = (P.i + k + 1) % n; return it;
    }
  }
  return null;
}
function cellOf(S, it, side) { return { k: side, it: it, key: it.key, id: S.nid++ }; }
function addOpen(S, it, side) { var o = S.open[it.key] || (S.open[it.key] = { it: it, a: 0, b: 0, born: S.spawnN }); o[side]++; }
/* 판과 내려오는 블록에 실제로 있는 칸만 다시 세요. 연쇄로 같이 터진 뒤 짝이 안 오는 블록이 생기지 않게 */
function recount(S, extra) {
  var old = S.open; S.open = {};
  var add = function (x) { if (!x || !x.it) return; var o = S.open[x.key] || (S.open[x.key] = { it: x.it, a: 0, b: 0, born: old[x.key] ? old[x.key].born : S.spawnN }); o[x.k]++; };
  S.grid.forEach(function (row) { row.forEach(add); }); (extra || []).forEach(add);
}
function missingSide(o) { return o.a > 0 && o.b === 0 ? 'b' : o.b > 0 && o.a === 0 ? 'a' : null; }
function makePiece(S) {
  var needs = [];
  for (var k in S.open) { var o = S.open[k], m = missingSide(o); if (!m && (S.missed[k] || S.stuck[k]) && o.a + o.b < 4) m = o.a <= o.b ? 'a' : 'b'; if (m) needs.push({ o: o, m: m }); }
  needs.sort(function (x, y) { return x.o.born - y.o.born; });
  var parts = [];
  var snd = function (it, side) { return side === 'a' && !!it.block.listen; };
  var full = function () { return parts.some(function (x) { return x.it && snd(x.it, x.k); }); }; // 소리 블록은 한 번에 하나만: 둘이면 앞 소리가 끊겨요
  var take = function (n) { parts.push(cellOf(S, n.o.it, n.m)); addOpen(S, n.o.it, n.m); };
  var second = function () { for (var i = 1; i < needs.length; i++) if (!(snd(needs[i].o.it, needs[i].m) && full())) return needs[i]; return null; };
  var fresh = function () { var it = newItem(S); if (!it) return false; var side = S.R() < 0.5 ? 'a' : 'b'; if (snd(it, side) && full()) side = 'b'; parts.push(cellOf(S, it, side)); addOpen(S, it, side); return true; };
  if (needs.length >= 4) { take(needs[0]); var n2 = second(); if (n2) take(n2); else if (!fresh()) parts.push({ k: 'g', id: S.nid++ }); }
  else if (needs.length === 0) { if (!fresh()) return null; if (!fresh()) parts.push({ k: 'g', id: S.nid++ }); }
  else { take(needs[0]); if (!fresh()) { var n3 = second(); if (n3) take(n3); else parts.push({ k: 'g', id: S.nid++ }); } }
  if (S.R() < 0.5) parts.reverse();
  return { cells: parts };
}

/* ---------- 칸 ---------- */
function at(S, r, c) { return r >= 0 && r < ROWS && c >= 0 && c < S.cols ? S.grid[r][c] : undefined; }
function free(S, r, c) { return c >= 0 && c < S.cols && r < ROWS && (r < 0 || S.grid[r][c] === null); }
function pos(P) { var o = OFF[P.rot]; return [[P.r, P.c], [P.r + o[0], P.c + o[1]]]; }
function fits(S, P) { var p = pos(P); return free(S, p[0][0], p[0][1]) && free(S, p[1][0], p[1][1]) && p[0][0] >= 0 && p[1][0] >= -1; }

/* 블록에 적힌 글을 다 읽고 놓을 시간(초). 천천히 읽는 학생 기준: 영어 1초에 5글자, 우리말 9글자 */
function readTime(cells) {
  var s = cells.map(function (x) { return !x.it ? '' : x.k === 'a' ? x.it.block.text : x.it.label.text || ''; }).join('');
  return 2 + (s.match(/[A-Za-z]/g) || []).length / 5 + (s.match(/[가-힣]/g) || []).length / 9;
}
/* 읽는 빠르기를 재서 블록과 돌이 내려오는 빠르기를 맞춰요(1 보통 ~ 0.4 천천히). 마지막으로 손댄 때까지만 재요 */
function notePace(S, P) {
  if (P.act == null) return;
  var usual = 2.1 + (P.read - 2) * 0.45;
  S.pace = S.pace * 0.5 + 0.5 * Math.max(0.4, Math.min(1, usual / Math.max(0.5, P.act - P.born)));
}
function spawn(S) {
  var pc = S.next || makePiece(S);
  recount(S, pc && pc.cells);
  S.next = makePiece(S);
  if (!pc) { S.over = true; S.win = false; ev(S, { t: 'lose' }); return; }
  var P = { cells: pc.cells, r: 0, c: Math.floor((S.cols - 1) / 2), rot: 0, born: S.t, read: readTime(pc.cells), act: null };
  S.spawnN++; S.fallT = 0; S.lockT = 0;
  pc.cells.forEach(function (cl) { if (cl.it) { var i = S.recent.indexOf(cl.key); if (i >= 0) S.recent.splice(i, 1); S.recent.push(cl.key); if (S.recent.length > 6) S.recent.shift(); } });
  if (!fits(S, P)) { S.cur = P; S.over = true; S.win = false; ev(S, { t: 'lose' }); return; }
  S.cur = P;
  ev(S, { t: 'spawn', p: P });
}

function poke(S) { S.idleT = 0; S.sleepy = false; }
function move(S, dc) {
  var P = S.cur; if (!P || S.over || S.wait > 0) return false;
  var Q = { cells: P.cells, r: P.r, c: P.c + dc, rot: P.rot };
  if (!fits(S, Q)) return false;
  P.c = Q.c; P.act = S.t; S.lockT = 0; ev(S, { t: 'move' }); return true;
}
function moveTo(S, c) { var P = S.cur; if (!P) return false; var ok = false; while (P.c !== c) { if (!move(S, c > P.c ? 1 : -1)) break; ok = true; } return ok; }
function rotate(S, dir) {
  var P = S.cur; if (!P || S.over || S.wait > 0) return false;
  var nr = (P.rot + (dir || 1) + 4) % 4;
  var tries = [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0]];
  for (var i = 0; i < tries.length; i++) {
    var Q = { cells: P.cells, r: P.r + tries[i][0], c: P.c + tries[i][1], rot: nr };
    if (fits(S, Q)) { P.r = Q.r; P.c = Q.c; P.rot = nr; P.act = S.t; S.lockT = 0; ev(S, { t: 'rot' }); return true; }
  }
  return false;
}
function down(S) { var P = S.cur, Q = { cells: P.cells, r: P.r + 1, c: P.c, rot: P.rot }; if (fits(S, Q)) { P.r++; return true; } return false; }
function drop(S) {
  var P = S.cur; if (!P || S.over || S.wait > 0) return false;
  if (!S.sleepy) P.act = S.t;
  var n = 0; while (down(S)) n++;
  S.score += n * 2; ev(S, { t: 'hard', n: n, p: P });
  lock(S); return true;
}
function ghost(S) { var P = S.cur; if (!P) return null; var Q = { cells: P.cells, r: P.r, c: P.c, rot: P.rot }; while (fits(S, { r: Q.r + 1, c: Q.c, rot: Q.rot })) Q.r++; return Q; }

function settle(S) {
  var moved = false;
  for (var c = 0; c < S.cols; c++) {
    var w = ROWS - 1;
    for (var r = ROWS - 1; r >= 0; r--) { var x = S.grid[r][c]; if (x) { if (w !== r) { S.grid[w][c] = x; S.grid[r][c] = null; moved = true; } w--; } }
  }
  return moved;
}
/* 이 블록을 어디엔가 놓으면 바로 짝에 닿을 수 있었던 칸 {칸 번호: 1} */
function reach(S, P) {
  var out = {};
  for (var rot = 0; rot < 4; rot++) for (var c = 0; c < S.cols; c++) {
    var Q = { cells: P.cells, r: 1, c: c, rot: rot };
    if (!fits(S, Q)) { Q.r = 0; if (!fits(S, Q)) continue; }
    while (fits(S, { r: Q.r + 1, c: c, rot: rot })) Q.r++;
    var q = pos(Q); if (q[0][0] < 0 || q[1][0] < 0) continue;
    var T = { grid: S.grid.map(function (row) { return row.slice(); }), cols: S.cols };
    T.grid[q[0][0]][q[0][1]] = P.cells[0]; T.grid[q[1][0]][q[1][1]] = P.cells[1]; settle(T);
    for (var r = 0; r < ROWS; r++) for (var k = 0; k < S.cols; k++) {
      var x = T.grid[r][k]; if (!x || !x.it || (x !== P.cells[0] && x !== P.cells[1])) continue;
      if (OFF.some(function (d) { var y = at(T, r + d[0], k + d[1]); return QG.mate(x, y); })) out[x.id] = 1;
    }
  }
  return out;
}
function lock(S) {
  var P = S.cur; if (!P) return;
  notePace(S, P);
  var can = reach(S, P), p = pos(P), placed = [];
  for (var i = 0; i < 2; i++) { var r = p[i][0], c = p[i][1]; if (r < 0) { S.over = true; S.win = false; S.cur = null; ev(S, { t: 'lose' }); return; } S.grid[r][c] = P.cells[i]; placed.push(P.cells[i]); }
  S.cur = null; ev(S, { t: 'lock' });
  settle(S);
  var popped = resolve(S);
  // 붙일 수 있었는데 하나도 못 붙인 블록: 짝을 보여 줘요(짝이 묻혀 닿을 길이 없었으면 놓친 것으로 치지 않아요)
  var done = placed.some(function (cl) { return popped[cl.id]; });
  placed.forEach(function (cl) {
    if (!cl.it || popped[cl.id]) return;
    var mate = findMate(S, cl); if (!mate) return;
    S.stuck[cl.key] = 1;
    if (done || !can[cl.id]) return;
    done = true; S.chances++; S.miss++; S.missed[cl.key] = 1; S.again.push(cl.key); S.combo = 0; ev(S, { t: 'miss', cell: cl, mate: mate });
  });
  var lv = 1 + Math.floor(S.prog / 6);
  if (lv > S.level) { S.level = lv; S.v *= 1.1; S.P = Math.max(5, S.P - 0.6); ev(S, { t: 'level', n: lv }); }
  if (!S.over && S.prog >= S.goal) { S.over = true; S.win = true; ev(S, { t: 'win' }); return; }
  if (topOut(S)) { S.over = true; S.win = false; ev(S, { t: 'lose' }); return; }
  S.wait = 0.22;
}
function findMate(S, cl) { for (var r = 0; r < ROWS; r++) for (var c = 0; c < S.cols; c++) { var x = S.grid[r][c]; if (x && x !== cl && QG.mate(x, cl)) return { r: r, c: c, cell: x }; } return null; }
function topOut(S) { for (var c = 0; c < S.cols; c++) if (S.grid[0][c]) return true; return false; }
function resolve(S) {
  var chain = 0, poppedIds = {};
  for (;;) {
    var kill = [], seen = {};
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < S.cols; c++) {
      var x = S.grid[r][c]; if (!x || !x.it) continue;
      [[0, 1], [1, 0]].forEach(function (d) {
        var y = at(S, r + d[0], c + d[1]);
        if (QG.mate(x, y) && !seen[x.id] && !seen[y.id]) { seen[x.id] = seen[y.id] = 1; kill.push({ a: [r, c, x], b: [r + d[0], c + d[1], y] }); }
      });
    }
    if (!kill.length) break;
    chain++;
    var stones = [];
    kill.forEach(function (k) {
      [k.a, k.b].forEach(function (q) {
        S.grid[q[0]][q[1]] = null; poppedIds[q[2].id] = 1;
        [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(function (d) { var g = at(S, q[0] + d[0], q[1] + d[1]); if (g && g.k === 'g') { S.grid[q[0] + d[0]][q[1] + d[1]] = null; stones.push([q[0] + d[0], q[1] + d[1]]); } });
      });
      var kx = k.a[2], ky = k.b[2], ka = kx.k === 'a' ? kx : ky, kb = kx.k === 'a' ? ky : kx;
      if (kx.key === ky.key) for (var rr2 = 0; rr2 < ROWS; rr2++) for (var cc2 = 0; cc2 < S.cols; cc2++) { var z = S.grid[rr2][cc2]; if (z && z.key === k.a[2].key) { S.grid[rr2][cc2] = null; poppedIds[z.id] = 1; ev(S, { t: 'extra', r: rr2, c: cc2, cell: z }); } }
      var it = ka.it, redo = !!(S.missed[ka.key] || S.missed[kb.key]);
      if (redo) S.redo++;
      [ka.key, kb.key].forEach(function (q) { delete S.missed[q]; delete S.open[q]; delete S.stuck[q]; });
      S.learned[kb.key] = 1; S.pops++; S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
      S.prog = Math.min(S.goal, S.prog + 1);
      var pts = 50 * chain + 10 * Math.min(S.combo, 10); S.score += pts;
      ev(S, { t: 'pop', a: k.a, b: k.b, it: it, chain: chain, pts: pts, redo: redo, combo: S.combo });
    });
    if (stones.length) ev(S, { t: 'stones', list: stones });
    if (chain >= 2) ev(S, { t: 'chain', n: chain });
    S.chances += kill.length;
    S.gt = Math.min(S.P, S.gt + S.P * 0.45 * kill.length);
    if (S.boss) { S.boss.hp = Math.max(0, S.goal - S.prog); if (Math.floor(S.prog / 6) > S.phase && S.def.kinds.length > 1) { S.phase = Math.floor(S.prog / 6); S.kindsNow = [S.def.kinds[S.phase % S.def.kinds.length]]; ev(S, { t: 'phase' }); } }
    settle(S);
  }
  return poppedIds;
}
function addGarbage(S, why) {
  for (var c = 0; c < S.cols; c++) if (S.grid[0][c]) { S.over = true; S.win = false; ev(S, { t: 'lose' }); return; }
  S.grid.shift();
  var hole = Math.floor(S.R() * S.cols), row = [];
  for (c = 0; c < S.cols; c++) row.push(c === hole ? null : { k: 'g', id: S.nid++ });
  S.grid.push(row); settle(S);
  if (S.cur && !fits(S, S.cur)) { S.cur.r--; if (!fits(S, S.cur)) { S.over = true; S.win = false; ev(S, { t: 'lose' }); return; } }
  ev(S, { t: 'garbage', why: why || '' });
}

function step(S, dt) {
  if (S.over) return;
  S.t += dt;
  if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) { S.wait = 0; spawn(S); } return; }
  S.idleT += dt;
  var nap = S.sleepy || S.idleT > 2 + Math.max(3, S.cur ? S.cur.read : 0);
  if (nap && !S.sleepy) { S.sleepy = true; ev(S, { t: 'sleepy' }); }
  S.gt -= dt * (nap ? 5 : S.pace);
  if (S.gt <= 0) { S.gt = S.P; addGarbage(S); if (S.over) return; }
  if (S.boss) {
    S.boss.bt -= dt * (nap ? 1 : S.pace);
    if (S.boss.bt <= 2.2 && !S.boss.warned) { S.boss.warned = true; ev(S, { t: 'warn' }); }
    if (S.boss.bt <= 0) { S.boss.bt = S.boss.every; S.boss.warned = false; addGarbage(S, 'boss'); if (S.over) return; }
  }
  var P = S.cur; if (!P) return;
  if (S.soft && !P.soft) { P.soft = 1; P.act = S.t; }
  S.fallT += dt * S.v * (S.soft ? 12 : 1) * (nap ? 3 : S.pace);
  while (S.fallT >= 1 && S.cur) {
    S.fallT -= 1;
    if (!down(S)) { S.fallT = 0; break; }
    if (S.soft) S.score += 1;
  }
  if (S.cur && !fits(S, { r: P.r + 1, c: P.c, rot: P.rot })) { S.lockT += dt; if (S.lockT >= 0.55 || S.soft) lock(S); }
  else S.lockT = 0;
}

function stars(S) { if (!S.win) return 0; var r = S.miss / Math.max(1, S.chances); return r <= 0.12 ? 3 : r <= 0.25 ? 2 : 1; }

/* ---------- 자동 플레이(시험용 봇): 놓을 곳을 모두 따져 짝이 닿는 자리를 고름 ---------- */
var BOT = { good: { acc: 0.97, t0: 0.8, t1: 1.5 }, mid: { acc: 0.75, t0: 1.8, t1: 3.4 }, bad: { acc: 0, t0: 0.6, t1: 1.2 }, idle: null };
function botNew(mode, S) { return { mode: mode, cfg: BOT[mode] || null, plan: null, R: QG.rng((S.seed || 1) * 3 + 11) }; }
function evalPlace(S, Q) {
  // 놓아 보고 바로 붙는 짝 수와 높이를 봐요(판은 건드리지 않음)
  var g = S.grid.map(function (row) { return row.slice(); }), p = pos(Q);
  var tmp = { grid: g, cols: S.cols };
  for (var i = 0; i < 2; i++) { if (p[i][0] < 0) return { m: 0, sc: -1e9 }; g[p[i][0]][p[i][1]] = Q.cells[i]; }
  settle(tmp);
  var score = 0;
  for (var r = 0; r < ROWS; r++) for (var c = 0; c < S.cols; c++) {
    var x = g[r][c]; if (!x || !x.it) continue;
    var rt = c + 1 < S.cols ? g[r][c + 1] : null, dn = r + 1 < ROWS ? g[r + 1][c] : null;
    if (QG.mate(x, rt)) score += 100;
    if (QG.mate(x, dn)) score += 100;
  }
  var h = 0; for (c = 0; c < S.cols; c++) for (r = 0; r < ROWS; r++) if (g[r][c]) { h = Math.max(h, ROWS - r); break; }
  return { m: score / 100, sc: score - h * 3 };
}
function botPlan(bot, S) {
  var P = S.cur, best = null, all = [];
  for (var rot = 0; rot < 4; rot++) for (var c = 0; c < S.cols; c++) {
    var Q = { cells: P.cells, r: 1, c: c, rot: rot };
    if (!fits(S, Q)) { Q.r = 0; if (!fits(S, Q)) continue; }
    var G = { cells: P.cells, r: Q.r, c: c, rot: rot }; while (fits(S, { r: G.r + 1, c: c, rot: rot })) G.r++;
    var e = evalPlace(S, G); all.push({ c: c, rot: rot, sc: e.sc, m: e.m });
    if (!best || e.sc > best.sc) best = { c: c, rot: rot, sc: e.sc, m: e.m };
  }
  if (!all.length) return null;
  var right = bot.R() < bot.cfg.acc;
  if (bot.mode === 'bad' || (!right && best.m > 0)) { var o = all.filter(function (x) { return x.m === 0; }); if (!o.length) o = all; return o[Math.floor(bot.R() * o.length)]; }
  return best;
}
function botTick(bot, S, dt) {
  if (!bot.cfg || !S.cur || S.wait > 0 || S.over) return;
  var P = S.cur, c = bot.cfg;
  if (!bot.plan || bot.plan.p !== P) {
    var t = c.t0 + bot.R() * (c.t1 - c.t0), long = P.cells.some(function (x) { return x.it && x.it.block.long; });
    if (long) t += bot.mode === 'mid' ? 1.4 : 0.4;
    bot.plan = { p: P, t: t, tgt: null };
  }
  bot.plan.t -= dt;
  if (bot.plan.t <= 0) {
    poke(S);
    var tg = botPlan(bot, S); if (!tg) { drop(S); return; }
    var guard = 0; while (P.rot !== tg.rot && guard++ < 4) if (!rotate(S, 1)) break;
    moveTo(S, tg.c);
    drop(S);
  }
}
function simulate(o, mode) {
  var S = newState(o), bot = botNew(mode, S), dt = 0.05;
  while (!S.over && S.t < 900) { botTick(bot, S, dt); step(S, dt); S.ev.length = 0; }
  return S;
}

root.CORE = { ROWS: ROWS, OFF: OFF, newState: newState, step: step, move: move, moveTo: moveTo, rotate: rotate, drop: drop, ghost: ghost, pos: pos, fits: fits, poke: poke, stars: stars, evalPlace: evalPlace, botNew: botNew, botTick: botTick, simulate: simulate, defOf: defOf, findMate: findMate };
})(typeof window !== 'undefined' ? window : global);
