'use strict';
// Stopgap: checks of the rules, the thirty maps, the sample players and the layout.
// Run: node test.js. The last line starts PASS or FAIL.
var path = require('path'), fs = require('fs');
var GAME = path.join(__dirname, '..', '..', 'public', 'game');
var FILE = path.join(GAME, 'logic.js');
function fresh() { delete require.cache[require.resolve(FILE)]; return require(FILE); }
var L = fresh();
var fails = [], count = 0;
function check(cond, what) { count++; if (!cond) fails.push(what); }
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function days() { var a = []; for (var d = 1; d <= L.DAYS; d++) a.push(d); return a; }

// ---- a reference of its own: nothing below calls the rule it is checking ----
function refWet(canals, dams) {          // which places get wet, by a walk with a stack
  var wet = {}, stack = [L.SPRING];
  wet[L.SPRING] = true;
  while (stack.length) {
    var u = stack.pop();
    if (u === L.VILLAGE) continue;
    canals.forEach(function (k, i) {
      if (dams[i]) return;
      var v = -1;
      if (k.a === u && k.dir >= 0) v = k.b; else if (k.b === u && k.dir <= 0) v = k.a;
      if (v >= 0 && !wet[v]) { wet[v] = true; stack.push(v); }
    });
  }
  return wet;
}
function refHolds(canals, dams) { return !refWet(canals, dams)[L.VILLAGE]; }
function refCost(canals, dams) { return canals.reduce(function (s, k, i) { return s + (dams[i] ? k.w : 0); }, 0); }
function bits(n, mask) { var d = []; for (var i = 0; i < n; i++) d.push((mask >> i) & 1); return d; }
function listed(dams) { var l = []; dams.forEach(function (x, i) { if (x) l.push(i); }); return l; }
// Tries every set of dams: the least cost that keeps the village dry, and every set that costs it.
function refBest(canals) {
  var n = canals.length, best = Infinity, sets = [];
  for (var m = 0; m < (1 << n); m++) {
    var d = bits(n, m), c = refCost(canals, d);
    if (c > best || !refHolds(canals, d)) continue;
    if (c < best) { best = c; sets = []; }
    sets.push(listed(d));
  }
  return { par: best, sets: sets };
}
function keys(sets) { return sets.map(function (s) { return s.join(','); }).sort(); }
// How far each place is from the spring, counted in canals, with these dams down.
function refSteps(canals, dams) {
  var dist = {}, q = [L.SPRING];
  dist[L.SPRING] = 0;
  for (var h = 0; h < q.length; h++) {
    var u = q[h];
    if (u === L.VILLAGE) continue;
    canals.forEach(function (k, i) {
      if (dams[i]) return;
      var v = -1;
      if (k.a === u && k.dir >= 0) v = k.b; else if (k.b === u && k.dir <= 0) v = k.a;
      if (v >= 0 && dist[v] === undefined) { dist[v] = dist[u] + 1; q.push(v); }
    });
  }
  return dist;
}

