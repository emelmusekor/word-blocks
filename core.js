/* 단어 블록 — 판 규칙(화면 없이 돌아가요: 자동 시험·시뮬레이션에도 그대로 씀) */
(function (root) {
'use strict';
var QG = root.QG;
var ROWS = 9, LIMIT = 8; // 칸 높이 9, 쌓인 돌이 8에 닿으면 실패(맨 윗줄은 블록이 나오는 곳)

function defOf(g, ri) { return ri === 'mix' ? QG.MIX[g] : QG.ROUNDS[g][ri]; }

function newState(o) {
  var def = defOf(o.g, o.ri), seed = o.seed != null ? o.seed : Math.floor(Math.random() * 1e9);
  var units = o.units || [o.u];
  var help = Math.min(2, o.help || 0);
  var S = {
    g: o.g, u: o.u, ri: o.ri, def: def, units: units, seed: seed, R: QG.rng(seed + 7),
    deck: new QG.Deck(o.g, units, def, seed, 0), cols: def.cols,
    cells: [], cur: null, next: null, nextCol: -1,
    v: def.v * (1 - 0.12 * help), P0: def.P + help * 1.0, P: 0, gt: 0,
    prog: 0, goal: def.goal, wrong: 0, combo: 0, maxCombo: 0, score: 0, t: 0, level: 1,
    over: false, win: false, wait: 0.9, ev: [], retry: [], learned: {}, redo: 0, spawnN: 0, lastKey: '', help: help,
    boss: def.boss ? { hp: def.goal, max: def.goal, every: o.g === 6 ? 26 : 20, bt: o.g === 6 ? 26 : 20, warned: false, phase: 0 } : null,
    soft: false, maxH: 0, asked: 0, idleT: 0, sleepy: false
  };
  S.P = S.P0; S.gt = S.P0 + 2;
  for (var c = 0; c < S.cols; c++) S.cells.push([]);
  return S;
}
function h(S, c) { return S.cells[c].length; }
function landRow(S, c) { return ROWS - 1 - h(S, c); }
function maxH(S) { var m = 0; for (var c = 0; c < S.cols; c++) m = Math.max(m, h(S, c)); return m; }
function ev(S, e) { S.ev.push(e); }

function pick(S, exclude) {
  var D = S.deck, cand = [];
  for (var c = 0; c < S.cols; c++) if (c !== exclude && D.askable(c)) cand.push(c);
  if (!cand.length) return -1;
  for (var i = 0; i < S.retry.length; i++) { // 틀린 문항이 돌아올 차례면 먼저
    var r = S.retry[i]; if (r.due > S.spawnN) continue;
    for (var k = 0; k < cand.length; k++) if (D.board[cand[k]].key === r.key) return cand[k];
  }
  var fresh = cand.filter(function (c) { return D.board[c].key !== S.lastKey; });
  if (fresh.length) cand = fresh;
  return cand[Math.floor(S.R() * cand.length)];
}

function spawn(S) {
  var D = S.deck, col;
  if (S.boss && S.boss.phaseDue) { // 보스: 문제 종류가 바뀌어요
    S.boss.phaseDue = false; S.boss.phase++;
    D.setKind(S.boss.phase); S.next = null; ev(S, { t: 'phase', kind: D.kind });
  }
  if (S.next && S.nextCol >= 0 && D.board[S.nextCol] === S.next) col = S.nextCol;
  else col = pick(S, -1);
  if (col < 0) { D.setKind(D.ki); col = pick(S, -1); }
  var it = D.board[col];
  S.spawnN++; S.asked++;
  var isRetry = S.retry.some(function (r) { return r.key === it.key; });
  var gold = !isRetry && S.spawnN > 3 && S.R() < 0.13;
  var start = Math.floor(S.R() * S.cols);
  S.cur = { it: it, ans: col, col: start, y: 0, gold: gold, retry: isRetry, born: S.t };
  S.lastKey = it.key;
  S.nextCol = pick(S, col); S.next = S.nextCol >= 0 ? D.board[S.nextCol] : null;
  ev(S, { t: 'spawn', it: it, gold: gold });
}

function poke(S) { S.idleT = 0; S.sleepy = false; }
function move(S, c) {
  poke(S);
  var B = S.cur; if (!B || S.over || S.wait > 0) return false;
  if (c < 0 || c >= S.cols || c === B.col) return false;
  // 가는 길에 더 높이 쌓인 칸이 있으면 못 지나가요
  if (landRow(S, c) < B.y - 0.05) return false; // 그 칸이 블록보다 높이 쌓였으면 못 가요
  B.col = c; ev(S, { t: 'move', col: c }); return true;
}
function drop(S) {
  poke(S);
  var B = S.cur; if (!B || S.over || S.wait > 0) return false;
  var lr = landRow(S, B.col), from = Math.max(0, lr - Math.max(0, B.y));
  B.y = lr; B.hardFrom = from; ev(S, { t: 'hard', col: B.col, from: from, y: lr, b: B });
  land(S); return true;
}
function clearRows(S, n) {
  var any = 0;
  for (var k = 0; k < n; k++) for (var c = 0; c < S.cols; c++) if (S.cells[c].length) { S.cells[c].shift(); any++; }
  return any;
}
function addGarbage(S, why) {
  for (var c = 0; c < S.cols; c++) S.cells[c].unshift({ t: 'g' });
  ev(S, { t: 'garbage', why: why || '' });
  if (S.cur && S.cur.y > landRow(S, S.cur.col)) S.cur.y = landRow(S, S.cur.col);
  checkLose(S);
}
function checkLose(S) {
  S.maxH = maxH(S);
  if (!S.over && S.maxH >= LIMIT) { S.over = true; S.win = false; S.cur = null; ev(S, { t: 'lose' }); }
}

function land(S) {
  var B = S.cur; if (!B) return;
  var D = S.deck, ok = D.board[B.col] === B.it, it = B.it;
  S.cur = null;
  if (ok) {
    var danger = maxH(S) >= LIMIT - 2;
    var gain = 1 + (B.gold ? 1 : 0);
    S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
    var rows = 1 + (B.gold ? 1 : 0) + (danger ? 1 : 0) + (S.combo === 5 || S.combo === 10 || S.combo === 15 ? 1 : 0);
    var cleared = clearRows(S, rows);
    var pts = (10 + Math.round(4 * (B.hardFrom || 0)) + 5 * Math.min(S.combo, 10)) * (B.gold ? 2 : 1);
    S.score += pts; S.prog = Math.min(S.goal, S.prog + gain);
    S.gt = Math.min(S.P, S.gt + S.P * 0.72);
    if (!S.learned[it.key]) S.learned[it.key] = 1;
    var ri = -1; for (var i = 0; i < S.retry.length; i++) if (S.retry[i].key === it.key) ri = i;
    var redo = ri >= 0; if (redo) { S.retry.splice(ri, 1); S.redo++; }
    if (S.boss) { S.boss.hp = Math.max(0, S.goal - S.prog); if (S.prog > 0 && S.prog % 7 === 0) S.boss.phaseDue = true; }
    D.replace(B.col);
    ev(S, { t: 'ok', col: B.col, it: it, pts: pts, rows: rows, cleared: cleared, combo: S.combo, gold: B.gold, danger: danger, redo: redo });
    if (S.combo >= 3) ev(S, { t: 'combo', n: S.combo });
    var lv = 1 + Math.floor(S.prog / 8);
    if (lv > S.level) { S.level = lv; S.v *= 1.08; S.P = Math.max(3.0, S.P - 0.2); ev(S, { t: 'level', n: lv }); }
    S.wait = 0.35;
  } else {
    S.combo = 0; S.wrong++;
    var n = B.gold ? 2 : 1;
    for (var k = 0; k < n; k++) S.cells[B.col].push({ t: 'x', w: blockWord(it) });
    S.gt = Math.max(0.6, S.gt - 2.5);
    if (!S.retry.some(function (r) { return r.key === it.key; })) S.retry.push({ key: it.key, due: S.spawnN + 3 });
    else S.retry.forEach(function (r) { if (r.key === it.key) r.due = S.spawnN + 3; });
    ev(S, { t: 'bad', col: B.col, ans: B.ans, it: it, gold: B.gold });
    S.wait = 1.25;
  }
  checkLose(S);
  if (!S.over && S.prog >= S.goal) { S.over = true; S.win = true; ev(S, { t: 'win' }); }
}
function blockWord(it) { var b = it.block; return b.text || it.en || it.label.text || ''; }

function step(S, dt) {
  if (S.over) return;
  S.t += dt;
  if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) { S.wait = 0; spawn(S); } return; }
  S.idleT += dt;
  var nap = S.idleT > 7; // 손을 놓고 있으면 줄이 훨씬 빨리 올라와요
  if (nap && !S.sleepy) { S.sleepy = true; ev(S, { t: 'sleepy' }); }
  S.gt -= dt * (nap ? 3 : 1);
  if (S.gt <= 0) { S.gt = S.P; addGarbage(S); if (S.over) return; }
  if (S.boss) {
    S.boss.bt -= dt;
    if (S.boss.bt <= 2.2 && !S.boss.warned) { S.boss.warned = true; ev(S, { t: 'warn' }); }
    if (S.boss.bt <= 0) { S.boss.bt = S.boss.every; S.boss.warned = false; addGarbage(S, 'boss'); if (S.over) return; }
  }
  var B = S.cur; if (!B) return;
  B.y += S.v * dt * (S.soft ? 9 : 1);
  if (B.y >= landRow(S, B.col)) { B.y = landRow(S, B.col); B.hardFrom = 0; land(S); }
}

