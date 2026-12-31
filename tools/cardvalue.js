#!/usr/bin/env node
// What is a type card's effect worth in a fight?
//   node tools/cardvalue.js [K=4] [N=3000] [ids...]
// Board = the card + K plain minions of its type + typeless fillers (7 in all), against real Normal bot boards
// from rounds 7-9. "Effect adds" = win % with the effect minus win % for the same body without it.
// Battlecries fire after the type minions are on the board (their best case). Start-of-turn cards
// (ts, grows) get TURNS turns of growth first.
const run = require('./load-game.js')();
const args = process.argv.slice(2);
const K = +(args[0] || 4), N = +(args[1] || 3000), ids = args.slice(2), TURNS = 2;

const out = run(`((K, N, ids, TURNS) => {
  DIFF = 1;
  const pool = [];
  for (let g = 0; g < 250; g++){
    newGame(); act('hero', 0); let guard = 0;
    while (G.phase !== 'over' && guard++ < 40){
      playTurn('hint'); endTurn();
      if (G.round >= 7 && G.round <= 9) G.players.filter(p => !p.human && p.alive && p.board.length >= 5).forEach(p => pool.push(p.board.map(clone)));
      finishCombat(); if (G.phase === 'results') act('next');
    }
  }
  const EFFECTS = ['cs','ts','grow','bc','csShield','csReborn','rebornBuff','drBuff','grows','brk','drShield','dr','echo','fullReborn'];
  const typeOf = id => T[id].tr || (T[id].bc && T[id].bc.tr) || null;
  const isLeaderish = id => { const t = T[id]; return t.cs || t.ts || t.grow || (t.bc && t.bc.tr) || t.csShield || t.csReborn || t.rebornBuff || t.drBuff || t.grows || (t.bc && t.bc.shield); };
  const list = ids.length ? ids : POOL.filter(isLeaderish);
  const plain = tr => POOL.filter(k => T[k].tr === tr && !isLeaderish(k) && T[k].t <= 4);
  const other = () => POOL.filter(k => !T[k].tr && !T[k].bc && !T[k].dr && !T[k].echo && !T[k].fullReborn && T[k].t >= 3 && T[k].t <= 4);
  const res = [];
  for (const id of list){
    const t = T[id], tr = typeOf(id);
    if (!tr) continue;
    const turns = (t.ts || t.grows) ? TURNS : 0;
    const w = [0, 0];
    for (let i = 0; i < N; i++){
      const kin = Array.from({length:K}, () => pick(plain(tr))), fill = Array.from({length:6-K}, () => pick(other()));
      const opp = pick(pool);
      for (const vanilla of [0, 1]){
        const p = {board:[], hero:null, human:false, gold:0};
        [...kin, ...fill].forEach(k => p.board.push(make(k)));
        const m = make(id);
        if (vanilla) EFFECTS.forEach(f => { m[f] = f === 'drShield' ? false : null; });
        p.board.splice(2, 0, m);
        if (!vanilla && m.bc) fireBattlecry(p, m);
        for (let k = 0; k < turns && !vanilla; k++) tribeTurn(p);
        const r = simulate(p.board, opp.map(clone), 'A', 'B', null, null);
        w[vanilla] += r.win === 0 ? 1 : r.win === -1 ? 0.5 : 0;
      }
    }
    res.push([t.e + ' ' + t.n + (turns ? ' (' + turns + ' хода)' : ''), t.t, t.a + '/' + t.h, (100*w[0]/N).toFixed(0), (100*w[1]/N).toFixed(0), (100*(w[0]-w[1])/N).toFixed(0)]);
  }
  return {pool: pool.length, res};
})(${K}, ${N}, ${JSON.stringify(ids)}, ${TURNS})`);
console.log(`K=${K} type minions besides the card, ${N} fights per card, opponent pool ${out.pool} bot boards (Normal, rounds 7-9)\n`);
console.log('| Card | Tier | Body | Win % | Same body, no effect | Effect adds |');
console.log('|---|---|---|---|---|---|');
out.res.forEach(r => console.log(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]}% | ${r[4]}% | ${r[5] >= 0 ? '+' : ''}${r[5]} |`));
