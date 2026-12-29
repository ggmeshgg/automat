'use strict';
// Чистая симуляция: без DOM, работает и в браузере, и в node.
(function (root) {
const W = 860, H = 540, CX = W / 2, CY = H / 2, LV = [1, 1.5, 2.2], TAU = Math.PI * 2;
const f = x => String(Math.round(x * 100) / 100);
const TN = { K: 'кинетика', E: 'энергия', X: 'взрыв' };

// k: T триггер, E излучатель, M модификатор, L связь. p — мощность модуля (уровень + резонаторы).
const M = {
  timer:  { n: 'Таймер', k: 'T', c: 4, i: '⏱', per: 1, mul: 1, d: p => `Срабатывает каждые ${f(1 / p)} с.` },
  fast:   { n: 'Трещотка', k: 'T', c: 6, i: '⚙️', per: .3, mul: .4, d: p => `Срабатывает каждые ${f(.3 / p)} с, урон ×0.4.` },
  kill:   { n: 'Жнец', k: 'T', c: 6, i: '☠️', ev: 'kill', icd: .3, mul: 1.5, d: p => `При гибели врага, не чаще раза в ${f(.3 / p)} с. Урон ×1.5.` },
  hurt:   { n: 'Рефлекс', k: 'T', c: 5, i: '💢', ev: 'hurt', icd: .4, mul: 3, d: p => `Когда ядро получает удар, не чаще раза в ${f(.4 / p)} с. Урон ×3.` },
  charge: { n: 'Накопитель', k: 'T', c: 6, i: '🔋', per: 4, mul: 5, d: p => `Срабатывает каждые ${f(4 / p)} с, урон ×5.` },
  prox:   { n: 'Сторож', k: 'T', c: 5, i: '👁', per: .4, mul: 1, prox: 150, d: p => `Каждые ${f(.4 / p)} с, но только пока враг вплотную к ядру.` },
  count:  { n: 'Счётчик', k: 'T', c: 7, i: '🔢', ev: 'shot', cnt: 8, icd: .4, mul: 3, d: p => `После каждых ${Math.max(2, Math.round(8 / p))} залпов ядра, но не чаще раза в ${f(.4 / p)} с. Урон ×3. Залп — одно срабатывание любого излучателя на плате; лишние снаряды Дубля и заряды Детонатора не считаются.` },

  bullet: { n: 'Пуля', k: 'E', c: 4, i: '🔸', dmg: 10, ty: 'K', spd: 520, life: 1.6, d: p => `Пуля в ближайшего врага: ${f(10 * p)} кинетики.` },
  shot:   { n: 'Дробь', k: 'E', c: 5, i: '🎇', dmg: 4, ty: 'K', num: 5, spread: .5, spd: 480, life: .42, d: p => `5 дробин по ${f(4 * p)} кинетики, короткая дальность.` },
  laser:  { n: 'Луч', k: 'E', c: 6, i: '🔦', dmg: 6, ty: 'E', spd: 1000, life: .42, pierce: 4, d: p => `Луч: ${f(6 * p)} энергии, пробивает 4 врагов, средняя дальность.` },
  mortar: { n: 'Мортира', k: 'E', c: 7, i: '💣', dmg: 12, ty: 'X', spd: 230, life: 2.4, blast: 1.5, d: p => `Медленный снаряд: ${f(12 * p)} взрывом по площади.` },
  spark:  { n: 'Искра', k: 'E', c: 6, i: '⚡', dmg: 6, ty: 'E', spd: 650, life: 1, bounce: 3, d: p => `Разряд: ${f(6 * p)} энергии, перескакивает на 3 врагов.` },
  orb:    { n: 'Спутник', k: 'E', c: 6, i: '🪐', dmg: 6, ty: 'K', orb: 1, life: 4, d: p => `Шар кружит 4 с вокруг точки запуска и бьёт на ${f(6 * p)} кинетики.` },
  nova:   { n: 'Нова', k: 'E', c: 6, i: '✴️', dmg: 5, ty: 'X', num: 10, ring: 1, spd: 360, life: .5, d: p => `Кольцо из 10 осколков по ${f(5 * p)} взрыва во все стороны.` },
  shield: { n: 'Щит', k: 'E', c: 6, i: '🛡', shield: 3, d: p => `Даёт ядру ${f(3 * p)} щита (максимум 50).` },

  amp:    { n: 'Усилитель', k: 'M', c: 5, i: '💪', f: (m, p) => m.dmg *= 1 + .6 * p, d: p => `Следующий излучатель: урон +${Math.round(60 * p)}%.` },
  double: { n: 'Дубль', k: 'M', c: 8, i: '✌️', f: (m, p) => m.count += Math.ceil(p), d: p => `Следующий излучатель: снарядов ×${1 + Math.ceil(p)}.` },
  pierce: { n: 'Пробой', k: 'M', c: 4, i: '🗡', f: (m, p) => m.pierce += Math.ceil(2 * p), d: p => `Следующий излучатель: пробивает ещё ${Math.ceil(2 * p)} врагов.` },
  burn:   { n: 'Поджог', k: 'M', c: 5, i: '🔥', f: (m, p) => m.burn += .8 * p, d: p => `Следующий излучатель: поджигает, +${Math.round(80 * p)}% урона за 3 с (игнорирует защиту).` },
  det:    { n: 'Детонатор', k: 'M', c: 7, i: '🧨', f: m => m.pay = true, d: () => 'Следующий излучатель несёт заряд: при попадании всё, что правее в строке, срабатывает в точке удара.' },
  homing: { n: 'Наведение', k: 'M', c: 5, i: '🧲', f: (m, p) => m.hom += p, d: () => 'Следующий излучатель: снаряды доворачивают на врагов.' },
  slow:   { n: 'Холод', k: 'M', c: 5, i: '❄️', f: (m, p) => m.slow = Math.min(.8, m.slow + .35 * p), d: p => `Следующий излучатель: замедляет на ${Math.round(Math.min(.8, .35 * p) * 100)}% на 2 с.` },
  bounce: { n: 'Рикошет', k: 'M', c: 5, i: '↩️', f: (m, p) => m.bounce += Math.ceil(2 * p), d: p => `Следующий излучатель: ${Math.ceil(2 * p)} отскока к другим врагам.` },
  blast:  { n: 'Разрыв', k: 'M', c: 6, i: '💥', f: (m, p) => m.blast += p, d: () => 'Следующий излучатель: попадание задевает соседей на 60% урона.' },
  crit:   { n: 'Крит', k: 'M', c: 5, i: '🎯', f: (m, p) => m.crit += .2 * p, d: p => `Следующий излучатель: ${Math.round(20 * p)}% шанс урона ×3.` },

  res:    { n: 'Резонатор', k: 'L', c: 7, i: '📡', d: p => `Модули прямо над и под ним получают +${Math.round(50 * p)}% мощности.` },
  dio:    { n: 'Диод', k: 'L', c: 4, i: '↪️', nomerge: 1, d: () => 'Поворачивает чтение платы в сторону стрелки. Колесо мыши или E над диодом — повернуть. Чтение останавливается на краю платы, на другом триггере или когда пошло по кругу.' },
  mir:    { n: 'Зеркало', k: 'L', c: 7, i: '🪞', d: () => 'Копия модуля прямо над ним, на своём уровне. Диод копируется вместе с направлением. Излучатель копируется вместе со всеми модификаторами, которые он получает в верхней строке; модификаторы своей строки добавляются сверху.' },
};
const BASE = ['timer', 'fast', 'kill', 'bullet', 'shot', 'laser', 'mortar', 'amp', 'double', 'pierce', 'burn', 'det', 'res'];
const LOCKED = ['homing', 'spark', 'hurt', 'slow', 'dio', 'orb', 'crit', 'charge', 'bounce', 'nova', 'mir', 'prox', 'blast', 'shield', 'count'];

const E = {
  grunt:  { n: 'Рой', hp: 10, spd: 55, r: 7, dmg: 4, b: 1, cost: 1, from: 1, col: '#c08a6a' },
  runner: { n: 'Гонец', hp: 14, spd: 125, r: 6, dmg: 5, b: 1, cost: 1.5, from: 2, col: '#e6d24a', res: { X: .5 } },
  brute:  { n: 'Панцирь', hp: 80, spd: 30, r: 13, dmg: 14, b: 4, cost: 5, from: 3, col: '#8d99ae', res: { K: .4, E: 1.3 } },
  prism:  { n: 'Призма', hp: 40, spd: 48, r: 10, dmg: 8, b: 3, cost: 3.5, from: 4, col: '#6fd3e8', res: { E: .3, X: 1.4 } },
  split:  { n: 'Делитель', hp: 45, spd: 42, r: 11, dmg: 8, b: 2, cost: 4, from: 5, col: '#7ccf6a', split: 3 },
  spit:   { n: 'Плевун', hp: 26, spd: 50, r: 9, dmg: 8, b: 3, cost: 3.5, from: 6, col: '#d86ad0', range: 220 },
  heal:   { n: 'Узел', hp: 55, spd: 38, r: 10, dmg: 8, b: 4, cost: 5, from: 8, col: '#5be08f', heal: 1 },
  ghost:  { n: 'Фантом', hp: 30, spd: 60, r: 9, dmg: 9, b: 3, cost: 3.5, from: 7, col: '#b9a7ff', phase: 170, tip: 'неуязвим, пока не подойдёт к ядру вплотную' },
  siege:  { n: 'Осадник', hp: 70, spd: 36, r: 12, dmg: 14, b: 5, cost: 5.5, from: 9, col: '#ff9d5c', range: 260, siege: 1, tip: 'неуязвим на ходу; встаёт вдали и обстреливает ядро' },
  echo:   { n: 'Эхо', hp: 60, spd: 34, r: 11, dmg: 10, b: 5, cost: 5, from: 5, col: '#ff5ea8', echo: 40, tip: 'считает твои снаряды: за каждые 40 бьёт лучом по ядру, не чаще двух раз в секунду' },
  boss:   { n: 'Колосс', hp: 900, spd: 20, r: 26, dmg: 60, b: 40, cost: 0, from: 99, col: '#e0483e' },
};

// Форсаж: звёздный модуль даёт свою мощность, только пока за каждое срабатывание платится лом; иначе работает как уровень 1.
const FUEL = [.03, .08];
function pw(g, it) {
  const l = it.c.lvl; if (l < 2) return it.pow;
  if (!g.boost || g.scrap <= 0) return it.pow0;
  g.debt += FUEL[l - 2]; g.spent += FUEL[l - 2];
  while (g.debt >= 1 && g.scrap > 0) { g.scrap--; g.debt--; }
  return it.pow;
}
// мощность, с которой модуль реально работает сейчас (со звёздами — только на форсаже и при наличии лома)
const effPow = (g, c) => c.lvl > 1 && !(g.boost && g.scrap > 0) ? c.pow - LV[c.lvl - 1] + 1 : c.pow;
const mk = (id, lvl) => ({ id, lvl: lvl || 1, cd: 0, acc: 0, flash: -9, dmg: 0, pow: 1, live: false, dir: 1 });
const pick = (g, a) => a[Math.floor(g.rnd() * a.length)];

function newGame(o) {
  o = o || {};
  let s = (o.seed || Date.now()) >>> 0;
  const g = {
    W, H, CX, CY, t: 0, wave: 0, last: 20, hp: 100, maxhp: 100, shield: 0, scrap: 10, rows: 3, cols: 5,
    board: [], bench: Array(8).fill(null), shop: [], rr: 2, en: [], pr: [], fx: [], kills: 0, over: false, won: false,
    born: 0, knockT: 0, knocks: [], boost: true, debt: 0, spent: 0, q: [], waveT: 8, ev: { kill: 0, hurt: 0, shot: 0 }, asc: o.asc || 0, pool: o.pool || BASE, progs: [],
    rnd() { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; },
  };
  for (let r = 0; r < 5; r++) g.board.push(Array(8).fill(null));
  g.board[1][0] = mk('timer'); g.board[1][1] = mk('bullet');
  g.next = genWave(g, 1); rollShop(g); build(g);
  return g;
}

function genWave(g, w) {
  const avail = Object.keys(E).filter(id => E[id].from <= w && id !== 'grunt');
  // новый тип врага гарантированно приходит в той волне, с которой он открывается
  const fresh = avail.filter(id => E[id].from === w), feat = fresh.length ? fresh : avail.length ? [pick(g, avail)] : [];
  if (w > 4 && feat.length < 2) feat.push(pick(g, avail));
  let budget = 8 + 5 * w + .35 * w * w;
  const list = [], boss = w % 10 === 0;
  if (boss) { list.push('boss'); budget *= .5; }
  while (budget > 0) { const id = !feat.length || g.rnd() < .35 ? 'grunt' : pick(g, feat); list.push(id); budget -= E[id].cost; }
  return { w, list, side: g.rnd() < .35 ? g.rnd() * TAU : null, bossRes: boss ? pick(g, ['K', 'E', 'X']) : null };
}

function rollShop(g) { g.shop = []; for (let i = 0; i < 5; i++) g.shop.push(pick(g, g.pool)); }

function startWave(g) {
  const w = g.next; g.wave = w.w;
  w.list.forEach((id, i) => {
    const a = w.side == null ? g.rnd() * TAU : w.side + (g.rnd() - .5) * 1.2;
    g.q.push({ t: g.t + (id === 'boss' ? 0 : g.rnd() * 13), id, a, res: w.bossRes });
  });
  g.q.sort((a, b) => a.t - b.t);
  g.next = g.wave < g.last ? genWave(g, g.wave + 1) : null;
  g.waveT = 26; g.rr = 2; rollShop(g);
}

function spawn(g, id, x, y, res) {
  const d = E[id], w = Math.max(1, g.wave), hm = (1 + .1 * (w - 1) + .018 * (w - 1) * (w - 1)) * (1 + .3 * g.asc);
  g.en.push({ id, x, y, hp: d.hp * hm, max: d.hp * hm, spd: d.spd, r: d.r, dmg: d.dmg * (1 + .05 * w), b: d.b,
    res: id === 'boss' ? { [res]: .5 } : d.res || {}, seen: g.born, ch: 0, bt: 0, inv: !!(d.phase || d.siege), burn: 0, burnT: 0, bsrc: null, slow: 0, slowT: 0, ht: 0, st: 1 });
}

// Разбор платы в программы: триггер + всё правее до следующего триггера.
const DR = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // → ↓ ← ↑
function resolve(g, r, c) {
  const cell = g.board[r][c]; let id = cell.id, pow = LV[cell.lvl - 1], pre = null, dir = cell.dir;
  for (const dr of [-1, 1]) { const nb = r + dr >= 0 && r + dr < g.rows && g.board[r + dr][c]; if (nb && nb.id === 'res') pow += .5 * LV[nb.lvl - 1]; }
  cell.pow = pow;
  if (id === 'mir') {
    const up = r > 0 && g.board[r - 1][c], uid = up && (up.as || up.id);
    if (!uid || uid === 'res' || uid === 'mir') return null;
    id = uid; cell.as = id;
    if (id === 'dio') cell.adir = dir = up.id === 'dio' ? up.dir : up.adir;
    // излучатель копируется вместе с модификаторами, которые он получает на своём пути
    if (M[id].k === 'E' && up.feed && up.feed.length) cell.pre = pre = up.feed;
  }
  return { c: cell, id, pow, pow0: pow - LV[cell.lvl - 1] + 1, pre, dir };
}
// Разбор платы: от каждого триггера курсор идёт вправо, диоды поворачивают его; стоп на краю, на другом триггере или в цикле.
function build(g) {
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { const x = g.board[r][c]; if (x) { x.live = x.id === 'res'; x.as = null; x.pre = null; x.feed = null; x.pow = LV[x.lvl - 1]; } }
  for (let pass = 0; pass < 2; pass++) { // второй проход — чтобы зеркала увидели итоговые наборы модификаторов
    g.progs = [];
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) {
      const cell = g.board[r][c]; if (!cell || cell.id === 'res' || cell.id === 'dio') continue;
      const it = resolve(g, r, c); if (!it || M[it.id].k !== 'T') continue;
      const pr = { t: it, items: [], path: [r + ',' + c] }; g.progs.push(pr); cell.live = true;
      let y = r, x = c, d = 0, pend = []; const seen = new Set();
      for (;;) {
        y += DR[d][0]; x += DR[d][1]; if (y < 0 || y >= g.rows || x < 0 || x >= g.cols) break;
        const k = y + ',' + x + ',' + d; if (seen.has(k)) break; seen.add(k);
        const q = g.board[y][x]; if (!q || q.id === 'res') continue;
        const j = resolve(g, y, x); if (!j) continue;
        if (j.id === 'dio') { q.live = true; pr.path.push(y + ',' + x); d = j.dir; continue; }
        const kk = M[j.id].k; if (kk === 'T') break;
        q.live = true; pr.path.push(y + ',' + x);
        if (kk === 'M') pend.push(j); else { q.feed = (j.pre || []).concat(pend); pend = []; }
        pr.items.push(j);
      }
    }
  }
}

function nearest(g, x, y, skip, maxd) {
  let best = null, bd = maxd ? maxd * maxd : 1e12;
  for (const e of g.en) { if (e.hp <= 0 || e.inv || (skip && skip.includes(e))) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } }
  return best;
}

