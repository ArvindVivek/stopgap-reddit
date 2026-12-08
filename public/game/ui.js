/* Stopgap: the page. The rules are in logic.js, the pictures in art.js, and Core carries the behavior. */
(function () {
  'use strict';
  var L = window.Stopgap, Art = window.Art, SLUG = 'stopgap';
  var $ = function (id) { return document.getElementById(id); };
  var frame = Core.mount($('frame'));
  var W = frame.getAttribute('data-w') === '320' || frame.clientWidth < 360 ? 320 : 390;
  var PLACE = ['place1', 'place2', 'place3'], GAP = 240, HOUSES = 4, PARTY = 2800;
  // One verb for one move everywhere: tap a canal, open the sluice.
  var LABELS = { first: 'Tap a canal', open: 'Open sluice', add: 'Add a dam', flow: 'Sluice open', dry: 'Village dry', see: 'See everyone', next: 'Next day' };
  var HINTS = { leak: 'Leak! Follow the dots.', arrows: 'Arrows run one way.', lift: 'Tap again to lift', over: 'Over par: lift a dam', first: 'Tap a canal first', change: 'Change a dam first' };
  var SPREAD = ['Par', '+1', '+2', '+3', '4+'];

  // busy: 'flood' while the water runs, 'win' while the flags go up. leak: the way the water came, kept until a dam changes.
  // deaf: the rest of the turn in which the result arrived, so the tap that skipped the flags does nothing else.
  var state = { day: Core.day(L.DAYS), game: null, view: 'play', practice: false, inTut: false, tutor: null, tutStep: 0, tutLeak: false, tutDone: false,
    last: null, saved: null, lay: null, flow: null, p: 0, hits: {}, leak: null, village: false, flags: 0, busy: false, deaf: false, moved: false,
    lifted: !!Core.store.get(SLUG + ':lifted', false), said: '', tick: 0, most: -1, timers: {} };

  Core.audit.defaults = { minText: 22 };      // this face has small lower-case letters: nothing is set under 22 px
  Core.sound.load(window.SOUNDS);
  Art.install(frame);

  function spec() { return L.specOf(state.game); }
  function canalEl(i) { return $('canals').children[i]; }
  // The face draws its 5 as an S. Wherever a number is shown, each 5 is a drawn one of my own (art.js), on the face's grid.
  function put(el, text, bold) {
    var parts = String(text).split('5'), i, five;
    el.textContent = parts[0];
    for (i = 1; i < parts.length; i++) {
      five = document.createElement('i');
      five.className = bold ? 'five b' : 'five'; five.setAttribute('role', 'img'); five.setAttribute('aria-label', '5');
      el.appendChild(five);
      if (parts[i]) el.appendChild(document.createTextNode(parts[i]));
    }
  }
  // What a thing says, the drawn 5s read as 5.
  function shown(el) {
    var copy = el.cloneNode(true), fives = copy.querySelectorAll('.five'), i;
    for (i = 0; i < fives.length; i++) fives[i].parentNode.replaceChild(document.createTextNode('5'), fives[i]);
    return copy.textContent;
  }
  function stop(name) { var f = state.timers[name]; state.timers[name] = null; if (f) f(); }
  // Ends whatever is still moving or still to sound.
  function calm() {
    Object.keys(state.timers).forEach(stop);
    Core.sound.stop('right'); Core.sound.stop('win'); Core.fx.clear();
    state.busy = false; state.said = ''; state.flow = null; state.village = false;
  }

  // ---- drawing ----
  // The canals of the map in view: a tap target on each, centered where its dam goes, with the cost on a plate.
  function buildCanals() {
    var s = spec(), lay = state.lay = L.layout(s, W, state.view === 'shared'), box = $('canals');
    box.innerHTML = '';
    lay.canals.forEach(function (c, i) {
      var k = s.canals[i], b = document.createElement('button'), tag = document.createElement('span');
      b.type = 'button'; b.className = 'canal';
      b.setAttribute('data-i', String(i)); b.setAttribute('data-w', String(k.w));
      b.setAttribute('aria-label', 'Canal, ' + k.w + (k.w === 1 ? ' bag' : ' bags'));
      if (k.dir) b.setAttribute('data-way', c.upright ? 'd' : k.dir > 0 ? 'r' : 'l');
      b.style.left = (c.mx - lay.tap / 2) + 'px'; b.style.top = (c.my - lay.tap / 2) + 'px';
      tag.className = 'tag'; tag.textContent = String(k.w);
      b.appendChild(tag); box.appendChild(b);
    });
    Art.map($('map'), lay, s);
  }
  function drawWet() {
    if (!state.lay) return;
    Art.wet($('wet'), state.lay, spec(), { flow: state.flow, p: state.p, village: state.village, leak: state.leak, flags: state.flags,
      most: state.most, tick: state.tick });
  }
  // What the main button says and whether it is live. A flat button says what to do first, and "why" is its answer to a tap.
  function mainNow() {
    var g = state.game;
    if (state.view === 'result') return { label: LABELS.see, live: true };
    if (state.view === 'shared') return { label: LABELS.next, live: true };
    if (state.busy === 'flood') return { label: LABELS.flow, live: false, why: '' };
    if (g.phase !== 'plan') return { label: LABELS.dry, live: false, why: '' };
    if (!g.bags) return { label: LABELS.first, live: false, why: HINTS.first };
    if (state.inTut && state.tutStep < 2) return { label: LABELS.open, live: false, why: '' };   // not taught yet
    if (state.leak) return { label: LABELS.add, live: false, why: HINTS.change };
    return { label: LABELS.open, live: true };
  }
  // The strip under the map: the reason for a refused tap, or the one hint that matters now.
  function hintNow() {
    var g = state.game;
    if (state.view !== 'play' || g.phase !== 'plan' || state.busy) return '';
    if (state.said) return state.said;
    if (state.leak) return HINTS.leak;
    if (state.inTut) return '';
    if (!state.moved && spec().arrows) return HINTS.arrows;
    if (g.bags > spec().par) return HINTS.over;          // a dry test ends the day, so this is said before it
    if (g.bags && !state.lifted) return HINTS.lift;
    return '';
  }
  // In the last step of the tutorial the ring starts on the sluice with no hand. After a leak the hand comes out
  // and points at the open canal, then back at the sluice.
  function aim() {
    var s = state.last;
    if (!s) return;
    s.hand = state.tutLeak ? undefined : false;
    s.handAt = state.tutLeak && !state.game.dams[2] ? [0.82, 0.82] : [0.9, 0.5];
  }
  // Everything on screen, from the state.
  function paint() {
    var g = state.game, s = spec(), v = state.view, m = mainNow(), main = $('main'), text = hintNow(), strip = $('strip'), i, b, plate;
    frame.classList.toggle('v-result', v === 'result'); frame.classList.toggle('v-shared', v === 'shared');
    frame.classList.toggle('over', g.phase !== 'plan');
    put($('day'), '#' + state.day);
    $('goal').hidden = $('strip').hidden = v !== 'play';
    $('board').hidden = v === 'result';
    $('card').hidden = $('chart').hidden = $('copy').hidden = v !== 'result';
    $('said').hidden = $('thread').hidden = v !== 'shared';
    put($('par'), 'Par ' + s.par); put($('count'), 'Bags ' + g.bags);
    for (i = 0; (b = canalEl(i)); i++) { b.classList.toggle('dam', !!g.dams[i]); b.setAttribute('aria-pressed', g.dams[i] ? 'true' : 'false'); }
    main.textContent = m.label; main.classList.toggle('dull', !m.live);
    if (strip.textContent !== text) {
      strip.textContent = '';
      if (text) { plate = document.createElement('span'); plate.textContent = text; strip.appendChild(plate); }
    }
    if (state.busy === 'flood') state.flags = 0;          // the rules have settled the test, the water has not shown it yet
    else if (state.busy !== 'win') state.flags = g.phase === 'plan' ? 0 : HOUSES;
    aim();
    if (v !== 'result') drawWet();
  }
  // A refused tap is answered in words on the strip for two seconds, and the button itself shakes. No sound.
  function say(text) {
    stop('said');
    state.said = text; paint();
    state.timers.said = Core.after(2000, function () { state.timers.said = null; state.said = ''; paint(); });
  }
  function show(view) {
    state.view = view; state.most = -1;
    if (view === 'result') drawResult();
    else {
      if (view === 'shared') { state.flow = L.flood(spec(), state.game.dams); state.p = state.flow.end; state.leak = null; }   // the water, held
      buildCanals();
    }
    paint();
    if (view === 'shared') markMost();
  }
  function startDay(day) {
    calm();
    state.day = day; state.game = L.createGame(day); state.practice = false; state.leak = null; state.moved = false; state.flags = 0;
    Art.land($('land'), W, day);
    show('play');
    Core.reportDay(day);
    idle();
  }
  // Until the first move the cost plates hop in turn, one every two seconds. Never when still.
  function idle() {
    stop('idle');
    state.timers.idle = Core.every(2000, function (n) {
      var all = $('canals').children;
      if (state.moved || state.inTut || state.view !== 'play') { stop('idle'); return; }
      if (all.length) Core.fx.pop(all[n % all.length].firstChild, { scale: 1.2, ms: 260, steps: 2 });
    });
  }

  // ---- moves ----
  function tapCanal(b) {
    if (state.busy === 'flood') endFlood(true);          // a tap while the water runs is answered at once
    var i = +b.getAttribute('data-i'), next = L.act(state.game, { type: 'toggle', canal: i });
    if (state.busy || next === state.game) return;
    var on = !!next.dams[i];
    stop('drain'); stop('said');
    state.game = next; state.leak = null; state.flow = null; state.village = false; state.said = ''; state.moved = true;
    if (!on && !state.practice && !state.lifted) { state.lifted = true; Core.store.set(SLUG + ':lifted', true); }
    if (on) Core.sound.play(PLACE, { vol: 0.35 }); else Core.sound.play('undo', { vol: 0.35, vary: 0.05 });
    paint();
    Core.fx.pop(b.firstChild, { steps: 3 });
  }
  function tapMain(b) {
    var m = mainNow();
    if (state.view === 'result') { Core.sound.play('button', { vol: 0.35, vary: 0.05 }); toShared(); return; }
    if (state.view === 'shared') { Core.sound.play('button', { vol: 0.35, vary: 0.05 }); startDay(L.act(state.game, { type: 'next' }).day); return; }
    if (state.busy === 'flood') { endFlood(false); return; }      // a tap hurries the water
    if (m.live) { openSluice(); return; }
    if (m.why) { say(m.why); Core.fx.shake(b, 4, 300, { steps: 4 }); }
  }
  function toShared() {
    var next = L.act(state.game, { type: 'community' });
    if (next === state.game && state.game.phase !== 'community') return;
    state.game = next;
    show('shared');
  }
  // The test: the rules settle it at once, and the water then shows what they found, a quarter of a canal at a time.
  function openSluice() {
    var next = L.act(state.game, { type: 'sluice' });
    if (next === state.game) return;
    stop('drain'); stop('said'); stop('idle');
    state.game = next; state.moved = true; state.said = ''; state.leak = null; state.village = false;
    state.flow = L.flood(spec(), next.dams); state.p = 0; state.hits = {};
    state.busy = 'flood';
    Core.sound.play('reveal', { vol: 0.45 });
    paint();
    if (Core.still) { endFlood(false); return; }
    state.timers.flow = Core.every(55, function () {
      state.p += 0.25; held(false); drawWet();
      if (state.p >= reach()) endFlood(false);
    });
  }
  // How far the water runs before the test is settled: to the village if it gets there, to its last dam if not.
  function reach() { return state.flow.reached ? state.flow.villageAt : state.flow.end; }
  // Each dam the water has met by now answers once: a splash of blue squares and a word on the bags.
  function held(quiet) {
    var top = $('board').offsetTop;
    state.flow.fills.forEach(function (f, i) {
      if (f.hit < 0 || f.hit > state.p || state.hits[i]) return;
      state.hits[i] = true;
      if (quiet) return;
      var c = state.lay.canals[i];
      Core.sound.play('hold', { vol: 0.5, vary: 0.05 });
      Core.fx.burst(canalEl(i), { count: 8, colors: [Art.C.water, Art.C.foam, Art.C.white], shape: 'square', size: [4, 6], step: 2,
        speed: [80, 180], life: [300, 500], gravity: 500, spin: 0 });
      Core.fx.float({ x: c.mx - 20, y: top + c.my + 6, w: 40, h: 4 }, 'Held', 'held', { steps: 3, rise: 12, ms: 600 });
    });
  }
  function endFlood(quiet) {
    if (state.busy !== 'flood') return;
    stop('flow');
    state.p = reach(); held(quiet);
    state.busy = false;
    if (state.game.last.held) { win(); return; }
    // A leak: the way the water came is marked with dots and a drop, and stays marked until a dam changes.
    state.leak = state.game.last.route.slice();
    if (state.inTut) state.tutLeak = true;
    if (quiet || Core.still) { state.flow = null; if (!quiet) Core.sound.play('wrong', { vol: 0.5 }); paint(); return; }
    state.village = true;
    Core.sound.play('wrong', { vol: 0.5 });
    paint();
    state.leak.forEach(function (i) { if (!state.game.dams[i]) Core.fx.shake(canalEl(i).firstChild, 4, 400, { steps: 4 }); });
    state.timers.drain = Core.after(900, function () { state.timers.drain = null; state.flow = null; state.village = false; drawWet(); });
  }
  function flagUp(n) {
    var top = $('board').offsetTop;
    Core.fx.burst({ x: state.lay.houses[n] - 8, y: top + state.lay.quay - 14, w: 16, h: 12 }, { count: 6, colors: [Art.C.red, Art.C.white, Art.C.sack],
      shape: 'square', size: [4, 6], step: 2, speed: [60, 140], life: [300, 500], spin: 0 });
  }
  // The village stayed dry: the day is reported first, then a flag goes up on each house in turn, then the result.
  function win() {
    var sum = L.summary(state.game), t0 = Date.now(), fired = false, i, h;
    state.busy = 'win'; state.flags = Core.still ? HOUSES : 1;
    if (!state.practice) Core.report('done', { score: sum.bags, mark: sum.mark, share: sum.shareLine });
    Core.sound.stop('right');
    for (i = 0; i < HOUSES; i++) Core.sound.climb('right', i, { vol: 0.7, delay: i * GAP });
    paint();
    if (!Core.still) {
      flagUp(0);
      state.timers.flags = Core.every(GAP, function () {
        if (state.flags >= HOUSES) { stop('flags'); return; }
        flagUp(state.flags); state.flags++; drawWet();
      });
    }
    if (state.practice) {          // the practice map: the flags, and the tutorial moves on inside a second
      state.timers.party = Core.soon((HOUSES - 1) * GAP, function () { state.timers.party = null; stop('flags'); state.busy = false; state.tutDone = true; paint(); });
      return;
    }
    Core.sound.stop('win');
    Core.sound.play('win', { vol: 0.9, delay: HOUSES * GAP - 60 });
    state.timers.party = Core.after(HOUSES * GAP - 60, function () {
      state.timers.party = null;
      Core.fx.confetti({ count: 70, colors: [Art.C.water, Art.C.foam, Art.C.sack, Art.C.red, Art.C.white], shapes: ['square'], size: [6, 10], step: 2, spin: 0 });
    });
    // On a demo address the hold calls back at once, before it has handed over its handle.
    h = Core.fx.hold(PARTY, function () { fired = true; toResult(Date.now() - t0 < PARTY - 100); });
    if (!fired) state.timers.hold = h;
  }
  function toResult(early) {
    state.timers.hold = null; stop('flags'); stop('party');
    state.busy = false;
    if (early && !Core.opts.demo) { Core.sound.stop('right'); Core.sound.stop('win'); Core.fx.clear(); }   // skipped: nothing rings over the result
    state.deaf = true;
    window.setTimeout(function () { state.deaf = false; }, 0);
    show('result');
  }

  // ---- the result and the shared screen ----
  // The result: the headline, the bags once and large with par beside them, the village with its flags,
  // and a pile of sandbags for each score the sample players reached, with "You" over the player's own.
  function drawResult() {
    var sum = L.summary(state.game), c = L.community(state.game), cols = $('cols');
    // The player stands on a pile too: their own result is counted in with the sample players who used as many bags.
    var mine = c.spread.map(function (n, i) { return n + (i === c.youBucket ? 1 : 0); }), most = Math.max.apply(null, mine);
    $('headline').textContent = sum.headline;
    $('card').classList.toggle('best', sum.mark === 3);
    put($('bagsN'), '0', true);
    put($('parPlate'), 'par ' + sum.par, true);
    put($('over'), sum.overText); $('over').classList.toggle('par', sum.over <= 0);
    $('copy').textContent = 'Copy';
    put($('cap'), c.size + ' sample players and you');
    Art.town($('town'), W, L.layout(spec(), W), HOUSES);
    cols.innerHTML = '';
    mine.forEach(function (n, i) {
      var pile = document.createElement('div'), sacks = n ? Math.max(1, Math.round(n / most * 6)) : 0;
      pile.className = 'pile' + (i === 0 ? ' par' : '');
      pile.innerHTML = (i === c.youBucket ? '<span class="you">You</span>' : '') + '<span class="n"></span>' +
        '<span class="stack" style="height:' + sacks * 12 + 'px"></span><span class="lab">' + SPREAD[i] + '</span>';
      put(pile.querySelector('.n'), n);
      cols.appendChild(pile);
    });
    stop('count');
    state.timers.count = Core.fx.tween({ from: 0, to: sum.bags, ms: 600, tick: function (v) { put($('bagsN'), Math.round(v), true); } });
    Core.fx.pop(cols.querySelector('.you'), { steps: 3 });
  }
  // The shared screen: the canal most sample players first left open keeps its plate, or the player's own dam,
  // and wears a white ring. The sentence over the map carries the count, so nothing is laid on top of the canal.
  function markMost() {
    var c = L.community(state.game), b = canalEl(c.leakiest.canal);
    state.most = c.leakiest.canal;
    put($('said'), c.leakiest.count + ' of ' + c.size + ' sample players first left this canal open.');
    b.classList.add('most');
    drawWet();
    Core.fx.pop(b.firstChild, { steps: 3 });
  }

  // ---- the tutorial: a practice map of three canals. Watch one dam go down, lay one, then keep the village dry ----
  function openTutorial() {
    if (state.inTut) return;
    calm();
    // Help can be asked for at any time, so the day is kept and given back.
    state.saved = state.game ? { game: state.game, view: state.view, leak: state.leak, moved: state.moved } : null;
    state.inTut = true; state.practice = true; state.tutStep = 0; state.tutLeak = false; state.tutDone = false;
    state.game = L.practiceGame(); state.leak = null;
    state.last = { at: function () { return state.tutLeak && !state.game.dams[2] ? canalEl(2) : $('main'); },
      say: 'Open the sluice and keep the village dry.', hand: false, done: function () { return state.tutDone; } };
    show('play');
    state.tutor = Core.tutorial({
      steps: [
        { at: function () { return canalEl(0); }, say: 'Tap a canal to dam it with sandbags.', wait: 'watch', lead: 1000, ms: 2000, handAt: [0.82, 0.82],
          play: function () { if (!state.game.dams[0]) canalEl(0).click(); } },
        { at: function () { return canalEl(1); }, say: 'The number is how many bags it costs.', handAt: [0.82, 0.82] },
        state.last
      ],
      doneSay: 'Keep today\'s village dry.', go: 'Play today', hand: Art.hand, tip: [16, 2], allow: '#sound',
      onStep: function (i, s) {
        state.tutStep = i;
        frame.classList.toggle('tut-end', !s);
        if (i === 1) Core.sound.play(PLACE, { vol: 0.35 });     // the step that moves on by itself; the others follow the player's own tap
        paint();
      },
      onDone: function () {
        var saved = state.saved;
        calm();
        state.tutor = null; state.inTut = false; state.practice = false; state.last = null; state.saved = null;
        frame.classList.remove('tut-end');
        Core.tutorialSeen(SLUG);
        if (!saved) { startDay(state.day); return; }
        state.game = saved.game; state.leak = saved.leak; state.moved = saved.moved;
        show(saved.view);
        idle();
      }
    });
  }

  // ---- taps: one listener ----
  function soundKey(off) { $('sound').classList.toggle('off', !!off); $('sound').setAttribute('aria-label', off ? 'Sound is off' : 'Sound is on'); }
  frame.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b || state.deaf) return;
    if (b.classList.contains('canal')) { tapCanal(b); return; }
    if (b.id === 'main') { tapMain(b); return; }
    if (b.id === 'sound') { soundKey(Core.sound.toggle()); Core.sound.play('button', { vol: 0.35, vary: 0.05 }); return; }
    if (b.id === 'copy') {
      Core.sound.play('button', { vol: 0.35, vary: 0.05 });
      Core.copy(L.summary(state.game).shareLine).then(function (ok) { b.textContent = ok ? 'Copied' : 'Failed'; });
      return;
    }
    if (b.id === 'help') {
      if (state.inTut) return;
      if (state.busy === 'flood') endFlood(true);
      if (state.busy) return;                       // the flags are going up: the result comes first
      Core.sound.play('button', { vol: 0.35, vary: 0.05 });
      openTutorial();
    }
  });

  // ---- how the page opens: once the faces, the sounds and the tiles are in ----
  // The scripted game of logic.js: one dam forgotten, a leak, the fix. It is played by taps, as a player would.
  function playScript(all) {
    var list = L.script(state.day), i;
    for (i = 0; i < list.length; i++) {
      if (list[i].type === 'toggle') canalEl(list[i].canal).click(); else $('main').click();
      if (!all && list[i].type === 'sluice') return;
    }
  }
  function open() {
    var demo = Core.opts.demo;
    Art.land($('land'), W, state.day);
    soundKey(Core.sound.muted);
    // The pond ripples a square to and fro, slowly. Never when still, and not over the water of a test.
    Core.every(800, function (n) { state.tick = n; if (state.view !== 'result' && state.busy !== 'flood') drawWet(); });
    if (Core.wantsTutorial(SLUG)) { openTutorial(); return; }
    startDay(state.day);
    if (demo === 'play') playScript(false);
    if (demo === 'result' || demo === 'community') playScript(true);
    if (demo === 'community') toShared();
    if (demo === 'selftest') selftest();
  }
  Promise.all([Core.ready, Art.ready]).then(open);

  function selftest() {
    Core.selftest(function (step, expect) {
      function clean(o) { var bad = Core.audit(o); expect(!bad.length, bad.join('; ')); }
      function words(s) { return s.split(/\s+/).filter(Boolean).length; }
      function tap(i) { canalEl(i).click(); }
      function strip() { return $('strip').textContent; }
      // The words inside a thing against the room it has: a button does not grow a scroll width for a label that runs past it.
      function fits(el) { var r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width / Core.scale() <= el.clientWidth + 0.5; }
      function flat() { return $('main').classList.contains('dull'); }
      function no5() { ['day', 'par', 'count', 'card', 'chart', 'said'].forEach(function (id) { expect($(id).textContent.indexOf('5') < 0, 'a 5 in #' + id + ' is left to the face, which draws it as an S'); }); }
      var day0 = state.day, sp = L.daySpec(day0), sc = L.script(day0), cut = 0, tut;
      while (sc[cut].type === 'toggle') cut++;
      var pre = sc.slice(0, cut).map(function (a) { return a.canal; }), fix = sc[cut + 1].canal;

      step('first screen', function () {
        var n = $('canals').children.length, i, j, a, b;
        expect(words($('goal').textContent) <= 8, 'the goal line is over eight words');
        expect(n === sp.canals.length && n <= 10, 'canals drawn: ' + n);
        expect(shown($('par')) === 'Par ' + sp.par && shown($('count')) === 'Bags 0', 'the par and bags signs are wrong');
        expect($('main').textContent === LABELS.first && flat(), 'the main button is not flat with its first label');
        for (i = 0; i < n; i++) {
          a = Core.box(canalEl(i));
          expect(a.w >= 48 && a.h >= 48 && canalEl(i).textContent === String(sp.canals[i].w), 'canal ' + i + ' is small or has the wrong numeral');
          for (j = i + 1; j < n; j++) {
            b = Core.box(canalEl(j));
            expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'canals ' + i + ' and ' + j + ' overlap');
          }
        }
        expect(strip() === (sp.arrows ? HINTS.arrows : ''), 'the strip says: ' + strip());
        expect(frame.querySelectorAll('.canal[data-way]').length === sp.arrows, 'one-way canals are not all drawn as arrows');
        no5();
        clean({ words: 16, goal: true });
      });
      step('every label and hint fits', function () {
        var main = $('main'), s = $('strip'), plate = document.createElement('span');
        Object.keys(LABELS).forEach(function (k) {
          if (k === 'see') return;                 // measured on the result, where it stands beside Copy
          main.textContent = LABELS[k];
          expect(fits(main), '"' + LABELS[k] + '" is wider than the main button');
        });
        s.textContent = ''; s.appendChild(plate);
        Object.keys(HINTS).forEach(function (k) {
          plate.textContent = HINTS[k];
          expect(plate.offsetWidth + 4 <= s.clientWidth && plate.offsetHeight <= 30, '"' + HINTS[k] + '" does not fit the strip');
        });
        s.textContent = '';
        paint();
        expect(Core.lines($('goal')) <= 2, 'the goal line folds past two lines');
      });
      step('a flat button says why', function () {
        $('main').click();
        expect(state.game.opens === 0 && strip() === HINTS.first, 'the flat button did not answer: ' + strip());
        clean({ words: 16, goal: true });
      });
      step('a dam and a lift', function () {
        var c = pre[0], w = sp.canals[c].w;
        tap(c);
        expect(canalEl(c).classList.contains('dam') && shown($('count')) === 'Bags ' + w, 'the dam was not laid or not counted');
        expect($('main').textContent === LABELS.open && !flat(), 'the main button did not light');
        expect(strip() === HINTS.lift, 'no word that a dam can be lifted: ' + strip());
        clean({ words: 16, goal: true });
        tap(c);
        expect(!canalEl(c).classList.contains('dam') && shown($('count')) === 'Bags 0' && state.lifted && strip() === '' && flat(), 'the dam was not lifted');
        pre.forEach(tap);
        expect(state.game.bags > 0 && strip() === (state.game.bags > sp.par ? HINTS.over : ''), 'the first dams of the script are not down: ' + strip());
      });
      step('a leak marks the way', function () {
        $('main').click();
        expect(state.game.leaks === 1 && state.game.phase === 'plan' && state.leak && state.leak.length > 0, 'the first test did not leak');
        expect(strip() === HINTS.leak && $('main').textContent === LABELS.add && flat(), 'the leak is not named, or the button stayed lit');
        $('main').click();
        expect(state.game.opens === 1 && strip() === HINTS.change, 'a second test with no change was not refused');
        clean({ words: 16, goal: true });
      });
      step('help keeps the day', function () {
        var bags = state.game.bags;
        $('help').click();
        expect(frame.querySelector('.tut') && state.practice && $('canals').children.length === 3, 'help did not open the practice map');
        frame.querySelector('.tut-skip').click();
        expect(!frame.querySelector('.tut') && !state.practice && $('canals').children.length === sp.canals.length, 'the day did not come back');
        expect(state.game.bags === bags && state.game.leaks === 1 && state.leak && strip() === HINTS.leak && $('main').textContent === LABELS.add, 'help lost the dams or the leak');
        clean({ words: 16, goal: true });
      });
      step('the fix, and two quick taps stop on the result', function () {
        var sum;
        tap(fix);
        expect(!state.leak && $('main').textContent === LABELS.open && !flat(), 'a new dam did not light the sluice again');
        $('main').click(); $('main').click();
        sum = L.summary(state.game);
        expect(state.view === 'result' && state.game.phase === 'done', 'two quick taps did not stop on the result: ' + state.view);
        expect(shown($('bagsN')) === String(sum.bags) && shown($('over')) === sum.overText && shown($('parPlate')) === 'par ' + sum.par, 'the score, par or over-par line is wrong');
        expect($('headline').textContent === sum.headline && sum.mark === L.mark(sum.over) && sum.over === sum.bags - sp.par, 'the headline or the mark is wrong');
        expect(frame.querySelectorAll('.pile .you').length === 1 && $('cols').children[Math.min(4, sum.over)].querySelector('.you'), 'the player is not over their own pile');
        expect($('cols').children[Math.min(4, sum.over)].querySelector('.stack').offsetHeight >= 12 && +shown($('cols').children[Math.min(4, sum.over)].querySelector('.n')) >= 1, 'the player stands over no sacks');
        expect($('headline').offsetWidth + (sum.mark === 3 ? 56 : 0) <= $('card').clientWidth && fits($('score')) && fits($('main')), 'the result does not fit its card');
        no5();
        return Core.wait(30).then(function () { clean({ words: 24 }); });
      });
      step('help on the result', function () {
        var score = shown($('bagsN'));
        $('help').click();
        expect(frame.querySelector('.tut') && state.practice && canalEl(0).classList.contains('dam'), 'the practice map did not answer once the day was over');
        frame.querySelector('.tut-skip').click();
        expect(!frame.querySelector('.tut') && state.view === 'result' && shown($('bagsN')) === score && !$('card').hidden, 'help did not give the result back');
        clean({ words: 24 });
      });
      step('copy', function () {
        $('copy').click();
        return Core.wait(80).then(function () {
          var t = $('copy').textContent;
          expect((t === 'Copied' || t === 'Failed') && fits($('copy')), 'the copy button says: ' + t);
          clean({ words: 24 });
        });
      });
      step('shared screen', function () {
        var c = L.community(state.game), m = c.leakiest.canal, b, ring, t, i;
        $('main').click();
        b = canalEl(m); ring = Core.box(b);
        expect(state.view === 'shared' && shown($('said')) === c.leakiest.count + ' of ' + c.size + ' sample players first left this canal open.', 'the shared screen or its count is wrong');
        expect(!$('said').hidden && !$('thread').hidden && b.classList.contains('most'), 'the sentence, the thread line or the mark is missing');
        expect(window.getComputedStyle(b.firstChild).visibility === 'visible' && b.textContent === String(sp.canals[m].w), 'the marked canal lost its plate or its dam');
        for (i = 0; canalEl(i); i++) {            // the ring is 52 px across with its outline: it must not reach another plate
          if (i === m) continue;
          t = Core.box(canalEl(i).firstChild);
          expect(Math.abs(t.cx - ring.cx) >= t.w / 2 + 26 || Math.abs(t.cy - ring.cy) >= t.h / 2 + 26, 'the ring touches the plate of canal ' + i);
        }
        expect(Core.lines($('said')) === 2 && Core.lines($('thread')) <= 2 && $('main').textContent === LABELS.next, 'a sentence folds past two lines');
        no5();
        clean({ words: 24 });
      });
      step('next day', function () {
        $('main').click();
        expect(state.day === day0 % L.DAYS + 1 && state.view === 'play' && state.game.bags === 0 && state.game.phase === 'plan', 'the next day did not start');
        expect(shown($('day')) === '#' + state.day && !frame.querySelector('.canal.dam'), 'the next day is not drawn fresh');
        clean({ words: 16, goal: true });
      });
      step('a dam on every canal is a wall of sacks', function () {
        var n = $('canals').children.length, i, sum;
        for (i = 0; i < n; i++) tap(i);
        expect(strip() === HINTS.over && !flat(), 'bags over par are not named before the test: ' + strip());
        clean({ words: 16, goal: true });
        $('main').click();
        sum = L.summary(state.game);
        expect(state.view === 'result' && sum.leaks === 0 && sum.mark === 1 && $('headline').textContent === L.HEADLINES[4], 'damming everything was not the lowest mark');
        expect(fits($('score')) && $('headline').offsetWidth <= $('card').clientWidth, 'the longest result does not fit its card');
        no5();
        return Core.wait(30).then(function () { clean({ words: 24 }); });
      });
      step('calls that must be safe on a demo address', function () {
        var hit = 0, end = 0;
        Core.fx.hold(5000, function () { hit++; });
        expect(hit === 1, 'a hold did not end at once');
        Core.fx.tween({ to: 5, tick: function (v) { end = v; } });
        expect(end === 5, 'a tween did not jump to its end');
        Core.every(50, function () { hit++; })();
        Core.sound.play(PLACE); Core.sound.play([]); Core.sound.climb('right', 99); Core.sound.stop(); Core.sound.stop('win');
      });
      step('tutorial: watch', function () {
        $('help').click();
        tut = frame.querySelector('.tut');
        expect(tut && words(frame.querySelector('.tut-say').textContent) <= 8, 'the first step is missing or over eight words');
        expect(tut.getAttribute('data-wait') === 'watch' && !frame.querySelector('.tut-next').hidden, 'the watched step has no Next button when still');
        expect(canalEl(0).classList.contains('dam') && shown($('count')) === 'Bags 1', 'the watched dam was not laid');
        expect(window.getComputedStyle($('main')).visibility === 'hidden', 'the main button shows beside Next');
        clean();
      });
      step('tutorial: try', function () {
        frame.querySelector('.tut-next').click();
        expect(tut.getAttribute('data-step') === '2' && flat(), 'the second step did not open with the sluice flat');
        tap(2);
        expect(!canalEl(2).classList.contains('dam'), 'a tap off the target got through');
        clean();
        tap(1);
        expect(shown($('count')) === 'Bags 3', 'the count did not go up by two');
        return Core.wait(30);
      });
      step('tutorial: finish', function () {
        var r, c;
        expect(tut.getAttribute('data-step') === '3' && $('main').textContent === LABELS.open && !flat(), 'the last step did not light the sluice');
        expect(frame.querySelector('.tut-hand').hidden, 'the last step starts with the hand out');
        clean();
        $('main').click();
        expect(state.game.leaks === 1 && state.tutLeak && strip() === HINTS.leak, 'the practice map did not leak through the open canal');
        state.tutor.place();
        r = Core.box(frame.querySelector('.tut-ring')); c = Core.box(canalEl(2));
        expect(Math.abs(r.cx - c.cx) < 2 && Math.abs(r.cy - c.cy) < 2 && !frame.querySelector('.tut-hand').hidden, 'the hand did not point at the open canal');
        clean();
        $('main').click();
        expect(state.game.opens === 1, 'a tap off the open canal got through');
        tap(2);
        $('main').click();
        expect(state.game.phase === 'done' && state.game.bags === 6, 'the practice map did not end dry on six bags');
        return Core.wait(60);
      });
      step('tutorial: play today', function () {
        expect(frame.querySelector('.tut-go') && window.getComputedStyle($('foot')).visibility === 'hidden', 'no Play today button, or the game button shows under it');
        expect(Core.lines(frame.querySelector('.tut-say')) === 1, 'the last sentence folds');
        clean();
        frame.querySelector('.tut-go').click();
        expect(!frame.querySelector('.tut') && !state.practice && state.view === 'result' && !$('card').hidden, 'the day did not come back after the tutorial');
        clean({ words: 24 });
      });
    });
  }
})();
