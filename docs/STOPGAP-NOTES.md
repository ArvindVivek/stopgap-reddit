# Stopgap

A daily puzzle on a small map. Water runs from the spring at the top to the village at the bottom. Sandbags dam a canal, each canal has a price, and the day is won with the fewest bags.

Files: `index.html` (the page), `style.css` (the look), `logic.js` (the rules, runs in Node), `art.js` (every picture), `ui.js` (the wiring and the self-test), `sounds.js` (ten recorded sounds as text), `test.js` (`node test.js`).

## Goal line

"Dam the water with the fewest bags." Seven words, 22 px bold on a plain cream panel, two even lines at both widths. It stays in view for the whole game. The face sits on its pixel grid at 22 and 33 px only, and at 33 px the line takes three rows, so it is set at 22 px and bold.

## The rule

- The map shows the spring, the village and seven to ten canals between them. Each canal carries a numeral, one to three: the bags a dam there costs.
- A tap on a canal lays a dam. A second tap lifts it. The Bags sign counts as the dams change, beside the Par sign, which is the least any dry set costs.
- Open sluice runs the water down every open canal. A dam stops it. An arrow on a canal means water runs along it one way only.
- If the water reaches the village that is a leak. It costs nothing. The way the water came stays damp, pale blue from the pond to the village, with white dots along it and a drop at the village. The marks stay until a dam changes.
- The day ends on the first test that leaves the village dry. The score is the bags used against par: "On par", "2 over par".
- A dry test cannot be taken back, so while the bags are over par the strip under the map says "Over par: lift a dam" before the sluice is opened.
- Mark: three on par, two for one or two bags over, one for more.

## Tutorial script

A practice map of three straight canals from the spring to the village, costing 1, 2 and 3, so par is 6 and every canal must be dammed. It is smaller than any day, it is not any day's map, and it cannot be failed: a leak costs nothing and only the thing pointed at takes a tap.

1. Watch. "Tap a canal to dam it with sandbags." The hand rests on the canal marked 1 for a second and presses. A sandbag drops on it and Bags reads 1. The step stays two seconds. Any tap moves on.
2. Try. "The number is how many bags it costs." The hand rests beside the canal marked 2. The player taps it and Bags goes from 1 to 3.
3. Finish. "Open the sluice and keep the village dry." The ring is round Open sluice, with no hand. The water gets through the canal marked 3, the village floods and drains, and the ring and the hand move to that canal. The player dams it and opens the sluice again. Four flags go up and Bags reads 6 beside Par 6.

Last card: "Keep today's village dry." and one button, Play today. 24 words in the three steps, eight in each. Skip is in view from the first frame. The main button lies flat until step 3. The help sign replays the tutorial at any time, the result included, and gives the day back as it was left.

## Theme sheet

- Art style: a bright pixel town seen from above. One art pixel is 2 px of the frame, whole pixels only, flat tones, no dither, a one pixel outline in the darkest color.
- Palette, eight colors: grass `#84c669`, ink `#3f2631`, stone `#c0cbdc`, water `#009adc`, cream `#fff1d0`, sack yellow `#fdbe53`, wood `#eaa56c`, flag red `#e84537`. Stone, water, sack and wood each have one shade from the tile pack's own palette (`#8b9bb4`, `#76e4ff`, `#e38628`, `#bd6c4a`), and white is kept for foam and the dots of a leak. Orange and yellow mean sandbags and nothing else, so the scenery is green, white and red.
- Faces: Pixelify Sans for the name, the numerals and every sentence, at 22, 33 and 44 px. The face draws its 5 with a closed top, which reads as an S ("Bags S", "Par S"), so every 5 on screen is a drawn one with a flat top, on the face's own grid and in both weights.
- Packs: the tile sheet in the shared art folder `tiny-town` gives the grass, the flowers, the trees, the street, the roofs and the doors. The pond, the canals, the sluice gate, the water, the sandbags, the flags, the arrows, the drop, the sound picture and the pointer are my own drawing on the same grid and in the pack's tones.
- Button shape: a wooden signpost, a plank on two posts with a 2 px outline whose corners are cut. The main one is sack yellow when a tap on it will do something and flat stone when it will not, and then its label says what to do first: "Tap a canal", "Add a dam". Help, sound and Copy are small wooden keys.
- Pointer: a white pixel glove with a sack yellow cuff.
- Motion signature: stepped. Water runs a quarter of a canal at a time behind a white cap, the pond ripples one square to and fro, plates squash in three steps, words climb in three steps. No fades and no easing.
- Shape: the name is painted on a signpost planted in the grass, with the day on a smaller one beside it. The result is a notice with the bags on a sandbag of their own, the village street with a flag on every dry house, and a board of sandbag piles.
- Sound palette: sacks of sand, water, and a chip blip for each flag.
- Nothing is told by color alone: a dam is a pile with one bag showing for each bag it costs, a leak is dots and a drop, a one-way canal has an arrow head and chevrons, the best mark flies a flag at each end of the headline.

