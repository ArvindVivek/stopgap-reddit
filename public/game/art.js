/* Stopgap: every picture of the game.
   The pack's tiles give the grass, the trees, the village street and the houses. The water, the canals,
   the sandbags, the marks and the pointer are my own drawing on the same grid: one art pixel is 2 px
   of the frame, whole pixels only, flat tones, a one pixel outline in the darkest color. */
(function (root) {
  'use strict';
  var C = { ink: '#3f2631', grass: '#84c669', stone: '#c0cbdc', bed: '#8b9bb4', water: '#009adc', foam: '#76e4ff', white: '#ffffff',
    cream: '#fff1d0', sack: '#fdbe53', shade: '#e38628', wood: '#eaa56c', post: '#bd6c4a', red: '#e84537' };
  var KEY = { k: C.ink, y: C.sack, o: C.shade, c: C.cream, w: C.white, b: C.water, f: C.foam, s: C.stone, d: C.bed, r: C.red, l: C.wood, n: C.post };
  var TILE = 16;

  // ---- the pack's sheet: 12 by 11 tiles of 16 px. Drawn straight on to the canvases, never read back ----
  var sheet = new Image(), sheetOk = false;
  var ready = new Promise(function (done) {
    sheet.onload = function () { sheetOk = true; done(true); };
    sheet.onerror = function () { done(false); };
  });
  sheet.src = '/assets/art/tiny-town/tilemap-packed.png';
  function tile(g, col, row, x, y) { if (sheetOk) g.drawImage(sheet, col * TILE, row * TILE, TILE, TILE, x, y, TILE, TILE); }
  // Scenery is green, white and red only: orange and yellow are kept for sandbags.
  var DECOR = { tree: [4, 2], pine: [4, 2], bush: [5, 0], flowers: [2, 0], mushrooms: [5, 2] };
  var HOUSES = [[[7, 5], [5, 7]], [[3, 5], [1, 7]]];      // a red roof on stone, a gray roof on timber

  // ---- my own sprites, a letter a pixel ----
  var BAG = [
    '....kkkkkkkk....', '..kkyyyyyyyykk..', '.kyyyyyyyyyyyyk.', 'kyyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyyk',
    'kyyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyyk',
    'kyyyyyyyyyyyyyyk', '.kooooooooooook.', '..kkooooooookk..', '....kkkkkkkk....'];
  var PEEK = ['..kkkkk..', '.kyyyyyk.', 'kyyyyyyyk', 'kyyyyyyyk', 'kyyyyyyyk'];
  var KNOT = ['.kk.', 'kyyk', 'kyyk'];
  var SACK = ['.kkkkkkkkkkkkk.', 'kyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyk', 'kyyyyyyyyyyyyyk', 'koooooooooooook', '.kkkkkkkkkkkkk.'];
  var HEAD = ['kk.....', 'kbkk...', 'kbbbk..', 'kbbbbk.', 'kbbbbbk', 'kbbbbbk', 'kbbbbbk', 'kbbbbk.', 'kbbbk..', 'kbkk...', 'kk.....'];
  var DROP = ['...k...', '..kbk..', '..kbk..', '.kbbbk.', '.kbfbk.', 'kbbfbbk', 'kbbbbbk', 'kbbbbbk', '.kbbbk.', '..kkk..'];
  var FLAG = ['kkkkkk..', 'krrrrkkk', 'krrrrrrk', 'krrrrkkk', 'kkkkkk..', 'k.......', 'k.......', 'k.......', 'k.......'];
  var SOUND_ON = ['.....k......', '....kk...k..', '...kck....k.', 'kkkcck.k..k.', 'kcccck..k.k.', 'kcccck..k.k.', 'kcccck..k.k.', 'kkkcck.k..k.',
    '...kck....k.', '....kk...k..', '.....k......'];
  var SOUND_OFF = ['.....k......', '....kk......', '...kck......', 'kkkcck.k...k', 'kcccck..k.k.', 'kcccck...k..', 'kcccck..k.k.', 'kkkcck.k...k',
    '...kck......', '....kk......', '.....k......'];
  // The face draws its 5 with a closed top, which reads as an S. These are a 5 with a flat top, on the face's own grid:
  // eleven squares to the em for the plain weight, and half squares for the bold one.
  var FIVE = ['kkkkk', 'k....', 'kkkk.', '....k', '....k', 'k...k', '.kkk.'];
  var FIVE_B = ['kkkkkkkkkkk', 'kkkkkkkkkkk', 'kkkkkkkkkkk', 'kkk........', 'kkk........', 'kkkkkkkkk..', 'kkkkkkkkkk.', 'kkkkkkkkkkk',
    '........kkk', '........kkk', 'kkk.....kkk', 'kkkkkkkkkkk', '.kkkkkkkkk.', '..kkkkkkk..'];
  var HAND = ['...kk.........', '..kwwk........', '..kwwk........', '..kwwk........', '..kwwkkk.kk...', '..kwwkwwkwwkk.', '..kwwkwwkwwkwk',
    'kkkwwwwwwwwwwk', 'kwkwwwwwwwwwwk', 'kwwwwwwwwwwwwk', '.kwwwwwwwwwwwk', '..kwwwwwwwwwk.', '..kyyyyyyyyyk.', '..kkkkkkkkkkk.'];

  function canvasOf(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function stamp(g, rows, x, y) {
    rows.forEach(function (row, j) {
      for (var i = 0; i < row.length; i++) { var ch = row.charAt(i); if (ch !== '.') { g.fillStyle = KEY[ch]; g.fillRect(x + i, y + j, 1, 1); } }
    });
  }
  function mirrored(rows) { return rows.map(function (r) { return r.split('').reverse().join(''); }); }
  function turned(rows) { var out = []; for (var i = 0; i < rows[0].length; i++) out.push(rows.map(function (r) { return r.charAt(i); }).join('')); return out; }
  function sprite(rows) { var c = canvasOf(rows[0].length, rows.length); stamp(c.getContext('2d'), rows, 0, 0); return c; }
  function url(c) { return 'url(' + c.toDataURL() + ')'; }
  // A pile of sandbags, 18 by 20: the front bag carries the numeral, and one more bag shows behind it for each bag more.
  function pile(n) {
    var c = canvasOf(18, 20), g = c.getContext('2d');
    if (n === 2) stamp(g, PEEK, 5, 0);
    if (n >= 3) { stamp(g, PEEK, 0, 0); stamp(g, PEEK, 9, 0); }
    stamp(g, BAG, 1, 4);
    if (n === 1) stamp(g, KNOT, 7, 2);
    return c;
  }
  // The pointer of the tutorial, as a picture of squares 4 px a side. Its fingertip is at 14, 2 of its 56 px box.
  function handMarkup() {
    var out = '<svg viewBox="0 0 14 14" shape-rendering="crispEdges" aria-hidden="true">';
    HAND.forEach(function (row, j) {
      for (var i = 0; i < row.length; i++) { var ch = row.charAt(i); if (ch !== '.') out += '<rect x="' + i + '" y="' + j + '" width="1" height="1" fill="' + KEY[ch] + '"/>'; }
    });
    return out + '</svg>';
  }

  // Sets the sprites the style sheet uses, once, as custom properties of the frame.
  function install(frame) {
    var s = frame.style;
    [1, 2, 3].forEach(function (n) { s.setProperty('--bag' + n, url(pile(n))); });
    s.setProperty('--sack-spr', url(sprite(SACK)));
    s.setProperty('--head-r', url(sprite(HEAD)));
    s.setProperty('--head-l', url(sprite(mirrored(HEAD))));
    s.setProperty('--head-d', url(sprite(turned(HEAD))));
    s.setProperty('--flag', url(sprite(FLAG)));
    s.setProperty('--snd-on', url(sprite(SOUND_ON)));
    s.setProperty('--snd-off', url(sprite(SOUND_OFF)));
    s.setProperty('--five', url(sprite(FIVE)));
    s.setProperty('--five-b', url(sprite(FIVE_B)));
  }

  // ---- canvases: one canvas pixel is one art pixel, shown at twice the size ----
  function fit(canvas, w, h) {
    canvas.width = Math.round(w / 2); canvas.height = Math.round(h / 2);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    var g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    return g;
  }
  function rect(g, x, y, w, h, color) { g.fillStyle = color; g.fillRect(x, y, w, h); }
  // The layout of logic.js, halved into art pixels.
  function small(lay) {
    return { w: lay.w / 2, h: lay.h / 2, quay: lay.quay / 2, raceY: lay.race.y / 2, raceX0: lay.race.x0 / 2, raceX1: lay.race.x1 / 2, pondX: lay.pond.x / 2,
      canals: lay.canals.map(function (c) { return { x0: c.x0 / 2, y0: c.y0 / 2, x1: c.x1 / 2, y1: c.y1 / 2, up: c.upright }; }),
      houses: lay.houses.map(function (x) { return x / 2; }), decor: lay.decor.map(function (d) { return { kind: d.kind, x: d.x / 2, y: d.y / 2 }; }) };
  }

  // The grass under everything: plain, with a tuft here and a flower there, the same for a day every time.
  function land(canvas, w, day) {
    var g = fit(canvas, w, 512), roll = root.Core.seeded(day * 7 + 3), x, y;
    rect(g, 0, 0, canvas.width, canvas.height, C.grass);
    for (y = 0; y < 16; y++) for (x = 0; x * TILE < canvas.width; x++) {
      var r = roll();
      if (r < 0.13) tile(g, 1, 0, x * TILE, y * TILE);
      else if (r < 0.19 && (y < 2 || y > 12)) tile(g, 2, 0, x * TILE, y * TILE);
    }
  }

  function street(g, a, top) {          // the village street: two rows of the pack's path, grass edged along the top
    rect(g, 0, top + 3, a.w, 2 * TILE - 3, C.wood);
    for (var x = 0; x < a.w; x += TILE) { tile(g, 1, 1, x, top); tile(g, 1, 2, x, top + TILE); }
  }
  function house(g, i, x, top) {
    var kind = HOUSES[i % 2];
    if (!sheetOk) { rect(g, x - 8, top + 4, 16, 28, C.ink); rect(g, x - 7, top + 5, 14, 26, i % 2 ? C.stone : C.red); return; }
    tile(g, kind[0][0], kind[0][1], x - 8, top); tile(g, kind[1][0], kind[1][1], x - 8, top + TILE);
  }

  // The pond of the spring: 44 wide, stone rimmed, and as tall as the room above the race allows. It is the widest
  // water on the map, so "the water" of the goal line is plain to see before the sluice has ever been opened.
  var POND_W = 44;
  function pondH(a) { return a.raceY >= 26 ? 16 : 14; }
  function pond(g, cx, y, h) {
    var x = cx - POND_W / 2, w = POND_W;
    rect(g, x + 2, y, w - 4, h, C.ink); rect(g, x, y + 2, w, h - 4, C.ink);
    rect(g, x + 2, y + 1, w - 4, h - 2, C.stone); rect(g, x + 1, y + 2, w - 2, h - 4, C.stone);
    rect(g, x + 3, y + 2, w - 6, h - 4, C.water); rect(g, x + 2, y + 3, w - 4, h - 6, C.water);
  }
  // Ripples on the pond: short pale dashes that step one square to and fro.
  var RIPPLES = [[6, 4, 6], [25, 5, 5], [14, 8, 7], [31, 9, 5], [7, 11, 4]];
  function ripples(g, cx, y, h, tick) {
    var x = cx - POND_W / 2;
    RIPPLES.forEach(function (r, i) { if (r[1] < h - 3) rect(g, x + r[0] + (tick + i) % 2, y + r[1], r[2], 1, C.foam); });
  }
  function gateY(a) { return Math.floor((1 + pondH(a) + a.raceY - 4) / 2) - 1; }

  // The map that does not change in a day: the pond, the race, the dry canal beds, the arrows of
  // one-way canals, the scenery and the village street.
  function map(canvas, lay, spec) {
    var g = fit(canvas, lay.w, lay.h), a = small(lay), segs = [{ x0: a.pondX, y0: pondH(a) - 1, x1: a.pondX, y1: a.raceY }, { x0: a.raceX0, y0: a.raceY, x1: a.raceX1, y1: a.raceY }];
    g.clearRect(0, 0, canvas.width, canvas.height);
    street(g, a, a.quay);
    a.decor.forEach(function (d) {
      var t = DECOR[d.kind], above = false, below = false;
      if (!t) return;
      a.canals.forEach(function (c) {           // a cost plate straight above or below: step away, so nothing seems to sit on a canal
        var mx = (c.x0 + c.x1) / 2, my = (c.y0 + c.y1) / 2;
        if (Math.abs(mx - d.x) >= 16) return;
        if (my < d.y && d.y - my <= 17) above = true;
        if (my > d.y && my - d.y <= 17) below = true;
      });
      tile(g, t[0], t[1], d.x - 8, d.y - 8 + (below && !above ? -2 : above && !below ? 2 : 0));
    });
    a.canals.forEach(function (c) { segs.push(c); });
    [[4, C.ink], [3, C.stone], [2, C.bed]].forEach(function (p) {           // outline, stone lip, dry bed
      segs.forEach(function (s) { rect(g, Math.min(s.x0, s.x1) - p[0], Math.min(s.y0, s.y1) - p[0], Math.abs(s.x1 - s.x0) + 2 * p[0], Math.abs(s.y1 - s.y0) + 2 * p[0], p[1]); });
    });
    a.canals.forEach(function (c, i) {                                       // arrows along a one-way bed, clear of its plate
      var dir = spec.canals[i].dir, len = c.up ? c.y1 - c.y0 : c.x1 - c.x0, t, k;
      if (!dir) return;
      for (t = 5; t <= len - 5; t += 5) {
        if (Math.abs(t - len / 2) < 12) continue;
        for (k = 0; k < 4; k++) {
          var along = (k === 0 || k === 3 ? 0 : 1) * dir;
          if (c.up) rect(g, c.x0 - 2 + k, c.y0 + t + along, 1, 1, C.ink); else rect(g, c.x0 + t + along, c.y0 - 2 + k, 1, 1, C.ink);
        }
      }
    });
    pond(g, a.pondX, 1, pondH(a));
  }

  // Water poured into canal c from one end: frac of its length, a white cap on the front while it still runs.
  function pour(g, c, from, frac, running) {
    var len = c.up ? c.y1 - c.y0 : c.x1 - c.x0, n = Math.round(len * frac);
    if (n <= 0) return;
    if (c.up) {
      rect(g, c.x0 - 2, from === 'a' ? c.y0 - 2 : c.y1 - n, 4, n + 2, C.water);
      if (running) rect(g, c.x0 - 2, from === 'a' ? c.y0 + n - 2 : c.y1 - n, 4, 2, C.white);
    } else {
      rect(g, from === 'a' ? c.x0 - 2 : c.x1 - n, c.y0 - 2, n + 2, 4, C.water);
      if (running) rect(g, from === 'a' ? c.x0 + n - 2 : c.x1 - n, c.y0 - 2, 2, 4, C.white);
    }
  }
  // White dots along a canal, clear of its plate: the way the water came.
  function dots(g, c) {
    var len = c.up ? c.y1 - c.y0 : c.x1 - c.x0, t, x, y;
    for (t = 3; t <= len - 3; t += 6) {
      if (Math.abs(t - len / 2) < 11) continue;
      x = c.up ? c.x0 : c.x0 + t; y = c.up ? c.y0 + t : c.y0;
      rect(g, x - 2, y - 2, 4, 4, C.ink); rect(g, x - 1, y - 1, 2, 2, C.white);
    }
  }
  function flag(g, x, top) { stamp(g, FLAG, x - 1, top - 8); }

  // Everything that changes: the sluice gate, the water at time v.p of the flood v.flow, a wet village,
  // the houses and their flags, the dots and the drop of a leak, and the canal marked on the shared screen.
  //   v = { flow, p, village, leak, flags, most, tick }
  function wet(canvas, lay, spec, v) {
    var g = fit(canvas, lay.w, lay.h), a = small(lay), neck = pondH(a) - 1, i;
    g.clearRect(0, 0, canvas.width, canvas.height);
    ripples(g, a.pondX, 1, pondH(a), v.tick || 0);
    if (v.flow) {
      rect(g, a.pondX - 2, neck, 4, a.raceY - neck + 2, C.water);
      rect(g, a.raceX0 - 2, a.raceY - 2, a.raceX1 - a.raceX0 + 4, 4, C.water);
      v.flow.fills.forEach(function (f, n) {
        ['a', 'b'].forEach(function (end) {
          if (!f[end]) return;
          var frac = Math.max(0, Math.min(f[end].f, v.p - f[end].t));
          pour(g, a.canals[n], end, frac, frac < f[end].f);
        });
      });
    } else {
      if (v.leak && v.leak.length) {      // the water has drained: the way it came stays damp, from the pond to the village
        var head = a.canals[v.leak[0]];
        rect(g, a.pondX - 2, neck, 4, a.raceY - neck + 2, C.foam);
        rect(g, Math.min(a.pondX, head.x0) - 2, a.raceY - 2, Math.abs(head.x0 - a.pondX) + 4, 4, C.foam);
        v.leak.forEach(function (n) {
          var c = a.canals[n];
          rect(g, Math.min(c.x0, c.x1) - 2, Math.min(c.y0, c.y1) - 2, Math.abs(c.x1 - c.x0) + 4, Math.abs(c.y1 - c.y0) + 4, C.foam);
        });
      }
      // the gate is down: a timber bar across the neck of the pond
      rect(g, a.pondX - 6, gateY(a), 12, 4, C.ink); rect(g, a.pondX - 5, gateY(a) + 1, 10, 2, C.post);
    }
    if (v.village) { rect(g, 0, a.quay + 4, a.w, a.h - a.quay - 4, C.water); rect(g, 0, a.quay + 4, a.w, 1, C.foam); }
    a.houses.forEach(function (x, n) { house(g, n, x, a.quay); });
    if (v.village) {                      // the houses stand in it
      rect(g, 0, a.h - 6, a.w, 6, C.water);
      for (i = 2; i < a.w; i += 9) rect(g, i, a.h - 6, 4, 1, C.foam);
    }
    for (i = 0; i < (v.flags || 0) && i < a.houses.length; i++) flag(g, a.houses[i], a.quay);
    if (v.leak && v.leak.length) {
      v.leak.forEach(function (n) { dots(g, a.canals[n]); });
      var last = a.canals[v.leak[v.leak.length - 1]];
      stamp(g, DROP, last.x1 - 3, last.y1 + 2);
    }
    if (v.most >= 0 && a.canals[v.most]) { dots(g, a.canals[v.most]); }
  }

  // The village of the result: the street, the four houses and a flag on each dry one.
  function town(canvas, w, lay, flags) {
    var g = fit(canvas, w, 92), a = small(lay), i;
    g.clearRect(0, 0, canvas.width, canvas.height);
    street(g, a, 14);
    a.houses.forEach(function (x, n) { house(g, n, x, 14); });
    for (i = 0; i < flags && i < a.houses.length; i++) flag(g, a.houses[i], 14);
  }

  root.Art = { C: C, ready: ready, install: install, land: land, map: map, wet: wet, town: town, hand: handMarkup(), tip: [14, 2] };
})(window);
