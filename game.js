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
  mortar: { n: 'Мортира', k: 'E', c: 7, i: '💣', dmg: 12, ty: 'X', spd: 230, life: 2.4, blast: 1.5, d: p => `Медленный снаряд: ${f(12 * p)} взрывом по площади. Взрыв рядом с ядром задевает и его.` },
  spark:  { n: 'Искра', k: 'E', c: 6, i: '⚡', dmg: 6, ty: 'E', spd: 650, life: 1, bounce: 3, d: p => `Разряд: ${f(6 * p)} энергии, перескакивает на 3 врагов.` },
  orb:    { n: 'Спутник', k: 'E', c: 6, i: '🪐', dmg: 14, ty: 'K', orb: 1, life: 8, d: p => `Шар кружит 8 с вокруг точки запуска и бьёт на ${f(14 * p)} кинетики.` },
  nova:   { n: 'Нова', k: 'E', c: 6, i: '✴️', dmg: 5, ty: 'X', num: 10, ring: 1, spd: 360, life: .5, d: p => `Кольцо из 10 осколков по ${f(5 * p)} взрыва во все стороны.` },
  drill:  { n: 'Бур', k: 'E', c: 5, i: '🌀', dmg: 6, ty: 'K', spd: 600, life: 1.4, grow: .3, d: p => `Пуля в ближайшего врага: ${f(6 * p)} кинетики. Каждое попадание подряд в одного и того же врага умножает урон ещё на ${f(1 + .3 * p)}, без потолка. Попал в другого — счёт с нуля. Считает каждый Бур на плате отдельно; взрыв по соседям и мины в счёт не идут.` },
  shield: { n: 'Щит', k: 'E', c: 6, i: '🛡', shield: 3, d: p => `Даёт ядру ${f(3 * p)} щита (максимум 50).` },

  amp:    { n: 'Усилитель', k: 'M', c: 5, i: '💪', f: (m, p) => m.dmg *= 1 + .6 * p, d: p => `Следующий излучатель: урон +${Math.round(60 * p)}%.` },
  double: { n: 'Дубль', k: 'M', c: 8, i: '✌️', f: (m, p) => m.count += Math.ceil(p), d: p => `Следующий излучатель: снарядов ×${1 + Math.ceil(p)}.` },
  pierce: { n: 'Пробой', k: 'M', c: 4, i: '🗡', f: (m, p) => m.pierce += Math.ceil(2 * p), d: p => `Следующий излучатель: пробивает ещё ${Math.ceil(2 * p)} врагов.` },
  burn:   { n: 'Поджог', k: 'M', c: 5, i: '🔥', f: (m, p) => m.burn += .8 * p, d: p => `Следующий излучатель: поджигает, +${Math.round(80 * p)}% урона за 3 с (игнорирует защиту).` },
  det:    { n: 'Детонатор', k: 'M', c: 7, i: '🧨', f: m => m.pay = true, d: () => 'Следующий излучатель несёт заряд: при попадании всё, что правее в строке, срабатывает в точке удара.' },
  homing: { n: 'Наведение', k: 'M', c: 5, i: '🧲', f: (m, p) => m.hom += p, d: () => 'Следующий излучатель: снаряды доворачивают на врагов.' },
  slow:   { n: 'Холод', k: 'M', c: 5, i: '❄️', f: (m, p) => m.slow = Math.min(.8, m.slow + .35 * p), d: p => `Следующий излучатель: замедляет на ${Math.round(Math.min(.8, .35 * p) * 100)}% на 2 с.` },
  bounce: { n: 'Рикошет', k: 'M', c: 5, i: '↩️', f: (m, p) => m.bounce += Math.ceil(2 * p), d: p => `Следующий излучатель: ${Math.ceil(2 * p)} отскока к другим врагам.` },
  blast:  { n: 'Разрыв', k: 'M', c: 6, i: '💥', f: (m, p) => m.blast += p, d: () => 'Следующий излучатель: попадание задевает соседей на 60% урона. Взрыв рядом с ядром бьёт на те же 60% и по нему.' },
  snipe:  { n: 'Снайпер', k: 'M', c: 6, i: '🔭', f: (m, p) => m.snipe = Math.max(m.snipe, p), d: p => `Следующий излучатель целится в самого дальнего врага на поле, а снаряд появляется в ${Math.round(50 / p)} пикселях от цели, а не у источника.` },
  push:   { n: 'Отброс', k: 'M', c: 5, i: '🥊', f: (m, p) => m.push += p, d: p => `Следующий излучатель: попадание отбрасывает цель на ${Math.round(50 * p)} пикселей от ядра (боссов не сдвигает). Фантом и Осадник, вытолкнутые за свою границу, сразу снова неуязвимы.` },
  bleed:  { n: 'Кровотечение', k: 'M', c: 6, i: '🩸', f: (m, p) => m.bleed = Math.max(m.bleed, .001 * p), d: p => `Следующий излучатель: на 5 с цель теряет ${f(.1 * p)}% своего текущего здоровья за каждый пройденный пиксель, включая отбрасывание (игнорирует защиту, но не неуязвимость). Само не добивает: чем меньше осталось, тем меньше снимает.` },
  mine:   { n: 'Минёр', k: 'M', c: 6, i: '🔘', f: (m, p) => m.mine += p, d: p => `Следующий излучатель: снаряд оставляет мину каждые ${f(.5 / p)} с полёта и ещё одну там, где погас. Мина лежит 6 с и взрывается под первым врагом: удвоенный урон снаряда взрывом по площади, со всеми его модификаторами. Взрыв мины рядом с ядром задевает и его на 60% урона. На поле не больше 1000 мин: новая вытесняет самую старую.` },
  link:   { n: 'Связь', k: 'M', c: 6, i: '🔗', f: (m, p) => m.link += p, d: p => `Следующий излучатель: попадание на ${f(4 * p)} с высасывает из цели до ${f(10 * p)} здоровья в ядро (мимо защиты) и привязывает её к общей цепи с ядром. Любой удар по ядру или по врагу в цепи делится поровну на всех: 2 врага в цепи — каждый из них и ядро получают по трети. Твой урон по цепи тоже бьёт по ядру, а удар по ядру — по всем врагам в цепи. Попадание, которое привязывает цель, само ещё не делится; поджог и кровотечение не делятся.` },
  crit:   { n: 'Крит', k: 'M', c: 5, i: '🎯', f: (m, p) => m.crit += .2 * p, d: p => `Следующий излучатель: ${Math.round(20 * p)}% шанс урона ×3.` },

  res:    { n: 'Резонатор', k: 'L', c: 7, i: '📡', d: p => `Модули прямо над и под ним получают +${Math.round(50 * p)}% мощности.` },
  dio:    { n: 'Диод', k: 'L', c: 4, i: '↪️', nomerge: 1, d: () => 'Поворачивает чтение платы в сторону стрелки. Колесо мыши или E над диодом — повернуть. Чтение останавливается на краю платы, на другом триггере или когда пошло по кругу.' },
  mir:    { n: 'Зеркало', k: 'L', c: 7, i: '🪞', d: () => 'Копия модуля прямо над ним, на своём уровне. Диод копируется вместе с направлением. Излучатель копируется вместе со всеми модификаторами, которые он получает в верхней строке; модификаторы своей строки добавляются сверху. Хрупкое: удар, дошедший до ядра мимо щита, разбивает одно случайное зеркало на плате (не чаще раза в секунду).' },
};
const BASE = ['timer', 'fast', 'kill', 'bullet', 'drill', 'shot', 'laser', 'mortar', 'amp', 'double', 'pierce', 'burn', 'det', 'res'];
const LOCKED = ['link', 'mine', 'snipe', 'push', 'bleed', 'homing', 'spark', 'hurt', 'slow', 'dio', 'orb', 'crit', 'charge', 'bounce', 'nova', 'mir', 'prox', 'blast', 'shield', 'count'];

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
  echo:   { n: 'Эхо', hp: 60, spd: 34, r: 11, dmg: 10, b: 5, cost: 5, from: 5, col: '#ff5ea8', echo: 40, tip: 'считает твои снаряды: за каждые 40 бьёт лучом по ядру, не чаще двух раз в секунду (на угрозе 10+ — за каждые 20 и вдвое сильнее)' },
  hydra:  { n: 'Гидра', hp: 1, spd: 62, r: 7, dmg: 5, b: 1, cost: 1.5, from: 6, col: '#3fd6b0', over: 4, tip: 'хрупкая, но удар сильнее четырёх её запасов здоровья не убивает, а делит её надвое (до 4 делений): бей слабым и частым' },
  ram:    { n: 'Таран', hp: 1, spd: 30, r: 14, dmg: 0, b: 0, cost: 0, from: 99, col: '#f2f2f2', ram: .6, tip: 'неуязвим всегда: его нельзя ни убить, ни отбросить, ни привязать, он просто доходит до ядра и разбивается об него. Урон 0,6 × волна² (волна 8 — 38, 10 — 60, 15 — 135, 20 — 240), сначала по щиту. Пережить его на поздних волнах можно только Связью: удар делится поровну между ядром и всеми врагами в цепи. Приходит один за волну с волны 8, и только если Связь открыта' },
  twin:   { n: 'Двойник', hp: 700, spd: 26, r: 22, dmg: 40, b: 40, cost: 0, from: 99, col: '#ff4a4a', range: 170, twin: 5, tip: 'копия твоей платы пятью волнами раньше: встаёт рядом и стреляет ею по ядру' },
  scav:   { n: 'Жнец', hp: 2600, spd: 14, r: 30, dmg: 80, b: 60, cost: 0, from: 99, col: '#9b2d2d', scav: .4, tip: 'только на угрозе 10+: пока он жив, каждый твой снаряд, не попавший ни в кого, разворачивается и бьёт по ядру' },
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
const copyCell = c => c ? { ...mk(c.id, c.lvl), dir: c.dir } : null;
const mk = (id, lvl) => ({ id, lvl: lvl || 1, cd: 0, acc: 0, flash: -9, dmg: 0, pow: 1, live: false, dir: 1 });
const pick = (g, a) => a[Math.floor(g.rnd() * a.length)];

