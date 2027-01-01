# Битка на миньоните – handoff notes

A single-file auto-battler in the style of Battlegrounds (`index.html`, no build, no dependencies; double-click it to play).
It's made for the user's dad, who plays when he's bored of Battlegrounds. He finds the real game hard and plays on mute.
**Keep it simple and forgiving, keep all text in Bulgarian, no sound, and improve it bit by bit.**

## What's in the game
- **Players:** you and 3 bots, 30 health each, last one standing wins.
- **Gold:** 3 in round 1, then +1 per round, up to 10. Minions cost 3, Refresh costs 1, selling gives 1.
- **❄️ Freeze (Замрази):** a free toggle button next to Refresh. A frozen shop (`G.frozen`) is kept for the next round, then unfreezes. Refresh unfreezes; upgrading keeps the frozen cards. Frozen cards look icy blue with a ❄️ (`.card.frozen`, `#shopRow.frozen`, `button.ice`). Shared rule `freezeWorthy(p, shop)`: freeze if a shop minion completes a triple, or scores 4+ above your best minion. The 💡 hint suggests it when you cannot buy (`act:'freeze'`). Bots with Опит ●●○ or ●●● freeze with the same rule (`p.frozen` holds their shop; their next `aiTurn` starts from it, thought lines start with ❄️).
- **Shop tiers 1–5:** shop size is 3/4/4/5/5 by tier. Upgrade costs 5/7/8/9 and drops by 1 each round.
- **Minions:** 68 in the shop, plus summoned tokens (`T` table). Keywords: Провокация (Taunt), Щит (Shield), Боен вик (Battlecry), Последен дъх (Deathrattle), Възкръсване (Reborn). Max 7 on the board. You can reorder with ◀ ▶; the leftmost attacks first.
- **Minion types (`tr` in `T`, `m.tribe` on a minion, names and Bulgarian forms in `TRIBES`):** 🐾 Зверове (16 in the shop), 🐉 Дракони (16), 💀 Немъртви (15), typeless 21. Cards show a coloured pill with the type name only (no emoji: at that size it looked like two dots, and "Немъртъв" with an emoji ran under the stat circles). Shared rules: leaders (`cs` start of combat, `ts` start of turn, `grow` on death) buff **their own type**; a Battlecry with `bc.tr` buffs that type. Helpers: `tribeIn`, `leadsTribe`, `tribeTurn`, `tribeStart`, `tribeBonus` (AI score), `tribeThought` (bot lines start with the type's emoji).
- **Chosen Battlecry targets (Jan 1):** cards with `bc.pick` let the player click which friend gets the buff: 🤺 Щитоносец (new, t2 2/3, Battlecry: Провокация and +2 health to a chosen friend; `bc.taunt`), 🧙 Архимаг (Провокация and Щит; golden: the chosen one plus the next best) and 📯 Весел оръженосец (+1/+1). After buying, `buyInto` sets `G.pick = {m, best}`; the board shows gold frames on the minions you can pick (greyed-out others, hidden ◀ 💰 ▶ buttons), a gold box above the board says what the minion gets, and on Easy the advisor's pick is green. `act('pick', i)` fires `fireBattlecry(p, m, chosen)`; every other shop action waits. No prompt when only one friend qualifies or the buy makes a golden triple (then the auto pick is used). Bots and the auto pick use `pickOrder`: leaders and amplifiers last (`isSupport`), then most health for Taunt/Shield, otherwise the biggest minion. `endTurn` resolves a pick left open. The user asked for this because random targets broke Deathrattle plans.
- **Type rework (Dec 31, branch `minion-types`):** the user wanted the three types at roughly equal counts, each with its own style. Spec: `docs/superpowers/specs/2026-12-31-minion-types-design.md`.
  - **🐉 Dragons = Щит.** New: ⚡ Искрица (t1 1/1 Щит, Ярост +2), 🌟 Звездно драконче (t1 1/2 Щит), 🌪️ Хала (t2 3/3, Battlecry: Щит to the strongest other dragon), 🧊 Леден дракон (t2 2/2 Щит Провокация), 👸 Драконова царица (t3 3/4, start of combat: Щит to 2 dragons), 🌩️ Гръмотевичен дракон (t3 3/3 Щит, Ярост +3), 🐍 Ламя (t4 4/6 Провокация, Deathrattle: Щит to your dragons), ☄️ Метеорен дракон (t4 5/3 Щит, Ярост +4), 💎 Кристален дракон (t5 6/7, start of combat: Щит to all other dragons). **Ярост** (`brk`): +N attack when its Щит breaks (`angry` list in `hit`, shown in the cleanup frame).
  - **💀 Undead = Последен дъх and Възкръсване.** New: 🐀 Чумав плъх (t1 1/2, Deathrattle: other undead +1 attack), 🕸️ Пепелив паяк (t1 1/1 Провокация Възкръсване), 👻 Блуждаещ дух (t2 2/3 Възкръсване), ⚰️ Гробокопач (t2 2/3, other undead come back from Възкръсване with +2/+2), 🎃 Тиквеноглав конник (t3 3/3 Възкръсване), 🩸 Кървава вещица (t3 3/4, Deathrattle: other undead +2/+2), 🗡️ Костен генерал (t4 4/4, Deathrattle: 2 skeletons), 🌑 Нощна сянка (t4 5/3 Възкръсване), 🌘 Кралят на мъртвите (t5 6/6, start of combat: Възкръсване to one undead). Fields: `drBuff`, `rebornBuff`, `csReborn`.
  - **🐾 Beasts = grow and swarm.** New: 🐿️ Катеричка (t1 1/1), 🐘 Слонче (t3 2/4 +1/+2), 🦬 Бизон (t4 4/5 Провокация), 🐆 Леопард (t5 5/5 +2/+2), all grow every turn (`grows`, in `tribeTurn`); 🐇 Заешка майка (t1 1/2, Deathrattle: two 🐰 Зайче 1/1); 🐅 Саблезъб тигър (t5 6/5, Battlecry: other beasts +2/+2). Removed big bodies: Мамут, Кракен, Алигатор, Титан. Рак, Ястреб and Костенурка lost their type.
  - **Typeless amplifiers (t4–t5, like the real game's Baron/Brann type):** 🔔 Старият звънар (t4 2/5, Deathrattles trigger twice), 🕊️ Ангел на втория шанс (t4 3/5, Възкръсване brings back full health), 🥁 Бойният барабанчик (t5 3/6, start-of-combat effects trigger twice), 🌅 Жрицата на изгрева (t5 3/6, start-of-turn effects trigger twice). Golden: three times. Helper `echoCount(board, kind)`, AI value `ampValue`.
  - Text helpers: `buffText` ("+1 атака" instead of "+1/+0"), `ownerOf` ("твоите" / "на твоя призрак").
- **🐉 Dragons (Dec 31):** Бурен дракон, Древен змей, Слънчев феникс became dragons. New: 🥚 Драконово яйце (t1 0/3, Последен дъх: 🦎 Драконче 3/2), 🦖 Зъбат дракон (t2 3/2 Щит), 🦕 Дълговрат дракон (t3 3/5 Провокация), 🧝 Драконов ездач (t3 3/3, not a dragon, Battlecry: other dragons +2/+1), 🌋 Вулканов дракон (t4 4/5, start of combat: other dragons +2 attack).
- **💀 Undead and Възкръсване (Dec 31):** Костен лич and its Скелет tokens became undead. New: 🦴 Кокалест войник (t1 2/1), 🧛 Вампир (t2 3/2), 🪦 Гробищен страж (t3 2/4 Провокация), all with Възкръсване; 🕯️ Некромант (t3 3/4, not undead, Battlecry: other undead +1/+2); 🦇 Граф Нощ (t4 4/4, grows +1/+1 when another undead dies, so a reborn minion feeds it twice); ☠️ Рицар на смъртта (t5 6/6 Провокация, Възкръсване). **Възкръсване** (`reborn`): handled in `cleanup` in `simulate`; the minion comes back once in the same spot as a fresh copy (golden stays golden) with 1 health, a 👻 pop and the line "X възкръсва с 1 живот!". `score` adds base attack + 1. Smart bots (`position`) put reborn minions with the Deathrattle ones. The welcome screen explains the keyword.
- **🐾 Beasts (Зверове), the first minion type** (tokens Пиленце and Голяма попова лъжичка are beasts too). Three synergy minions, each with a different trigger:
  - 🤠 Звероукротител (tier 2, 2/3, not a beast): Battlecry, other beasts +1/+1 (`bc.beast`, handled in `buyInto`).
  - 🦁 Лъв вожд (tier 3, 3/4, beast): at the start of combat, other beasts +1/+1 (`cs:{a,h}`, `tribeStart` in `simulate`; glows in the same frame as the hero buffs, labels are merged, e.g. "+2/+2"). Was +1 attack until Dec 31; `cs.h` is optional, so Вулканов дракон still gives attack only.
  - 🦌 Горски елен (tier 4, 4/4, beast): at the start of your turn, other beasts get a permanent +1/+1 (`ts`, `turnStart` in `startRound`; the player sees the glow and a toast, bots say it in their thoughts).
  - Golden versions double the effect. AI: `tribeBonus` adds synergy points to `score`, and also protects leaders when bots and the hint choose what to sell. Bot thought lines start with the type's emoji (`tribeThought`), and the 💡 hint explains type buys and Възкръсване.
  - Bots only lean into a type when a leader shows up (before Dragons/Undead, about 1 in 9 final bot boards had 4+ beasts). Next idea: a hero per type (e.g. Повелител на зверовете).
- **Economy minions:** 🐓 Златна кокошка (tier 1, 1/2, beast, `gold:1`): +1 gold at the start of your turn (in `turnStart`, glow "+1 💰", toast). 💰 Сандък с монети (tier 2, 0/4 Провокация, `sell:3`): sells for 3 (`sellValue`; the sell button shows "💰 +3"). Bots cash in a chest bought in an earlier round at the start of their turn, and the 💡 hint suggests selling it when that lets you buy something good. `score` values the hen by rounds left (`10 - round`).
- **Tier-5 minions with new effects:** 🦍 Сребърна горила (5/6 beast, `grow`): when another friendly beast dies in a fight, it gets +2/+2 (was +1/+1 until Dec 31). 🐢 Древна костенурка (4/8 Провокация, beast, `drShield`): Deathrattle, all friends get Shield. Both are handled in `cleanup` inside `simulate`, with a short `quick` fx frame. 🧙 Архимаг (4/6, `bc.give`): Battlecry, the strongest friend without Shield gets Провокация and Щит (golden: two friends).
- **Grammar note:** many minions are feminine (кокошка, костенурка, горила, жаба), so sentences about a minion avoid gendered adjectives and pronouns (no "е по-силен", no "купувам го").
- **Drag and drop** (pointer events, so mouse and touch both work): shop → army buys and inserts at the drop spot (`act('buy', i, at)`), army → shop sells, army → army reorders (`act('move', i, at)`). Clicking still works; a move under 8px counts as a click. Code: `dropInfo`, `endDrag`, CSS `.drop-buy/.drop-sell/.drop-move`, `.dragghost`.
- **Status bar (`.pbar`):** health, shop level and gold sit in a big bar right above the shop buttons (play-test feedback: the top header was too far away). The header keeps difficulty, hero, round and health.
- **Shield look (Dec 31):** Щит is a blue glowing ring (`.card.shield`: white + blue ring, outer and inner blue glow). The old pale-yellow glow blended into golden cards. `.card.frozen.shield` repeats it, because the frozen style's own glow used to hide the Shield in a frozen shop. The welcome screen says "синьо сияние".
- **Bigger play area (Dec 31, user: "needs to be bigger overall, especially font"):** cards 118×168 → 138×196 (emoji 48px, name 14.5px, text 11.5px, stat circles 38px), labels 15px, buttons 16px, status bar 23px, battle text 21px. Spacing was tightened so a full shop, buttons and a 7-card army still fit in one 1366×768 screen (the army row zooms to ~0.98). To keep 6 buttons on one row, the end button is now "⚔️ Към битката" (was "Край на хода и битка"; the hint says the same).
- **Fills big screens (Dec 31, user: "a lot of empty space on the left and right"):** the page is designed for 1366×768. Everything sits in `#app`, and `fitPage()` (on load and resize) sets `#app` zoom to `min(width/1366, height/768)`, never below 1 and with **no upper limit** (a 1.8 cap plus a 1600px layout max-width left big margins on the user's high-resolution screen, so both were removed). So a 1920×950 browser window gets ×1.24, 2560×1300 ×1.69, 3400×1730 ×2.25, and a laptop is unchanged. It never shrinks: smaller screens still use `fitRows` and may scroll. Because of the zoom, code that turns screen pixels into CSS pixels divides by `zoomOf(el)`: the attack lunge in `animateHit`, and the drag ghost (now appended to `#app`). `fitRows` measures with `offsetLeft/offsetWidth` so the zoom doesn't skew it. `.layout` has no max-width. `fitPage` returns early in the headless balance script.
- **One-line rows:** card rows never wrap. `fitRows()` (called at the end of `renderMain` and on resize) shrinks a row with CSS `zoom` if 7 cards don't fit.
- **Combat:** `simulate()` produces frames, played back step by step:
  - Wind-up: attacker glows gold, target glows red.
  - Lunge (`animateHit`): the attacker flies into the target, a 💥 bursts on impact, the target shakes.
  - Numbers: damage pops up, and the health number switches on impact (CSS variable `--impact`). Dying minions fade.
  - Controls: Fast and Skip buttons.
  - **Fight ending (`finale`, Dec 31, user picked it over shorter fights):** both sides have a portrait pill with health (`#pY` top = opponent, `#pX` bottom = you; `.portrait`). When the fight ends, each surviving winner flies at the loser's portrait one after another (💥 and a shake on each hit), then a big "-N 💔" pops into the loser's empty row (`.dmgpop`; it drops down from the top portrait and rises from the bottom one), the health counts down, and the message line says "Ти поемаш N щети!" / "X поема N щети!". Then `finishCombat` shows the results. Ties and ghost fights skip it. Skip during the ending goes straight to the results (`G.finale`). The damage formula lives in the shared `fightDamage(fight)`, which both `finale` and `finishCombat` use. It adds about 2–3 s to a fight (about 1.5 s on Fast).
- **Damage to the loser:** winner's tier + the tiers of the winner's surviving minions.
- **Pairing:** with an odd number of players alive, one fights a "ghost" copy of another player's army ("Твоят призрак" when it's yours).
- **Left panel (slimmed Dec 31, 300px → 220px):** each bot shows only name and health, shop level, hero and a mini army of emoji. The bots' thoughts, strategy text, "Опит" dots and the "Как мисли ИИ?" explainer were removed (the user said nobody used them, and the freed width lets 7 cards fit without shrinking at laptop size). `aiTurn` still fills `p.thoughts`, so they can come back (e.g. behind a 💭 button) if wanted.
- **Bots:** they score minions with `score()`: attack + health + keyword bonuses + triple bonus.
  - **Bot pool (`BOTS`, 7 bots, 3 random per game via `pickBots`).** Each has an `skill` level shown as "Опит ●●○" and a set of skills (`sk`) used in `aiTurn`:
    - ●○○ simple, current-state only: Ръждьо (aggressive), Проф. Байт (builder: always upgrades), Лейди Логика (balanced).
    - ●●○ Капитан Крива (`curve`: upgrades by the `CURVE` schedule: tier 2 on round 2, 3 on 5, 4 on 7, 5 on 9), Сврака (`triples` + `roll`: values pairs, refreshes to find the third), Механикус (`trim` + `roll` + `position`: swaps weak minions, spends spare gold on refreshes, smart ordering).
    - ●●● Гросмайстор: all of the above.
    - Every skill has its own thought line (📈 🔎 🎲 ♻️ 📐). `BOT_POOL` can restrict the pool for tests.
    - Strength (player follows hints on Normal vs 3 copies of one bot, 30 games, wins): simple bots 3–6, Сврака 2, Механикус 5, Капитан Крива 1, Гросмайстор 0.
- **Golden triples:** 3 copies merge into a golden minion (double base stats, keeps buffs). Golden effects are doubled: Battlecry and Beast numbers x2, and Deathrattles summon the **same number** of golden tokens with **double stats** (user's call: no room for 6 tokens; `dr.x = 2`). Battlecries were then nerfed (user's choice over "golden replaces the third copy"): Сова бард +2/+1 → +1/+1, Военен вожд +2/+2 → +1/+1 to all (body 3/4 → 4/5), Слънчев феникс +3/+3 → +2/+2. No Battlecry is bigger than +2/+2 now. With no hand, a golden Battlecry fires **at the moment of the merge** (`fireBattlecry` in `buyInto`), after the third copy's normal one. The reward is a pick of 1 of 3 minions from tier+1 (`discoverOptions`, `discoverHTML`). Bots get the same reward. The shop shows an "имаш N/3" counter.
- **Heroes (`HEROES`):** before round 1 you pick 1 of 3 random heroes (`G.phase === 'hero'`). Each bot also gets 3 and picks with its `likes` list (in `BOTS`), explaining the choice in its thoughts.
  - Passive: 💰 Търговец (+1 gold every round), 🏰 Архитект (upgrade costs 1 less), 🍀 Късметлия (+2 gold next round after a loss), 🛡️ Пазител (2 leftmost minions without Shield get Shield at combat start), 📣 Пълководец (+1/+1 to all at combat start), 🎺 Глашатай (Battlecries trigger twice), ❤️ Крепост (60 health), 🎯 Колекционер (shop always shows a minion you own, preferring the third of a pair). `refreshCost` is now always 1 (kept as a hook for a free-refresh hero).
  - Button, once per round: 🔨 Ковач (1 gold, random minion +1/+1), 🐔 Квачка (1 gold, summon a 1/1 Пиленце, which is a beast; 3 Пиленца make a golden triple).
  - **Every buff glows** (user's rule: "every buff that happens should be displayed this way"): the minion flashes gold, a big label pops up, and the changed stat circle pulses green. Shop: `addFx(p, m, text)` stores on `p.fx` (human only), and the shop render shows it once. It's used by Battlecries (summed, so Глашатай shows "+4/+4"), golden merges ("✨") and hero buttons. Fights: `heroStart` fills a frame's `fx` map (Пазител "🛡️", Пълководец "+1 ⚔️"), and `play()` holds that frame for 1.6s. CSS: `.buffed`, `.buffpop`, `.bfa/.bfh`. **New buff mechanics should call `addFx` too.** The button and the bot's thought show a running total (`p.powerTotal`, `powerTotalText`). The play-tester felt Ковач was weak, but sims put it at ~43% wins on Normal (random hero ~25%), so we made it more visible instead of stronger.
  - Shared helpers: `applyHero`, `upPrice`, `refreshCost`/`useRefresh`, `powerReady`/`usePower`, `shopIsWeak`, `heroStart` (called in `simulate`). Bots use the button with gold left over after buying. The 💡 hint suggests it too.
- **💡 Съвет (`getHint`):** recommends buy, sell, upgrade, refresh or end turn, using the bots' scoring, and highlights the matching card or button in green.
- **Difficulty (picked on the welcome screen, stored in `DIFF`):**
  - Easy: bots pick a random minion 50% of the time, and the player takes half damage.
  - Normal: bots make no mistakes and get +1 gold per round from round 8 (`BOT_EDGE=1`, `EDGE_FROM=8`; it was 5 before heroes).

## Balance
**Type rework (Dec 31, 67 shop minions; after the Ярост hit-back fix, 1200 games per row):** Easy hints 740/415/41/4 (62%), Easy weak 0/217/718/265, Normal hints 190/513/364/133 (16%), Normal weak 0/27/485/688. All on target. Final bot boards (Normal, 800 games, `node tools/types.js`): beasts 17%, dragons 14%, undead 13% (before: 34% / 7% / 3% / 57%). Heroes (player wins): Пълководец 29%, Глашатай 25%, Колекционер 22%, Търговец 17%, Пазител 17%, Архитект 16%, Ковач 13%, Крепост 12%, Късметлия 12%, Квачка 10%. In the balance pass Хала went 2/3 → 3/3, Драконова царица 1 → 2 shields, Кристален дракон 5/6 → 6/7 (dragons were at 12% of boards). `node tools/cardvalue.js` still rates the Щит effects low (+3…+5) because many dragons already have Щит; the growers measure low there too because it counts only 2 turns.

**Leader buff (Dec 31):** a headless card test (each card + 4 minions of its type + 2 others, 3000 fights against real Normal bot boards from rounds 7–9, compared with the same body without the effect) showed two weak leaders. Effect worth in win-rate points: Звероукротител +9, Драконов ездач +16, Некромант +14 (Battlecries measured bought last, their best case), **Лъв вожд +5**, Вулканов дракон +12, Граф Нощ +11, **Сребърна горила +6**, Горски елен +9 after 1 turn / +27 after 3. The user chose to buff the two weak ones: Лъв вожд +1 attack → +1/+1 (now +10), Сребърна горила +1/+1 → +2/+2 per death (now +13). `tribeBonus` now counts `cs.h` and the size of `grow`.
After the buff (400/200/400/200 games): Easy hints 233/149/16/2 (58%), Easy weak 0/39/111/50, Normal hints 61/143/138/58 (15%), Normal weak 0/3/82/115. All marked on target, but Easy weak finishes 4th in 25% of games (20% before, 15% before Dragons and Undead): worth watching. Heroes (Normal, player wins): Глашатай 23%, Пълководец 22%, Колекционер 21%, Търговец 18%, Архитект 18%, Пазител 16%, Ковач 15%, Квачка 15%, Крепост 12%, Късметлия 11%.

**Latest (after Dragons and Undead, 43 shop minions, Dec 31; 400/200/400/200 games):** Easy hints 230/150/18/2 (58% wins), Easy weak 0/46/113/41, Normal hints 57/167/129/47 (14%), Normal weak 0/7/85/108. All marked on target, but Normal hints dropped from 20% to 14% (more minions → fewer triples), and Easy weak finishes 4th a bit more often (15% → 20%).
Heroes (Normal, 300 games each, player wins / avg place): Глашатай 24% / 2.36, Пълководец 23% / 2.09, Колекционер 19%, Търговец 16%, Късметлия 15%, Пазител 15%, Архитект 14%, Крепост 13% (avg place 2.33), Квачка 10%, Ковач 9% (was 16%).

**Before Dragons and Undead (headless script, after the Battlecry nerf and the 5 new minions, 400/200/400/200 games):** Easy hints 235/149/16/0 (59% wins), Easy weak 0/31/140/29, Normal hints 78/149/132/41 (20%), Normal weak 0/13/86/101. All on target.
Heroes (Normal, 300 games each, player wins / avg place): Пълководец 28% / 2.05, Глашатай 28% / 2.26, Търговец 26% / 2.28, Колекционер 23% / 2.40, Пазител 18%, Късметлия 17%, Ковач 16%, Архитект 15%, Квачка 14%, Крепост 13% (but avg place 2.27).

### Older numbers (browser runs, 40–120 games, after Beasts + Freeze + hero buffs)
The user chose a **harder game**: no extra help for the player ("dont gold cheat for the human player - I would rather the game be harder"). So the smart bots made Normal harder on purpose.

| Setting | 1st | 2nd | 3rd | 4th |
|---|---|---|---|---|
| Easy, follows hints (80 games) | 48 | 30 | 2 | 0 |
| Easy, weak player (50) | 0 | 13 | 29 | 8 |
| Normal, follows hints (100) | 14 | 55 | 26 | 5 |
| Normal, weak player (40) | 0 | 2 | 19 | 19 |

After Freeze, before the hero buffs: Easy hints 45/33/2/0 (80), Easy weak 0/14/33/13 (60), Normal hints 18/39/33/10 (100), Normal weak 0/0/16/24 (40). Beasts only, before Freeze: Easy hints 75/44/1/0 (120), Easy weak 0/17/48/15 (80), Normal hints 15/41/18/6 (80), Normal weak 0/0/14/26 (40).

Before Beasts: Easy hints 23/16/1/0 (40), Easy weak 0/10/25/5 (40), Normal hints 14/33/25/8 (80), Normal weak 0/2/19/19 (40).

Before the pool, with only the 3 simple bots, Normal hint-follower won ~38% (100 games). Things tried that barely helped the player on Normal: removing the bot gold bonus (17%), teaching the 💡 hint the curve (20%), one smart bot + two simple (15%).


A player who just buys the first minion in the shop usually finishes 2nd–3rd on Easy and 3rd–4th on Normal.
**Per hero (Normal, hint-follower forced to each hero, 80 games each, Dec 2026).** The user chose to leave 🎺 Глашатай as the strongest hero and buff the weak ones instead.

| Hero | Before buffs: wins / avg place | After buffs |
|---|---|---|
| 🎺 Глашатай (unchanged) | 30% / 2.14 | – |
| 🔨 Ковач (unchanged) | 25% / 2.10 | – |
| 🏰 Архитект, 🍀 Късметлия, 🛡️ Пазител (unchanged) | 15–16% / 2.2–2.35 | – |
| 📣 Пълководец (+1 attack → +1/+1) | 5% / 2.35 | 23% / 2.04 |
| 🐔 Квачка (2 gold → 1 gold) | 6% / 2.74 | 16% / 2.30 |
| 💰 Търговец (free refresh → +1 gold every round; tried 2 free refreshes: 4%, and +1 shop slot: 11%) | 9% / 2.77 | 19% / 2.32 (120 games) |
| ❤️ Крепост (50 → 60 health) | 8% / 2.46 | 10% / 2.33 (finishes high, rarely wins) |
| 🎯 Колекционер (prefers the third of a pair) | 11% / 2.65 | 9% / 2.49 |

Bots with Глашатай win ~47–51% of their games (an average bot hero ~28%).

## How to test
- **Open it:** use the Browser pane on `file:///C:/Users/denis/OneDrive/Desktop/Battlegrounds/index.html`. The pane sometimes doesn't reload, so add `?v=N` to force a fresh load, and check a new global exists to confirm.
- **Mechanic tests:** `node tools/cards-test.js` (about 40 checks; run after any mechanic change). Also `node tools/cardvalue.js [K] [N] [ids…]` and `node tools/types.js [games] [diff]`.
- **Balance and crash tests:** `node tools/balance.js [overall|heroes|crash|all]` plays games headlessly in Node (~10 s for everything); the /balance skill runs it and reports. For a quick check in the Browser pane you can still call the game functions directly in JS: `newGame()`, `act(...)`, `getHint()`, `endTurn()`, then `clearTimeout(G.timer); finishCombat()`, and handle `G.discover` with `act('discover',0)`.

## Ideas not done yet
- More minion types (Beasts, Dragons and Undead are done), a hero per type
- See opponents' full boards on hover, and a summary of the bot-vs-bot fights
- A "learning" bot that adapts from its wins and losses