var lazyAll = {};
['medium', 'easy', 'hard'].forEach(function (level) {
var P = level === 'medium' ? '' : level + ' ';
// ---- the thirty maps ----
var specs = days().map(function (d) { return L.daySpec(d, level); }), refs = specs.map(function (s) { return refBest(s.canals); });
var seen = {}, arrowDays = [];
specs.forEach(function (s, i) {
  var d = i + 1, tag = P + 'day ' + d + ': ', n = s.canals.length, ref = refs[i], ramp = level === 'medium' ? L.RAMP[(d - 1) % 7] : L.LEVEL_RAMP[level];
  check(s.day === d && s.level === level && !s.fallback, tag + 'the map came from the fallback');
  check(n >= 6 && n <= 10, tag + n + ' canals, not 6 to 10');
  check(n >= ramp.canals[0] && n <= ramp.canals[1], tag + 'canal count off the week table');
  check(s.canals.every(function (k) { return k.w >= 1 && k.w <= 3 && k.w === Math.floor(k.w); }), tag + 'a cost is not 1, 2 or 3');
  check(s.par === ref.par, tag + 'par ' + s.par + ' but trying every set gives ' + ref.par);
  check(s.par >= ramp.par[0] && s.par <= ramp.par[1], tag + 'par off the week table');
  check(same(keys(s.lines), keys(ref.sets)), tag + 'the cheapest lines differ from the ones found by trying every set');
  check(ref.sets.every(function (l) { return l.length >= 2 && l.length <= 4; }), tag + 'a cheapest dry set has under two dams or over four');
  check(ref.sets.length >= 1 && ref.sets.length <= 3, tag + ref.sets.length + ' cheapest sets');
  check(L.maxFlow(s.canals) === ref.par, tag + 'the flow count is not par');
  // no two canals join the same two places, no dead ends, nothing idle
  var ends = {}, deg = {};
  s.canals.forEach(function (k) { ends[k.a + '-' + k.b] = (ends[k.a + '-' + k.b] || 0) + 1; deg[k.a] = (deg[k.a] || 0) + 1; deg[k.b] = (deg[k.b] || 0) + 1; });
  check(Object.keys(ends).every(function (e) { return ends[e] === 1; }), tag + 'two canals do the same thing');
  check(Object.keys(deg).every(function (p) { return +p === L.SPRING || +p === L.VILLAGE || deg[p] >= 2; }), tag + 'a dead end');
  check(s.canals.every(function (k, c) {          // each canal matters: some set of dams holds with it and leaks without it
    for (var m = 0; m < (1 << n); m++) {
      if (!((m >> c) & 1)) continue;
      if (refHolds(s.canals, bits(n, m)) && !refHolds(s.canals, bits(n, m & ~(1 << c)))) return true;
    }
    return false;
  }), tag + 'an idle canal');
  // the plain lines: each holds, and the cheapest is dearer than par by the day's gap
  var plain = s.obvious.map(function (o) { var dm = s.canals.map(function (k, c) { return o.canals.indexOf(c) >= 0 ? 1 : 0; }); return refHolds(s.canals, dm) ? refCost(s.canals, dm) : -1; });
  check(plain.every(function (c) { return c > 0; }), tag + 'a plain line leaks');
  check(Math.min.apply(null, plain) - ref.par === s.gap && s.gap >= ramp.gap[0] && s.gap <= ramp.gap[1], tag + 'the gap to the plain lines is off the week table');
  check(!refHolds(s.canals, s.canals.map(function () { return 0; })), tag + 'no dams at all keeps the village dry');
  check(refHolds(s.canals, s.canals.map(function () { return 1; })), tag + 'every dam down still leaks');
  // different from every other day and from the practice map
  check(!seen[s.signature], tag + 'the same map as day ' + seen[s.signature]);
  seen[s.signature] = d;
  check(s.signature !== L.PRACTICE.signature, tag + 'the practice map');
  if (d > 1 && level !== 'hard') check(!(specs[i - 1].par === s.par && specs[i - 1].canals.length === n), tag + 'the same par and canal count as the day before');
  // one-way canals
  var arrows = s.canals.filter(function (k) { return k.dir !== 0; });
  if (arrows.length) arrowDays.push(d);
  check(arrows.length === s.arrows && (arrows.length === 0 || (level === 'medium' && (d - 1) % 7 === 5)), tag + 'one-way canals on a day that is not Saturday, or a wrong count');
  check(arrows.every(function (k) { return k.kind === 'across' || (k.kind === 'down' && k.dir === 1); }), tag + 'a one-way canal at the spring or the village, or one that runs uphill');
  if (arrows.length) check(refBest(s.canals.map(function (k) { return { a: k.a, b: k.b, w: k.w, dir: 0 }; })).par > ref.par, tag + 'reading the arrow saves no bag');
});
if (level === 'medium') check(arrowDays[0] === L.FIRST_ARROW_DAY && specs[arrowDays[0] - 1].arrows === 1, 'the first day with a one-way canal is day ' + arrowDays[0] + ' and must have exactly one');
if (level === 'medium') check(arrowDays.length >= 4, 'fewer than four days with a one-way canal');

// ---- the week climbs ----
if (level === 'medium') (function () {
  var mon = [], fri = [];
  specs.forEach(function (s, i) { if (i % 7 === 0) mon.push(s); if (i % 7 === 4 || i % 7 === 6) fri.push(s); });
  function mean(list, f) { return list.reduce(function (a, s) { return a + f(s); }, 0) / list.length; }
  check(mean(mon, function (s) { return s.canals.length; }) < mean(fri, function (s) { return s.canals.length; }), 'Monday maps are not smaller than Friday and Sunday maps');
  check(mean(mon, function (s) { return s.gap; }) > mean(fri, function (s) { return s.gap; }), 'Monday decoys are not further from par than Friday and Sunday ones');
  var pars = {};
  specs.forEach(function (s) { pars[s.par] = (pars[s.par] || 0) + 1; });
  check(Object.keys(pars).length >= 3 && Object.keys(pars).every(function (p) { return pars[p] <= 16; }), 'par is the same number on too many days: ' + JSON.stringify(pars));
})();

// ---- the flood: what the page draws is what the reference says ----
(level === 'medium' ? specs.concat([L.PRACTICE]) : specs).forEach(function (s, i) {
  var tag = P + (s.practice ? 'practice' : 'day ' + (i + 1)) + ': ', n = s.canals.length, R = L.rng(900 + i);
  for (var t = 0; t < 40; t++) {
    var dams = s.canals.map(function () { return R() < 0.35 ? 1 : 0; });
    var f = L.flood(s, dams), wet = refWet(s.canals, dams), dist = refSteps(s.canals, dams), ok = true, at = L.SPRING;
    check(f.reached === !!wet[L.VILLAGE] && L.holds(s, dams) === refHolds(s.canals, dams), tag + 'the flood and the reference disagree on a leak');
    check(L.bagsOf(s, dams) === refCost(s.canals, dams), tag + 'the bag count is wrong');
    for (var p = 0; p < L.NODES; p++) if ((f.time[p] >= 0) !== !!wet[p] || (wet[p] && f.time[p] !== dist[p])) ok = false;
    check(ok, tag + 'a place is wet in one and dry in the other, or reached at the wrong time');
    // the way the water came: open canals, joined end to end, with every arrow, and no longer than need be
    f.route.forEach(function (c) {
      var k = s.canals[c];
      if (dams[c] || !L.passes(k, at) || (k.a !== at && k.b !== at)) ok = false;
      at = k.a === at ? k.b : k.a;
    });
    check(ok && (f.reached ? at === L.VILLAGE && f.route.length === dist[L.VILLAGE] : f.route.length === 0), tag + 'the way of the leak is not a shortest open way from the spring to the village');
    check(f.fills.length === n && f.fills.every(function (x, c) { return !dams[c] || ((!x.a || x.a.f === 0.5) && (!x.b || x.b.f === 0.5)); }), tag + 'water passes the middle of a dammed canal');
  }
});

// ---- the player who does no thinking ----
// Each habit uses only what the game shows: the dotted way of the last leak and the numbers on the canals.
function lazy(spec, choose, start) {
  var dams = start ? start.slice() : spec.canals.map(function () { return 0; });
  for (var g = 0; g < 40; g++) {
    var f = L.flood(spec, dams);
    if (!f.reached) return refCost(spec.canals, dams);
    dams[choose(f.route, spec.canals)] = 1;
  }
  return Infinity;
}
var LAZY = {
  'the cheapest on the way, nearest the spring': function (way, ks) { return way.reduce(function (b, c) { return ks[c].w < ks[b].w ? c : b; }, way[0]); },
  'the cheapest on the way, nearest the village': function (way, ks) { return way.reduce(function (b, c) { return ks[c].w <= ks[b].w ? c : b; }, way[0]); },
  'the first canal on the way': function (way) { return way[0]; },
  'the last canal on the way': function (way) { return way[way.length - 1]; },
  'the middle canal on the way': function (way) { return way[Math.floor(way.length / 2)]; },
  'the dearest on the way': function (way, ks) { return way.reduce(function (b, c) { return ks[c].w > ks[b].w ? c : b; }, way[0]); }
};
var lazyDays = lazyAll;
Object.keys(LAZY).forEach(function (name, h) {
  var hit = [];
  specs.forEach(function (s, i) {
    var bags = lazy(s, LAZY[name]);
    check(bags >= refs[i].par && bags < Infinity, P + 'day ' + (i + 1) + ': the habit "' + name + '" did not end dry');
    if (bags === refs[i].par) hit.push(i + 1);
  });
  lazyDays[P + name] = hit;
  if (level === 'medium' && h < 4) check(hit.every(function (d) { return (d - 1) % 7 === 0; }), 'the habit "' + name + '" is on par on a day that is not a Monday: ' + hit.join(' '));
  if (level === 'hard' && h < 4) check(hit.length === 0, P + 'the habit "' + name + '" is on par on Hard days ' + hit.join(' '));
  if (level !== 'easy') check(hit.length <= 8, 'the habit "' + name + '" is on par on ' + hit.length + ' days of 30');
});
if (level !== 'easy') (function () {
  var ones = [], plain = [], all = [];
  specs.forEach(function (s, i) {
    var start = s.canals.map(function (k) { return k.w === 1 ? 1 : 0; });
    if (lazy(s, LAZY['the cheapest on the way, nearest the spring'], start) === refs[i].par) ones.push(i + 1);
    if (Math.min.apply(null, s.obvious.map(function (o) { return o.cost; })) === refs[i].par) plain.push(i + 1);
    if (refCost(s.canals, s.canals.map(function () { return 1; })) <= refs[i].par + 2) all.push(i + 1);
  });
  lazyDays[P + 'every canal marked 1 first'] = ones;
  check(ones.length <= 8, 'damming every canal marked 1 first is on par on ' + ones.length + ' days of 30');
  check(plain.length === 0, 'a plain line is on par on days ' + plain.join(' '));
  check(all.length === 0, 'damming everything earns two pips on days ' + all.join(' '));
  check(L.HABITS.every(function (h) { return specs.every(function (s, i) { return L.habit(s, h).bags > refs[i].par || (level === 'medium' && i % 7 === 0); }); }), 'a habit the generator turns down still reaches par');
})();

// ---- playing a day: the count, the score and the words agree ----
function play(day, actions) { var g = L.createGame(day, level); actions.forEach(function (a) { g = L.act(g, a); }); return g; }
specs.forEach(function (s, i) {
  var d = i + 1, tag = P + 'day ' + d + ': ', par = refs[i].par;
  var best = play(d, L.solution(d, level)), sum = L.summary(best);
  check(best.phase === 'done' && sum && sum.bags === par && sum.over === 0 && sum.leaks === 0 && sum.mark === 3 && sum.overText === 'On par' && sum.headline === L.HEADLINES[0], tag + 'the cheapest line does not end on par with three pips');
  var first = play(d, L.script(d, level)), fs2 = L.summary(first);
  check(first.phase === 'done' && fs2.leaks === 1 && fs2.over >= (level === 'easy' ? 0 : 1) && refHolds(s.canals, first.dams), tag + 'the scripted first game does not leak once and then hold');
  var mid = play(d, L.script(d, level).slice(0, -2));
  check(mid.phase === 'plan' && mid.leaks === 1 && mid.last && !mid.last.held && mid.last.route.length > 0 && L.summary(mid) === null, tag + 'the scripted game shows no leak before its fix');
  var R = L.rng(4000 + d);
  for (var t = 0; t < 12; t++) {
    var g = L.createGame(d, level), taps = 2 + Math.floor(R() * 8), before, guard = 0;
    while (taps-- > 0) { before = JSON.stringify(g); var nx = L.act(g, { type: 'toggle', canal: Math.floor(R() * s.canals.length) }); check(JSON.stringify(g) === before && nx !== g, tag + 'a move changed the state it was given'); g = nx; }
    check(g.bags === refCost(s.canals, g.dams), tag + 'the live count is not the cost of the dams down');
    g = L.act(g, { type: 'sluice' });
    while (g.phase === 'plan' && guard++ < 40) {
      check(!g.last.held && g.bags === refCost(s.canals, g.dams) && g.result === null, tag + 'a leak changed the count or ended the day');
      g = L.act(L.act(g, { type: 'toggle', canal: g.last.route[Math.floor(R() * g.last.route.length)] }), { type: 'sluice' });
    }
    var m = L.summary(g), over = refCost(s.canals, g.dams) - par;
    check(g.phase === 'done' && refHolds(s.canals, g.dams) && m.bags === refCost(s.canals, g.dams) && m.par === par && m.over === over, tag + 'the result is not the bags down against par');
    check(m.overText === (over === 0 ? 'On par' : over + ' over par'), tag + 'the count and the over par line disagree: ' + m.overText);
    check(m.mark === (over === 0 ? 3 : over <= 2 ? 2 : 1), tag + 'the mark is wrong for ' + over + ' over');
    check(m.shareLine === 'Stopgap #' + d + ' ' + L.LEVEL_NAMES[level] + ': ' + m.bags + ' bags, par ' + par + ', ' + m.overText.toLowerCase() + ', ' + (m.leaks === 0 ? 'no leaks' : m.leaks === 1 ? '1 leak' : m.leaks + ' leaks') && L.HEADLINES.indexOf(m.headline) >= 0, tag + 'the line to copy is wrong');
    check(L.act(g, { type: 'toggle', canal: 0 }) === g && L.act(g, { type: 'sluice' }) === g && L.act(g, { type: 'next' }) === g, tag + 'a move was taken after the day ended');
    var c = L.act(g, { type: 'community' }), cm = L.community(c);
    check(c.phase === 'community' && cm.youBucket === Math.min(L.BUCKETS - 1, over) && L.act(c, { type: 'next' }).day === d % L.DAYS + 1, tag + 'the shared screen or the next day is wrong');
  }
  var g0 = L.createGame(d, level);
  [null, {}, { type: 'fly' }, { type: 'toggle' }, { type: 'toggle', canal: -1 }, { type: 'toggle', canal: 1.5 }, { type: 'toggle', canal: s.canals.length }, { type: 'community' }, { type: 'next' }]
    .forEach(function (a) { check(L.act(g0, a) === g0, tag + 'a move that is not allowed changed the state'); });
});
check(L.act(null, { type: 'sluice' }) === null, 'a move on no state gave a state');
check(L.mark(0) === 3 && L.mark(1) === 2 && L.mark(2) === 2 && L.mark(3) === 1 && L.mark(9) === 1, 'the mark table is off the card');
check(L.headline(0, 2) === L.HEADLINES[1] && L.headline(1, 0) === L.HEADLINES[2] && L.headline(2, 0) === L.HEADLINES[3] && L.headline(5, 0) === L.HEADLINES[4], 'the headlines are out of order');


// ---- room to tap: 48 px at 320 wide, 56 px at 390, none touching ----
(level === 'medium' ? specs.concat([L.PRACTICE]) : specs).forEach(function (s, i) {
  var tag = P + (s.practice ? 'practice' : 'day ' + (i + 1)) + ': ';
  [[320, 48], [390, 56]].forEach(function (p) {
    var sp = L.tapSpacing(s, p[0]), lay = L.layout(s, p[0]), half = p[1] / 2;
    check(sp.tap === p[1] && sp.ok && sp.min >= p[1], tag + 'targets of ' + p[1] + ' px touch or leave the map at ' + p[0] + ' wide (least room ' + sp.min + ')');
    // counted again here: no two squares overlap, and each is on the map, under the pond signs and over the houses
    lay.canals.forEach(function (a, x) {
      check(a.mx - half >= 0 && a.mx + half <= p[0] && a.my - half >= 44 && a.my + half <= lay.quay, tag + 'a target leaves the map at ' + p[0]);
      lay.canals.forEach(function (b, y) { if (y > x) check(Math.abs(a.mx - b.mx) >= p[1] || Math.abs(a.my - b.my) >= p[1], tag + 'two targets overlap at ' + p[0]); });
    });
    check(lay.h === 296 && lay.canals.length === s.canals.length && lay.houses.length === 4, tag + 'the map is not 296 px tall with four houses');
    check(lay.canals.every(function (c) { return [c.x0, c.y0, c.x1, c.y1, c.mx, c.my].every(function (v) { return v % 2 === 0; }); }) && lay.houses.concat([lay.pond.x, lay.race.x0, lay.race.x1]).every(function (v) { return v % 2 === 0; }), tag + 'something is off the 2 px grid at ' + p[0]);
    var small = L.layout(s, p[0], true);
    check(small.h === 272 && small.canals.every(function (c) { return c.my > 40 && c.my < small.quay; }), tag + 'the compact map does not fit 272 px');
    lay.decor.forEach(function (dc) { check(lay.canals.every(function (c) { return Math.abs(c.mx - dc.x) >= 30 || Math.abs(c.my - dc.y) >= 30; }), tag + 'scenery stands on a dam point at ' + p[0]); });
  });
});

});

