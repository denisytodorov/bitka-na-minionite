// Loads the game's <script> from index.html into a Node VM with a fake page (no browser).
// Usage: const run = require('./load-game.js')(); run('newGame()');  run.ctx is the VM context.
// playTurn(style) and playGame(diff, style, hero) are defined in the game context for simulated players.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

module.exports = function loadGame(){
  // ---------- fake page: just enough for the game's render code to run ----------
  function fakeEl(){
    const el = {
      innerHTML: '', textContent: '', value: '', dataset: {}, children: [], style: { setProperty(){} , zoom: '' },
      classList: { add(){}, remove(){}, contains(){ return false; }, toggle(){} },
      querySelector: () => fakeEl(), querySelectorAll: () => [], closest: () => null, contains: () => false,
      getBoundingClientRect: () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 }),
      appendChild(){}, remove(){}, animate(){ return {}; }, scrollIntoView(){}, cloneNode(){ return fakeEl(); },
      addEventListener(){}, clientWidth: 1000,
    };
    return el;
  }
  const els = {};
  const document = {
    querySelector: s => (els[s] = els[s] || fakeEl()),
    querySelectorAll: () => [],
    addEventListener(){}, elementFromPoint: () => null, body: fakeEl(), getAnimations: () => [],
  };
  const ctx = {
    document, window: { addEventListener(){} }, console, Math, JSON, performance: { now: () => Date.now() },
    setTimeout: () => 0, clearTimeout(){}, confirm: () => true,   // timers never fire: the runner drives the game
  };
  vm.createContext(ctx);

  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const m = html.match(/<script>([\s\S]*?)<\/script>/);
  if (!m) { console.error('No <script> found in index.html'); process.exit(1); }
  vm.runInContext(m[1], ctx, { filename: 'index.html' });

  // ---------- the simulated players (same logic as the CLAUDE.md snippet) ----------
  vm.runInContext(`
  function playTurn(style){
    const p = human(); let k = 0;
    while (k++ < 60){
      if (G.discover){ act('discover', 0); continue; }
      if (G.pick){ act('pick', G.pick.best); continue; }
      if (style === 'naive'){   // buys whatever is first and plays it straight away
        if (p.hand.length && p.board.length < 7){ act('play', 0); continue; }
        if (p.gold >= 3 && G.shop.length && p.board.length < 7 && p.hand.length < MAXH) act('buy', 0); else break; continue; }
      const h = getHint();
      if (h.play !== undefined) act('play', h.play);
      else if (h.idx !== undefined) act('buy', h.idx); else if (h.sell !== undefined) act('sell', h.sell);
      else if (h.act === 'upgrade') act('upgrade'); else if (h.act === 'refresh') act('refresh');
      else if (h.act === 'power') act('power'); else if (h.act === 'freeze'){ act('freeze'); break; } else break;
    }
  }
  // plays one game; returns {place, bots:[{hero, place}]}
  function playGame(diff, style, hero){
    DIFF = diff; newGame(); let guard = 0;
    if (G.phase === 'hero'){ if (hero) G.heroOpts[0] = hero; act('hero', 0); }
    while (G.phase !== 'over' && guard++ < 60){
      playTurn(style);
      endTurn(); finishCombat();
      if (G.phase === 'results') act('next');
    }
    // bots still alive when the player is out: rank them by health
    G.players.filter(p => p.alive && !p.place).sort((a,b) => b.hp - a.hp).forEach((p,i) => p.place = i + 1);
    return {place: human().place, hero: human().hero, bots: G.players.filter(p => !p.human).map(p => ({hero: p.hero, place: p.place}))};
  }
  `, ctx);
  const run = code => vm.runInContext(code, ctx);
  run.ctx = ctx;
  return run;
};