function run(g, items, i, o, mult, depth, skip) {
  let m = { dmg: 1, count: 1, pierce: 0, burn: 0, pay: false, hom: 0, slow: 0, bounce: 0, blast: 0, crit: 0 };
  for (; i < items.length; i++) {
    const it = items[i], d = M[it.id];
    it.c.flash = g.t;
    if (d.k === 'M') d.f(m, pw(g, it));
    else {
      if (it.pre) for (const q of it.pre) M[q.id].f(m, pw(g, q));
      emit(g, it, d, m, o, mult, m.pay && depth < 3 ? { items, i: i + 1, depth: depth + 1 } : null, skip);
      if (m.pay) return;
      m = { dmg: 1, count: 1, pierce: 0, burn: 0, pay: false, hom: 0, slow: 0, bounce: 0, blast: 0, crit: 0 };
    }
  }
}

function emit(g, it, d, m, o, mult, pay, skip) {
  const p = pw(g, it);
  if (d.shield) { g.shield = Math.min(50, g.shield + d.shield * p * m.dmg * m.count * mult); return; }
  const tgt = nearest(g, o.x, o.y, skip);
  if (!tgt && o.core) return;
  const a = tgt ? Math.atan2(tgt.y - o.y, tgt.x - o.x) : g.rnd() * TAU;
  const n = (d.num || 1) * m.count, spread = d.spread ? d.spread * (1 + .3 * (m.count - 1)) : Math.min(.12 * (n - 1), .8);
  for (let k = 0; k < n; k++) {
    const ang = d.ring || d.orb ? a + k / n * TAU : a + (n > 1 ? (k / (n - 1) - .5) * spread : 0);
    g.pr.push({ x: o.x, y: o.y, ox: o.x, oy: o.y, a: ang, vx: Math.cos(ang) * (d.spd || 0), vy: Math.sin(ang) * (d.spd || 0),
      dmg: d.dmg * p * m.dmg * mult, ty: d.ty, life: d.life, orb: d.orb, ht: 0, mult,
      pierce: (d.pierce || 0) + m.pierce, bounce: (d.bounce || 0) + m.bounce, blast: (d.blast || 0) + m.blast,
      burn: m.burn, slow: m.slow, crit: m.crit, hom: m.hom, pay, hit: skip ? skip.slice() : [], src: it.c, dead: false });
  }
  g.born += n;
  if (o.core) g.ev.shot++;
}