// Medium's maps, for the checks below that are about Medium alone (the sample players, the load order).
var specs = days().map(function (d) { return L.daySpec(d); }), refs = specs.map(function (s) { return refBest(s.canals); });

// ---- the practice map ----
(function () {
  var P = L.PRACTICE, ref = refBest(P.canals), g = L.practiceGame();
  check(P.canals.length === 3 && same(P.canals.map(function (k) { return k.w; }), [1, 2, 3]) && ref.par === 6 && P.par === 6 && same(ref.sets, [[0, 1, 2]]), 'the practice map is not three canals costing 1, 2 and 3 with par 6');
  g = L.act(L.act(g, { type: 'toggle', canal: 0 }), { type: 'toggle', canal: 1 });
  check(g.bags === 3 && g.practice, 'two practice dams do not cost 3');
  g = L.act(g, { type: 'sluice' });
  check(g.phase === 'plan' && g.leaks === 1 && same(g.last.route, [2]), 'the practice leak does not come down the open canal');
  g = L.act(L.act(g, { type: 'toggle', canal: 2 }), { type: 'sluice' });
  check(g.phase === 'done' && L.summary(g).overText === 'On par' && L.act(g, { type: 'community' }) === g && L.community(g) === null, 'the practice map does not end on par, or leads to the shared screen');
})();