## Effects

| Moment | What is seen |
|---|---|
| Waiting | the pond ripples one square to and fro every 0.8 s, and until the first move a cost plate hops every two seconds. Never when still |
| A dam laid or lifted | the plate squashes in three steps, 190 ms. Nothing flies |
| A flat button tapped | the button shakes 4 px and the strip under the map says why for two seconds: "Tap a canal first", "Change a dam first". No sound |
| Open sluice | the gate lifts and the water runs, a quarter of a canal every 55 ms. The button lies flat and reads "Sluice open". Any tap ends the run at once |
| Water meets a dam | eight blue and white squares and a plate that says "Held", which climbs on to the bags and goes |
| A leak | the open plates on the water's way shake 4 px, the street is under water for a second, and the way it came stays pale blue, with dots along it and a drop at the village |
| The village stays dry | a flag goes up on each of the four houses, 240 ms apart, each with six squares. Then 70 squares fall for about two seconds and the result opens. A tap skips it, and that tap does nothing else |
| The result | the bags count up in 600 ms and the "You" chip squashes once |
| The shared screen | the marked canal's plate squashes once inside its white ring |

## Sound table

Ten recorded sounds from four packs in the shared sounds folder. The commonest sound is the quietest.

| Event | Name | File | Level | Why this sound |
|---|---|---|---|---|
| place: a dam laid, and the tutorial step that moves on by itself | `place1`, `place2`, `place3` | `rpg-sfx/dropleather.wav`, `handlesmallleather.wav`, `handlesmallleather2.wav` | 0.35 | a sack dropped on the ground, three takes so the same thud is never heard twice running |
| undo: a dam lifted | `undo` | `rpg-sfx/cloth4.wav` | 0.35 | a sack dragged off |
| button: help, sound, Copy, See everyone, Next day | `button` | `water-splash/splash-09.wav` | 0.35 | a short plop, the smallest water sound |
| reveal: Open sluice | `reveal` | `water-splash/splash-14.wav` | 0.45 | water let go |
| a dam holds | `hold` | `water-splash/splash-10.wav` | 0.5 | a slap of water against something solid. It is short, so two dams met together are heard as two |
| wrong: a leak | `wrong` | `water-splash/splash-06.wav` | 0.5 | a heavy splash, longer and lower than the slap |
| right: a flag on a dry house | `right` | `retro-8bit/sfx-sounds-powerup10.wav` | 0.7 | a chip blip, the one sound that is not sand or water. The four flags climb the scale, laid out up front and stopped if the flags are skipped |
| win: the last flag is up | `win` | `jingles/jingles-pizza12.wav` | 0.9 | a one second jingle |

A tap that is turned away makes no sound. Every pack has its license file beside it.

## Word counts per screen

Words inside the map and inside the result's picture are not counted.

| Screen | Words | Limit |
|---|---|---|
| First screen | 12, and 16 on a day with one-way canals, where the strip says "Arrows run one way." | 16 |
| Play | 16 at most: the name, the day, the goal line, and a hint and a button of seven words between them | 16 |
| Result | 12 to 16, by the headline and the over-par line | 24 |
| Shared | 22 | 24 |
| Tutorial | 8, 8 and 8 in the steps, 4 on the last card | 8 a step, 24 in all |

## Smallest text

22 px, everywhere. The audit measures the lower-case letters at 9.9 px. Cost numerals are 33 px, the headline is 33 px bold and the score is 44 px. The face joins f and i into one shape that reads as another letter, so those joins are switched off. Its 5 reads as an S, so each 5 is a small picture of a 5 the size of the face's own numeral: 10 by 14 px in a sentence, 22 by 28 px on the score.

## Levels (Reddit app)

Every post offers three puzzles, each its own `variant` to the server with its own stats, today record, reload restore and practice days. Medium is the week table above, unchanged. Easy draws 6 or 7 canals, par 3 or 4, plain lines may well be par. Hard is Sunday's map every day: 10 canals, par 5 or 6, decoys one bag over par. Each level has 30 seeded days with exact par; `tests/game/stopgap.test.cjs` checks all 90 maps. Hard has only two kinds of map (10 canals, par 5 or 6), so it does not demand a different pair of numbers each day. The level name leads the goal line, which makes the Play screen 17 words, one over the old budget.

## What the prototype faked (superseded in the Reddit app)