function dmgE(e, d, ty, src) { if (e.inv) return; d *= e.res[ty] || 1; e.hp -= d; if (src) src.dmg += d; }

function hitE(g, p, e) {
  const dm = p.dmg * (p.crit && g.rnd() < p.crit ? 3 : 1);
  dmgE(e, dm, p.ty, p.src);
  if (p.burn) { e.burn = Math.max(e.burn, dm * p.burn / 3); e.burnT = 3; e.bsrc = p.src; }
  if (p.slow) { e.slow = Math.max(e.slow, p.slow); e.slowT = 2; }
  if (p.blast) {
    const R = 35 + 15 * p.blast;
    for (const o of g.en) if (o !== e && o.hp > 0 && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < R * R) dmgE(o, dm * .6, p.ty, p.src);
    g.fx.push({ x: e.x, y: e.y, r: R, t: .25, ty: p.ty });
  }
  p.hit.push(e);
  if (p.pay) run(g, p.pay.items, p.pay.i, { x: e.x, y: e.y }, p.mult, p.pay.depth, [e]);
  if (p.orb) return;
  if (p.bounce > 0) {
    const t = nearest(g, e.x, e.y, p.hit, 260);
    if (t) { p.bounce--; const a = Math.atan2(t.y - e.y, t.x - e.x), v = Math.hypot(p.vx, p.vy); p.x = e.x; p.y = e.y; p.vx = Math.cos(a) * v; p.vy = Math.sin(a) * v; p.life = Math.max(p.life, .5); return; }
  }
  if (p.pierce > 0) { p.pierce--; return; }
  p.dead = true;
}