// ---- the same every time, in any order ----
(function () {
  var A = fresh(), B = fresh(), i;
  var a = [30, 7, 1, 19, 6].map(function (d) { return JSON.stringify(A.daySpec(d)) + JSON.stringify(A.crowd(d)); });
  var b = [1, 6, 7, 19, 30].map(function (d) { return JSON.stringify(B.daySpec(d)) + JSON.stringify(B.crowd(d)); });
  check(a[0] === b[4] && a[1] === b[2] && a[2] === b[0] && a[3] === b[3] && a[4] === b[1], 'a day depends on which days were asked for first');
  for (i = 1; i <= 30; i++) check(JSON.stringify(B.daySpec(i)) === JSON.stringify(specs[i - 1]), 'day ' + i + ' differs between two loads');
  // each level is its own: the same day gives three different maps, and each is the same in any load order
  ['easy', 'medium', 'hard'].forEach(function (lv) {
    for (i = 30; i >= 1; i -= 7) check(JSON.stringify(B.daySpec(i, lv)) === JSON.stringify(fresh().daySpec(i, lv)), lv + ' day ' + i + ' differs between two loads');
  });
  for (i = 1; i <= 30; i++) check(A.daySpec(i, 'easy').signature !== A.daySpec(i, 'medium').signature && A.daySpec(i, 'hard').signature !== A.daySpec(i, 'medium').signature && A.daySpec(i, 'easy').signature !== A.daySpec(i, 'hard').signature, 'day ' + i + ' has the same map on two levels');
  check(L.levelOf('nope') === 'medium' && L.levelOf('hard') === 'hard' && L.daySpec(4, 'nope').signature === L.daySpec(4).signature, 'an unknown level is not taken as Medium');
  [[0, 1], [-4, 1], [31, 30], [99, 30], ['7', 7], [2.9, 2], ['x', 1], [null, 1], [undefined, 1]].forEach(function (p) {
    check(L.clampDay(p[0]) === p[1] && L.daySpec(p[0]).day === p[1], 'an odd day value (' + p[0] + ') is not taken as day ' + p[1]);
  });
})();

