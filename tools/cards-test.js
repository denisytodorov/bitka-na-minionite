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
  function fakeP(board, extra){ return {board, hand:[], hero:null, human:false, gold:0, name:'Сврака', ...(extra || {})}; }`);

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
    const t = tmake(${HALA}); buyInto(p, t); const msg = playCard(p, t); return {low: p.board[0].shield, high: p.board[1].shield, beast: p.board[2].shield, fx: (p.fx || {})[p.board[1].uid], msg}; })()`);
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

// ---------- Task 4: undead mechanics ----------
check('Undead Deathrattle buff: other undead +2/+2 with a glow; owner wording for player, ghost and bot', () => {
  const r = inGame(`(() => { const out = {};
    for (const name of ['Ти', 'Твоят призрак', 'Сврака']){
      const r = simulate(tboard([{a:1,h:1,drBuff:{a:2,h:2},tr:'undead'}, {a:0,h:10,tr:'undead'}, {a:0,h:10,tr:'beast'}]), tboard([{a:5,h:100}]), name, 'Ръждьо');
      const f = r.frames.find(f => /получават \\+2\\/\\+2/.test(f.msg));
      out[name] = f ? {msg: f.msg, u: [f.a.find(m => m.tribe === 'undead').atk, f.a.find(m => m.tribe === 'undead').hp], b: f.a.find(m => m.tribe === 'beast').hp,
                       fx: f.fx && f.fx[f.a.find(m => m.tribe === 'undead').uid]} : null; }
    return out; })()`);
  assert(r['Ти'] && /твоите немъртви получават \+2\/\+2!/.test(r['Ти'].msg), JSON.stringify(r['Ти']));
  assert(r['Твоят призрак'] && /немъртвите на твоя призрак получават/.test(r['Твоят призрак'].msg), JSON.stringify(r['Твоят призрак']));
  assert(r['Сврака'] && /немъртвите на Сврака получават/.test(r['Сврака'].msg), JSON.stringify(r['Сврака']));
  eq([r['Ти'].u, r['Ти'].b, r['Ти'].fx], [[2, 12], 10, '+2/+2']);
});
check('Reborn leader: a reborn undead comes back with +2/+2 more', () => {
  const r = inGame(`(() => { const r = simulate(tboard([{a:0,h:50,rebornBuff:{a:2,h:2},tr:'undead'}, 'bone']), tboard([{a:5,h:100}]), 'Ти', 'Сврака');
    const f = r.frames.find(f => /възкръсва/.test(f.msg)); const b = f.a.find(m => m.id === 'bone'); return {st: [b.atk, b.hp], msg: f.msg}; })()`);
  eq(r.st, [4, 3]);
  assert(/\(🧪 Тест: \+2\/\+2\)/.test(r.msg), r.msg);
});
check('Give Reborn: the leftmost other undead without it gets Reborn, with a 👻 glow', () => {
  const r = inGame(`(() => { const r = simulate(tboard([{a:1,h:3,csReborn:1,tr:'undead'}, {a:1,h:1,tr:'undead'}, {a:1,h:1,tr:'undead'}]), [make('boar')], 'Ти', 'Сврака');
    const f = r.frames[0]; return {first: f.a[1].reborn, second: f.a[2].reborn, fx: f.fx && f.fx[f.a[1].uid], msg: f.msg}; })()`);
  eq([r.first, r.second, r.fx], [true, false, '👻']);
  assert(/дава Възкръсване на Тест!/.test(r.msg), r.msg);
});
check('Give Reborn: nobody to give it to → no message', () => {
  const r = inGame(`simulate(tboard([{a:1,h:3,csReborn:1,tr:'undead'}, {a:1,h:1,reborn:true,tr:'undead'}]), [make('boar')], 'Ти', 'Сврака').frames[0].msg`);
  assert(!/Възкръсване/.test(r), r);
});
check('A full board of reborn and summoning undead never goes above 7', () => {
  const r = inGame(`(() => { let worst = 0; for (let i = 0; i < 300; i++){
      const A = tboard([{a:1,h:1,reborn:true,dr:{s:'skel',c:2},tr:'undead'}, 'lich', {a:1,h:1,reborn:true,drBuff:{a:1,h:1},tr:'undead'}, 'bone', {a:0,h:20,rebornBuff:{a:2,h:2},tr:'undead'}, {a:1,h:1,reborn:true,dr:{s:'skel',c:2},tr:'undead'}, 'vamp']);
      const r = simulate(A, tboard([{a:9,h:400}]), 'Ти', 'Сврака');
      r.frames.forEach(f => { worst = Math.max(worst, f.a.length); }); } return worst; })()`);
  assert(r <= 7, 'largest board ' + r);
});
check('Attack-only Deathrattle buff says "+1 атака", not "+1/+0"', () => {
  const r = inGame(`(() => { const d = describe(make('rat'));
    const f = simulate(tboard(['rat', {a:0,h:10,tr:'undead'}]), tboard([{a:5,h:100}]), 'Ти', 'Сврака').frames.find(f => /Последен дъх/.test(f.msg));
    return [d, f.msg, f.fx[f.a[0].uid]]; })()`);
  assert(/другите ти немъртви \+1 атака/.test(r[0]), r[0]);
  assert(/получават \+1 атака!/.test(r[1]), r[1]);
  eq(r[2], '+1 ⚔️');
});
check('Golden doubles the undead mechanics', () => {
  const r = inGame(`(() => { const g = def => { const t = tmake(def); return makeGolden([t, make(t.id), make(t.id)]); };
    return [g({drBuff:{a:1,h:0},tr:'undead'}).drBuff, g({rebornBuff:{a:2,h:2},tr:'undead'}).rebornBuff, g({csReborn:1,tr:'undead'}).csReborn]; })()`);
  eq(r, [{a:2,h:0}, {a:4,h:4}, 2]);
});
check('Undead card text', () => {
  const r = inGame(`[describe(tmake({drBuff:{a:2,h:2},tr:'undead'})), describe(tmake({rebornBuff:{a:2,h:2},tr:'undead'})), describe(tmake({csReborn:1,tr:'undead'}))]`);
  assert(/Последен дъх:<\/b> другите ти немъртви \+2\/\+2/.test(r[0]), r[0]);
  assert(/Когато друг твой немъртъв възкръсне, получава \+2\/\+2/.test(r[1]), r[1]);
  assert(/В началото на битката:<\/b> дай Възкръсване на един немъртъв/.test(r[2]), r[2]);
});
check('AI values the undead mechanics only when the board fits', () => {
  const r = inGame(`(() => { const u = d => tmake({a:2,h:2,tr:'undead',...d}); const sc = (m, b) => score(m, b, null);
    const witch = tmake({a:3,h:4,drBuff:{a:2,h:2},tr:'undead'}), digger = tmake({a:2,h:3,rebornBuff:{a:2,h:2},tr:'undead'}), king = tmake({a:6,h:6,csReborn:1,tr:'undead'});
    return [sc(witch, [u(), u()]) - sc(witch, []), sc(digger, [u({reborn:true}), u({reborn:true})]) - sc(digger, [u(), u()]), sc(king, [u(), u()]) - sc(king, [])]; })()`);
  assert(r[0] >= 4 && r[1] >= 4 && r[2] >= 3, JSON.stringify(r));
});

