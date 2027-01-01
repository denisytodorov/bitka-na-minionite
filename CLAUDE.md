# Битка на миньоните – working notes for Claude

The game is a single file: `index.html` (HTML + CSS + JS, no build, no dependencies).
For what's in the game and the current balance numbers, read **HANDOFF.md** first, and keep it updated when features change.

## Who it's for (shapes every decision)
- **Audience:** the user's dad, who plays when he's bored of Battlegrounds. He finds that game hard and plays **on mute**.
- **Keep it simple and forgiving:** prefer things that make the game friendlier or more satisfying to watch over depth. No sound.
- **All visible text is Bulgarian.** Code comments can be English or Bulgarian.
- **Work style:** the user likes small, incremental improvements. Propose 2 options and recommend one, rather than a long list.

## Code map (search for these names)
| Area | Names |
|---|---|
| Data | `T` (minion table; `tok:true` = summoned only, `tr` = type), `TRIBES` (type names + Bulgarian forms), `POOL`, `UPCOST`, `MAXT`, `SHOPSZ`, `BUY`, `MAXB`, `START_HP` |
| Difficulty | `DIFF` (0 Лесно / 1 Нормално), `BOT_EDGE`, `EDGE_FROM`; bot mistakes via `blunder` in `aiTurn`; half damage in `finishCombat` |
| Shared mechanics | hand: `buyInto` (to the hand + triple merge over hand + army + sets `pendingDiscover`), `playCard` (hand → army, fires the Battlecry / `G.pick`), `botPlayHand`, `handOf`, `ownedOf`, `MAXH`; `makeGolden`, `copiesOf`, `discoverOptions`, `freezeWorthy` (❄️ freeze rule), types: `tribeIn`, `leadsTribe`, `tribeBonus`, `turnStart`/`tribeTurn`, `tribeStart`, `tribeThought`; Възкръсване (`reborn`) in `cleanup` inside `simulate` |
| AI | `BOTS` pool (skills `sk`: curve/roll/triples/trim/position; `CURVE`, `pickBots`, `BOT_POOL`), `score` (the bots' "brain"), `aiTurn` (pushes Bulgarian thoughts via `say`), `getHint` (the player's 💡 advisor, same scoring) |
| Heroes | `HEROES`, `HERO_LIKES`, `applyHero`, `upPrice`, `refreshCost`/`useRefresh`, `powerReady`/`usePower`, `heroStart` (in `simulate`), `botPickHero` |
| Flow | `newGame` (ends in `G.phase='hero'`) → `act('hero', i)` → `startRound` → player `act(...)` → `endTurn` (bots, pairing, `simulate`) → `play` (frames) → `finishCombat` → results/over |
| Render | `render` = `renderSide` (opponents + `handHTML`, the hand lives in the left panel) + `renderMain`; `cardHTML(m, opts)`; `discoverHTML`; `animateHit` |
| Combat | `simulate(A, B, nameA, nameB)` returns `{frames, win, left}`. Per attack: highlight frame → hits frame (animated) → cleanup frame |

**Rule:** put new mechanics in shared functions (like `buyInto`) so the bots and the player both get them. Every buff must also show the gold glow + pop (`addFx` in the shop, a frame `fx` map in fights). Bot thoughts (`say` in `aiTurn`, stored on `p.thoughts`) are **no longer shown** (Dec 31: the user removed them to free space, since nobody read them). The code still writes them, so a thought line for a new mechanic is optional; don't add UI for them unless asked.

## Bulgarian text rules
- **The player** is `name:'Ти'`. Sentences about the player need 2nd-person verbs: `Ти атакуваш / печелиш / поемаш`. Bots get 3rd person: `атакува / печели / поема`. Check `x.human` and branch.
- **Never build** `'Призрак на ' + name` (or similar) where the name can be `'Ти'`; that produced "Призрак на Ти". Use `'Твоят призрак'`.
- **Plurals:** use `dmgWord(n)` (`щета` / `щети`).
- **Lady Logic** (Лейди Логика) is female; avoid gendered past forms for bots, or phrase neutrally (e.g. "отпада от играта").
- **Long text:** Bulgarian strings are long. After adding minions or effects, check that card text fits (see Testing).