// Удар босса вплотную, не поглощённый щитом целиком, уничтожает случайный модуль на плате.
function knock(g) {
  if (g.t < g.knockT) return;
  const cells = [];
  for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) if (g.board[r][c]) cells.push([r, c]);
  if (!cells.length) return;
  const [r, c] = pick(g, cells), m = g.board[r][c];
  g.board[r][c] = null;
  g.knockT = g.t + 1; g.knocks.push({ id: m.id, lvl: m.lvl, r, c, t: g.t, lost: true });
  build(g);
}
function hurt(g, d) {
  const s = Math.min(g.shield, d); g.shield -= s; g.hp -= d - s; g.ev.hurt++;
  if (g.hp <= 0) { g.hp = 0; g.over = true; }
}

function step(g, dt) {
  if (g.over) return;
  g.t += dt;
  if (g.wave < g.last) {
    if (g.wave > 0 && !g.q.length && !g.en.length && g.waveT > 3) { g.scrap += Math.floor((g.waveT - 3) / 3); g.waveT = 3; }
    g.waveT -= dt;
    if (g.waveT <= 0) startWave(g);
  } else if (!g.q.length && !g.en.length) { g.won = g.over = true; return; }
  while (g.q.length && g.q[0].t <= g.t) { const s = g.q.shift(); spawn(g, s.id, CX + Math.cos(s.a) * 540, CY + Math.sin(s.a) * 540, s.res); }

  const ev = g.ev; g.ev = { kill: 0, hurt: 0, shot: 0 };
  const core = { x: CX, y: CY, core: true };
  for (const pr of g.progs) {
    const c = pr.t.c, d = M[pr.t.id], star = c.lvl > 1 && g.boost && g.scrap > 0, p = star ? pr.t.pow : pr.t.pow0; let fire = false;
    if (c.cd > 0) c.cd -= dt;
    if (d.per) { if (c.cd <= 0 && g.en.length && (!d.prox || nearest(g, CX, CY, null, d.prox))) { c.cd += d.per / p; fire = true; } }
    else if (d.cnt) { const n = Math.max(2, Math.round(d.cnt / p)); c.acc = Math.min(n, c.acc + ev.shot); if (c.acc >= n && c.cd <= 0) { c.acc = 0; c.cd = d.icd / p; fire = true; } }
    else if (ev[d.ev] > 0 && c.cd <= 0) { c.cd = d.icd / p; fire = true; }
    if (fire) { if (star) pw(g, pr.t); c.flash = g.t; run(g, pr.items, 0, core, d.mul, 0, null); }
  }

  for (const e of g.en) {
    if (e.burnT > 0) { e.burnT -= dt; e.hp -= e.burn * dt; if (e.bsrc) e.bsrc.dmg += e.burn * dt; }
    if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
    const d = E[e.id], dx = CX - e.x, dy = CY - e.y, ds = Math.hypot(dx, dy);
    if (d.phase) e.inv = ds > d.phase; else if (d.siege) e.inv = ds >= d.range;
    if (d.echo) { // копит заряд от рождённых снарядов и разряжает его лучом в ядро
      e.ch = Math.min(2 * d.echo, e.ch + g.born - e.seen); e.seen = g.born; e.bt -= dt;
      if (e.ch >= d.echo && e.bt <= 0) { e.ch -= d.echo; e.bt = .5; hurt(g, 2 * (1 + .05 * g.wave)); g.fx.push({ x: e.x, y: e.y, line: 1, t: .2 }); }
    }
    if (d.heal) { e.ht -= dt; if (e.ht <= 0) { e.ht = .5; for (const o of g.en) if (o !== e && o.hp > 0 && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 8100) o.hp = Math.min(o.max, o.hp + o.max * .04 + 2); } }
    if (d.range && ds < d.range) { e.st -= dt; if (e.st <= 0) { e.st = 1.8; hurt(g, e.dmg * .4); g.fx.push({ x: e.x, y: e.y, line: 1, t: .15 }); } }
    else { const v = e.spd * (1 - e.slow) * dt; e.x += dx / ds * v; e.y += dy / ds * v; }
    if (ds < e.r + 16) { if (e.id === 'boss' && g.shield < e.dmg) knock(g); hurt(g, e.dmg); e.hp = 0; e.gone = true; g.fx.push({ x: e.x, y: e.y, r: 22, t: .3, ty: 'H' }); }
  }

  for (let i = 0; i < g.pr.length; i++) {
    const p = g.pr[i]; p.life -= dt; if (p.life <= 0) { p.dead = true; continue; }
    if (p.orb) { p.a += 3.2 * dt; p.x = p.ox + Math.cos(p.a) * 60; p.y = p.oy + Math.sin(p.a) * 60; p.ht -= dt; if (p.ht <= 0) { p.ht = .45; p.hit.length = 0; } }
    else {
      if (p.hom) {
        const t = nearest(g, p.x, p.y, p.hit, 320);
        if (t) { const v = Math.hypot(p.vx, p.vy); let cur = Math.atan2(p.vy, p.vx), df = Math.atan2(t.y - p.y, t.x - p.x) - cur; df = Math.atan2(Math.sin(df), Math.cos(df)); const mx = 6 * p.hom * dt; cur += Math.max(-mx, Math.min(mx, df)); p.vx = Math.cos(cur) * v; p.vy = Math.sin(cur) * v; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    for (const e of g.en) {
      if (e.hp <= 0 || e.inv || p.hit.includes(e)) continue;
      const dx = e.x - p.x, dy = e.y - p.y, rr = e.r + 5;
      if (dx * dx + dy * dy < rr * rr) { hitE(g, p, e); if (p.dead) break; }
    }
  }

  for (let i = 0, n = g.en.length; i < n; i++) {
    const e = g.en[i]; if (e.hp > 0 || e.gone) continue;
    g.kills++; g.ev.kill++; g.scrap += e.b; g.fx.push({ x: e.x, y: e.y, r: e.r + 6, t: .2, ty: 'D' });
    const sp = E[e.id].split; if (sp) for (let k = 0; k < sp; k++) spawn(g, 'grunt', e.x + (g.rnd() - .5) * 24, e.y + (g.rnd() - .5) * 24);
  }
  g.en = g.en.filter(e => e.hp > 0); g.pr = g.pr.filter(p => !p.dead);
  if (g.fx.length > 200) g.fx.splice(0, g.fx.length - 200);
}

// ---- действия игрока; loc: ['b', r, c] плата или ['h', i] запас ----
const get = (g, l) => l[0] === 'b' ? g.board[l[1]][l[2]] : g.bench[l[1]];
const put = (g, l, v) => { if (l[0] === 'b') g.board[l[1]][l[2]] = v; else g.bench[l[1]] = v; };
const sellVal = c => Math.floor(M[c.id].c / 2) * (1 << (c.lvl - 1));
function move(g, a, b) {
  const x = get(g, a), y = get(g, b); if (!x || x === y) return;
  if (y && y.id === x.id && y.lvl === x.lvl && x.lvl < 3 && !M[x.id].nomerge) { y.lvl++; y.dmg += x.dmg; put(g, a, null); }
  else { put(g, a, y); put(g, b, x); }
  build(g);
}
function rotate(g, l, n) { const c = get(g, l); if (!c || c.id !== 'dio') return false; c.dir = (c.dir + n + 4) % 4; build(g); return true; }
function buy(g, i) {
  const id = g.shop[i], s = g.bench.indexOf(null);
  if (!id || g.scrap < M[id].c || s < 0) return false;
  g.scrap -= M[id].c; g.bench[s] = mk(id); g.shop[i] = null; return true;
}
function sell(g, l) { const c = get(g, l); if (!c) return; g.scrap += sellVal(c); put(g, l, null); build(g); }
function reroll(g) { if (g.scrap < g.rr) return false; g.scrap -= g.rr; g.rr++; rollShop(g); return true; }
const colCost = g => g.cols < 8 ? 12 + 8 * (g.cols - 5) : null, rowCost = g => g.rows < 5 ? 18 + 14 * (g.rows - 3) : null;
function expand(g, what) {
  const c = what === 'col' ? colCost(g) : rowCost(g); if (c == null || g.scrap < c) return false;
  g.scrap -= c; if (what === 'col') g.cols++; else g.rows++; build(g); return true;
}
function repair(g) { if (g.scrap < 10 || g.hp >= g.maxhp) return false; g.scrap -= 10; g.hp = Math.min(g.maxhp, g.hp + 25); return true; }
function callNext(g) { if (g.wave >= g.last || g.over) return; g.scrap += Math.floor(Math.max(0, g.waveT) / 3); startWave(g); }
const unlockCount = (wave, won) => (wave >= 15 ? 3 : wave >= 10 ? 2 : wave >= 5 ? 1 : 0) + (won ? 1 : 0);

const api = { FUEL, effPow, M, E, TN, LV, BASE, LOCKED, newGame, step, build, move, rotate, buy, sell, sellVal, reroll, expand, repair, callNext, colCost, rowCost, unlockCount };
if (typeof module !== 'undefined') module.exports = api; else root.Automat = api;
})(this);