// ---------- Task 6: beasts grow ----------
check('Self growth: start of turn gives a permanent +1/+1 with a glow and a toast line', () => {
  const r = inGame(`(() => { const p = fakeP(tboard([{a:1,h:1,grows:{a:1,h:1},tr:'beast'}]), {human:true, name:'Ти'});
    const msg = turnStart(p); return {st: [p.board[0].atk, p.board[0].hp], fx: (p.fx || {})[p.board[0].uid], msg}; })()`);
  eq([r.st, r.fx], [[2, 2], '+1/+1']);
  assert(/расте!/.test(r.msg), r.msg);
});
check('Self growth and Горски елен together: one glow per minion with the total', () => {
  const r = inGame(`(() => { const p = fakeP(tboard([{a:1,h:1,grows:{a:1,h:1},tr:'beast'}, 'elk']), {human:true, name:'Ти'});
    turnStart(p); return [p.board[0].atk, p.board[0].hp, (p.fx || {})[p.board[0].uid]]; })()`);
  eq(r, [3, 3, '+2/+2']);
});
check('Self growth card text, golden doubling and AI value', () => {
  const r = inGame(`(() => { G.round = 2; const t = tmake({a:1,h:1,grows:{a:1,h:1},tr:'beast'});
    return [describe(t), makeGolden([t, make(t.id), make(t.id)]).grows, score(t, [], null) - score(tmake({a:1,h:1,tr:'beast'}), [], null)]; })()`);
  assert(/В началото на хода:<\/b> получава \+1\/\+1 завинаги/.test(r[0]), r[0]);
  eq([r[1], r[2]], [{a:2,h:2}, 6]);
});

