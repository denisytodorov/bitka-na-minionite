#!/usr/bin/env node
// Mechanic tests for "Битка на миньоните": node tools/cards-test.js
// Each check runs game code headlessly (same loader as balance.js). Exits 1 if any check fails.
const run = require('./load-game.js')();
const inGame = code => run(code);
let failed = 0;
function check(name, fn){
  try { fn(); console.log('✅ ' + name); }
  catch (e){ failed++; console.log('❌ ' + name + ': ' + e.message); }
}
function assert(cond, msg){ if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(a, b, msg){ if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg || ''} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); }

// Test-only minions live in T under keys starting with "__" (not in POOL, so the shop never sees them).
inGame(`function tmake(def){ const id = '__' + (Object.keys(T).length); T[id] = {n:'Тест', e:'🧪', t:1, a:1, h:1, ...def, tok:true}; return make(id); }
  function tboard(defs){ return defs.map(d => typeof d === 'string' ? make(d) : tmake(d)); }
  function fakeP(board, extra){ return {board, hero:null, human:false, gold:0, name:'Сврака', ...(extra || {})}; }`);

// ---------- smoke ----------
check('make copies leader fields', () => eq(inGame("make('lion').cs"), {a:1, h:1}));

// ---------- Task 2: dragon mechanics ----------
const SPARK = "{a:1,h:1,shield:true,brk:2,tr:'dragon'}";
check('Ярост: breaking Shield gives +2 attack, with a message and a glow', () => {
  const r = inGame(`(() => { const r = simulate(tboard([${SPARK}]), [make('boar')], 'Ти', 'Сврака');
    return {atk3: r.frames.some(f => f.a.some(m => m.brk && !m.shield && m.atk === 3)),
            msg: r.frames.some(f => /се ядосва: \\+2 атака!/.test(f.msg)),
            fx: r.frames.some(f => f.fx && Object.values(f.fx).includes('+2 ⚔️'))}; })()`);
  eq(r, {atk3: true, msg: true, fx: true});
});
check('Ярост: a second Shield breaking gives +2 again', () => {
  const ok = inGame(`(() => { for (let i = 0; i < 20; i++){
      const r = simulate(tboard([{a:1,h:30,shield:true,brk:2,tr:'dragon'}, {a:0,h:1,drShield:'dragon',tr:'dragon'}]), tboard([{a:1,h:100}]), 'Ти', 'Сврака');
      if (!r.frames.some(f => f.a.some(m => m.brk && m.atk === 5))) return false; } return true; })()`);
  assert(ok, 'attack never reached 5');
});
check('Shield leader: the leftmost other dragon without Shield gets Shield, with a glow', () => {
  const r = inGame(`(() => { const r = simulate(tboard([{a:1,h:3,csShield:1,tr:'dragon'}, {a:1,h:1,tr:'dragon'}, {a:1,h:1,tr:'dragon'}]), [make('boar')], 'Ти', 'Сврака');
    const f = r.frames[0]; return {first: f.a[1].shield, second: f.a[2].shield, self: f.a[0].shield, fx: f.fx && f.fx[f.a[1].uid], msg: f.msg}; })()`);
  eq([r.first, r.second, r.self, r.fx], [true, false, false, '🛡️']);
  assert(/^🧪 Тест дава Щит на Тест!/.test(r.msg), 'message: ' + r.msg);
});
check('Shield leader: no dragon without Shield → no message, no glow', () => {
  const r = inGame(`(() => { const r = simulate(tboard([{a:1,h:3,csShield:1,tr:'dragon'}, {a:1,h:1,shield:true,tr:'dragon'}]), [make('boar')], 'Ти', 'Сврака');
    return r.frames[0].msg; })()`);
  assert(!/дава Щит/.test(r), 'unexpected: ' + r);
});
const HALA = "{a:2,h:3,bc:{shield:true,tr:'dragon',a:0,h:0,n:1},tr:'dragon'}";
check('Shield Battlecry: the strongest other dragon without Shield gets it, with a glow', () => {
  const r = inGame(`(() => { const p = fakeP(tboard([{a:1,h:5,tr:'dragon'}, {a:5,h:1,tr:'dragon'}, {a:9,h:1,tr:'beast'}]), {human:true});
    const msg = buyInto(p, tmake(${HALA})); return {low: p.board[0].shield, high: p.board[1].shield, beast: p.board[2].shield, fx: (p.fx || {})[p.board[1].uid], msg}; })()`);
  eq([r.low, r.high, r.beast, r.fx], [false, true, false, '🛡️']);
  assert(/дава Щит на Тест!/.test(r.msg), 'message: ' + r.msg);
});
check('Shield Battlecry: golden gives two dragons Shield', () => {
  const r = inGame(`(() => { const p = fakeP(tboard([{a:1,h:5,tr:'dragon'}, {a:5,h:1,tr:'dragon'}]));
    const t = tmake(${HALA}); const g = makeGolden([t, make(t.id), make(t.id)]); fireBattlecry(p, g); return p.board.map(x => x.shield); })()`);
  eq(r, [true, true]);
});
check('Shield Battlecry: nothing to shield → empty message', () => {
  eq(inGame(`fireBattlecry(fakeP(tboard([{a:1,h:5,tr:'dragon',shield:true}, {a:1,h:1,tr:'beast'}])), tmake(${HALA}))`), '');
});
check('Dragon Deathrattle Shield: only dragons get it; owner wording for player, ghost and bot', () => {
  const r = inGame(`(() => { const out = {};
    for (const name of ['Ти', 'Твоят призрак', 'Сврака']){
      const r = simulate(tboard([{a:1,h:1,drShield:'dragon',tr:'dragon'}, {a:0,h:10,tr:'dragon'}, {a:0,h:10,tr:'beast'}]), tboard([{a:5,h:100}]), name, 'Ръждьо');
      const f = r.frames.find(f => /Щит!/.test(f.msg) && /Последен дъх/.test(f.msg));
      out[name] = f ? {msg: f.msg, dragon: f.a.find(m => m.tribe === 'dragon').shield, beast: f.a.find(m => m.tribe === 'beast').shield} : null; }
    return out; })()`);
  assert(r['Ти'] && /твоите дракони получават Щит!/.test(r['Ти'].msg), JSON.stringify(r['Ти']));
  assert(r['Твоят призрак'] && /драконите на твоя призрак получават Щит!/.test(r['Твоят призрак'].msg), JSON.stringify(r['Твоят призрак']));
  assert(r['Сврака'] && /драконите на Сврака получават Щит!/.test(r['Сврака'].msg), JSON.stringify(r['Сврака']));
  eq([r['Ти'].dragon, r['Ти'].beast], [true, false]);
});
check('Golden doubles Ярост, Shield leader and Shield Battlecry', () => {
  const r = inGame(`(() => { const g = def => { const t = tmake(def); return makeGolden([t, make(t.id), make(t.id)]); };
    return [g(${SPARK}).brk, g({csShield:1,tr:'dragon'}).csShield, g(${HALA}).bc.n]; })()`);
  eq(r, [4, 2, 2]);
});

