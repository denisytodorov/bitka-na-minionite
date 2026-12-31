---
name: balance
description: Run the balance check for Битка на миньоните (headless simulated games) and report it against the targets. Use when the user asks for a balance check, asks whether something is too strong or weak (a hero, a minion, a difficulty), or types /balance. Optional argument: overall (default), heroes, crash, all, plus --n N or --hero <id>.
---

# Balance check

The user does **not** want a balance check after every change. Run this only when they ask, or when they ask a balance question ("is X too strong?", "which hero is best?").

## Run it

The script plays full games headlessly in Node: no browser, no wiped game in the pane, no timeouts. Run it from the project folder:

| Command | What it does | Time |
|---|---|---|
| `node tools/balance.js` | Overall check: Easy/Normal × hint-follower/weak player, against the targets | ~2 s |
| `node tools/balance.js heroes` | Normal, hint-follower forced to each hero (300 games each), plus how bots do with each hero | ~7 s |
| `node tools/balance.js crash` | 5000 random fights; fails if a board ever exceeds 7 | <1 s |
| `node tools/balance.js all` | All three | ~9 s |

Options: `--n 1000` (games per row, or per hero), `--hero merchant` (force the player's hero in the overall check; ids are the `HEROES` keys in `index.html`).

To test a specific question (one minion, one bot), write a small one-off Node script in the scratchpad that loads the game the same way (`vm` + the fake page from `tools/balance.js`) instead of using the Browser pane.

The script reads `index.html` from disk, so it always tests the current file. It does not change anything.

## Report

- Paste the script's table(s) to the user, and add one or two sentences on what stands out. Compare with the last numbers in `HANDOFF.md` when relevant.
- Mention noise: at 300–400 games a win rate moves about ±2–3 points by luck alone. Don't call a 2-point difference real.
- Bot hero numbers are rougher: when the player is knocked out, the remaining bots are ranked by health. A bot's baseline win rate is about (100 − player wins) / 3.
- If you then change balance, update the Balance section of `HANDOFF.md` with the new table.

## Rules for fixing balance

- **Never add player-side help** (bonus gold, cheaper costs for the human only) to rebalance: the user prefers a harder game. Heroes and minions are shared with the bots, so buffing those is fine when the user asks.
- If something makes the game too easy, strengthen the bots (`BOT_EDGE` / `EDGE_FROM` on Normal, the blunder rate on Easy, the `BOTS` pool). If it makes it much harder, tell the user and let them choose.
- Propose two options and recommend one, rather than a long list.