// ---------- Task 6b: typeless amplifiers ----------
const amp = (def, golden) => golden ? `(() => { const t = tmake(${def}); return makeGolden([t, make(t.id), make(t.id)]); })()` : `tmake(${def})`;
check('echoCount: 1 without, 2 with one, 3 with a golden one, copies do not stack', () => {
  eq(inGame(`[echoCount([], 'dr'), echoCount([${amp("{echo:'dr'}")}], 'dr'), echoCount([${amp("{echo:'dr'}", 1)}], 'dr'),
              echoCount([${amp("{echo:'dr'}")}, ${amp("{echo:'dr'}")}], 'dr'), echoCount([${amp("{echo:'cs'}")}], 'dr')]`), [1, 2, 3, 2, 1]);
});
const nestFight = golden => `(() => { const r = simulate([${amp("{a:0,h:50,echo:'dr'}", golden)}, make('nest')], tboard([{a:5,h:100}]), 'Ти', 'Сврака');
  const f = r.frames.find(f => /Последен дъх/.test(f.msg)); return f.a.filter(m => m.id === 'hatch').length; })()`;
check('Deathrattles twice: Гнездо summons 2 (golden amplifier: 3)', () => eq([inGame(nestFight(0)), inGame(nestFight(1))], [2, 3]));
check('Deathrattles twice: a Deathrattle buff is doubled too', () => {
  const r = inGame(`(() => { const f = simulate([${amp("{a:0,h:50,echo:'dr'}")}, tmake({a:1,h:1,drBuff:{a:1,h:1},tr:'undead'}), tmake({a:0,h:10,tr:'undead'})], tboard([{a:5,h:100}]), 'Ти', 'Сврака').frames.find(f => /Последен дъх/.test(f.msg));
    const u = f.a.find(m => m.tribe === 'undead'); return [u.atk, u.hp]; })()`);
  eq(r, [2, 12]);
});
check('Start of combat twice: Лъв вожд gives +2/+2; hero powers stay single', () => {
  const r = inGame(`(() => { const f = simulate([${amp("{a:0,h:50,echo:'cs'}")}, make('lion'), tmake({a:1,h:1,tr:'beast'})], [make('boar')], 'Ти', 'Сврака', 'general', null).frames[0];
    return [f.a[2].atk, f.a[2].hp, /×2/.test(f.msg)]; })()`);
  eq(r, [1 + 2 + 1, 1 + 2 + 1, true]);
});
check('Start of turn twice: growth +2/+2 and Златна кокошка +2 gold', () => {
  const r = inGame(`(() => { const p = fakeP([${amp("{echo:'ts'}")}, make('squirrel'), make('hen')], {human:true, name:'Ти'}); turnStart(p);
    return [p.board[1].atk, p.board[1].hp, p.gold]; })()`);
  eq(r, [3, 3, 2]);
});
check('Full Reborn: Вампир comes back with full health (golden amplifier: +1/+1 more)', () => {
  const back = golden => `(() => { const f = simulate([${amp("{a:0,h:50,fullReborn:true}", golden)}, make('vamp')], tboard([{a:9,h:100}]), 'Ти', 'Сврака').frames.find(f => /възкръсва/.test(f.msg));
    const v = f.a.find(m => m.id === 'vamp'); return [v.atk, v.hp]; })()`;
  eq([inGame(back(0)), inGame(back(1))], [[3, 2], [4, 3]]);
});
check('Amplifier text and AI value (only when the board fits)', () => {
  const r = inGame(`(() => { const sc = (m, b) => score(m, b, null);
    const ring = tmake({a:2,h:5,echo:'dr'}), drum = tmake({a:3,h:6,echo:'cs'}), dawn = tmake({a:3,h:6,echo:'ts'}), angel = tmake({a:3,h:5,fullReborn:true});
    return {text: [describe(ring), describe(drum), describe(dawn), describe(angel)],
      fit: [sc(ring, [make('nest'), make('lich')]) - sc(ring, []), sc(drum, [make('lion'), make('boar')]) - sc(drum, []), sc(dawn, [make('squirrel'), make('hen')]) - sc(dawn, []), sc(angel, [make('vamp'), make('dk')]) - sc(angel, [])]}; })()`);
  assert(/Последни дъхове<\/b> се задействат два пъти/.test(r.text[0]), r.text[0]);
  assert(/В началото на битката<\/b> на миньоните ти се задействат два пъти/.test(r.text[1]), r.text[1]);
  assert(/В началото на хода<\/b> на миньоните ти се задействат два пъти/.test(r.text[2]), r.text[2]);
  assert(/Възкръсване<\/b> се връщат с пълен живот/.test(r.text[3]), r.text[3]);
  assert(r.fit.every(x => x >= 3), JSON.stringify(r.fit));
});

