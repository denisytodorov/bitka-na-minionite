# Hand (Ръка) – design

## Why
Buying put a minion straight onto the board, so near triples the player often had to sell, and Battlecry timing was never a decision. A hand, like the real genre, gives the dad (who knows Battlegrounds) the familiar flow and a few more choices, without making the game harder to read.

## Approaches
- **A. Real hand (picked by the user).** Buy → hand (max 10). Play from hand to board by click (right end) or drag (drop spot). Battlecries fire on play.
- B. Overflow bench. Buy → board as today; only when the board is full the minion waits in the hand. Fewer clicks, but barely any new decisions. Rejected.

## Rules (A)
- `p.hand` (max `MAXH = 10`). Cards stay in the hand between rounds. No selling from the hand.
- `buyInto(p, m)` now puts the minion in the hand. Triples count hand + board (`ownedOf(p)`). A merge removes the three copies (from hand or board), keeps their buffs (`makeGolden`) and puts the golden minion in the hand; no Battlecry fires at the merge. The triple reward (discover) also goes to the hand.
- `playCard(p, m, at)` moves a hand card onto the board (board max 7) and fires its Battlecry (golden: doubled). For the player, a `bc.pick` card opens the existing choose-a-friend step (`G.pick`) here.
- Shortcut: dragging a shop card onto the board buys and plays it in one move.
- Квачка's Пиленце goes to the hand like any new minion (so it can merge with hand copies).
- Shop "имаш N/3" counter and Колекционер count hand + board.

## Bots and hint
- Bots play hand cards right away while the board has room (best first). With a full board they buy a third copy into the hand when it makes a triple, and swap a hand card in (sell the weakest) when it is clearly better.
- 💡 hint: "Изиграй X" when a hand card can be played; buy suggestions are limited by the hand, not the board.
- Headless players (`tools/load-game.js`) follow the hint, resolve picks, and the weak player plays what it buys.

## Layout
A compact hand strip (small cards) between the buttons and the army, shown only when the hand has cards, so a laptop screen (1366×768) still fits shop, buttons, hand and army.

## Left to the builder
Exact card size of the strip, Bulgarian wording of labels and toasts.