check('Dragon card text: Ярост, Shield leader, Shield Battlecry, dragon Deathrattle', () => {
  const r = inGame(`[describe(tmake(${SPARK})), describe(tmake({csShield:1,tr:'dragon'})), describe(tmake(${HALA})), describe(tmake({drShield:'dragon',tr:'dragon'}))]`);
  assert(/Ярост:<\/b> \+2 атака, когато загуби Щита си/.test(r[0]), r[0]);
  assert(/В началото на битката:<\/b> дай Щит на един дракон без Щит/.test(r[1]), r[1]);
  assert(/Боен вик:<\/b> дай Щит на един дракон/.test(r[2]), r[2]);
  assert(/Последен дъх:<\/b> дай Щит на драконите си/.test(r[3]), r[3]);
});
check('AI values the dragon mechanics only when the board fits', () => {
  const r = inGame(`(() => { const d = () => tmake({a:3,h:3,tr:'dragon'}); const sc = (m, b) => score(m, b, null);
    const hala = tmake(${HALA}), queen = tmake({a:3,h:4,csShield:1,tr:'dragon'}), spark = tmake(${SPARK});
    return {halaFit: sc(hala, [d(), d()]) - sc(hala, []), queenFit: sc(queen, [d(), d()]) - sc(queen, []), spark: sc(spark, []) - sc(tmake({a:1,h:1,shield:true,tr:'dragon'}), [])}; })()`);
  assert(r.halaFit >= 5, 'hala ' + r.halaFit); assert(r.queenFit >= 4, 'queen ' + r.queenFit); assert(r.spark === 2, 'spark ' + r.spark);
});

// ---------- card lists ----------
const typeCount = tr => inGame(`POOL.filter(k => (T[k].tr || null) === ${JSON.stringify(tr)}).length`);
check('dragons: 16 in the shop', () => eq(typeCount('dragon'), 16));
check('no repeated emoji in the shop, and none of ❄️ ⚔️ 👑 except Царица на роя', () => {
  const r = inGame(`(() => { const seen = {}, bad = []; POOL.forEach(k => { const e = T[k].e;
    if (seen[e]) bad.push(e + ' ' + seen[e] + '/' + k); seen[e] = k;
    if ((e === '❄️' || e === '⚔️' || e === '👑') && k !== 'queen') bad.push(e + ' ' + k); }); return bad; })()`);
  eq(r, []);
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
