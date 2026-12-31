# Minion types rework Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring 🐾 beasts, 🐉 dragons and 💀 undead to ~16 cards each, each with its own style (beasts grow, dragons are hard to kill, undead come back), with 8 new shared mechanics.

**Architecture:** Everything lives in `index.html` (one `<script>`, no build). New mechanics are fields on the `T` minion table, copied by `make`, doubled by `makeGolden`, described by `describe`, valued by `score`/`tribeBonus`/`leadsTribe`, and fired in the existing shared hooks (`fireBattlecry`, `tribeTurn`, `tribeStart`, and `hit`/`cleanup` inside `simulate`). Tests are headless Node scripts that load the game the same way `tools/balance.js` does.

**Tech Stack:** Plain JS in one HTML file; Node (`vm`) for headless tests; Browser pane for visual checks.

**Spec:** `docs/superpowers/specs/2026-12-31-minion-types-design.md` (card list, stats, styles, targets). Read it, `CLAUDE.md` and `HANDOFF.md` first.

## Global Constraints
- All visible text Bulgarian. Player sentences 2nd person (`Ти …`, `твоите`), bots 3rd person; branch on `x.human` or `name === 'Ти'` / `'Твоят призрак'` the way `tribeStart` already does. Never build `'Призрак на ' + name`.
- Feminine minions (Хала, Ламя, Драконова царица, Кървава вещица, Катеричка, Заешка майка, Нощна сянка): no gendered adjectives or past forms in sentences about a minion.
- Emojis must not repeat within the shop and must not be ❄️, ⚔️ or 👑.
- Every buff glows: `addFx(p, m, text)` in the shop; a frame `fx` map (`{[uid]: text}`) in fights.
- Max 7 on the board: summons respect `room` in `cleanup`.
- No player-only help when rebalancing.
- Publish (git push) only after Task 7, when the user says so. Commit locally after each task.
- Card ids and fields below are fixed; later tasks rely on them.

## Review Focus
1. Golden versions of every new card: doubled numbers, and text that still fits on the card (golden text is longer). → Task 3, 5, 6 text-fit step uses golden copies too.
2. A new mechanic on a ghost board or the human's board (owner wording "Ти" / "Твоят призрак" / bot name) → the sentence must read right for all three. → Tasks 2, 4 tests assert all three owner forms.
3. Reborn + Deathrattle summon on a full board (7 minions): must never exceed 7. → Task 4 test with a full board; crash test after every task.
4. Shield given to a minion that already has Shield, or to no one (no dragon without Shield): no message, no fx, no crash. → Task 2 tests.
5. Ярост on a minion that gets Shield again mid-fight (Ламя Deathrattle, Кристален дракон) and breaks it twice: +attack each time it breaks. → Task 2 test.

---

### Task 1: Shared test harness and the two measurement tools

**Files:**
- Create: `tools/load-game.js` (the fake page + loader, moved out of `tools/balance.js`)
- Modify: `tools/balance.js` (require `load-game.js` instead of its own copy)
- Create: `tools/cards-test.js` (mechanic tests; grows in Tasks 2, 4, 6)
- Create: `tools/cardvalue.js` (from scratchpad `leaders.js`), `tools/types.js` (from scratchpad `types.js`)

**Interfaces:**
- Produces: `require('./load-game.js')()` → `run(code: string): any` (evaluates in the game context; `playTurn(style)` is defined there).
- Produces: in `cards-test.js`, `check(name, fn)` (runs `fn`, prints `✅ name` or `❌ name: message`, exits 1 at the end if any failed) and `inGame(code)` = `run(code)`.
- Produces: `node tools/cardvalue.js [K] [N] [ids…]` prints the "Effect adds" table for the given card ids (default: every card with `cs`, `ts`, `grow`, `bc.tr`, `csShield`, `csReborn`, `rebornBuff`, `drBuff`, `grows`); `node tools/types.js [games] [diff]` prints the board-type table.

