/* Stopgap: rules and daily maps.
   Pure functions only: no page code, no clock, no unseeded dice.
   Loads by script tag (one global, Stopgap) and by require in Node. */
(function (root) {
  'use strict';

  // ---------- seeded dice ----------
  function hash32(n) {
    var h = (n | 0) ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function rng(seed) {
    var a = hash32(seed);
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(R, arr) { return arr[Math.floor(R() * arr.length)]; }
  function shuffled(R, arr) {
    var a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(R() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function zeros(n) { var a = []; for (var i = 0; i < n; i++) a.push(0); return a; }

  // ---------- the lattice ----------
  // The spring's head race is node 0, the village is the last node, and between them sit
  // ROWS x COLS junctions. A canal joins two neighbors; "a" is always its upper or left end.
  // Thirteen canals are possible: three heads, two across each row, three down, three feet.
  var COLS = 3, ROWS = 2;
  var SPRING = 0, VILLAGE = 1 + COLS * ROWS, NODES = VILLAGE + 1;
  function junction(r, c) { return 1 + r * COLS + c; }
  function rowOf(n) { return n === SPRING ? -1 : n === VILLAGE ? ROWS : Math.floor((n - 1) / COLS); }
  function colOf(n) { return (n - 1) % COLS; }

  // ---------- the week ----------
  // canals: how many canals the map keeps. par: the least cost allowed. gap: how much dearer the
  // cheapest plain line is than par (a small gap is a closer decoy). keep: the chance a canal exists.
  // oneWay: how many canals run one way. easy: a day the plainest habit may solve.
  var RAMP = [
    { name: 'Monday',    canals: [7, 8],   par: [3, 4], gap: [2, 9], keep: 0.62, oneWay: 0, easy: true },
    { name: 'Tuesday',   canals: [8, 9],   par: [3, 4], gap: [1, 3], keep: 0.70, oneWay: 0, easy: false },
    { name: 'Wednesday', canals: [8, 9],   par: [4, 5], gap: [1, 2], keep: 0.70, oneWay: 0, easy: false },
    { name: 'Thursday',  canals: [9, 10],  par: [4, 5], gap: [1, 2], keep: 0.76, oneWay: 0, easy: false },
    { name: 'Friday',    canals: [9, 10],  par: [5, 6], gap: [1, 1], keep: 0.78, oneWay: 0, easy: false },
    { name: 'Saturday',  canals: [9, 10],  par: [4, 6], gap: [1, 2], keep: 0.78, oneWay: 2, easy: false },
    { name: 'Sunday',    canals: [10, 10], par: [5, 6], gap: [1, 1], keep: 0.80, oneWay: 0, easy: false }
  ];
  // ---------- the levels ----------
  // Medium is the week table above, as it always was. Easy and Hard have one row for every day of the week:
  // Easy is a small map (6 or 7 canals) whose plain lines may well be par; Hard is Sunday's full map (10 canals,
  // par 5 or 6, decoys only one bag over par) every day of the week.
  var LEVELS = ['easy', 'medium', 'hard'];
  var LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
  var LEVEL_RAMP = {
    easy: { name: 'Easy',  canals: [6, 7],   par: [3, 4], gap: [1, 9], keep: 0.60, oneWay: 0, easy: true },
    hard: { name: 'Hard',  canals: [10, 10], par: [5, 6], gap: [1, 1], keep: 0.80, oneWay: 0, easy: false }
  };
  // Added to every seed, so a level's maps are its own. Medium's is 0: its maps are unchanged.
  var LEVEL_SALT = { easy: 1000003, medium: 0, hard: 2000029 };
  function levelOf(level) { return LEVELS.indexOf(level) >= 0 ? level : 'medium'; }
  var CANALS_MAX = 10, LINES_MAX = 3, DAMS_MIN = 2, DAMS_MAX = 4, DAYS = 30, FIRST_ARROW_DAY = 6;

  function clampDay(day) {
    var d = Math.floor(Number(day));
    if (d !== d) d = 1;                       // not a number at all
    return Math.max(1, Math.min(DAYS, d));
  }

  // ---------- graph helpers ----------
  // Whether water standing at "from" may enter canal k. dir 0 runs both ways, 1 only a to b, -1 only b to a.
  function passes(k, from) { return from === k.a ? k.dir >= 0 : k.dir <= 0; }

  // Exact least cost: the greatest flow from the spring to the village.
  function maxFlow(canals) {
    var cap = [], i, u, v;
    for (i = 0; i < NODES; i++) cap.push(zeros(NODES));
    canals.forEach(function (k) {
      if (k.dir >= 0) cap[k.a][k.b] += k.w;
      if (k.dir <= 0) cap[k.b][k.a] += k.w;
    });
    var flow = 0;
    for (;;) {
      var prev = []; for (i = 0; i < NODES; i++) prev.push(-1);
      prev[SPRING] = SPRING;
      var q = [SPRING];
      for (var h = 0; h < q.length && prev[VILLAGE] < 0; h++) {
        u = q[h];
        for (v = 0; v < NODES; v++) if (prev[v] < 0 && cap[u][v] > 0) { prev[v] = u; q.push(v); }
      }
      if (prev[VILLAGE] < 0) return flow;
      var b = Infinity;
      for (v = VILLAGE; v !== SPRING; v = prev[v]) b = Math.min(b, cap[prev[v]][v]);
      for (v = VILLAGE; v !== SPRING; v = prev[v]) { cap[prev[v]][v] -= b; cap[v][prev[v]] += b; }
      flow += b;
    }
  }

  // The canals that must be dammed to seal the wet side "inA" from the rest.
  function sealOf(canals, inA) {
    var line = [], cost = 0;
    canals.forEach(function (k, i) {
      if ((inA[k.a] && !inA[k.b] && k.dir >= 0) || (inA[k.b] && !inA[k.a] && k.dir <= 0)) { line.push(i); cost += k.w; }
    });
    return { canals: line, cost: cost };
  }

  // Every distinct cheapest line: all wet and dry splits of the six junctions are priced.
  function bestLines(canals, par, limit) {
    var lines = [], seen = {}, total = 1 << (VILLAGE - 1), g, n;
    for (g = 0; g < total; g++) {
      var inA = [true];
      for (n = 1; n < VILLAGE; n++) inA.push(!!(g & (1 << (n - 1))));
      inA.push(false);
      var s = sealOf(canals, inA);
      if (s.cost !== par) continue;
      var key = s.canals.join(',');
      if (seen[key]) continue;
      seen[key] = true; lines.push(s.canals);
      if (limit && lines.length > limit) break;
    }
    lines.sort(function (p, q) {
      if (p.length !== q.length) return p.length - q.length;
      for (var m = 0; m < p.length; m++) if (p[m] !== q[m]) return p[m] - q[m];
      return 0;
    });
    return lines;
  }

  // The lines a player sees first: right at the spring, straight across between the two rows,
  // right at the village.
  function obviousLines(canals) {
    function seal(id, below) {
      var inA = [];
      for (var n = 0; n < NODES; n++) inA.push(n !== VILLAGE && rowOf(n) <= below);
      var s = sealOf(canals, inA);
      return { id: id, canals: s.canals, cost: s.cost };
    }
    return [seal('spring', -1), seal('across', 0), seal('village', ROWS - 1)];
  }

  // ---------- the flood ----------
  // dams: 0 or 1 for each canal. Water spreads one canal per time unit along every open canal
  // (a one-way canal only with its arrow). It does not run on through the village.
  // time[n] is -1 for a junction that stays dry. route is the way the water came to the village.
  function flood(spec, dams) {
    var canals = spec.canals, time = [], via = [], from = [], adj = [], i;
    for (i = 0; i < NODES; i++) { time.push(-1); via.push(-1); from.push(-1); adj.push([]); }
    canals.forEach(function (k, idx) { adj[k.a].push(idx); adj[k.b].push(idx); });
    var q = [SPRING];
    time[SPRING] = 0;
    for (var h = 0; h < q.length; h++) {
      var u = q[h];
      if (u === VILLAGE) continue;
      for (i = 0; i < adj[u].length; i++) {
        var idx = adj[u][i], k = canals[idx];
        if (dams[idx] || !passes(k, u)) continue;
        var v = k.a === u ? k.b : k.a;
        if (time[v] < 0) { time[v] = time[u] + 1; via[v] = idx; from[v] = u; q.push(v); }
      }
    }
    var reached = time[VILLAGE] >= 0, route = [];
    if (reached) for (var n = VILLAGE; via[n] >= 0; n = from[n]) route.unshift(via[n]);
    // how each canal fills: from end a and/or end b, starting when and how far along.
    // A dammed canal fills to its middle, where the sandbags sit, and "hit" is when the water meets them.
    var fills = [], end = 0;
    canals.forEach(function (k, idx) {
      var ta = time[k.a], tb = time[k.b];
      var inA = ta >= 0 && k.dir >= 0 && k.a !== VILLAGE, inB = tb >= 0 && k.dir <= 0 && k.b !== VILLAGE;
      var f = { a: null, b: null, hit: -1 };
      if (dams[idx]) {
        if (inA) f.a = { t: ta, f: 0.5 };
        if (inB) f.b = { t: tb, f: 0.5 };
        if (inA || inB) f.hit = Math.min(inA ? ta : Infinity, inB ? tb : Infinity) + 0.5;
      } else if (inA && inB) {
        var fa = Math.max(0, Math.min(1, (1 + tb - ta) / 2));
        if (fa > 0) f.a = { t: ta, f: fa };
        if (fa < 1) f.b = { t: tb, f: 1 - fa };
      } else if (inA) f.a = { t: ta, f: 1 };
      else if (inB) f.b = { t: tb, f: 1 };
      if (f.a) end = Math.max(end, f.a.t + f.a.f);
      if (f.b) end = Math.max(end, f.b.t + f.b.f);
      fills.push(f);
    });
    return { time: time, reached: reached, route: route, fills: fills, end: end, villageAt: time[VILLAGE] };
  }
  function holds(spec, dams) { return !flood(spec, dams).reached; }
  function bagsOf(spec, dams) {
    var n = 0;
    for (var i = 0; i < spec.canals.length; i++) if (dams[i]) n += spec.canals[i].w;
    return n;
  }
  function damsFrom(spec, list) { var d = zeros(spec.canals.length); list.forEach(function (i) { d[i] = 1; }); return d; }
  function listOf(dams) { var l = []; for (var i = 0; i < dams.length; i++) if (dams[i]) l.push(i); return l; }

  // ---------- the player who does no thinking ----------
  // Opens the sluice with nothing down, dams one canal on the dotted way of each leak, and tries again.
  // 'cheap-up': the cheapest canal on the way, the one nearest the spring on a tie. 'cheap-down': nearest
  // the village on a tie. 'first' and 'last': the canal at the spring end or the village end of the way.
  var HABITS = ['cheap-up', 'cheap-down', 'first', 'last'];
  function habit(spec, rule) {
    var dams = zeros(spec.canals.length), leaks = 0;
    for (var guard = 0; guard < 40; guard++) {
      var f = flood(spec, dams);
      if (!f.reached) break;
      leaks++;
      var way = f.route, choice = way[0], i;
      if (rule === 'last') choice = way[way.length - 1];
      else if (rule === 'cheap-up') { for (i = 1; i < way.length; i++) if (spec.canals[way[i]].w < spec.canals[choice].w) choice = way[i]; }
      else if (rule === 'cheap-down') { for (i = 1; i < way.length; i++) if (spec.canals[way[i]].w <= spec.canals[choice].w) choice = way[i]; }
      dams[choice] = 1;
    }
    return { dams: dams, bags: bagsOf(spec, dams), leaks: leaks };
  }

  // ---------- the map generator ----------
  function widthOf(R) { var x = R(); return x < 0.4 ? 1 : x < 0.75 ? 2 : 3; }

  function prune(list) {          // no dead-end stubs: they only add noise
    for (;;) {
      var deg = zeros(NODES);
      list.forEach(function (k) { deg[k.a]++; deg[k.b]++; });
      var keep = list.filter(function (k) {
        return !((k.a !== SPRING && deg[k.a] === 1) || (k.b !== VILLAGE && deg[k.b] === 1));
      });
      if (keep.length === list.length) return list;
      list = keep;
    }
  }
  // Every canal must be reachable from the spring without passing the village, and from the village
  // without passing the spring, so nothing on the map is idle scenery.
  function allInPlay(canals) {
    function reach(start, wall) {
      var seen = zeros(NODES), q = [start]; seen[start] = 1;
      for (var h = 0; h < q.length; h++) {
        var u = q[h];
        if (u === wall) continue;
        canals.forEach(function (k) {
          var v = k.a === u ? k.b : k.b === u ? k.a : -1;
          if (v >= 0 && !seen[v]) { seen[v] = 1; q.push(v); }
        });
      }
      return seen;
    }
    var up = reach(SPRING, VILLAGE), down = reach(VILLAGE, SPRING);
    return canals.every(function (k) { return up[k.a] && up[k.b] && down[k.a] && down[k.b]; });
  }

  function tryMap(R, ramp, arrows) {
    var list = [], r, c, i;
    function add(a, b, kind, row, col) { list.push({ a: a, b: b, w: widthOf(R), dir: 0, kind: kind, row: row, col: col }); }
    for (c = 0; c < COLS; c++) if (R() < ramp.keep + 0.1) add(SPRING, junction(0, c), 'head', -1, c);
    for (r = 0; r < ROWS; r++) for (c = 0; c < COLS; c++) {
      if (c + 1 < COLS && R() < ramp.keep) add(junction(r, c), junction(r, c + 1), 'across', r, c);
      if (r + 1 < ROWS && R() < ramp.keep) add(junction(r, c), junction(r + 1, c), 'down', r, c);
    }
    for (c = 0; c < COLS; c++) if (R() < ramp.keep + 0.1) add(junction(ROWS - 1, c), VILLAGE, 'foot', ROWS - 1, c);
    var canals = prune(list);
    if (canals.length < ramp.canals[0] || canals.length > ramp.canals[1] || canals.length > CANALS_MAX) return null;
    if (!allInPlay(canals)) return null;

    if (arrows) {                 // Saturday: one or two inner canals run one way. A canal down runs down.
      var inner = [];
      canals.forEach(function (k, idx) { if (k.kind === 'across' || k.kind === 'down') inner.push(idx); });
      inner = shuffled(R, inner);
      if (inner.length < arrows) return null;
      for (i = 0; i < arrows; i++) canals[inner[i]].dir = canals[inner[i]].kind === 'down' ? 1 : (R() < 0.5 ? 1 : -1);
    }

    var par = maxFlow(canals);
    if (par < ramp.par[0] || par > ramp.par[1]) return null;
    if (arrows) {                 // reading the arrows must save at least one bag
      var blind = canals.map(function (k) { return { a: k.a, b: k.b, w: k.w, dir: 0 }; });
      if (maxFlow(blind) < par + 1) return null;
    }

    var obvious = obviousLines(canals), cheapest = Infinity;
    obvious.forEach(function (o) { cheapest = Math.min(cheapest, o.cost); });
    var gap = cheapest - par;
    if (gap < ramp.gap[0] || gap > ramp.gap[1]) return null;

    var lines = bestLines(canals, par, LINES_MAX);
    if (lines.length < 1 || lines.length > LINES_MAX) return null;
    for (i = 0; i < lines.length; i++) if (lines[i].length < DAMS_MIN || lines[i].length > DAMS_MAX) return null;

    if (!ramp.easy) {             // plugging each leak without a thought must not come out on par
      for (i = 0; i < HABITS.length; i++) if (habit({ canals: canals }, HABITS[i]).bags <= par) return null;
    }
    return { canals: canals, par: par, lines: lines, obvious: obvious, gap: gap };
  }

  function signature(canals) {
    return canals.map(function (k) { return k.a + '-' + k.b + ':' + k.w + ':' + k.dir; }).join(' ');
  }

  // The practice map of the tutorial: three canals straight from the race to the village, costing
  // 1, 2 and 3. All three must be dammed, so par is 6. No day's map is this one.
  var PRACTICE = (function () {
    var canals = [1, 2, 3].map(function (w, c) { return { a: SPRING, b: VILLAGE, w: w, dir: 0, kind: 'straight', row: -1, col: c }; });
    var par = maxFlow(canals);
    return { day: 0, practice: true, weekday: 0, weekdayName: 'Practice', canals: canals, par: par, lines: bestLines(canals, par, LINES_MAX),
      obvious: obviousLines(canals), gap: 0, arrows: 0, signature: signature(canals), attempts: 0, fallback: false,
      decor: [{ band: 0, col: 0, kind: 'tree' }, { band: 1, col: 1, kind: 'bush' }, { band: -1, col: 1, kind: 'flowers' }] };
  })();

  var DECOR = ['tree', 'pine', 'bush', 'flowers', 'mushrooms'];
  var specCache = {};
  function daySpec(day, level) {
    day = clampDay(day); level = levelOf(level);
    var key = level + ':' + day;
    if (specCache[key]) return specCache[key];
    var weekday = (day - 1) % 7, ramp = level === 'medium' ? RAMP[weekday] : LEVEL_RAMP[level], found = null, attempts = 0, fallback = false, taken = {}, d;
    var salt = LEVEL_SALT[level];
    for (d = 1; d < day; d++) taken[daySpec(d, level).signature] = true;      // no map comes twice in the month
    taken[PRACTICE.signature] = true;
    var prev = day > 1 ? daySpec(day - 1, level) : null;
    var arrows = !ramp.oneWay ? 0 : level === 'medium' && day === FIRST_ARROW_DAY ? 1 : Math.min(ramp.oneWay, 1 + hash32(day * 13) % 2);
    function fits(m) {            // not a map already used, and (but on Hard) not the same numbers as the day before
      if (!m || taken[signature(m.canals)]) return false;
      // Hard has only two kinds of map (10 canals, par 5 or 6), so it cannot also demand a different pair every day.
      return level === 'hard' || !(prev && prev.par === m.par && prev.canals.length === m.canals.length);
    }
    while (!found && attempts < (level === 'hard' ? 150000 : 40000)) {
      found = tryMap(rng(day * 7919 + attempts * 104729 + 17 + salt), ramp, arrows); attempts++;
      if (!fits(found)) found = null;
    }
    if (!found) {                 // never reached for days 1 to 30 (tested); keeps the page alive if the table is edited
      fallback = true;
      var loose = { name: ramp.name, canals: [7, CANALS_MAX], par: [3, 6], gap: [1, 9], keep: 0.72, oneWay: 0, easy: true };
      while (!found) { found = tryMap(rng(day * 7919 + attempts * 104729 + 17 + salt), loose, 0); attempts++; if (found && taken[signature(found.canals)]) found = null; }
      arrows = 0;
    }
    var spec = { day: day, level: level, practice: false, weekday: weekday, weekdayName: ramp.name, canals: found.canals, par: found.par, lines: found.lines,
      obvious: found.obvious, gap: found.gap, arrows: arrows, signature: signature(found.canals), attempts: attempts, fallback: fallback, decor: [] };
    // scenery in the cells between canals. col -1 is the left margin and col COLS - 1 the right one,
    // used only where no canal runs beside it.
    var R = rng(day * 31337 + 5), band, c;
    function beside(col, b) {
      return spec.canals.some(function (k) {
        return k.col === col && ((b === -1 && k.kind === 'head') || (b === ROWS - 1 && k.kind === 'foot') || (k.kind === 'down' && k.row === b));
      });
    }
    for (band = -1; band < ROWS; band++) for (c = -1; c < COLS; c++) {
      var x = R(), kind = x < 0.2 ? 'tree' : x < 0.34 ? 'pine' : x < 0.48 ? 'bush' : x < 0.58 ? 'flowers' : x < 0.64 ? 'mushrooms' : null;
      if (!kind) continue;
      if (c === -1 && beside(0, band)) continue;
      if (c === COLS - 1 && beside(COLS - 1, band)) continue;
      spec.decor.push({ band: band, col: c, kind: kind });
    }
    specCache[key] = spec;
    return spec;
  }

  // ---------- where things stand ----------
  // Positions in map pixels for a frame width: (0, 0) is the top left corner of the map, which is as
  // wide as the frame. The compact map is the one on the shared screen, where nothing is tapped.
  var VIEW = {
    full: { h: 296, race: 52, rows: [112, 172], quay: 232 },
    compact: { h: 272, race: 40, rows: [96, 152], quay: 208 },
    margin: { 320: 56, 390: 66 }, pitch: { 320: 104, 390: 128 }, tap: { 320: 48, 390: 56 },
    houses: { 320: [20, 108, 212, 300], 390: [24, 130, 258, 366] }
  };
  var WIDTHS = [390, 320];
  function layout(spec, w, compact) {
    // Every position is an even number, so each thing sits on the 2 px grid of the art.
    var key = w >= 390 ? 390 : 320, v = compact ? VIEW.compact : VIEW.full, m = VIEW.margin[key], gx = VIEW.pitch[key];
    var cols = [], c;
    for (c = 0; c < COLS; c++) cols.push(m + c * gx);
    var mid = cols[(COLS - 1) / 2], tops = [mid];
    var bandY = [(v.race + v.rows[0]) / 2];
    for (c = 0; c + 1 < ROWS; c++) bandY.push((v.rows[c] + v.rows[c + 1]) / 2);
    bandY.push((v.rows[ROWS - 1] + v.quay) / 2);
    var canals = spec.canals.map(function (k) {
      var x0 = cols[k.col], x1 = x0, y0, y1;
      if (k.kind === 'head') { y0 = v.race; y1 = v.rows[0]; }
      else if (k.kind === 'foot') { y0 = v.rows[ROWS - 1]; y1 = v.quay; }
      else if (k.kind === 'straight') { y0 = v.race; y1 = v.quay; }
      else if (k.kind === 'down') { y0 = v.rows[k.row]; y1 = v.rows[k.row + 1]; }
      else { x1 = cols[k.col + 1]; y0 = y1 = v.rows[k.row]; }
      if (k.kind === 'head' || k.kind === 'straight') tops.push(x0);
      return { x0: x0, y0: y0, x1: x1, y1: y1, mx: (x0 + x1) / 2, my: (y0 + y1) / 2, upright: x0 === x1 };
    });
    var decor = spec.decor.map(function (d) {
      var x = d.col < 0 ? 18 : d.col >= COLS - 1 ? w - 18 : (cols[d.col] + cols[d.col + 1]) / 2;
      return { kind: d.kind, x: x, y: bandY[d.band + 1] };
    });
    return { w: w, h: v.h, cols: cols, rows: v.rows.slice(), quay: v.quay, canals: canals, decor: decor, tap: VIEW.tap[key],
      houses: VIEW.houses[key].slice(), pond: { x: mid, y: 2 },
      race: { x0: Math.min.apply(null, tops), x1: Math.max.apply(null, tops), y: v.race } };
  }
  // The room between dam points: every tap square must sit on the map, above the houses, and clear of
  // every other. "min" is the least distance between two dam points along their nearer axis.
  function tapSpacing(spec, w) {
    var lay = layout(spec, w), t = lay.tap, half = t / 2, min = Infinity, inside = true, i, j;
    for (i = 0; i < lay.canals.length; i++) {
      var p = lay.canals[i];
      if (p.mx - half < 0 || p.mx + half > w || p.my - half < 0 || p.my + half > lay.quay) inside = false;
      for (j = i + 1; j < lay.canals.length; j++) {
        var q = lay.canals[j], d = Math.max(Math.abs(p.mx - q.mx), Math.abs(p.my - q.my));
        if (d < min) min = d;
      }
    }
    return { min: min, inside: inside, tap: t, ok: inside && min >= t };
  }

  // ---------- the game ----------
  function specOf(state) { return state && state.practice ? PRACTICE : daySpec(state ? state.day : 1, state && state.level); }
  function newGame(spec) {
    return { day: spec.day, level: spec.level || 'medium', practice: !!spec.practice, phase: 'plan', dams: zeros(spec.canals.length), bags: 0, leaks: 0, opens: 0,
      firstDams: null, last: null, result: null };
  }
  function createGame(day, level) { return newGame(daySpec(day, level)); }
  function practiceGame() { return newGame(PRACTICE); }
  function clone(s) {
    return { day: s.day, level: s.level, practice: s.practice, phase: s.phase, dams: s.dams.slice(), bags: s.bags, leaks: s.leaks, opens: s.opens,
      firstDams: s.firstDams ? s.firstDams.slice() : null,
      last: s.last ? { held: s.last.held, route: s.last.route.slice(), dams: s.last.dams.slice() } : null,
      result: s.result ? { bags: s.result.bags, leaks: s.result.leaks, par: s.result.par, over: s.result.over, line: s.result.line } : null };
  }
  function lineIndex(spec, dams) {
    var key = listOf(dams).join(',');
    for (var i = 0; i < spec.lines.length; i++) if (spec.lines[i].join(',') === key) return i;
    return -1;
  }
  // The mark every game sends with its score: 3 on par, 2 for one or two bags over, 1 for more.
  function mark(over) { return over <= 0 ? 3 : over <= 2 ? 2 : 1; }

  // Actions: {type:'toggle', canal:i}, {type:'sluice'}, {type:'community'}, {type:'next'}.
  // Anything that is not allowed right now returns the same state object, untouched.
  // A leak costs nothing and leaves the dams as they are. The first test that holds ends the day.
  function act(state, action) {
    if (!state || !action || typeof action.type !== 'string') return state;
    var spec = specOf(state), s;
    switch (action.type) {
      case 'toggle':
        if (state.phase !== 'plan') return state;
        var i = action.canal;
        if (typeof i !== 'number' || i !== Math.floor(i) || i < 0 || i >= spec.canals.length) return state;
        s = clone(state);
        s.dams[i] = s.dams[i] ? 0 : 1;
        s.bags = bagsOf(spec, s.dams);
        return s;
      case 'sluice':
        if (state.phase !== 'plan') return state;
        s = clone(state);
        var f = flood(spec, s.dams);
        s.opens++;
        if (!s.firstDams) s.firstDams = s.dams.slice();
        s.last = { held: !f.reached, route: f.route.slice(), dams: s.dams.slice() };
        if (f.reached) s.leaks++;
        else {
          s.phase = 'done';
          s.result = { bags: s.bags, leaks: s.leaks, par: spec.par, over: s.bags - spec.par, line: lineIndex(spec, s.dams) };
        }
        return s;
      case 'community':
        if (state.phase !== 'done' || state.practice) return state;
        s = clone(state); s.phase = 'community'; return s;
      case 'next':
        if (state.phase !== 'community') return state;
        return createGame(state.day % DAYS + 1, state.level);
      default:
        return state;
    }
  }

  // ---------- the sample players ----------
  // No server here: 48 seeded players dam each map so the shared pictures have something to show.
  var CROWD_SIZE = 48, BUCKETS = 5;
  var NAME_A = ['Damp', 'Dry', 'Muddy', 'Steady', 'Early', 'Late', 'Bold', 'Canny', 'Soggy', 'Brisk', 'Patient', 'Thrifty'];
  var NAME_B = ['Miller', 'Baker', 'Ferryman', 'Thatcher', 'Cooper', 'Weaver', 'Farrier', 'Angler', 'Carter', 'Potter', 'Tanner', 'Shepherd'];
  var HARD = [0.1, 0.2, 0.3, 0.38, 0.46, 0.5, 0.56];

  function standIn(spec, R, skill, order) {
    var n = spec.canals.length, dams = zeros(n), target = null, kind = 'plugger', forgot = -1, i;
    var hard = HARD[spec.weekday];
    if (skill > 0.6 + hard * 0.5) {                    // has spotted a cheapest line
      kind = 'sharp';
      var x = R(), li = x < 0.7 ? 0 : x < 0.94 ? 1 : 2;
      target = spec.lines[order[Math.min(li, order.length - 1)]];
    } else if (skill > 0.3) {                          // dams one of the plain lines
      kind = 'liner';
      var obv = spec.obvious.slice().sort(function (p, q) { return p.cost - q.cost; });
      target = (R() < 0.5 ? obv[0] : pick(R, obv)).canals;
    }
    if (target) {
      target.forEach(function (c) { dams[c] = 1; });
      if (R() < 0.5 - skill * 0.3) { forgot = pick(R, target); dams[forgot] = 0; }
      if (R() < 0.2 - skill * 0.15) { var spare = Math.floor(R() * n); dams[spare] = 1; }
    } else if (R() < 0.5) {
      var thin = [];
      for (i = 0; i < n; i++) if (spec.canals[i].w === 1) thin.push(i);
      if (thin.length) dams[pick(R, thin)] = 1;
    }
    var leaks = 0, plugged = [];
    for (var guard = 0; guard < 40; guard++) {
      var f = flood(spec, dams);
      if (!f.reached) break;
      leaks++;
      var choice = -1;
      if (forgot >= 0 && f.route.indexOf(forgot) >= 0 && R() < 0.75) choice = forgot;
      if (choice < 0 && kind === 'plugger' && R() < skill) {
        var hint = spec.lines[order[0]];
        for (i = 0; i < f.route.length && choice < 0; i++) if (hint.indexOf(f.route[i]) >= 0) choice = f.route[i];
      }
      if (choice < 0) {
        var least = 9, cands = [];
        f.route.forEach(function (c) { least = Math.min(least, spec.canals[c].w); });
        f.route.forEach(function (c) { if (spec.canals[c].w === least) cands.push(c); });
        choice = pick(R, cands);
      }
      dams[choice] = 1;
      plugged.push(choice);
    }
    return { dams: listOf(dams), bags: bagsOf(spec, dams), leaks: leaks, plugged: plugged, line: lineIndex(spec, dams) };
  }

  var crowdCache = {};
  function crowd(day) {
    day = clampDay(day);
    if (crowdCache[day]) return crowdCache[day];
    var spec = daySpec(day), R = rng(day * 2654435 + 99), n = spec.canals.length, players = [], used = {}, i;
    var order = shuffled(R, spec.lines.map(function (l, idx) { return idx; }));
    for (i = 0; i < CROWD_SIZE; i++) {
      var name;
      do { name = pick(R, NAME_A) + ' ' + pick(R, NAME_B); } while (used[name]);
      used[name] = true;
      var p = standIn(spec, R, R(), order);
      p.name = name; p.order = i;
      players.push(p);
    }
    // heat: how many dammed each canal in the end. open: how many left it open in their first test and
    // had to plug it after the leak. spread: how many finished on par, one over, two, three, four or more.
    var heat = zeros(n), open = zeros(n), spread = zeros(BUCKETS), parCount = 0, leaked = 0;
    players.forEach(function (q) {
      q.dams.forEach(function (c) { heat[c]++; });
      if (q.plugged.length) { open[q.plugged[0]]++; leaked++; }
      spread[Math.min(BUCKETS - 1, q.bags - spec.par)]++;
      if (q.bags === spec.par) parCount++;
    });
    var worst = 0;
    for (i = 1; i < n; i++) if (open[i] > open[worst]) worst = i;
    var ranked = players.slice().sort(function (a, b) { return (a.bags - b.bags) || (a.leaks - b.leaks) || (a.order - b.order); });
    var out = { day: day, size: CROWD_SIZE, players: ranked, heat: heat, open: open, spread: spread, parCount: parCount, leaked: leaked,
      leakiest: { canal: worst, count: open[worst] } };
    crowdCache[day] = out;
    return out;
  }

  // ---------- what the result says ----------
  var HEADLINES = ['Bone dry!', 'Watertight!', 'One bag heavy', 'Two bags heavy', 'A wall of sacks'];
  function headline(over, leaks) {
    if (over <= 0) return leaks === 0 ? HEADLINES[0] : HEADLINES[1];
    return over === 1 ? HEADLINES[2] : over === 2 ? HEADLINES[3] : HEADLINES[4];
  }
  function overText(over) { return over <= 0 ? 'On par' : over + ' over par'; }
  // The copied line ends with the leaks before the dry test, so a day worked out reads differently from one found by trying.
  function leakText(leaks) { return leaks === 0 ? 'no leaks' : leaks === 1 ? '1 leak' : leaks + ' leaks'; }

  // Everything the result says. Null until a test has held.
  function summary(state) {
    if (!state || !state.result) return null;
    var r = state.result, text = overText(r.over);
    return { bags: r.bags, par: r.par, over: r.over, leaks: r.leaks, mark: mark(r.over), headline: headline(r.over, r.leaks), overText: text,
      shareLine: 'Stopgap #' + state.day + ' ' + LEVEL_NAMES[levelOf(state.level)] + ': ' + r.bags + ' bags, par ' + r.par + ', ' + text.toLowerCase() + ', ' + leakText(r.leaks) };
  }

  // The shared pictures: the sample players' figures with the player's own folded in.
  function community(state) {
    if (!state || !state.result || state.practice) return null;
    var c = crowd(state.day), r = state.result, worst = c.leakiest.canal;
    return { size: c.size, spread: c.spread.slice(), youBucket: Math.min(BUCKETS - 1, Math.max(0, r.over)), parCount: c.parCount,
      leakiest: { canal: worst, count: c.leakiest.count, youToo: !!state.firstDams && !state.firstDams[worst] } };
  }

  // ---------- scripted games ----------
  // A cheapest line, straight in: par with no leak.
  function solution(day, level) {
    var spec = daySpec(day, level);
    return spec.lines[0].map(function (c) { return { type: 'toggle', canal: c }; }).concat([{ type: 'sluice' }]);
  }
  // A believable first game: the cheapest plain line with one dam forgotten, a leak, then the fix.
  function script(day, level) {
    var spec = daySpec(day, level), obv = spec.obvious.slice().sort(function (p, q) { return p.cost - q.cost; })[0];
    var dams = damsFrom(spec, obv.canals), i;
    for (i = 0; i < dams.length; i++) {              // drop any dam the line does not need
      if (!dams[i]) continue;
      dams[i] = 0;
      if (!holds(spec, dams)) dams[i] = 1;
    }
    var list = listOf(dams), last = list[list.length - 1], steps = [];
    list.slice(0, -1).forEach(function (c) { steps.push({ type: 'toggle', canal: c }); });
    steps.push({ type: 'sluice' }, { type: 'toggle', canal: last }, { type: 'sluice' });
    return steps;
  }

  var api = {
    LEVELS: LEVELS, LEVEL_NAMES: LEVEL_NAMES, LEVEL_RAMP: LEVEL_RAMP, levelOf: levelOf,
    COLS: COLS, ROWS: ROWS, SPRING: SPRING, VILLAGE: VILLAGE, NODES: NODES, DAYS: DAYS, RAMP: RAMP, VIEW: VIEW, WIDTHS: WIDTHS,
    CANALS_MAX: CANALS_MAX, LINES_MAX: LINES_MAX, DAMS_MIN: DAMS_MIN, DAMS_MAX: DAMS_MAX, FIRST_ARROW_DAY: FIRST_ARROW_DAY,
    CROWD_SIZE: CROWD_SIZE, BUCKETS: BUCKETS, HEADLINES: HEADLINES, HABITS: HABITS, PRACTICE: PRACTICE,
    rng: rng, junction: junction, rowOf: rowOf, colOf: colOf, clampDay: clampDay, passes: passes,
    maxFlow: maxFlow, bestLines: bestLines, obviousLines: obviousLines, flood: flood, holds: holds, bagsOf: bagsOf,
    damsFrom: damsFrom, listOf: listOf, habit: habit, signature: signature, daySpec: daySpec, specOf: specOf,
    layout: layout, tapSpacing: tapSpacing, createGame: createGame, practiceGame: practiceGame, act: act, mark: mark,
    headline: headline, overText: overText, summary: summary, crowd: crowd, community: community, solution: solution, script: script
  };
  root.Stopgap = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : this);
