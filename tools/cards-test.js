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

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