- [ ] **Step 1:** Move the fake page + `vm` loader + `playTurn`/`playGame` out of `tools/balance.js` into `tools/load-game.js` exporting a function that returns `run`. `balance.js` keeps its own CLI.
- [ ] **Step 2:** Run `node tools/balance.js crash` → `ok, largest board 7` (proves the move broke nothing).
- [ ] **Step 3:** Create `cards-test.js` with `check` and one smoke test: `check('make copies every field', () => assert(inGame("make('lion').cs.a") === 1))`. Run `node tools/cards-test.js` → `✅`.
- [ ] **Step 4:** Copy the scratchpad scripts into `tools/cardvalue.js` and `tools/types.js` using `load-game.js`; card ids instead of names. Run `node tools/cardvalue.js 4 500 lion` → a one-row table with Лъв вожд around +10.
- [ ] **Step 5:** Add a "Tools" line to CLAUDE.md's Balance section naming the three new scripts. Commit: `git add tools CLAUDE.md && git commit -m "Shared game loader, mechanic tests, card-value and board-type tools"`.

### Task 2: Dragon mechanics (Ярост, Shield leader, Shield Battlecry, dragon-only Deathrattle Shield)

**Files:** Modify `index.html`; Test `tools/cards-test.js`.

**Interfaces:**
- Produces fields (copied in `make`, doubled in `makeGolden`):
  - `brk: number` — when its Shield breaks, `+brk` attack. Golden ×2.
  - `csShield: number` — start of combat, the `csShield` leftmost other same-type minions without Shield get Shield. Golden ×2.
  - `bc: {shield:true, tr:'dragon', a:0, h:0, n:1}` — Battlecry: the `n` strongest (by attack) other dragons without Shield get Shield. Golden `n:2`; Глашатай runs it twice.
  - `drShield: true | 'dragon'` — `true` keeps today's meaning (all friends); a type string limits it to that type.
- `leadsTribe(m)` returns `m.tribe` also for `csShield`; `bc.shield` counts as type support like `bc.tr` today.