In the Reddit app the sample players, the "See everyone" screen and Copy are gone. The result screen draws piles from the server's real mark counts (on par, 1 or 2 over, more), or says "You're one of the first to play today" under three players. `logic.js` still holds the sample-player code, which only its own test uses.

### The prototype as it was

- Other players. Each day has 48 sample players made from the day's seed, with two-word names in the town's voice. Some know a cheapest set, some dam a plain line, some plug leaks as they come. The result and the shared screen both say "sample players". The player's own result is counted into the pile it belongs to, so "You" always stands over at least one sack, and the board says "48 sample players and you".
- The day comes from the address, not the calendar. Day 30 wraps to day 1.
- Nothing is sent anywhere. Copy puts one line on the clipboard: "Stopgap #2: 5 bags, par 4, 1 over par, 1 leak". The Thread line is shown and posts nothing.
- The record is the browser's own: the tutorial seen, the sound switch, and whether a dam has ever been lifted, which retires the hint "Tap again to lift".
- No streak: it needs a record of the days played.

## Rules that changed, and why

- The lattice is three columns by two rows, with seven to ten canals of thirteen possible. It was four by four with 21 to 30 canals, which left no room for a 48 px target or a numeral on each canal at 320 wide. The flood, the dams, the test and the scoring in `logic.js` are as they were.
- Par runs from 3 to 6, with one to three cheapest sets of two to four dams each. It was 4 to 7 with three to five dams, on the larger map. No day is one tap.
- Sunday's second spring is gone. On three columns a second pond leaves no room for the Par and Bags signs, and one spring keeps "top to bottom" true every day. Sunday is now the largest plain map.
- Saturday has one or two one-way canals, not four. Day 6 is the first and has exactly one. Reading an arrow as two-way must cost a bag, or the map is turned down.
- A cost is a numeral, not a row of dots.
- Par is on the map before play, beside the live count. It used to be shown only at the end.
- The result reads bags against par in words. The headlines are new: "Bone dry!", "Watertight!", "One bag heavy", "Two bags heavy", "A wall of sacks".
- A leak is drawn as dots and a drop, not as a red line, and no tally of leaks is kept on screen.
- The mark is new: three on par, two for one or two over, one for more.
- Sample players have two-word names. They were an animal and a number.
- The shared screen shows one thing: the canal most sample players first left open. It wears a white ring and keeps its cost plate, or the player's own dam, in view, and the sentence over the map carries the count: "10 of 48 sample players first left this canal open." The pages of cheapest sets are gone.
- The generator turns down more maps: a map already used this month or equal to the practice map, a day with the same par and the same number of canals as the day before, and, on every day but Monday, a map where one of four lazy habits comes out on par.
- The streak is gone, and the share line is now what Copy copies. It ends with the leaks before the dry test ("no leaks", "1 leak"), so a day worked out reads differently from one found by trying set after set.

## What the tests hold

`node test.js` plays all 30 days. Par is the least cost of any dry set, found by trying every set of dams. The cheapest sets match the ones the rules list. Every map has ten canals or fewer, no dead end and no idle canal, differs from every other day and from the practice map, and no two canals of a map do the same job. The flood is checked against a second flood written for the test. Scripted and random games are scored, and the count, the over-par line, the mark and the share line agree. Tap targets are held clear of each other at both widths. The 48 sample players of each day end dry, are counted right, have two-word names with none used twice, and fill three piles or more.

Seven habits that follow only what the game shows are played on all 30 days: plug the cheapest canal on the dotted way (nearest the spring, or nearest the village), the first canal on it, the last, the middle one or the dearest, or dam every canal marked 1 before the first test. The first four are the ones the generator turns maps down for, and they come out on par on easy Mondays only (days 1, 8, 15, 22 and 29 between them). The middle one is on par on days 8 and 16, and the 1s first on days 8 and 29. A plain line is never on par, and a dam on every canal never earns two pips.

The page's own self-test plays a day by taps at both widths: a refused button, a dam and a lift, a leak, help in the middle of a day, the fix, two quick taps that must stop on the result, Copy, the shared screen, the next day, a dam on every canal, and the whole tutorial. It audits every screen on the way. It also holds that no 5 is left to the face, that bags over par are named before the test, that the player stands on a pile of at least one sack, and that the ring on the shared screen touches no other plate.

## Open points

- A leak is free, as the rule says, and the first dry test ends the day. A patient player can still try cheap sets in order of cost. The habits above are the ones a player falls into without that patience, and they do not reach par.
- The face's 2 has the look of a seven-segment numeral. It is not mistaken for a letter, so it is left as the face has it.
- On a day with one-way canals, an arrow head on the ringed canal of the shared screen lies across the ring.
- Nothing here has been tried on a phone.