function newGame(o) {
  o = o || {};
  let s = (o.seed || Date.now()) >>> 0;
  const g = {
    W, H, CX, CY, t: 0, wave: 0, last: 20, hp: 100, maxhp: 100, shield: 0, scrap: 10, rows: 3, cols: 5,
    board: [], bench: Array(8).fill(null), shop: [], rr: 2, en: [], pr: [], fx: [], kills: 0, over: false, won: false,
    by: {}, snaps: {}, twinB: 6, born: 0, knockT: 0, knocks: [], boost: true, debt: 0, spent: 0, q: [], waveT: 8, ev: { kill: 0, hurt: 0, shot: 0 }, asc: o.asc || 0, pool: o.pool || BASE, progs: [],
    rnd() { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; },
  };
  for (let r = 0; r < 5; r++) g.board.push(Array(8).fill(null));
  g.board[1][0] = mk('timer'); g.board[1][1] = mk('bullet');
  g.next = genWave(g, 1); rollShop(g); build(g);
  if (g.pool.includes('drill') && !g.shop.includes('drill')) g.shop[0] = 'drill'; // Бур нужен с первых секунд, поэтому в первом магазине он есть всегда
  return g;
}

// Угроза 10+ — отдельные правила: после 10-й волны здоровье врагов удваивается с каждой волной, Эхо вдвое злее, приходит Жнец.
const RAM = 8, HARD = 10, echoN = g => E.echo.echo / (g.asc >= HARD ? 2 : 1);

