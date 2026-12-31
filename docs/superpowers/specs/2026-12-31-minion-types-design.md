# Minion types: equal size and a clear style each (design)

Date: 2026-12-31. Game: `index.html` (single file). Read `CLAUDE.md` and `HANDOFF.md` first.

## Why
The game leans heavily toward beasts. In 800 headless Normal games, about 3 of every 4 typed final boards
(4+ minions of one type) were beast boards: beasts 34% of bot boards, dragons 7%, undead 3%, mixed 57%.
Typed boards win about equally whatever the type (bots 36–40%), so the problem is how often each type
comes up, not its power. Causes: 16 beasts against 7 dragons and 6 undead, 3 beast leaders against 1 each,
and extra beast tokens.

The user wants:
- the three types at **roughly equal card counts**;
- each type with **its own style of play** (the user's example: "dragons lean Shield");
- the pool may grow well past 40 (the user: Hearthstone has 110–140 uniques; going beyond 40 is fine);
- the big vanilla bodies may be removed.

## Goals, non-goals, anti-goals
- **Goals:** ~16 cards per type; each type reads as one idea from its cards alone; each type has an early
  (tier 2–3) leader and a tier-5 payoff; dragon and undead boards show up about as often as beast boards.
- **Non-goals:** a new type; a per-game type rotation (considered, kept for later); making bots commit to a
  type (separate follow-up: the "engine" skill discussed earlier).
- **Anti-goals:** complicated rules or long card text for the user's dad (casual player, finds Battlegrounds
  hard, plays on mute); anything that can't show its effect with the existing glow + pop; player-only help.

## Approaches considered (the user picked 2)
1. ~13 per type, shop ~52. Smallest change, triples a little rarer.
2. **~16 per type, shop ~60 (picked).** Full set per type (early leader, mid card, tier-5 payoff,
   Battlecry supporter). Triples noticeably rarer, game harder; the user is fine with harder.
3. ~16 per type, but each game uses only 2 of 3 types (Battlegrounds-style). Keeps triples common, adds a
   rule. Kept as a later add-on if triples become too rare.

## The three styles
| Type | Style (one line the dad would get) | Built from |
|---|---|---|
| 🐾 Зверове | **Растат** – they get permanently bigger every turn, and come in packs | start-of-turn growth, pack Deathrattles, type buffs |
| 🐉 Дракони | **Трудни за убиване** – Щит, and they get angry when it breaks | Shield, "loses Shield → +attack", giving out Shield |
| 💀 Немъртви | **Връщат се** – Възкръсване, and they get stronger as allies die | Reborn, Deathrattles that buff undead, giving out Reborn |

## New mechanics (all in shared code, so bots, the 💡 hint and the player all get them)
Each needs: the effect, card text (`describe`), golden doubling (`makeGolden`), AI value (`score`, and
`tribeBonus`/`leadsTribe` for leaders), a glow + pop when it fires (rule from CLAUDE.md), and a fight line.
1. **Ярост** (`brk:N`): when this minion's Shield breaks, it gets +N attack (in `hit` inside `simulate`).
   Card text: "Щит. Когато загуби Щита си: +N атака". Golden: 2N.
2. **Shield leader** (`csShield:N`): at the start of combat, the N leftmost other dragons without Shield get
   Shield (in `tribeStart`). Golden: 2N.
3. **Shield Battlecry** (`bc:{shield:true, tr:'dragon'}`): give the strongest other dragon without Shield a
   Shield (in `fireBattlecry`). Golden / Глашатай: two dragons.
4. **Type Deathrattle Shield** (`drShield:'dragon'`): like Древна костенурка, but only for dragons.
5. **Undead Deathrattle buff** (`drBuff:{a,h}`): when it dies, your other undead get +a/+h for the rest of the
   fight (in `cleanup`). Golden: doubled.
6. **Reborn leader** (`rebornBuff:{a,h}`): when another of your undead comes back with Възкръсване, it comes
   back with +a/+h extra (in the reborn branch of `cleanup`). Golden: doubled.
7. **Give Reborn** (`csReborn:N`): at the start of combat, the N leftmost other undead without Възкръсване get
   it (in `tribeStart`). Golden: 2N.
8. **Self growth** (`grows:{a,h}`): at the start of your turn this minion gets a permanent +a/+h (in
   `tribeTurn`, same glow/toast path as Горски елен). Golden: doubled.
9. **Amplifiers** (`echo`, `fullReborn`): see the typeless amplifiers table; `cleanup` runs Deathrattles, `tribeStart` runs start-of-combat effects, `tribeTurn`/`turnStart` run start-of-turn effects the number of times the strongest amplifier on that board says.

Fight buffs (1, 2, 5, 6, 7) last only for that fight, like today's start-of-combat buffs. 3, 4 and 8 follow
existing rules (3 is permanent, 4 is in-fight, 8 is permanent).

## Card list
Legend: ✅ keep as is, 🆕 new, 🔁 changed. Stats are first drafts; the builder tunes them with the card test
(see Testing). Names and text are Bulgarian; dragon and undead names lean on Bulgarian folklore where it fits
(Хала, Ламя). Emojis must not repeat within the shop, and must not clash with UI icons (❄️ Freeze, ⚔️ the fight button, 👑 is taken by Царица на роя).

