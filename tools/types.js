#!/usr/bin/env node
// Which types do final boards end up as?  node tools/types.js [games=800] [diff=1]
// A board counts as one type with 4+ minions of it. Reports share, wins and average place for bots and
// for the hint-following player.
const run = require('./load-game.js')();
const GAMES = +(process.argv[2] || 800), DIFFV = +(process.argv[3] || 1);
const out = run(`((GAMES, DIFFV) => {
  DIFF = DIFFV;
  const rows = [], lastBoard = new Map();
  for (let g = 0; g < GAMES; g++){
    newGame(); act('hero', 0); let guard = 0; lastBoard.clear();
    while (G.phase !== 'over' && guard++ < 40){
      playTurn('hint'); endTurn();
      G.players.filter(p => p.alive).forEach(p => lastBoard.set(p, p.board.map(clone)));
      finishCombat(); if (G.phase === 'results') act('next');
    }
    G.players.filter(p => p.alive && !p.place).sort((a,b) => b.hp - a.hp).forEach((p,i) => p.place = i + 1);
    G.players.forEach(p => {
      const b = lastBoard.get(p) || [], c = {};
      b.forEach(m => { if (m.tribe) c[m.tribe] = (c[m.tribe] || 0) + 1; });
      const top = Object.entries(c).sort((x,y) => y[1] - x[1])[0];
      rows.push({human: !!p.human, type: top && top[1] >= 4 ? top[0] : 'mixed', place: p.place, n: b.length, counts: c});
    });
  }
  return rows;
})(${GAMES}, ${DIFFV})`);
const label = {beast: '🐾 Зверове', dragon: '🐉 Дракони', undead: '💀 Немъртви', mixed: 'Смесена (под 4 от един тип)'};
for (const who of ['bots', 'player (follows hints)']){
  const rs = out.filter(r => (who === 'bots') !== r.human);
  console.log(`\n### ${who}: ${rs.length} final boards (${DIFFV ? 'Normal' : 'Easy'}, ${GAMES} games)\n`);
  console.log('| Board | Share | Wins | Avg place |'); console.log('|---|---|---|---|');
  for (const t of ['beast', 'dragon', 'undead', 'mixed']){
    const g = rs.filter(r => r.type === t);
    if (!g.length) continue;
    console.log(`| ${label[t]} | ${(100*g.length/rs.length).toFixed(0)}% | ${(100*g.filter(r=>r.place===1).length/g.length).toFixed(0)}% | ${(g.reduce((s,r)=>s+r.place,0)/g.length).toFixed(2)} |`);
  }
}
const avg = t => (out.reduce((s,r) => s + (r.counts[t]||0), 0) / out.length).toFixed(2);
const avgN = (out.reduce((s,r) => s + r.n, 0) / out.length).toFixed(2);
console.log(`\nAverage final board: ${avgN} minions, of which beasts ${avg('beast')}, dragons ${avg('dragon')}, undead ${avg('undead')}.`);