function genWave(g, w) {
  const avail = Object.keys(E).filter(id => E[id].from <= w && id !== 'grunt');
  // новый тип врага гарантированно приходит в той волне, с которой он открывается
  const fresh = avail.filter(id => E[id].from === w), feat = fresh.length ? fresh : avail.length ? [pick(g, avail)] : [];
  if (w > 4 && feat.length < 2) feat.push(pick(g, avail));
  let budget = 8 + 5 * w + .35 * w * w;
  const hard = g.asc >= HARD, list = [], boss = w % 10 === 0 || (hard && w === 15);
  if (boss) { if (w % 10) list.push('scav'); else if (w % 20) list.push('twin'); else list.push('boss', 'twin', ...(hard ? ['scav'] : [])); budget *= .5; }
  if (w >= RAM && g.pool.includes('link')) list.push('ram'); // Таран: проверка на Связь, без неё в наборе не приходит
  while (budget > 0) { const id = !feat.length || g.rnd() < .35 ? 'grunt' : pick(g, feat); list.push(id); budget -= E[id].cost; }
  return { w, list, side: g.rnd() < .35 ? g.rnd() * TAU : null, bossRes: boss ? pick(g, ['K', 'E', 'X']) : null };
}

function rollShop(g) { g.shop = []; for (let i = 0; i < 5; i++) g.shop.push(pick(g, g.pool)); }

function startWave(g) {
  const w = g.next; g.wave = w.w;
  g.snaps[g.wave] = { rows: g.rows, cols: g.cols, board: g.board.map(r => r.map(copyCell)) };
  w.list.forEach((id, i) => {
    const a = w.side == null ? g.rnd() * TAU : w.side + (g.rnd() - .5) * 1.2;
    g.q.push({ t: g.t + (!E[id].cost ? 0 : g.rnd() * 13), id, a, res: w.bossRes });
  });
  g.q.sort((a, b) => a.t - b.t);
  g.next = g.wave < g.last ? genWave(g, g.wave + 1) : null;
  g.waveT = 26; g.rr = 2; rollShop(g);
}