### 🐾 Зверове – Растат (16)
| Tier | Card | Stats | Effect |
|---|---|---|---|
| 1 | ✅ 🐱 Улична котка | 2/1 | – |
| 1 | ✅ 🐓 Златна кокошка | 1/2 | +1 gold at start of turn |
| 1 | 🆕 🐿️ Катеричка | 1/1 | Start of turn: +1/+1 permanently (`grows`) |
| 2 | ✅ 🐗 Железен глиган | 3/3 | – |
| 2 | ✅ 🦉 Сова бард | 2/3 | Battlecry: a friend +1/+1 |
| 2 | ✅ 🐺 Вълк копиеносец | 4/2 | – |
| 2 | 🆕 🐇 Заешка майка | 1/2 | Deathrattle: summon 2 Зайчета 1/1 (new beast token 🐰) |
| 3 | ✅ 🐻 Мечок рицар | 4/5 | Taunt |
| 3 | ✅ 🦁 Лъв вожд | 3/4 | Start of combat: other beasts +1/+1 |
| 3 | 🆕 🐘 Слонче | 2/4 | Start of turn: +1/+2 permanently (`grows`) |
| 4 | ✅ 🐸 Блатна жаба | 4/4 | Deathrattle: Голяма попова лъжичка 4/4 |
| 4 | ✅ 🦌 Горски елен | 4/4 | Start of turn: other beasts +1/+1 permanently |
| 4 | 🆕 🦬 Бизон | 4/5 | Taunt. Start of turn: +1/+1 permanently (`grows`) |
| 5 | ✅ 🦍 Сребърна горила | 5/6 | +2/+2 when another beast dies |
| 5 | 🆕 🐅 Саблезъб тигър | 6/5 | Battlecry: other beasts +2/+2 |
| 5 | 🆕 🐆 Леопард | 5/5 | Start of turn: +2/+2 permanently (`grows`) |

