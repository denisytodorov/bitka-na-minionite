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
| Data | `T` (minion table; `tok:true` = summoned only), `POOL`, `UPCOST`, `MAXT`, `SHOPSZ`, `BUY`, `MAXB`, `START_HP` |
| Difficulty | `DIFF` (0 Лесно / 1 Нормално), `BOT_EDGE`, `EDGE_FROM`; bot mistakes via `blunder` in `aiTurn`; half damage in `finishCombat` |
| Shared mechanics | `buyInto` (Battlecry + triple merge + sets `pendingDiscover`), `makeGolden`, `copiesOf`, `discoverOptions`, `freezeWorthy` (❄️ freeze rule), beasts: `beastsIn`, `beastBonus`, `turnStart`, `beastStart` |
| AI | `BOTS` pool (skills `sk`: curve/roll/triples/trim/position; `CURVE`, `pickBots`, `BOT_POOL`), `score` (the bots' "brain"), `aiTurn` (pushes Bulgarian thoughts via `say`), `getHint` (the player's 💡 advisor, same scoring) |
| Heroes | `HEROES`, `HERO_LIKES`, `applyHero`, `upPrice`, `refreshCost`/`useRefresh`, `powerReady`/`usePower`, `heroStart` (in `simulate`), `botPickHero` |
| Flow | `newGame` (ends in `G.phase='hero'`) → `act('hero', i)` → `startRound` → player `act(...)` → `endTurn` (bots, pairing, `simulate`) → `play` (frames) → `finishCombat` → results/over |
| Render | `render` = `renderSide` + `renderMain`; `cardHTML(m, opts)`; `discoverHTML`; `animateHit` |
| Combat | `simulate(A, B, nameA, nameB)` returns `{frames, win, left}`. Per attack: highlight frame → hits frame (animated) → cleanup frame |

**Rule:** put new mechanics in shared functions (like `buyInto`) so the bots and the player both get them. Every buff must also show the gold glow + pop (`addFx` in the shop, a frame `fx` map in fights). Then give the bots a thought line explaining what they did. The bots' visible reasoning is the "how AI works" showcase.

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
Paste this into `javascript_tool`. It plays full games as a hint-follower (`'hint'`) or as a weak player (`'naive'`: buys whatever is first).
```js
function sim(diff, style, n, hero){   // hero: optional HEROES key to force the player's hero
  DIFF = diff; const places = [];
  for (let g = 0; g < n; g++){
    newGame(); let guard = 0;
    if (G.phase === 'hero'){ if (hero) G.heroOpts[0] = hero; act('hero', 0); }
    while (G.phase !== 'over' && guard++ < 60){
      const p = human(); let k = 0;
      while (k++ < 30){
        if (G.discover){ act('discover', 0); continue; }
        if (style === 'naive'){ if (p.gold >= 3 && G.shop.length && p.board.length < 7) act('buy', 0); else break; continue; }
        const h = getHint();
        if (h.idx !== undefined) act('buy', h.idx); else if (h.sell !== undefined) act('sell', h.sell);
        else if (h.act === 'upgrade') act('upgrade'); else if (h.act === 'refresh') act('refresh');
        else if (h.act === 'power') act('power'); else if (h.act === 'freeze'){ act('freeze'); break; } else break;
      }
      endTurn(); clearTimeout(G.timer); finishCombat();
      if (G.phase === 'results') act('next');
    }
    places.push(human().place);
  }
  clearTimeout(G.timer);
  return `${diff ? 'Normal' : 'Easy'} ${style}: 1st..4th = ${[1,2,3,4].map(k => places.filter(x => x === k).length).join(' / ')}`;
}
[sim(0,'hint',30), sim(0,'naive',30), sim(1,'hint',40), sim(1,'naive',30)]
```
**Targets** (current tuning):

| Setting | Target |
|---|---|
| Easy, hint-follower | wins over half the games (~57%), never 4th |
| Easy, weak player | mostly 2nd–3rd, rarely 4th |
| Normal, hint-follower | ~15–20% wins (the user wants it hard), 4th ~10% |
| Normal, weak player | mostly loses (that's fine) |

**Never add player-side help (bonus gold, cheaper costs) to rebalance:** the user prefers a harder game. If a mechanic makes the game too easy, strengthen the bots; if it makes it much harder, tell the user and let them choose. Tuning knobs: `BOT_EDGE` / `EDGE_FROM` (Normal), the bot blunder rate (Easy), the `BOTS` pool. Report the numbers to the user in a table.

**Crash test:** run a few thousand random `simulate()` fights and check that no board ever exceeds 7:
```js
for (let i = 0; i < 2000; i++){ const mk = () => Array.from({length: 1 + rnd(7)}, () => make(pick(POOL))); const r = simulate(mk(), mk(), 'Ти', 'Бот'); if (r.left[0].length > 7 || r.left[1].length > 7) throw 'overflow'; }
```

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
3. Run the crash test (and the balance check only if the user asks), and screenshot the new UI at a normal laptop width.
4. Re-check Bulgarian grammar for both the player and bot versions of any new sentence.
5. Load a fresh `?v=N` for the user, and update HANDOFF.md if features or balance changed.