function spawn(g, id, x, y, res) {
  const d = E[id], w = Math.max(1, g.wave), hm = (1 + .1 * (w - 1) + .018 * (w - 1) * (w - 1)) * (1 + .3 * g.asc) * (g.asc >= HARD && w > 10 ? 2 ** (w - 10) : 1);
  let h = null;
  if (d.twin) {
    const sn = g.snaps[Math.max(1, g.wave - d.twin)] || { rows: g.rows, cols: g.cols, board: g.board };
    h = { rows: sn.rows, cols: sn.cols, board: sn.board.map(r => r.map(copyCell)), progs: [], ev: { kill: 0, hurt: 0, shot: 0 }, from: Math.max(1, g.wave - d.twin) };
    build(h);
  }
  g.en.push({ h, lastHp: d.hp * hm, id, x, y, hp: d.hp * hm, max: d.hp * hm, spd: d.spd, r: d.r, dmg: d.ram ? d.ram * w * w : d.dmg * (1 + .05 * w), b: d.b,
    res: id === 'boss' ? { [res]: .5 } : d.res || {}, seen: g.born, ch: 0, bt: 0, inv: !!(d.phase || d.siege || d.ram), burn: 0, burnT: 0, bsrc: null, bleed: 0, bleedT: 0, linkT: 0, lx: x, ly: y, slow: 0, slowT: 0, ht: 0, st: 1 });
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

// Сетка врагов на время обсчёта снарядов: снаряд проверяет только клетки рядом с собой. Враги за краем сетки лежат в крайних клетках.
// Кандидаты перебираются в порядке g.en (e.i), поэтому исход тот же, что при полном переборе.
const GC = 48, GX0 = -240, GY0 = -336, GW = Math.ceil((W + 480) / GC), GH = Math.ceil((H + 672) / GC);
const gcx = x => { const c = Math.floor((x - GX0) / GC); return c < 0 ? 0 : c >= GW ? GW - 1 : c; }, gcy = y => { const c = Math.floor((y - GY0) / GC); return c < 0 ? 0 : c >= GH ? GH - 1 : c; };
function gridOn(g) {
  const gc = g.gc || (g.gc = Array.from({ length: GW * GH }, () => []));
  for (const c of g.gu || []) c.length = 0;
  const used = g.gu = []; let mr = 0;
  for (let i = 0; i < g.en.length; i++) { const e = g.en[i], c = gc[gcy(e.y) * GW + gcx(e.x)]; e.i = i; if (!c.length) used.push(c); c.push(e); if (e.r > mr) mr = e.r; }
  g.gr = mr + 5;
}
function gridMove(g, e) { if (!g.gr) return; const c = g.gc[gcy(e.y) * GW + gcx(e.x)]; if (!c.includes(e)) { if (!c.length) g.gu.push(c); c.push(e); } } // враг сдвинут посреди обсчёта
const byI = (a, b) => a.i - b.i;
function around(g, x, y, R, out) {
  out.length = 0;
  const x0 = gcx(x - R), x1 = gcx(x + R), y1 = gcy(y + R);
  for (let cy = gcy(y - R); cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const c = g.gc[cy * GW + cx]; for (let k = 0; k < c.length; k++) out.push(c[k]); }
  if (out.length > 1) out.sort(byI);
  return out;
}
const CAND = [];

function nearest(g, x, y, skip, maxd) {
  let best = null, bd = maxd ? maxd * maxd : 1e12;
  if (maxd && g.gr && g.en.length > 40) { // при живой сетке ограниченный поиск идёт по клеткам; при равенстве расстояний побеждает враг, стоящий раньше в g.en
    const x0 = gcx(x - maxd), x1 = gcx(x + maxd), y1 = gcy(y + maxd);
    for (let cy = gcy(y - maxd); cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) { const c = g.gc[cy * GW + cx];
      for (let k = 0; k < c.length; k++) { const e = c[k]; if (e.hp <= 0 || e.inv || (skip && skip.includes(e))) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd || (d === bd && best && e.i < best.i)) { bd = d; best = e; } } }
    return best;
  }
  for (const e of g.en) { if (e.hp <= 0 || e.inv || (skip && skip.includes(e))) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } }
  return best;
}

