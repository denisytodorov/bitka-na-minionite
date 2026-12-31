#!/usr/bin/env node
// Headless balance runner for "Битка на миньоните".
// Loads the game's <script> from index.html into a Node VM with a fake page (no browser),
// then plays full games with simulated players.
//
//   node tools/balance.js                 overall check: Easy/Normal x hint/naive player
//   node tools/balance.js heroes          Normal, hint player forced to each hero
//   node tools/balance.js crash           random fights, checks no board ever exceeds 7
//   node tools/balance.js all             all three
//   options:  --n 400  games per row (per hero for "heroes")
//             --hero smith   force the player's hero in the overall check

const args = process.argv.slice(2);
const mode = args.find(a => !a.startsWith('--')) || 'overall';
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const N = opt('n', null);
const FORCE_HERO = opt('hero', null);

const run = require('./load-game.js')();
const ctx = run.ctx;
const heroName = id => run(`HEROES[${JSON.stringify(id)}] ? HEROES[${JSON.stringify(id)}].e + ' ' + HEROES[${JSON.stringify(id)}].n : ${JSON.stringify(id)}`);

const pct = (a, k = 1) => Math.round(100 * a.filter(x => x === k).length / a.length);
const avg = a => (a.reduce((s, x) => s + x, 0) / a.length).toFixed(2);
const dist = a => [1, 2, 3, 4].map(k => a.filter(x => x === k).length).join(' / ');

function overall(){
  const rows = [
    {label: 'Easy, follows hints',   diff: 0, style: 'hint',  n: +(N || 400),
     target: 'wins over half (~57%), never 4th', ok: a => pct(a) >= 45 && pct(a, 4) <= 3},
    {label: 'Easy, weak player',     diff: 0, style: 'naive', n: +(N || 200),
     target: 'mostly 2nd-3rd, rarely 4th', ok: a => pct(a, 2) + pct(a, 3) >= 60},
    {label: 'Normal, follows hints', diff: 1, style: 'hint',  n: +(N || 400),
     target: '~15-20% wins, 4th ~10%', ok: a => pct(a) >= 10 && pct(a) <= 25 && pct(a, 4) <= 15},
    {label: 'Normal, weak player',   diff: 1, style: 'naive', n: +(N || 200),
     target: 'mostly loses', ok: a => pct(a, 3) + pct(a, 4) >= 70},
  ];
  console.log(`\n## Overall balance${FORCE_HERO ? ' (player hero: ' + heroName(FORCE_HERO) + ')' : ' (random hero)'}\n`);
  console.log('| Setting | Games | 1st / 2nd / 3rd / 4th | Wins | Target | |');
  console.log('|---|---|---|---|---|---|');
  for (const r of rows){
    const places = [];
    for (let g = 0; g < r.n; g++) places.push(ctx.playGame(r.diff, r.style, FORCE_HERO).place);
    console.log(`| ${r.label} | ${r.n} | ${dist(places)} | ${pct(places)}% | ${r.target} | ${r.ok(places) ? '✅' : '⚠️'} |`);
  }
}

function heroes(){
  const ids = run('Object.keys(HEROES)');
  const n = +(N || 300);
  const me = {}, bot = {};
  for (const id of ids){
    for (let g = 0; g < n; g++){
      const r = ctx.playGame(1, 'hint', id);
      (me[id] = me[id] || []).push(r.place);
      r.bots.forEach(b => (bot[b.hero] = bot[b.hero] || []).push(b.place));
    }
  }
  const allMe = Object.values(me).flat();
  console.log(`\n## Heroes (Normal, hint player forced to each hero, ${n} games each)\n`);
  console.log('| Hero | Player wins | Player avg place | Bot wins | Bot games |');
  console.log('|---|---|---|---|---|');
  ids.sort((a, b) => pct(me[b]) - pct(me[a]) || avg(me[a]) - avg(me[b]));
  for (const id of ids){
    const b = bot[id] || [];
    console.log(`| ${heroName(id)} | ${pct(me[id])}% | ${avg(me[id])} | ${b.length ? pct(b) + '%' : '-'} | ${b.length} |`);
  }
  console.log(`\nAverage over all heroes: player ${pct(allMe)}% wins. A bot's baseline is about (100 - player wins) / 3 %.`);
  console.log(`Noise: with ${n} games a win rate moves about ±${Math.round(100 * Math.sqrt(0.15 * 0.85 / n))} points by luck alone.`);
}

function crash(){
  const n = +(N || 5000);
  const res = run(`(() => { let worst = 0;
    for (let i = 0; i < ${n}; i++){
      const mk = () => Array.from({length: 1 + rnd(7)}, () => make(pick(POOL)));
      const hs = Object.keys(HEROES);
      const r = simulate(mk(), mk(), 'Ти', 'Бот', pick(hs), pick(hs));
      worst = Math.max(worst, r.left[0].length, r.left[1].length);
      if (worst > 7) return 'overflow';
    } return 'ok, largest board ' + worst; })()`);
  console.log(`\n## Crash test: ${n} random fights: ${res}`);
  if (res === 'overflow') process.exitCode = 1;
}

const t0 = Date.now();
if (mode === 'overall' || mode === 'all') overall();
if (mode === 'heroes' || mode === 'all') heroes();
if (mode === 'crash' || mode === 'all') crash();
if (!['overall', 'heroes', 'crash', 'all'].includes(mode)) { console.error('Unknown mode: ' + mode); process.exit(1); }
console.log(`\n(${((Date.now() - t0) / 1000).toFixed(1)}s)`);