// ---------- card lists ----------
const typeCount = tr => inGame(`POOL.filter(k => (T[k].tr || null) === ${JSON.stringify(tr)}).length`);
check('dragons: 16 in the shop', () => eq(typeCount('dragon'), 16));
check('undead: 15 in the shop', () => eq(typeCount('undead'), 15));
check('beasts: 16 in the shop', () => eq(typeCount('beast'), 16));
check('A defending Ярост dragon hits back with its attack from before the break', () => {
  const r = inGame(`(() => { const bad = []; for (let i = 0; i < 200; i++){
      const r = simulate(tboard([{a:3,h:2}]), tboard([{a:1,h:1,shield:true,brk:5,tr:'dragon'}]), 'Ти', 'Сврака');
      const f = r.frames.find(f => f.b.length && !f.b[0].shield);
      const hp = f.a.length ? f.a[0].hp : 0; if (hp !== 1) bad.push(hp); } return bad.slice(0, 5); })()`);
  eq(r, []);
});
check('Reborn line: "1 живот", "3 живота", and no "ЗЛАТНИЯТ" before a name', () => {
  const r = inGame(`(() => { const out = [];
    [[{a:1,h:1,reborn:true,tr:'undead'}], ['digger', {a:1,h:1,reborn:true,tr:'undead'}]].forEach(defs => {
      const r = simulate(tboard(defs), tboard([{a:1,h:100,taunt:true}]), 'Ти', 'Сврака');
      out.push((r.frames.find(f => /възкръсва/.test(f.msg)) || {}).msg); });
    const g = makeGolden([make('shade'), make('shade'), make('shade')]);
    const r2 = simulate([g], tboard([{a:50,h:100}]), 'Ти', 'Сврака');
    out.push((r2.frames.find(f => /възкръсва/.test(f.msg)) || {}).msg);
    return out; })()`);
  assert(/възкръсва с 1 живот!/.test(r[0]), r[0]);
  assert(/възкръсва с 3 живота!/.test(r[1]), r[1]);
  assert(r[2] && !/ЗЛАТНИЯТ/.test(r[2]), r[2]);
});
check('Golden Хала message has no "ЗЛАТНИЯТ"', () => {
  const r = inGame(`(() => { const g = makeGolden([make('hala'), make('hala'), make('hala')]);
    const p = fakeP([tmake({a:2,h:2,tr:'dragon'}), g]); return fireBattlecry(p, g) || ''; })()`);
  assert(/дава Щит на/.test(r) && !/ЗЛАТНИЯТ/.test(r), r);
});
// ---------- chosen Battlecry targets (Jan 1) ----------
// sets up a real game in the shop phase, with the given board and shop
inGame(`function shopGame(board, shop){ DIFF = 0; newGame(); G.heroOpts[0] = 'architect'; act('hero', 0); const p = human();
  p.board = board; G.shop = shop; p.gold = 10; G.discover = null; return p; }`);