const mods = () => ({ dmg: 1, count: 1, pierce: 0, burn: 0, pay: false, hom: 0, slow: 0, bounce: 0, blast: 0, crit: 0, snipe: 0, push: 0, bleed: 0, mine: 0, link: 0 });// самый дальний от точки враг из тех, что уже на поле
function farthest(g, x, y, skip) {
  let best = null, bd = -1;
  for (const e of g.en) { if (e.hp <= 0 || e.inv || e.x < 0 || e.x > W || e.y < 0 || e.y > H || (skip && skip.includes(e))) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d > bd) { bd = d; best = e; } }
  return best;
}

function run(g, items, i, o, mult, depth, skip) {
  let m = mods();
  for (; i < items.length; i++) {
    const it = items[i], d = M[it.id];
    it.c.flash = g.t;
    if (d.k === 'M') d.f(m, o.foe ? it.pow : pw(g, it));
    else {
      if (it.pre) for (const q of it.pre) M[q.id].f(m, o.foe ? q.pow : pw(g, q));
      emit(g, it, d, m, o, mult, m.pay && depth < 3 ? { items, i: i + 1, depth: depth + 1 } : null, skip);
      if (m.pay) return;
      m = mods();
    }
  }
}

function emit(g, it, d, m, o, mult, pay, skip) {
  const p = o.foe ? it.pow : pw(g, it);
  if (d.shield && o.foe) return;
  if (d.shield) { g.shield = Math.min(50, g.shield + d.shield * p * m.dmg * m.count * mult); return; }
  const far = m.snipe && !o.foe ? farthest(g, o.x, o.y, skip) : null, tgt = o.foe ? { x: CX, y: CY } : far || nearest(g, o.x, o.y, skip);
  if (!tgt && o.core) return;
  const a = tgt ? Math.atan2(tgt.y - o.y, tgt.x - o.x) : g.rnd() * TAU;
  let sx = o.x, sy = o.y; // Снайпер: снаряд рождается на линии к цели, в 50 пикселях от неё; пока на поле никого нет — обычный выстрел
  if (far || (m.snipe && o.foe)) { const ds = Math.hypot(tgt.x - sx, tgt.y - sy), k = 50 / m.snipe; if (ds > k) { sx = tgt.x - (tgt.x - sx) / ds * k; sy = tgt.y - (tgt.y - sy) / ds * k; } }
  const n = (d.num || 1) * m.count, spread = d.spread ? d.spread * (1 + .3 * (m.count - 1)) : Math.min(.12 * (n - 1), .8);
  for (let k = 0; k < n; k++) {
    const ang = d.ring || d.orb ? a + k / n * TAU : a + (n > 1 ? (k / (n - 1) - .5) * spread : 0);
    g.pr.push({ x: sx, y: sy, ox: sx, oy: sy, a: ang, vx: Math.cos(ang) * (d.spd || 0), vy: Math.sin(ang) * (d.spd || 0),
      foe: o.foe || null, grow: d.grow ? 1 + d.grow * p : 0, dmg: d.dmg * p * m.dmg * mult, ty: d.ty, life: d.life, orb: d.orb, ht: 0, mult,
      pierce: (d.pierce || 0) + m.pierce, bounce: (d.bounce || 0) + m.bounce, blast: (d.blast || 0) + m.blast,
      lay: o.foe ? 0 : m.mine, layT: .5 / (m.mine || 1), burn: m.burn, slow: m.slow, push: m.push, bleed: m.bleed, link: m.link, crit: m.crit, hom: m.hom, pay, hit: skip ? skip.slice() : [], src: it.c, dead: false });
  }
  if (o.foe) { if (!o.sub) o.foe.h.ev.shot++; return; }
  g.born += n; it.c.sh = (it.c.sh || 0) + n; // sh — выпущено снарядов, ms — из них истекло, ни в кого не попав
  if (o.core) g.ev.shot++;
}

const MINES = 1000;
// Минёр: мина — неподвижный снаряд-взрыв: урон родителя ×2 и его эффекты
function layMine(g, p) {
  g.pr.push({ x: p.x, y: p.y, ox: p.x, oy: p.y, a: 0, vx: 0, vy: 0, foe: null, dmg: p.dmg * 2, ty: 'X', life: 6, mine: 1, ht: 0, mult: p.mult,
    pierce: 0, bounce: 0, blast: p.blast + 1, lay: 0, burn: p.burn, slow: p.slow, push: p.push, bleed: p.bleed, link: p.link, crit: p.crit, hom: 0, pay: p.pay, hit: [], src: p.src, dead: false });
  // не больше MINES мин на поле: новая вытесняет самую старую
  const q = g.mq || (g.mq = []); q.push(g.pr[g.pr.length - 1]);
  if (q.length > MINES) { g.mq = q.filter(m => !m.dead); while (g.mq.length > MINES) g.mq.shift().dead = true; }
}