## Testing in the Browser pane (important quirks)
- **Forcing a reload:** navigating to the same URL, or calling `location.reload()`, often **does not reload**. Navigate to `file:///C:/Users/denis/OneDrive/Desktop/Battlegrounds/index.html?v=N` with a new N each time. Confirm the new code loaded by checking `typeof <newGlobal>` before testing.
- **Don't wipe the user's game:** the user may be playing in the pane, and JS tests call `newGame()` and wipe their game. When you finish, load a fresh `?v=N` so they get the welcome screen.
- **The welcome screen:** `#intro` is open until a difficulty is clicked. In tests use `document.querySelector('[data-act=start][data-i="0"]')?.click()` (note the `?.`).
- **Avoid `confirm()`:** `act('end')` calls `confirm()` when the board is empty. In tests call `endTurn()` directly.
- **Timers:** always `clearTimeout(G.timer)` before calling `finishCombat()` manually, or the timer fires on a stale state.
- **Screenshotting an animation:** run `document.getAnimations().forEach(a => { a.pause(); a.currentTime = 300; })`, then take the screenshot.
- **Text-fit check:** compare `.tx` bottom against the card bottom. `scrollHeight > clientHeight` gives false positives because the stat circles stick out.
  ```js
  [...document.querySelectorAll('.card')].filter(c => c.querySelector('.tx').getBoundingClientRect().bottom > c.getBoundingClientRect().bottom - 14).map(c => c.title)
  ```

## Balance check: run only when the user asks (they said not to run it after every change)
Use the **/balance** skill (`.claude/skills/balance/SKILL.md`). It runs `node tools/balance.js` (modes: `overall`, `heroes`, `crash`, `all`; options `--n`, `--hero`), which plays full games headlessly in Node from the current `index.html`: no browser, so no timeouts and no wiped game in the pane. A full run takes ~10 s with 300–400 games per row. Its simulated players: a hint-follower (`getHint`, follows freeze too) and a weak player who buys whatever is first.

**Targets** (current tuning):

| Setting | Target |
|---|---|
| Easy, hint-follower | wins over half the games (~57%), never 4th |
| Easy, weak player | mostly 2nd–3rd, rarely 4th |
| Normal, hint-follower | ~15–20% wins (the user wants it hard), 4th ~10% |
| Normal, weak player | mostly loses (that's fine) |

**Never add player-side help (bonus gold, cheaper costs) to rebalance:** the user prefers a harder game. If a mechanic makes the game too easy, strengthen the bots; if it makes it much harder, tell the user and let them choose. Tuning knobs: `BOT_EDGE` / `EDGE_FROM` (Normal), the bot blunder rate (Easy), the `BOTS` pool. Report the numbers to the user in a table.

**Crash test:** `node tools/balance.js crash` (5000 random fights; fails if a board ever exceeds 7).

**Other tools** (all load the game through `tools/load-game.js`): `node tools/cards-test.js` (mechanic tests; run after any change to a mechanic), `node tools/cardvalue.js [K] [N] [ids…]` (what a type card's effect is worth in fights), `node tools/types.js [games] [diff]` (which types final boards end up as).

## Publishing (GitHub Pages)
- Live game (the dad's link): https://denisytodorov.github.io/bitka-na-minionite/
- Repo: https://github.com/denisytodorov/bitka-na-minionite (public, branch `main`, Pages serves the repo root).
- **To publish a change:** `git add -A && git commit -m "..." && git push`. Pages rebuilds in about a minute.
  Check the build with `gh api repos/denisytodorov/bitka-na-minionite/pages/builds/latest --jq .status` (wait for `built`).
- `gh` is at `C:\Program Files\GitHub CLI\gh.exe` (may not be on PATH in Bash). It is logged in from the app's Terminal panel, and it is also git's credential helper.
- Publish only when the user asks, or after a change they asked for has passed the checklist below. The repo is public.

## Checklist for a typical change
1. Edit `index.html`, in shared functions where possible.
2. Load `?v=N` and confirm the new code is live.
3. Run `node tools/balance.js crash` (and the balance check only if the user asks), and screenshot the new UI at a normal laptop width.
4. Re-check Bulgarian grammar for both the player and bot versions of any new sentence.
5. Load a fresh `?v=N` for the user, and update HANDOFF.md if features or balance changed.