check('the player chooses who gets Щитоносец\'s Taunt: prompt first, then the click applies it', () => {
  const r = inGame(`(() => { const p = shopGame(tboard([{a:5,h:5}, {a:1,h:2}]), [make('shieldman')]);
    act('buy', 0); act('play', 0); const asked = !!G.pick, before = p.board.map(x => x.taunt);
    act('pick', 1); return {asked, before, after: p.board.map(x => [x.taunt, x.hp]), left: !!G.pick}; })()`);
  eq(r.asked, true); eq(r.before, [false, false, false]);
  eq(r.after[1], [true, 4]); eq(r.after[0][0], false); eq(r.left, false);
});
check('while choosing, other shop actions wait', () => {
  const r = inGame(`(() => { const p = shopGame(tboard([{a:5,h:5}, {a:1,h:2}]), [make('shieldman'), make('boar')]);
    act('buy', 0); act('play', 0); act('buy', 0); return [p.board.length, !!G.pick]; })()`);
  eq(r, [3, true]);
});
check('Весел оръженосец and Архимаг also let the player choose', () => {
  const r = inGame(`(() => { const out = [];
    let p = shopGame(tboard([{a:5,h:5}, {a:1,h:2}]), [make('squire')]); act('buy', 0); act('play', 0); act('pick', 1); out.push([p.board[1].atk, p.board[1].hp, p.board[0].atk]);
    p = shopGame(tboard([{a:5,h:5}, {a:1,h:2}]), [make('mage')]); act('buy', 0); act('play', 0); act('pick', 1); out.push([p.board[1].taunt, p.board[1].shield, p.board[0].shield]);
    return out; })()`);
  eq(r, [[2, 3, 5], [true, true, false]]);
});
check('no prompt with only one possible target; a golden triple waits in the hand', () => {
  const r = inGame(`(() => { let p = shopGame(tboard([{a:1,h:2}]), [make('shieldman')]); act('buy', 0); act('play', 0);
    const one = [!!G.pick, p.board[0].taunt];
    p = shopGame([make('shieldman'), make('shieldman'), tmake({a:1,h:2})], [make('shieldman')]); act('buy', 0); G.discover = null; p.pendingDiscover = 0;
    const merged = [!!G.pick, p.hand.length, p.hand[0].golden, p.board.length, p.board[0].taunt];
    act('play', 0); return [one, merged, !!G.pick, p.board[0].taunt, p.board[0].hp]; })()`);
  eq(r, [[false, true], [false, 1, true, 1, false], false, true, 6]);
});
// ---------- hand (Jan 1) ----------
check('buying puts the minion in the hand; its Battlecry waits until it is played', () => {
  const r = inGame(`(() => { const p = shopGame(tboard([{a:1,h:1}]), [make('owl')]); act('buy', 0);
    const after = [p.hand.length, p.board.length, p.board[0].atk, p.gold];
    act('play', 0); return [after, p.hand.length, p.board.length, p.board[0].atk, p.board[1].id]; })()`);
  eq(r, [[1, 1, 1, 7], 0, 2, 2, 'owl']);
});
check('a click plays to the right end; a drop spot puts it there', () => {
  const r = inGame(`(() => { const p = shopGame(tboard([{a:1,h:1}, {a:2,h:2}]), [make('boar'), make('crab')]);
    act('buy', 0); act('play', 0); act('buy', 0); p.hand[0] && act('play', 0, 0); return p.board.map(x => x.id.startsWith('__') ? 'x' : x.id); })()`);
  eq(r, ['crab', 'x', 'x', 'boar']);
});
check('dragging a shop card onto the army buys and plays it in one move', () => {
  const r = inGame(`(() => { const p = shopGame(tboard([{a:1,h:1}, {a:1,h:1}]), [make('owl')]); act('buy', 0, 1);
    return [p.hand.length, p.board.map(x => x.id === 'owl' ? 'owl' : 'x'), p.board.filter(x => x.id !== 'owl').reduce((s, x) => s + x.atk, 0)]; })()`);
  eq(r, [0, ['x', 'owl', 'x'], 3]);
});
check('triples count hand + army: the golden minion keeps buffs and goes to the hand, reward too', () => {
  const r = inGame(`(() => { const p = shopGame([make('boar'), make('boar'), tmake({a:1,h:1})], [make('boar')]); p.board[0].atk += 2;
    act('buy', 0); const g = p.hand[0]; const st = [g.golden, g.atk, g.hp, p.board.length, !!G.discover];
    act('discover', 0); return [st, p.hand.length, p.hand[1].tier]; })()`);
  eq(r, [[true, 8, 6, 1, true], 2, 2]);
});
check('a golden merge keeps Taunt and Shield that a copy got before (e.g. from Щитоносец or Архимаг)', () => {
  const r = inGame(`(() => { const a = make('boar'), b = make('boar'); a.taunt = true; b.shield = true;
    const g = makeGolden([a, b, make('boar')]); const plain = makeGolden([make('boar'), make('boar'), make('boar')]);
    return [g.taunt, g.shield, !!plain.taunt, !!plain.shield]; })()`);
  eq(r, [true, true, false, false]);
});
check('a pair in the hand plus one bought also makes a triple', () => {
  const r = inGame(`(() => { const p = fakeP([]); buyInto(p, make('boar')); buyInto(p, make('boar')); const msg = buyInto(p, make('boar'));
    return [p.hand.length, p.hand[0].golden, /ЗЛАТЕН/.test(msg), p.pendingDiscover]; })()`);
  eq(r, [1, true, true, 1]);
});
check('the golden Battlecry fires when played (doubled), not at the merge', () => {
  const r = inGame(`(() => { const p = fakeP(tboard([{a:1,h:1}, {a:1,h:1}])); const id = tmake({a:1,h:1,bc:{all:true,a:1,h:1}}).id;
    buyInto(p, make(id)); buyInto(p, make(id)); buyInto(p, make(id)); const before = p.board.map(x => x.atk);
    const g = p.hand[0]; const msg = playCard(p, g); return [before, p.board.filter(x => x !== g).map(x => [x.atk, x.hp]), /ЗЛАТНИЯТ/.test(msg)]; })()`);
  eq(r, [[1, 1], [[3, 3], [3, 3]], true]);
});
check('a full army refuses a play; the card stays in the hand', () => {
  const r = inGame(`(() => { const p = fakeP(tboard(Array(7).fill({a:1,h:1}))); const m = make('boar'); buyInto(p, m);
    return [playCard(p, m), p.hand.length, p.board.length]; })()`);
  eq(r, [null, 1, 7]);
});
check('the hand holds at most 10: an 11th buy is refused', () => {
  const r = inGame(`(() => { const p = shopGame([], [make('boar')]); p.hand = tboard(Array(10).fill({a:1,h:1})); p.gold = 10;
    act('buy', 0); return [p.hand.length, p.gold, G.shop.length]; })()`);
  eq(r, [10, 10, 1]);
});
check('cards left in the hand stay for the next round', () => {
  const r = inGame(`(() => { const p = shopGame([make('boar')], [make('crab')]); act('buy', 0); endTurn(); finishCombat();
    if (G.phase === 'results') act('next'); return [G.phase, p.hand.map(x => x.id)]; })()`);
  eq(r, ['shop', ['crab']]);
});
check('the hint says "Изиграй" for a card in the hand', () => {
  const r = inGame(`(() => { const p = shopGame([make('boar')], [make('crab')]); p.hand = [make('owl')]; const h = getHint(); return [h.play, /^Изиграй 🦉 Сова бард/.test(h.text)]; })()`);
  eq(r, [0, true]);
});
check('bots play their hand; with a full army a third copy still makes a golden minion that gets played', () => {
  const r = inGame(`(() => { const p = fakeP([make('boar'), make('boar'), ...tboard(Array(5).fill({a:1,h:1}))]);
    buyInto(p, make('boar')); botPlayHand(p); return [p.hand.length, p.board.length, p.board.some(x => x.golden && x.id === 'boar')]; })()`);
  eq(r, [0, 6, true]);
});
check('bots end their turn with an empty hand when the army has room', () => {
  const r = inGame(`(() => { let bad = 0; for (let i = 0; i < 20; i++){ playGame(1, 'hint');
    G.players.filter(p => !p.human && p.alive).forEach(p => { if (p.hand.length && p.board.length < 7) bad++; }); } return bad; })()`);
  eq(r, 0);
});
check('Колекционер and the "имаш N/3" counter count the hand', () => {
  const r = inGame(`(() => { const p = fakeP([make('boar')], {hero:'collector', tier:2}); p.hand = [make('boar')];
    let ok = 0; for (let i = 0; i < 30; i++) if (roll(2, p).some(m => m.id === 'boar')) ok++; return [ok, copiesOf(ownedOf(p), 'boar')]; })()`);
  eq(r, [30, 2]);
});
check('Квачка: the chick goes to the hand', () => {
  const r = inGame(`(() => { const p = fakeP([], {hero:'hen', gold:5, human:true}); usePower(p); return [p.hand.map(x => x.id), p.board.length]; })()`);
  eq(r, [['hatch'], 0]);
});
check('naive and hint players finish games with the hand', () => {
  const r = inGame(`(() => { for (let i = 0; i < 10; i++){ playGame(0, 'naive'); playGame(1, 'hint'); } return G.phase; })()`);
  eq(r, 'over');
});
check('bots (and the auto pick) skip leaders and amplifiers, then take the most health', () => {
  const r = inGame(`(() => { const p = fakeP([make('ringer'), make('lion'), tmake({a:1,h:3}), tmake({a:1,h:4})]);
    const g = make('shieldman'); buyInto(p, g); playCard(p, g); return p.board.map(x => x.taunt); })()`);
  eq(r, [false, false, false, true, false]);
});
check('golden Архимаг: the chosen friend plus the next best', () => {
  const r = inGame(`(() => { const p = fakeP([tmake({a:1,h:2}), tmake({a:1,h:9}), tmake({a:1,h:1})]);
    const g = makeGolden([make('mage'), make('mage'), make('mage')]); p.board.push(g);
    fireBattlecry(p, g, p.board[2]); return p.board.map(x => !!x.shield); })()`);
  eq(r, [false, true, true, false]);
});
check('Щитоносец text', () => {
  const r = inGame(`[describe(make('shieldman')), describe(make('squire')), describe(make('mage'))]`);
  assert(/Боен вик:<\/b> дай Провокация и \+2 живот на избран приятел/.test(r[0]), r[0]);
  assert(/избран приятел \+1\/\+1/.test(r[1]), r[1]);
  assert(/Провокация и Щит на избран приятел/.test(r[2]), r[2]);
});
check('a headless player with a pick pending still finishes games', () => {
  const r = inGame(`(() => { for (let i = 0; i < 20; i++) playGame(0, 'hint'); return G.phase; })()`);
  eq(r, 'over');
});
check('typeless: 21 in the shop, 68 in all', () => eq([typeCount(null), inGame('POOL.length')], [21, 68]));
check('big bodies removed; crab, hawk and turtle are typeless', () => {
  eq(inGame(`[T.mammoth, T.kraken, T.gator, T.titan].map(x => x === undefined)`), [true, true, true, true]);
  eq(inGame(`['crab', 'hawk', 'turtle'].map(k => make(k).tribe)`), [null, null, null]);
});
check('no repeated emoji in the shop, and none of ❄️ ⚔️ 👑 except Царица на роя', () => {
  const r = inGame(`(() => { const seen = {}, bad = []; POOL.forEach(k => { const e = T[k].e;
    if (seen[e]) bad.push(e + ' ' + seen[e] + '/' + k); seen[e] = k;
    if ((e === '❄️' || e === '⚔️' || e === '👑') && k !== 'queen') bad.push(e + ' ' + k); }); return bad; })()`);
  eq(r, []);
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