function stars(S) { if (!S.win) return 0; var r = S.wrong / Math.max(1, S.asked); return r <= 0.1 ? 3 : r <= 0.25 ? 2 : 1; }

/* ---------- 자동 플레이(시험용 봇) ---------- */
var BOT = {
  good: { acc: 0.97, t0: 0.9, t1: 1.7 },
  mid: { acc: 0.75, t0: 2.0, t1: 3.8 },
  bad: { acc: 0, t0: 0.7, t1: 1.4 },
  idle: null
};
function botNew(mode, S) { return { mode: mode, cfg: BOT[mode] || null, plan: null, R: QG.rng((S.seed || 1) * 3 + 11) }; }
function botTick(bot, S, dt) {
  if (!bot.cfg || !S.cur || S.wait > 0 || S.over) return;
  var B = S.cur, c = bot.cfg;
  if (!bot.plan || bot.plan.b !== B) {
    var t = c.t0 + bot.R() * (c.t1 - c.t0);
    if (B.it.block.long) t += bot.mode === 'mid' ? 1.6 : 0.5;
    if (B.it.block.listen) t += 0.6;
    var right = bot.R() < c.acc, tgt = B.ans;
    if (!right) { var o = []; for (var i = 0; i < S.cols; i++) if (i !== B.ans) o.push(i); tgt = bot.mode === 'bad' ? Math.floor(bot.R() * S.cols) : o[Math.floor(bot.R() * o.length)]; }
    bot.plan = { b: B, t: t, tgt: tgt };
  }
  bot.plan.t -= dt;
  if (bot.plan.t <= 0) {
    if (B.col !== bot.plan.tgt && !move(S, bot.plan.tgt)) {
      // 높은 칸에 막히면 한 칸씩
      var st = bot.plan.tgt > B.col ? 1 : -1; move(S, B.col + st);
      if (B.col !== bot.plan.tgt) { bot.plan.t = 0.2; return; }
    }
    drop(S);
  }
}
function simulate(o, mode) {
  var S = newState(o), bot = botNew(mode, S), dt = 0.05;
  while (!S.over && S.t < 900) { botTick(bot, S, dt); step(S, dt); S.ev.length = 0; }
  return S;
}

root.CORE = { ROWS: ROWS, LIMIT: LIMIT, newState: newState, poke: poke, step: step, move: move, drop: drop, landRow: landRow, maxH: maxH, stars: stars, botNew: botNew, botTick: botTick, simulate: simulate, defOf: defOf, blockWord: blockWord };
})(typeof window !== 'undefined' ? window : global);