// ---- the sample players ----
specs.forEach(function (s, i) {
  var d = i + 1, tag = 'day ' + d + ': ', c = L.crowd(d), names = {}, open = s.canals.map(function () { return 0; }), spread = [0, 0, 0, 0, 0];
  check(c.size === 48 && c.players.length === 48, tag + 'not 48 sample players');
  c.players.forEach(function (p) {
    var dams = s.canals.map(function (k, x) { return p.dams.indexOf(x) >= 0 ? 1 : 0; });
    check(/^[A-Z][a-z]+ [A-Z][a-z]+$/.test(p.name) && !names[p.name], tag + 'a sample player is not named with two words, or a name comes twice: ' + p.name);
    names[p.name] = true;
    check(refHolds(s.canals, dams) && p.bags === refCost(s.canals, dams) && p.bags >= refs[i].par, tag + p.name + ' ends wet or miscounted');
    check(p.leaks === p.plugged.length && (p.leaks === 0 || dams[p.plugged[0]] === 1), tag + p.name + ' did not plug the leak');
    if (p.plugged.length) open[p.plugged[0]]++;
    spread[Math.min(4, p.bags - refs[i].par)]++;
  });
  check(same(spread, c.spread) && same(open, c.open) && c.parCount === spread[0], tag + 'the tallies of the sample players are wrong');
  check(c.leakiest.count === Math.max.apply(null, open) && open[c.leakiest.canal] === c.leakiest.count && c.leakiest.count >= 4, tag + 'the canal most often left open is wrong, or too few left any open');
  check(spread[0] >= 1 && spread[0] <= 40 && 48 - spread[0] >= 8, tag + 'the sample players are all on par or none is: ' + spread.join(' '));
  check(spread.filter(function (x) { return x > 0; }).length >= 3, tag + 'the sample players fill fewer than three piles: ' + spread.join(' '));
});