// Фантом неуязвим вдали от ядра, Осадник — пока не встал на дальность стрельбы. ds — расстояние до ядра.
function setInv(e, ds) { const d = E[e.id]; if (d.phase) e.inv = ds > d.phase; else if (d.siege) e.inv = ds >= d.range; }

// Связь: враги в цепи (кроме неуязвимых) и ядро делят любой удар поровну. g.lk — быстрый признак, что цепь вообще есть.
const linked = g => g.lk ? g.en.filter(o => o.linkT > 0 && o.hp > 0 && !o.inv) : [];
function dmgE(g, e, d, ty, src) { if (e.inv) return; d *= e.res[ty] || 1;
  if (e.linkT > 0 && e.hp > 0) { const L = linked(g); d /= L.length + 1; for (const o of L) if (o !== e) { o.hp -= d; if (src) src.dmg += d; } hurt(g, d, 'Связь (твой урон по цепи)', true); }
  if (E[e.id].over && d > e.max * E[e.id].over && (e.gen || 0) < 4 && e.hp > 0) { e.cut = true; e.hp = 0; return; } /* перебор урона: Гидра делится */
  e.hp -= d; if (src) src.dmg += d; }

function hitE(g, p, e) {
  let dm = p.dmg * (p.crit && g.rnd() < p.crit ? 3 : 1);
  if (p.grow) { // Бур: счёт попаданий подряд в одну цель хранится на модуле; 1e300 — только чтобы числа не ушли в бесконечность
    const c = p.src; if (c.foc === e) c.stk++; else { c.foc = e; c.stk = 0; }
    dm = Math.min(1e300, dm * p.grow ** c.stk);
  }
  dmgE(g, e, dm, p.ty, p.src);
  if (p.burn) { e.burn = Math.max(e.burn, dm * p.burn / 3); e.burnT = 3; e.bsrc = p.src; }
  if (p.slow) { e.slow = Math.max(e.slow, p.slow); e.slowT = 2; }
  if (p.bleed) { e.bleed = Math.max(e.bleed, p.bleed); e.bleedT = 5; e.blsrc = p.src; }
  if (p.link && !e.inv) { // Связь: высасывает здоровье цели в ядро (мимо защиты и цепи) и привязывает её
    const s = Math.min(10 * p.link, Math.max(0, e.hp)); e.hp -= s; if (p.src) p.src.dmg += s; g.hp = Math.min(g.maxhp, g.hp + s); g.leech = (g.leech || 0) + s;
    e.linkT = Math.max(e.linkT, 4 * p.link); g.lk = 1; }
  if (p.push) { // отбрасывание от ядра, не дальше линии появления врагов
    const dx = e.x - CX, dy = e.y - CY, ds = Math.hypot(dx, dy) || 1, nd = Math.max(ds, Math.min(540, ds + (E[e.id].cost ? 50 * p.push : 0))); // боссов (cost 0) не сдвигает
    e.x = CX + dx / ds * nd; e.y = CY + dy / ds * nd; gridMove(g, e); setInv(e, nd); // вытолкнутый за свою границу сразу неуязвим
  }
  if (p.blast) {
    const R = 35 + 15 * p.blast;
    for (const o of g.en) if (o !== e && o.hp > 0 && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < R * R) dmgE(g, o, dm * .6, p.ty, p.src);
    if ((CX - e.x) ** 2 + (CY - e.y) ** 2 < R * R) hurt(g, dm * .6, 'Свой взрыв (задел ядро)'); // взрыв своего заряда рядом с ядром бьёт и по нему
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
// Двойник исполняет копию платы игрока и бьёт ею по ядру. Урон по ядру ограничен бюджетом в секунду, чтобы сильная старая плата не убивала мгновенно.
function twinFire(g, e, dt) {
  const h = e.h, ev = h.ev; h.ev = { kill: 0, hurt: 0, shot: 0 };
  if (e.hp < e.lastHp) ev.hurt = 1; e.lastHp = e.hp;
  const o = { x: e.x, y: e.y, foe: e };
  for (const pr of h.progs) {
    const c = pr.t.c, d = M[pr.t.id], p = pr.t.pow; let fire = false;
    if (c.cd > 0) c.cd -= dt;
    if (d.per) { if (c.cd <= 0) { c.cd += d.per / p; fire = true; } }
    else if (d.cnt) { const n = Math.max(2, Math.round(d.cnt / p)); c.acc = Math.min(n, c.acc + ev.shot); if (c.acc >= n && c.cd <= 0) { c.acc = 0; c.cd = d.icd / p; fire = true; } }
    else if (ev[d.ev] > 0 && c.cd <= 0) { c.cd = d.icd / p; fire = true; }
    if (fire) run(g, pr.items, 0, o, d.mul, 0, null);
  }
}
function twinHit(g, p) {
  const d = Math.min(g.twinB, p.dmg * .03); g.twinB -= d; if (d > 0) hurt(g, d, 'Двойник (твоя старая плата)');
  if (p.pay) run(g, p.pay.items, p.pay.i, { x: CX, y: CY, foe: p.foe, sub: true }, p.mult, p.pay.depth, null);
  p.dead = true;
}
// Зеркала хрупкие: удар, дошедший до ядра мимо щита, разбивает одно случайное зеркало на плате, не чаще раза в секунду.
function crack(g) {
  if (g.t < (g.crackT || 0)) return;
  const cells = [];
  for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) if (g.board[r][c] && g.board[r][c].id === 'mir') cells.push([r, c]);
  if (!cells.length) return;
  const [r, c] = pick(g, cells), m = g.board[r][c];
  g.board[r][c] = null;
  g.crackT = g.t + 1; g.knocks.push({ id: m.id, lvl: m.lvl, r, c, t: g.t, lost: true, mir: true });
  build(g);
}
function hurt(g, d, src, part) { // g.by: кто сколько снял с ядра (hp) и со щита (sh); part — это уже доля, пришедшая по Связи
  if (!part) { const L = linked(g); if (L.length) { d /= L.length + 1; for (const o of L) o.hp -= d; g.fx.push({ x: CX, y: CY, r: 30, t: .25, ty: 'L' }); } }
  const s = Math.min(g.shield, d); g.shield -= s; g.hp -= d - s; g.ev.hurt++;
  if (d - s > 0) crack(g);
  const b = g.by[src] || (g.by[src] = { hp: 0, sh: 0 }); b.sh += s; b.hp += d - s;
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

  g.twinB = Math.min(6, g.twinB + 6 * dt);
  const scav = g.en.find(e => E[e.id].scav && e.hp > 0);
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

  g.lk = 0; for (const e of g.en) if (e.linkT > 0) { e.linkT -= dt; g.lk = 1; } // отдельным проходом: цепь должна быть известна до первого удара по ядру
  for (const e of g.en) {
    if (e.burnT > 0) { e.burnT -= dt; if (!e.inv) { e.hp -= e.burn * dt; if (e.bsrc) e.bsrc.dmg += e.burn * dt; } }
    if (e.bleedT > 0) { const b = e.inv ? 0 : e.hp * (1 - Math.exp(-e.bleed * Math.hypot(e.x - e.lx, e.y - e.ly))); /* доля текущего здоровья за пиксель; экспонента — чтобы итог не зависел от длины шага */ e.bleedT -= dt; e.hp -= b; if (e.blsrc) e.blsrc.dmg += b; if (e.bleedT <= 0) e.bleed = 0; } // неуязвимый не кровоточит и не горит, но время эффектов идёт
    e.lx = e.x; e.ly = e.y;
    if (e.slowT > 0) e.slowT -= dt; else e.slow = 0;
    const d = E[e.id], dx = CX - e.x, dy = CY - e.y, ds = Math.hypot(dx, dy);
    setInv(e, ds);
    if (d.echo) { // копит заряд от рождённых снарядов и разряжает его лучом в ядро
      const n = echoN(g); e.ch = Math.min(2 * n, e.ch + g.born - e.seen); e.seen = g.born; e.bt -= dt;
      if (e.ch >= n && e.bt <= 0) { e.ch -= n; e.bt = .5; hurt(g, (g.asc >= HARD ? 4 : 2) * (1 + .05 * g.wave), 'Эхо (луч за твои снаряды)'); g.fx.push({ x: e.x, y: e.y, line: 1, t: .2 }); }
    }
    if (d.heal) { e.ht -= dt; if (e.ht <= 0) { e.ht = .5; for (const o of g.en) if (o !== e && o.hp > 0 && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 8100) o.hp = Math.min(o.max, o.hp + o.max * .04 + 2); } }
    if (d.twin && ds < d.range) twinFire(g, e, dt);
    else if (d.range && ds < d.range) { e.st -= dt; if (e.st <= 0) { e.st = 1.8; hurt(g, e.dmg * .4, d.n + ' (обстрел издали)'); g.fx.push({ x: e.x, y: e.y, line: 1, t: .15 }); } }
    if (!(d.range && ds < d.range)) { const v = e.spd * (1 - e.slow) * dt; e.x += dx / ds * v; e.y += dy / ds * v; }
    if (ds < e.r + 16) { if (e.id === 'boss' && g.shield < e.dmg) knock(g); hurt(g, e.dmg, d.n + ' (дошёл до ядра)'); e.hp = 0; e.gone = true; g.fx.push({ x: e.x, y: e.y, r: 22, t: .3, ty: 'H' }); }
  }

  gridOn(g);
  for (let i = 0; i < g.pr.length; i++) {
    const p = g.pr[i]; if (p.dead) continue; /* мина, вытесненная лимитом */ p.life -= dt;
    if (p.life <= 0 && p.lay) layMine(g, p);
    if (p.life <= 0 && !p.ok && !p.foe && !p.mine && p.src) p.src.ms = (p.src.ms || 0) + 1;
    if (p.life <= 0) { // промах при живом Жнеце: снаряд разворачивается в ядро
      if (scav && !p.foe && !p.ok && !p.orb && !p.mine) { const dx = CX - p.x, dy = CY - p.y, ds = Math.hypot(dx, dy) || 1; p.foe = scav; p.ret = 1; p.lay = 0; p.pay = null; p.hom = 0; p.life = ds / 320 + .1; p.vx = dx / ds * 320; p.vy = dy / ds * 320; g.back = (g.back || 0) + 1; }
      else { p.dead = true; continue; }
    }
    if (p.orb) { p.a += 3.2 * dt; p.x = p.ox + Math.cos(p.a) * 60; p.y = p.oy + Math.sin(p.a) * 60; p.ht -= dt; if (p.ht <= 0) { p.ht = .45; p.hit.length = 0; } }
    else {
      if (p.hom) {
        const t = p.foe ? { x: CX, y: CY } : nearest(g, p.x, p.y, p.hit, 320);
        if (t) { const v = Math.hypot(p.vx, p.vy); let cur = Math.atan2(p.vy, p.vx), df = Math.atan2(t.y - p.y, t.x - p.x) - cur; df = Math.atan2(Math.sin(df), Math.cos(df)); const mx = 6 * p.hom * dt; cur += Math.max(-mx, Math.min(mx, df)); p.vx = Math.cos(cur) * v; p.vy = Math.sin(cur) * v; }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    if (p.lay && (p.layT -= dt) <= 0) { p.layT += .5 / p.lay; layMine(g, p); }
    if (p.ret) { if ((CX - p.x) ** 2 + (CY - p.y) ** 2 < 400) { hurt(g, E.scav.scav * (1 + .05 * g.wave), 'Жнец (твои промахи)'); p.dead = true; } continue; }
    if (p.foe) { if ((CX - p.x) ** 2 + (CY - p.y) ** 2 < 400) twinHit(g, p); continue; }
    const cand = around(g, p.x, p.y, g.gr, CAND);
    for (let k = 0; k < cand.length; k++) {
      const e = cand[k]; if (e.hp <= 0 || e.inv || p.hit.includes(e)) continue;
      const dx = e.x - p.x, dy = e.y - p.y, rr = e.r + 5;
      if (dx * dx + dy * dy < rr * rr) { p.ok = 1; hitE(g, p, e); if (p.dead) break; }
    }
  }
  g.gr = 0;

  for (let i = 0, n = g.en.length; i < n; i++) {
    const e = g.en[i]; if (e.hp > 0 || e.gone) continue;
    if (e.cut) { for (let k = 0; k < 2; k++) { spawn(g, e.id, e.x + (g.rnd() - .5) * 28, e.y + (g.rnd() - .5) * 28); g.en[g.en.length - 1].gen = (e.gen || 0) + 1; } g.cuts = (g.cuts || 0) + 1; continue; }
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

const api = { HARD, echoN, FUEL, effPow, M, E, TN, LV, BASE, LOCKED, newGame, step, build, move, rotate, buy, sell, sellVal, reroll, expand, repair, callNext, colCost, rowCost, unlockCount };
if (typeof module !== 'undefined') module.exports = api; else root.Automat = api;
})(this);