Leaving beasts: 🦣 Мамут, 🦑 Кракен, 🐊 Алигатор are **removed** (big vanilla bodies, the user's call).
🦀 Калов рак, 🦅 Огнен ястреб (its Shield is now the dragons' style) and 🐢 Древна костенурка (gives Shield)
become **typeless**.

### 🐉 Дракони – Трудни за убиване (16)
| Tier | Card | Stats | Effect |
|---|---|---|---|
| 1 | ✅ 🥚 Драконово яйце | 0/3 | Deathrattle: Драконче 3/2 |
| 1 | 🆕 ⚡ Искрица | 1/1 | Shield. Ярост +2 |
| 1 | 🆕 🌟 Звездно драконче | 1/2 | Shield |
| 2 | ✅ 🦖 Зъбат дракон | 3/2 | Shield |
| 2 | 🆕 🌪️ Хала | 2/3 | Battlecry: another dragon gets Shield |
| 2 | 🆕 🧊 Леден дракон | 2/2 | Shield, Taunt |
| 3 | ✅ 🦕 Дълговрат дракон | 3/5 | Taunt |
| 3 | 🆕 👸 Драконова царица | 3/4 | **Leader.** Start of combat: the leftmost other dragon without Shield gets Shield |
| 3 | 🆕 🌩️ Гръмотевичен дракон | 3/3 | Shield. Ярост +3 |
| 4 | ✅ 🐉 Бурен дракон | 6/5 | Shield |
| 4 | ✅ 🌋 Вулканов дракон | 4/5 | Start of combat: other dragons +2 attack |
| 4 | 🆕 🐍 Ламя | 4/6 | Taunt. Deathrattle: your dragons get Shield |
| 4 | 🆕 ☄️ Метеорен дракон | 5/3 | Shield. Ярост +4 |
| 5 | ✅ 🐲 Древен змей | 7/7 | Taunt, Shield |
| 5 | ✅ 🔥 Слънчев феникс | 6/6 | Shield. Battlecry: a friend +2/+2 |
| 5 | 🆕 💎 Кристален дракон | 5/6 | Start of combat: all your other dragons get Shield |

### 💀 Немъртви – Връщат се (15)
| Tier | Card | Stats | Effect |
|---|---|---|---|
| 1 | ✅ 🦴 Кокалест войник | 2/1 | Reborn |
| 1 | 🆕 🐀 Чумав плъх | 1/2 | Deathrattle: other undead +1 attack (this fight) |
| 1 | 🆕 🕸️ Пепелив паяк | 1/1 | Taunt, Reborn |
| 2 | ✅ 🧛 Вампир | 3/2 | Reborn |
| 2 | 🆕 👻 Блуждаещ дух | 2/3 | Reborn |
| 2 | 🆕 ⚰️ Гробокопач | 2/3 | **Leader.** When another undead comes back with Reborn, it gets +2/+2 |
| 3 | ✅ 🪦 Гробищен страж | 2/4 | Taunt, Reborn |
| 3 | 🆕 🎃 Тиквеноглав конник | 3/3 | Reborn |
| 3 | 🆕 🩸 Кървава вещица | 3/4 | Deathrattle: other undead +2/+2 (this fight) |
| 4 | ✅ 🦇 Граф Нощ | 4/4 | +1/+1 when another undead dies |
| 4 | 🆕 🗡️ Костен генерал | 4/4 | Deathrattle: summon 2 Скелета 3/3 |
| 4 | 🆕 🌑 Нощна сянка | 5/3 | Reborn |
| 5 | ✅ 🧟 Костен лич | 5/5 | Deathrattle: 3 Скелета 3/3 |
| 5 | ✅ ☠️ Рицар на смъртта | 6/6 | Taunt, Reborn |
| 5 | 🆕 🌘 Кралят на мъртвите | 6/6 | Start of combat: the leftmost other undead without Reborn gets it |

### Typeless (16)
The 11 current typeless minions minus 🗿 Каменен титан (removed, big vanilla body), plus the 3 Battlecry
supporters (Звероукротител, Драконов ездач, Некромант, unchanged) and the 3 former beasts above.
Shop total with the amplifiers below: 16 + 16 + 15 + 20 = **67** (was 43).

### Typeless amplifiers, tier 4–5 (added by the user mid-review; list pending the user's approval)
The user asked for a few high-tier typeless cards that "give direction without growing themselves": they make
one kind of effect stronger, so the board around them decides how good they are. They work for every type.
The Battlecry version is left out because the 🎺 Глашатай hero already makes Battlecries trigger twice.
| Tier | Card | Stats | Effect (golden: three times instead of two) |
|---|---|---|---|
| 4 | 🔔 Старият звънар | 2/5 | Your Deathrattles trigger twice |
| 4 | 🕊️ Ангел на втория шанс | 3/5 | Your minions with Възкръсване come back with full health |
| 5 | 🥁 Бойният барабанчик | 3/6 | Your minions' start-of-combat effects trigger twice (not hero powers) |
| 5 | 🌅 Жрицата на изгрева | 3/6 | Your minions' start-of-turn effects trigger twice (growth, Горски елен, Златна кокошка) |
Two copies don't stack beyond the golden number. Fields: `echo: 'dr' | 'cs' | 'ts'` (count 2, golden 3) and `fullReborn: true` (golden: also +1/+1).

## Constraints
- All visible text Bulgarian; player sentences in 2nd person (`Ти …`), bots 3rd person; avoid gendered
  forms for feminine minions (Хала, Ламя, царица, вещица, катеричка); never "Призрак на Ти"; `dmgWord`.
- Card text must fit (text-fit check in CLAUDE.md), including golden versions.
- Every buff glows (`addFx` in the shop, frame `fx` in fights). Ярост needs a pop when it fires.
- Max 7 on the board: Deathrattle summons respect `room` (crash test must pass).
- No player-only help when rebalancing (CLAUDE.md).

## Build order (publish only after step 4)
1. **Dragons:** mechanics 1–4 and the 9 new dragons.
2. **Undead:** mechanics 5–7 and the 9 new undead.
3. **Beasts:** mechanic 8, the 5 new beasts and Зайче token, remove/retype the leaving cards.
4. **Balance:** card test, board-type test, full balance check; tune stats; update HANDOFF.md.

## Testing and targets
- After each step: crash test, text-fit check, screenshot of the new cards and one fight with the new
  effects, Bulgarian grammar check (player and bot versions).
- **Card test** (scratchpad `leaders.js` approach: card + 4 of its type vs real bot boards, compared with
  the same body without the effect): every leader's effect worth about +8 to +16 points; no new card far above
  its tier.
- **Board-type test** (scratchpad `types.js` approach): dragons and undead each at least ~12% of final bot
  boards; beasts no more than ~1.5× either of them.
- **Full balance check:** Normal hint-follower within ~12–20% wins (the user accepts harder). If Easy gets
  much harder (weak player 4th well above 25%), tell the user and offer a bot-side fix (more Easy blunders).

## Decisions from the review
- **Bots (my call):** no new bot skill in this project. Bots get the new cards only through the shared scoring (`score`, `tribeBonus`, `leadsTribe` must value every new leader and mechanic). If the board-type target is missed, report it; the "engine" bot skill is the follow-up that fixes it.
- **If Normal hint-follower drops below ~12% (CLAUDE.md rule):** stop and show the user the numbers with options (accept it; soften `BOT_EDGE`/`EDGE_FROM`; bring forward the 2-of-3-types rotation; trim cards). Never add player-side help.
- **Tokens (my call):** 🐣 Пиленце stays a beast (Квачка's text says so, and it's a chick). Revisit only if beasts end up above 1.5× the other types.
- **Publishing (the user's call):** only at the end, after step 4's balance pass. Each step is tried in the Browser pane and committed locally, but nothing is pushed until the end.

## Left to the builder
Exact stats after testing; which existing helper each mechanic hooks into; fight message wording within
the grammar rules; emoji swaps if one renders badly; bot thought lines (optional, they're hidden).