// ---- the words of the folder ----
(function () {
  var long = new RegExp('[\\u2013\\u2014\\u2212]'), smart = new RegExp('[\\u2018\\u2019\\u201c\\u201d]');
  ['logic.js', 'ui.js', 'art.js', 'stopgap.css'].forEach(function (f) {
    var p = path.join(GAME, f);
    if (!fs.existsSync(p)) return;
    var text = fs.readFileSync(p, 'utf8');
    check(!long.test(text), f + ' holds a long dash');
    check(!smart.test(text), f + ' holds a curled quote mark');
    if (/\.md$/.test(f)) check(/[^\n]\n$/.test(text), f + ' does not end with exactly one newline');
  });
  check(!fs.existsSync(path.join(GAME, 'sound.js')), 'the old sound file is still in the folder');
  var words = function (t) { return t.split(/\s+/).filter(Boolean).length; };
  check(L.HEADLINES.every(function (h) { return words(h) <= 4 && h.length <= 16; }), 'a headline is too long for 320 wide');
})();

// ---- the verdict ----
var summary = [];
['easy', 'medium', 'hard'].forEach(function (lv) {
  var ss = days().map(function (d) { return L.daySpec(d, lv); });
  console.log(lv + ' canals: ' + ss.map(function (s) { return s.canals.length; }).join(' ') + ' | par: ' + ss.map(function (s) { return s.par; }).join(' ') + (lv === 'medium' ? ' | one-way days: ' + ss.map(function (s, i) { return s.arrows ? i + 1 : 0; }).filter(Boolean).join(' ') : ''));
});
Object.keys(lazyAll).forEach(function (n) { console.log("lazy habit, " + n + ": on par on " + lazyAll[n].length + " days" + (lazyAll[n].length ? " (" + lazyAll[n].join(" ") + ")" : "")); });
if (fails.length) {
  fails.slice(0, 12).forEach(function (f) { console.log('  failed: ' + f); });
  console.log('FAIL ' + fails.length + ' of ' + count + ' checks failed');
  process.exit(1);
}
console.log('PASS ' + count + ' checks on ' + L.DAYS + ' days x ' + L.LEVELS.length + ' levels: every map solvable, scored, tap-safe and unlike the day before');