- [ ] **Step 1: Write the failing tests** in `cards-test.js` with temporary test-only minions added via `inGame("T.__x = {...}")` so they don't depend on Task 3's cards:
  - `brk`: a `{a:1,h:1,shield:true,brk:2,tr:'dragon'}` vs `make('boar')`: some frame has that minion with `shield === false && atk === 3`, and some frame `msg` contains `'се ядосва: +2 атака'`.
  - `brk twice`: give it Shield again in a test (`drShield:'dragon'` friend dies) → attack reaches 5 in some frame.
  - `csShield`: board `[leader(csShield:1), dragonNoShield, dragonNoShield]` → first fight frame: exactly the leftmost other dragon has `shield`, and frame `fx` has `'🛡️'` on its uid; message starts with the leader's emoji. With all dragons already shielded: no message, no fx.
  - owner wording: `tribeStart` message for name `'Ти'` contains `твоя`/`твоите`, for `'Твоят призрак'` contains `на твоя призрак`, for `'Сврака'` contains `на Сврака`.
  - `bc.shield`: `buyInto(p, hala)` with two dragons on board → the higher-attack one gets `shield`; `p.fx` has `'🛡️'` for it; golden gives two; with no unshielded dragon → returns `''`.
  - `drShield:'dragon'`: when it dies, only dragons get Shield (a non-dragon friend doesn't).
  - `makeGolden` doubles `brk`, `csShield`, `bc.n`.
- [ ] **Step 2:** Run `node tools/cards-test.js` → the new checks ❌.
- [ ] **Step 3: Implement.**
  - `make`: copy `brk`, `csShield`, `csReborn`, `rebornBuff`, `drBuff`, `grows` (all of Tasks 2/4/6, so they're ready), with `|| 0` / `|| null`; `drShield: t.drShield || false`.
  - `makeGolden`: double `brk`, `csShield`, `csReborn`, `rebornBuff`, `drBuff`, `grows`; `bc.shield` → `n:2`.
  - `hit` in `simulate`: when a Shield breaks and `m.brk`, `m.atk += m.brk` and remember `{uid, text:'+'+brk+' ⚔️', msg}`; the following `cleanup` snap merges those into `fxc` and `msgs`. Message: `` `${m.emo} ${m.name} се ядосва: +${m.brk} атака!` ``.
  - `tribeStart`: after the attack leaders, handle `csShield` (and Task 4's `csReborn`); message `` `${emo} ${name} дава Щит на ${targets.map(x=>x.name).join(' и ')}!` ``. The start-of-combat `fx` already diffs Shield (`'🛡️'`).
  - `fireBattlecry`: a `bc.shield` branch beside `bc.give`; message `` `${golden?'ЗЛАТНИЯТ ':''}${m.name} дава Щит на ${names}!` ``.
  - `cleanup`: `drShield` string limits targets to that tribe; message keeps today's owner forms but says the type (`твоите дракони получават Щит!`).
  - `describe`: `Щит. Когато загуби Щита си: +N атака` comes from `brk` (append `<b>Ярост:</b> +N атака, когато загуби Щита си` after Щит); `csShield`: `<b>В началото на битката:</b> дай Щит на ${n>1?n+' дракона':'един дракон'} без Щит`; `bc.shield`: `<b>Боен вик:</b> дай Щит на ${n>1?'два':'един'} дракон${n>1?'а':''}`; `drShield` string: `<b>Последен дъх:</b> дай Щит на драконите си`.
  - `score`: `brk` adds `brk` when the minion has Shield; `bc.shield` adds `5 * min(n, unshielded dragons on board)`; `drShield` string adds `2 × same-type count`. `tribeBonus`: `csShield` adds `kin * 2.5` (capped at `csShield` targets × 4); a dragon on a board with a `csShield` leader gets +2.
- [ ] **Step 4:** Run `node tools/cards-test.js` → all ✅; `node tools/balance.js crash` → ok.
- [ ] **Step 5:** Commit `index.html tools/cards-test.js`: "Dragon mechanics: Ярост, Shield leader and Battlecry, dragon Deathrattle Shield".

### Task 3: The 9 new dragons

**Files:** Modify `index.html` (`T`).

**Interfaces:**
- Consumes: Task 2 fields.
- Produces ids: `spark` ⚡ Искрица, `stardrake` 🌟 Звездно драконче, `hala` 🌪️ Хала, `icedrake` 🧊 Леден дракон, `dqueen` 👸 Драконова царица, `thunder` 🌩️ Гръмотевичен дракон, `lamia` 🐍 Ламя, `meteor` ☄️ Метеорен дракон, `crystal` 💎 Кристален дракон. Stats and effects exactly as the spec's dragon table; `crystal` is `csShield: 6` (all other dragons).

- [ ] **Step 1:** Add the 9 entries to `T` with `tr:'dragon'`, grouped by tier with the existing cards.
- [ ] **Step 2:** `cards-test.js`: `check('dragons: 16 in the shop', …)` counts `POOL` ids with `tr==='dragon'` === 16; `check('no repeated emoji in the shop')` over `POOL`, and none of ❄️ ⚔️ 👑.
- [ ] **Step 3:** Run tests → ✅; crash test → ok.
- [ ] **Step 4:** Browser pane: load `?v=N`, confirm `typeof T.crystal === 'object'`, put all 9 (and a golden of each, via `makeGolden`) in `G.shop`/`p.board`, run the CLAUDE.md text-fit snippet → `[]`. Play one fight with `spark` + `dqueen` + `crystal` and screenshot the frame where a Shield breaks (pause animations at 300 ms). Load a fresh `?v=N` after.
- [ ] **Step 5:** Commit: "Nine new dragons".

### Task 4: Undead mechanics (Deathrattle buff, Reborn leader, give Reborn)

**Files:** Modify `index.html`; Test `tools/cards-test.js`.

**Interfaces:**
- Produces fields: `drBuff: {a,h}` (when it dies, other same-type friends +a/+h for the fight), `rebornBuff: {a,h}` (when another same-type friend comes back with Reborn, it gets +a/+h; several leaders stack), `csReborn: number` (start of combat, the N leftmost other same-type minions without Reborn get `reborn = true`). All doubled in `makeGolden` (Task 2 already wired it). `leadsTribe` returns the tribe for all three.

- [ ] **Step 1: Write the failing tests:**
  - `drBuff`: a dying `{drBuff:{a:2,h:2},tr:'undead'}` → in its cleanup frame other undead are +2/+2, non-undead unchanged, `fx` `'+2/+2'` on each; message contains `получават +2/+2` with the right owner form for `'Ти'`, `'Твоят призрак'`, a bot name.
  - `rebornBuff`: board `[digger, bone]`; when `bone` comes back its stats are base attack + 2 / 1 + 2; message contains `(⚰️ Гробокопач: +2/+2)`.
  - `csReborn`: leftmost other undead without Reborn gets `reborn`; start `fx` shows `'👻'` on it (extend the start-of-combat diff in `simulate` to Reborn); no target → no message.
  - Full board: 7 undead incl. `lich` + reborn minions + `bgeneral` dying together → no frame has more than 7 per side.
- [ ] **Step 2:** Run → ❌.
- [ ] **Step 3: Implement** in `cleanup` (drBuff after deaths are known, applied to `out`; rebornBuff in the reborn branch, counting living same-side leaders), `tribeStart` (csReborn; message `` `${emo} ${name} дава Възкръсване на ${names}!` ``), the start-of-combat diff (`!b.rb && m.reborn` → `'👻'`), `describe` (`<b>Последен дъх:</b> другите ти немъртви +A/+H`; `Когато друг твой немъртъв възкръсне, получава +A/+H`; `<b>В началото на битката:</b> дай Възкръсване на ${n>1?n+' немъртви':'един немъртъв'}`), `score`/`tribeBonus` (drBuff `kin × (a+h) × 0.75`; rebornBuff `rebornKin × (a+h)`; csReborn `min(n, kin) × 3`; an undead on a board with these leaders gets +2).
- [ ] **Step 4:** Run → ✅; crash test → ok.
- [ ] **Step 5:** Commit: "Undead mechanics: Deathrattle buff, Reborn leader, give Reborn".

### Task 5: The 9 new undead

**Files:** Modify `index.html` (`T`).

**Interfaces:**
- Produces ids: `rat` 🐀 Чумав плъх (`drBuff:{a:1,h:0}`), `spider` 🕸️ Пепелив паяк, `wisp` 👻 Блуждаещ дух, `digger` ⚰️ Гробокопач (`rebornBuff:{a:2,h:2}`), `pumpkin` 🎃 Тиквеноглав конник, `witch` 🩸 Кървава вещица (`drBuff:{a:2,h:2}`), `bgeneral` 🗡️ Костен генерал (`dr:{s:'skel',c:2}`), `shade` 🌑 Нощна сянка, `kingdead` 🌘 Кралят на мъртвите (`csReborn:1`). Stats as the spec's undead table, `tr:'undead'`.

- [ ] **Step 1:** Add the entries. Note: the name "Блуждаещ дух" must never be built into "Призрак на …" text.
- [ ] **Step 2:** Test `undead: 15 in the shop`; rerun the emoji test.
- [ ] **Step 3:** Run tests + crash → ✅.
- [ ] **Step 4:** Browser pane: text-fit (normal + golden) → `[]`; screenshot a fight with `digger` + `bone` + `witch` at the reborn frame. Fresh `?v=N` after.
- [ ] **Step 5:** Commit: "Nine new undead".

### Task 6: Beasts — self growth, 5 new beasts, removals and retypes

**Files:** Modify `index.html`; Test `tools/cards-test.js`.

**Interfaces:**
- Produces field `grows: {a,h}` (start of your turn: this minion permanently +a/+h), handled in `tribeTurn` with the same `addFx`/message path as `ts` (`` `${emo} ${name} расте!` ``; several → `` `${p.human?'твоите':'моите'} N миньона растат!` `` — reuse the existing `got` map so one toast covers both `ts` and `grows`).
- Produces ids: `squirrel` 🐿️ Катеричка (`grows:{a:1,h:1}`), `rabbit` 🐇 Заешка майка (`dr:{s:'bunny',c:2}`), token `bunny` 🐰 Зайче 1/1 `tok:true, tr:'beast'`, `calf` 🐘 Слонче (`grows:{a:1,h:2}`), `bison` 🦬 Бизон (`taunt`, `grows:{a:1,h:1}`), `sabre` 🐅 Саблезъб тигър (`bc:{all:true,tr:'beast',a:2,h:2}`), `leopard` 🐆 Леопард (`grows:{a:2,h:2}`).
- Removes `mammoth`, `kraken`, `gator`, `titan` from `T`. Removes `tr` from `crab`, `hawk`, `turtle`.

- [ ] **Step 1: Write the failing tests:** `grows` adds stats once per `turnStart(p)` and puts `addFx` on the minion; golden doubles; `score` values `grows` as `(a+h) × min(3, max(0, 10 - G.round))`; counts: beasts 16, dragons 16, undead 15, typeless 16, `POOL.length === 63`; removed ids are `undefined`; `crab/hawk/turtle` have no `tribe`.
- [ ] **Step 2:** Run → ❌.
- [ ] **Step 3: Implement** `grows` in `tribeTurn`, `describe` (`<b>В началото на хода:</b> получава +A/+H завинаги`), `score`; add/remove/retype the cards. Grep for any other use of the removed ids (`grep -n "mammoth\|kraken\|gator\|titan" index.html tools/*.js`) and fix them.
- [ ] **Step 4:** Run tests + crash → ✅.
- [ ] **Step 5:** Browser pane: text-fit (normal + golden) → `[]`; play to round 3 with a `squirrel` on the board and screenshot the start-of-turn glow + toast. Fresh `?v=N` after.
- [ ] **Step 6:** Commit: "Beasts grow: five new beasts, big bodies removed, three beasts made typeless".

### Task 6b: Typeless amplifiers (only after the user approves the list in the spec)

**Files:** Modify `index.html`; Test `tools/cards-test.js`.

**Interfaces:**
- Produces `echoCount(board, kind: 'dr'|'cs'|'ts'): number` — 1 with no amplifier, 2 with one, 3 if any is golden (copies don't stack past that).
- Produces fields `echo: 'dr'|'cs'|'ts'` and `fullReborn: true`; ids `ringer` 🔔 Старият звънар (`echo:'dr'`), `angel` 🕊️ Ангел на втория шанс (`fullReborn`), `drummer` 🥁 Бойният барабанчик (`echo:'cs'`), `dawn` 🌅 Жрицата на изгрева (`echo:'ts'`); all typeless.

- [ ] **Step 1: Write the failing tests:** with `ringer`, a dying `nest` summons 2 tokens (golden ringer: 3), still capped at 7; with `drummer`, `lion` gives +2/+2 (hero powers unchanged); with `dawn`, `turnStart` gives `squirrel` +2/+2 and `hen` +2 gold; with `angel`, a reborn `bone` returns at full base health (golden angel: +1/+1 more); counts: typeless 20, `POOL.length === 67`.
- [ ] **Step 2:** Run → ❌.
- [ ] **Step 3: Implement** `echoCount` and loop the existing Deathrattle / start-of-combat / start-of-turn code that many times (messages once, with `(×2)` appended); `fullReborn` in the reborn branch; `describe` lines (`Твоите <b>Последни дъхове</b> се задействат два пъти`, golden `три пъти`; `Твоите миньони с <b>Възкръсване</b> се връщат с пълен живот`; `Ефектите <b>В началото на битката</b> на миньоните ти се задействат два пъти`; `Ефектите <b>В началото на хода</b> на миньоните ти се задействат два пъти`); `score`: each adds the value of the effects it doubles on the current board (sum of the matching parts of `score`/`tribeBonus` for those minions), so bots and the hint want them only when the board fits.
- [ ] **Step 4:** Run tests + crash → ✅. Browser text-fit (normal + golden) → `[]`.
- [ ] **Step 5:** Commit: "Four typeless amplifiers".

### Task 7: Balance pass, docs, hand-off to the user

**Files:** Modify `index.html` (stats only), `HANDOFF.md`, `index.html` welcome text only if a new keyword needs a line.

- [ ] **Step 1:** `node tools/cardvalue.js 4 3000` → every leader/support card's "Effect adds" in about +8…+16; tune stats (not effects) of outliers, re-run.
- [ ] **Step 2:** `node tools/types.js 800 1` → dragons and undead each ≥ ~12% of bot boards; beasts ≤ 1.5× either. If missed after stat tuning, record the numbers (the fix is the follow-up bot "engine" skill, not part of this plan).
- [ ] **Step 3:** `node tools/balance.js all` → compare with targets in CLAUDE.md. **If Normal hint-follower < ~12% wins, stop and report to the user** with the options from the spec (accept; soften `BOT_EDGE`/`EDGE_FROM`; 2-of-3 types rotation; trim cards). Never player-side help.
- [ ] **Step 4:** Update HANDOFF.md: card counts and styles, the 8 mechanics (field names, where they fire), removed/retyped cards, the three tool scripts, and the new balance tables.
- [ ] **Step 5:** Re-check Bulgarian grammar of every new message for player, ghost and bot; load a fresh `?v=N`.
- [ ] **Step 6:** Commit: "Balance pass for the type rework". Report the tables to the user and ask whether to publish (push).
