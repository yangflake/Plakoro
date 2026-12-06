const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = require('./battle-core.js').PlakoroBattleCore;

function run(effect, overrides = {}) {
  const move = Object.assign({ damage: 10 }, overrides.move || {});
  move.effects = [effect];
  const ctx = Object.assign({
    move,
    own: {},
    targetEffects: {},
    notes: [],
    damage: 10,
    damageParts: [10],
    heal: 0,
    selfDamage: 0,
    failed: false,
    roll: [['불꽃'], ['물']],
    counts: { 불꽃: 1, 물: 1 },
    posture: '정방향',
    ownerHp: 120,
    ownerFailed: false,
    targetFailed: false,
    randomPose: () => '뒤로',
    chooseBlockedMove: () => ({ id: 'blocked-id', name: '봉쇄 기술' }),
    rollOpponent: () => [['물'], ['물', '불꽃'], ['물']],
    rollExtra: () => [['불꽃']],
    getTargetLastMove: () => ({ damage: 30 })
  }, overrides);
  ctx.move = move;
  return { result: core.applyMoveEffects(ctx), ctx };
}

assert.deepEqual(core.rollCounts([['불꽃', '물'], ['물']]), { 불꽃: 1, 물: 2 });
assert.equal(core.canPay({ 불꽃: 1, 무색: 1 }, [['불꽃'], ['물']]), true);
assert.equal(core.canPay({ 불꽃: 2 }, [['불꽃'], ['물']]), false);
assert.equal(core.diceCount(3, -2), 1);
assert.equal(core.diceCount(3, 20), 6);
assert.equal(core.validateMove('a', 'a', null).reason, 'repeat');
assert.equal(core.validateMove('a', null, 'a').reason, 'blocked');
assert.equal(core.validateMove('a', null, null).ok, true);
assert.deepEqual(core.poseInfo('물구나무'), ['🔄', '물구나무']);

{
  const mewMoves = [
    { name: '염동력', damage: 10, value: 20, poses: ['정방향', '물구나무', '뒤로'] },
    { name: '환상빔', damage: 20, value: 30, poses: ['정방향', '물구나무'] },
    { name: '사이코샷', damage: 30, value: 20, poses: ['정방향', '물구나무', '뒤로', '엎드림'] }
  ];
  for (const move of mewMoves) {
    for (const posture of move.poses) {
      const { result } = run(
        { type: 'bonus', value: move.value, poses: move.poses },
        { move: { damage: move.damage }, damage: move.damage, damageParts: [move.damage], posture }
      );
      assert.equal(result.damage, move.damage + move.value, `Mew ${move.name} bonus must apply in ${posture}`);
      assert.deepEqual(result.damageParts, [move.damage, move.value]);
    }
    const excludedPose = ['왼쪽', '오른쪽', '엎드림'].find(p => !move.poses.includes(p));
    if (excludedPose) {
      const { result } = run(
        { type: 'bonus', value: move.value, poses: move.poses },
        { move: { damage: move.damage }, damage: move.damage, damageParts: [move.damage], posture: excludedPose }
      );
      assert.equal(result.damage, move.damage, `Mew ${move.name} bonus must not apply in ${excludedPose}`);
    }
  }
}


{
  const { result } = run({ type: 'bonus', value: 20 });
  assert.equal(result.damage, 30);
  assert.deepEqual(result.damageParts, [10, 20]);
}
{
  const { result } = run({ type: 'bonus', value: 20, poses: ['뒤로'] }, { posture: '왼쪽' });
  assert.equal(result.damage, 10, 'pose-gated effect should not apply outside its pose');
}
{
  const { result } = run({ type: 'setDamage', value: 70 });
  assert.equal(result.damage, 70);
  assert.deepEqual(result.damageParts, [70], 'fixed damage should replace the old damage breakdown');
}
{
  const { result } = run({ type: 'heal', value: 20 });
  assert.equal(result.heal, 20);
}
{
  const { result } = run({ type: 'selfDamage', value: 15 });
  assert.equal(result.selfDamage, 15);
}
{
  const { result, ctx } = run({ type: 'diceShift', selfNext: -2, opponent: 1 });
  assert.equal(ctx.own.nextDice, -2);
  assert.equal(ctx.targetEffects.nextDice, 1);
  assert.equal(result.notes.length, 1);
}
{
  const { result, ctx } = run({ type: 'reduceNext', value: 30 });
  assert.equal(ctx.targetEffects.reduce, 30);
}
{
  const { result, ctx } = run({ type: 'reduceSelfNext', value: 30 });
  assert.equal(ctx.own.reduce, 30);
}
{
  const { result, ctx } = run({ type: 'opponentDice', value: -2 });
  assert.equal(ctx.targetEffects.nextDice, -2);
}
{
  const { result, ctx } = run({ type: 'blockMove' });
  assert.equal(ctx.targetEffects.blocked, 'blocked-id');
}
{
  const { result } = run({ type: 'fireCountBonus', value: 10 }, { counts: { 불꽃: 2 }, damageParts: [10] });
  assert.equal(result.damage, 30);
}
{
  const { result } = run({ type: 'lowHpBonus', value: 30, threshold: 40 }, { ownerHp: 30 });
  assert.equal(result.damage, 40);
}
{
  const { result } = run({ type: 'failMove' });
  assert.equal(result.failed, true);
}
{
  const { ctx } = run({ type: 'immuneSelfNext' });
  assert.equal(ctx.own.immuneNext, true);
}
{
  const { ctx } = run({ type: 'immuneNext' });
  assert.equal(ctx.own.immuneNext, true);
}
{
  const { ctx } = run({ type: 'skipPosture' });
  assert.equal(ctx.targetEffects.noPostureNext, true);
}
{
  const { ctx } = run({ type: 'skipRoll' });
  assert.equal(ctx.targetEffects.skipRoll, true);
}
{
  const { ctx } = run({ type: 'delayedDamage', value: 25 });
  assert.equal(ctx.targetEffects.startDamage, 25);
}
{
  const { ctx } = run({ type: 'poisonMark' });
  assert.equal(ctx.own.poisoned, true);
}
{
  const { result } = run({ type: 'healIfPoison', value: 20 }, { own: { poisoned: true } });
  assert.equal(result.heal, 20);
}
{
  const { result } = run({ type: 'bonusIfPoison', value: 20 }, { own: { poisoned: true } });
  assert.equal(result.damage, 30);
}
{
  const { result } = run({ type: 'bonusIfOpponentFailed', value: 20 }, { targetFailed: true });
  assert.equal(result.damage, 30);
}
{
  const { result } = run({ type: 'bonusIfSelfFailed', value: 20 }, { ownerFailed: true });
  assert.equal(result.damage, 30);
}
{
  const { result } = run({ type: 'conditionalBonus', value: 20, postures: ['뒤로'] });
  assert.equal(result.damage, 30);
}
{
  const { result } = run({ type: 'gyroBonus', value: 60, postures: ['엎드림'] });
  assert.equal(result.damage, 10, 'gyro bonus should not apply when the randomized posture misses its condition');
}
{
  const { result } = run({ type: 'opponentEnergyBonus', value: 10 });
  assert.equal(result.damage, 40, 'opponent-energy bonus should use the largest energy-type count from the supplied roll');
}
{
  const { result } = run({ type: 'reflectDouble', poses: ['정방향', '물구나무', '뒤로'] }, { posture: '왼쪽' });
  assert.equal(result.damage, 30, 'Reflection still deals base reflected damage outside its double-damage poses');
  assert.deepEqual(result.damageParts, [30]);
}
{
  const { result } = run({ type: 'reflectDouble', poses: ['정방향', '물구나무', '뒤로'] }, { posture: '뒤로' });
  assert.equal(result.damage, 60, 'Reflection doubles only in a listed posture');
  assert.deepEqual(result.damageParts, [30, 30]);
}
{
  const { result } = run({ type: 'reflectDouble', poses: ['정방향', '물구나무', '뒤로'] }, { posture: '뒤로', getTargetLastMove: () => null });
  assert.equal(result.damage, 0, 'Reflection has no base damage when no previous opponent move exists');
}
{
  const { result } = run({ type: 'repeat' }, { move: { damage: 20 }, counts: { 불꽃: 2, 물: 1 } });
  assert.equal(result.damage, 50, 'repeat uses the current total energy-symbol count');
}
{
  const { result } = run({ type: 'diceCountBonus', value: 30 }, { roll: [['불꽃'], ['물'], ['풀']] });
  assert.equal(result.damage, 100);
}
{
  const { result } = run({ type: 'extraRoll' });
  assert.equal(result.roll.length, 3);
  assert.equal(result.counts.불꽃, 2);
}

{
  const html = fs.readFileSync('./index.html', 'utf8');
  const coreSource = fs.readFileSync('./battle-core.js', 'utf8');
  const pokemonTypes = new Set(['풀', '불꽃', '물', '번개', '무색', '에스퍼', '악', '격투', '강철', '비행', '드래곤', 'application/json']);
  const usedEffects = [...html.matchAll(/type\s*:\s*['"]([^'"]+)['"]/g)]
    .map(match => match[1])
    .filter(type => !pokemonTypes.has(type));
  const implementedEffects = new Set([...coreSource.matchAll(/case\s+'([^']+)'/g)].map(match => match[1]));
  const missing = [...new Set(usedEffects)].filter(type => !implementedEffects.has(type));
  assert.deepEqual(missing, [], 'every effect used by the move database must have a shared-core handler');
  assert((html.match(/makeMove\(/g) || []).length >= 100, 'move database should be included in this coverage check');
}

{
  const index = fs.readFileSync('./index.html', 'utf8');
  assert(index.includes("rollOpponent:function(){return rollForTurn(opp,opp==='2',0,3).map(x=>x.face)}"),
    'opponent-energy bonus must roll using the target side dice configuration');
  assert(index.includes("face:rollFace(dieIndex,n==='2'?'2':'1')"),
    'dice face lookup must follow the actual side being rolled');
  assert(index.includes('rollExtra:function(){return rollForTurn(n,isAI,1,0).map(x=>x.face)}'),
    'extraRoll must choose a die index instead of always rolling die one');
}

{
  const pvp = fs.readFileSync('./pvp.js', 'utf8');
  const attack = pvp.indexOf('var att=ps[a.by],targetId=');
  const skip = pvp.indexOf('if(att.effects.skipRoll)', attack);
  const move = pvp.indexOf('var mon2=findMon(att.pokemon),move=', attack);
  const validation = pvp.indexOf('var moveCheck=PlakoroBattleCore.validateMove', attack);
  assert(attack >= 0 && skip > attack && move > skip && validation > move,
    'PvP must process a forced skipped turn before move selection and validation');
}


{
  const failed = core.applyDamageRules({ damage: 50, failed: true, move: { cost: { 불꽃: 1 } } });
  assert.equal(failed.damage, 0, 'failed attacks must deal no damage');
}
{
  const effects = { immuneNext: true };
  const blocked = core.applyDamageRules({ damage: 50, targetEffects: effects, move: { cost: { 불꽃: 1 } } });
  assert.equal(blocked.damage, 0);
  assert.equal(effects.immuneNext, false, 'a successful hit consumes the next-hit immunity');
}
{
  const effects = { reduce: 20 };
  const reduced = core.applyDamageRules({ damage: 50, targetEffects: effects, move: { cost: { 불꽃: 1 } } });
  assert.equal(reduced.damage, 30);
  assert.equal(effects.reduce, 0, 'damage reduction is consumed by a damaging hit');
}
{
  const weak = core.applyDamageRules({ damage: 50, weakness: '불꽃', move: { cost: { 불꽃: 1 } } });
  assert.equal(weak.damage, 70, 'weakness adds 20 damage');
  const ignored = core.applyDamageRules({ damage: 50, weakness: '불꽃', ignoreWeakness: true, move: { cost: { 불꽃: 1 } } });
  assert.equal(ignored.damage, 50, 'explicit weakness-ignore effects are respected');
}


{
  // Parse the real starterData array from the app and run every registered move
  // through the shared combat engine for every possible posture.
  const vm = require('node:vm');
  const index = fs.readFileSync('./index.html', 'utf8');
  const start = index.indexOf('const starterData=[');
  assert(start >= 0, 'starter move database must exist');
  const open = index.indexOf('[', start);
  let depth = 0, quote = null, escaped = false, end = -1;
  for (let i = open; i < index.length; i++) {
    const ch = index[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) { end = i + 1; break; }
  }
  assert(end > open, 'starter move database array must parse');
  const starterData = vm.runInNewContext(index.slice(open, end), { makeMove: (name, cost, damage, effects = [], memo = '', base = {}) => ({ name, cost, damage, effects, memo, ...base }) });
  const postures = ['정방향', '왼쪽', '오른쪽', '뒤로', '엎드림', '물구나무', '뒤집힘'];
  let simulated = 0;
  for (const pokemon of starterData) {
    assert(Array.isArray(pokemon.moves), pokemon.name + ' must have a move list');
    for (const move of pokemon.moves) {
      assert(move.name && move.cost && Number.isFinite(Number(move.damage)), pokemon.name + ' has malformed move data');
      // Construct a roll that satisfies each move's exact energy cost.
      const paymentRoll = [];
      for (const [type, amount] of Object.entries(move.cost || {})) {
        for (let i = 0; i < Number(amount || 0); i++) paymentRoll.push([type === '무색' ? '비행' : type]);
      }
      assert(core.canPay(move.cost, paymentRoll), pokemon.name + ' / ' + move.name + ': a roll matching its cost must pay');
      if (Object.keys(move.cost || {}).length) {
        const failed = core.applyDamageRules({ damage: Number(move.damage) || 0, failed: true, move });
        assert.equal(failed.damage, 0, pokemon.name + ' / ' + move.name + ': failed energy check must deal zero damage');
      }
      for (const posture of postures) {
        const own = {}, targetEffects = {}, notes = [];
        const ctx = {
          move, own, targetEffects, notes, damage: Number(move.damage) || 0,
          damageParts: [Number(move.damage) || 0], heal: 0,
          selfDamage: Number(move.baseSelfDamage) || 0, failed: false,
          roll: [['불꽃'], ['물'], ['에스퍼']], counts: { 불꽃: 1, 물: 1, 에스퍼: 1 },
          posture, ownerHp: 120, ownerFailed: false, targetFailed: false,
          randomPose: () => '뒤로', rollPostures: n => Array.from({length:n}, (_,i)=>postures[i % postures.length]),
          chooseBlockedMove: () => ({id:'sim-block',name:'시뮬레이션 기술'}),
          rollOpponent: () => [['물'], ['물'], ['불꽃']],
          rollExtra: () => [['에스퍼']],
          getTargetLastMove: () => ({damage: 30})
        };
        const effects = core.applyMoveEffects(ctx);
        const damageResult = core.applyDamageRules({
          damage: effects.damage, failed: effects.failed, targetEffects,
          move, weakness: '에스퍼', ignoreWeakness: move.name === '일렉러쉬'
        });
        assert(Number.isFinite(effects.damage), pokemon.name + ' / ' + move.name + ' / ' + posture + ': damage must be finite');
        assert(Number.isFinite(damageResult.damage) && damageResult.damage >= 0,
          pokemon.name + ' / ' + move.name + ' / ' + posture + ': final damage must be valid');
        assert(Number.isFinite(effects.heal) && Number.isFinite(effects.selfDamage),
          pokemon.name + ' / ' + move.name + ' / ' + posture + ': healing/self-damage must be valid');
        assert(Array.isArray(effects.notes) && Array.isArray(effects.damageParts),
          pokemon.name + ' / ' + move.name + ' / ' + posture + ': result details must be arrays');
        simulated++;
      }
    }
  }
  assert(simulated >= 700, 'expected hundreds of real move/posture simulation cases');
  console.log('Exhaustive move simulation passed: ' + starterData.length + ' Pokémon, ' + simulated + ' move/posture cases.');
}

console.log('Battle core tests passed: shared helpers, all effect handlers and exhaustive move simulations, move-database coverage, and PvP skipped-turn ordering.');


// Interaction/regression tests: multiple effects and persistent defensive states.
{
  const { result, ctx } = run(
    { type: 'bonus', value: 20 },
    { damage: 30, damageParts: [30], move: { damage: 30, effects: [
      { type: 'bonus', value: 20, poses: ['정방향'] },
      { type: 'heal', value: 15 },
      { type: 'selfDamage', value: 5 }
    ] } }
  );
  // run() intentionally overrides effects with its single effect, so exercise the
  // real multi-effect list directly here.
  const multi = {
    move: { damage: 30, effects: [
      { type: 'bonus', value: 20, poses: ['정방향'] },
      { type: 'heal', value: 15 },
      { type: 'selfDamage', value: 5 }
    ] },
    own: {}, targetEffects: {}, notes: [], damage: 30, damageParts: [30],
    heal: 0, selfDamage: 0, failed: false, roll: [['불꽃']], counts: { 불꽃: 1 },
    posture: '정방향', ownerHp: 80
  };
  const out = core.applyMoveEffects(multi);
  assert.equal(out.damage, 50);
  assert.equal(out.heal, 15);
  assert.equal(out.selfDamage, 5);
  assert.deepEqual(out.damageParts, [30, 20]);
}
{
  // Defensive states must be consumed once and not leak to the next attack.
  const effects = { reduce: 25 };
  const first = core.applyDamageRules({ damage: 20, targetEffects: effects, move: { cost: { 불꽃: 1 } } });
  assert.equal(first.damage, 0);
  assert.equal(effects.reduce, 0);
  const second = core.applyDamageRules({ damage: 20, targetEffects: effects, move: { cost: { 불꽃: 1 } } });
  assert.equal(second.damage, 20);
}
{
  // Failed attacks do not consume a one-hit immunity or damage reduction.
  const effects = { immuneNext: true, reduce: 15 };
  const result = core.applyDamageRules({ damage: 40, failed: true, targetEffects: effects, move: { cost: { 불꽃: 1 } } });
  assert.equal(result.damage, 0);
  assert.equal(effects.immuneNext, true);
  assert.equal(effects.reduce, 15);
}
{
  // Cost payment must respect type-specific requirements before colorless costs.
  assert.equal(core.canPay({ 불꽃: 1, 무색: 2 }, [['불꽃'], ['물'], ['에스퍼']]), true);
  assert.equal(core.canPay({ 불꽃: 1, 무색: 2 }, [['물'], ['물'], ['에스퍼']]), false);
  assert.equal(core.canPay({ 불꽃: 2, 무색: 1 }, [['불꽃', '물'], ['불꽃'], ['풀']]), true);
  assert.equal(core.canPay({ 불꽃: 2, 무색: 1 }, [['불꽃'], ['물'], ['풀']]), false);
}
{
  // Posture-gated effects should be isolated; unsupported postures must not mutate state.
  const move = { damage: 10, effects: [
    { type: 'bonus', value: 40, poses: ['물구나무'] },
    { type: 'reduceNext', value: 20, poses: ['뒤집힘'] }
  ] };
  const ctx = { move, own: {}, targetEffects: {}, notes: [], damage: 10, damageParts: [10],
    heal: 0, selfDamage: 0, failed: false, roll: [], counts: {}, posture: '정방향' };
  const result = core.applyMoveEffects(ctx);
  assert.equal(result.damage, 10);
  assert.deepEqual(ctx.targetEffects, {});
  assert.deepEqual(ctx.own, {});
}
{
  // Zero damage should remain zero after reductions and must not gain weakness damage.
  const result = core.applyDamageRules({ damage: 0, weakness: '불꽃', move: { cost: { 불꽃: 1 } } });
  assert.equal(result.damage, 0);
}


// Oracle comparison tests: expected damage is calculated independently from the
// real move database, then compared with the shared engine's actual result.
{
  const vm = require('node:vm');
  const index = fs.readFileSync('./index.html', 'utf8');
  const start = index.indexOf('const starterData=[');
  const open = index.indexOf('[', start);
  let depth = 0, quote = null, escaped = false, end = -1;
  for (let i = open; i < index.length; i++) {
    const ch = index[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']' && --depth === 0) { end = i + 1; break; }
  }
  assert(end > open, 'oracle: actual move data must parse');
  const data = vm.runInNewContext(index.slice(open, end), {
    makeMove: (name, cost, damage, effects = [], memo = '', base = {}) => ({ name, cost, damage, effects, memo, ...base })
  });
  const postures = ['정방향', '왼쪽', '오른쪽', '뒤로', '엎드림', '물구나무', '뒤집힘'];
  const fixedOracle = {
    '뮤|염동력': { '정방향': 30, '왼쪽': 10, '오른쪽': 10, '뒤로': 30, '엎드림': 10, '물구나무': 30, '뒤집힘': 10 },
    '뮤|환상빔': { '정방향': 50, '왼쪽': 20, '오른쪽': 20, '뒤로': 20, '엎드림': 20, '물구나무': 50, '뒤집힘': 20 },
    '뮤|사이코샷': { '정방향': 50, '왼쪽': 30, '오른쪽': 30, '뒤로': 50, '엎드림': 50, '물구나무': 50, '뒤집힘': 30 },
    '파이리|불꽃세례': { '정방향': 50, '왼쪽': 20, '오른쪽': 50, '뒤로': 20, '엎드림': 20, '물구나무': 20, '뒤집힘': 20 },
    '꼬부기|물대포': { '정방향': 30, '왼쪽': 10, '오른쪽': 30, '뒤로': 10, '엎드림': 10, '물구나무': 10, '뒤집힘': 10 },
    '이브이|돌아다니면서 뛰기': { '정방향': 70, '왼쪽': 20, '오른쪽': 20, '뒤로': 40, '엎드림': 20, '물구나무': 40, '뒤집힘': 0 }
  };
  let checked = 0;
  for (const pokemon of data) for (const move of pokemon.moves) {
    const oracle = fixedOracle[pokemon.name + '|' + move.name];
    if (!oracle) continue;
    for (const posture of postures) {
      const ctx = {
        move, own: {}, targetEffects: {}, notes: [],
        damage: Number(move.damage) || 0, damageParts: [Number(move.damage) || 0],
        heal: 0, selfDamage: Number(move.baseSelfDamage) || 0, failed: false,
        roll: [['불꽃'], ['물'], ['에스퍼']], counts: { 불꽃: 1, 물: 1, 에스퍼: 1 },
        posture, ownerHp: 120, ownerFailed: false, targetFailed: false,
        randomPose: () => '뒤로', rollPostures: n => Array.from({ length: n }, () => '정방향'),
        chooseBlockedMove: () => null, rollOpponent: () => [['물'], ['물'], ['불꽃']],
        rollExtra: () => [['에스퍼']], getTargetLastMove: () => ({ damage: 30 })
      };
      const actual = core.applyMoveEffects(ctx).damage;
      assert.equal(actual, oracle[posture], pokemon.name + ' / ' + move.name + ' / ' + posture + ': expected vs actual damage mismatch');
      checked++;
    }
  }
  assert.equal(checked, 42, 'oracle must compare every posture for all six representative moves');
  console.log('Expected-vs-actual damage oracle passed: ' + checked + ' comparisons across live move data.');
}

{
  // Mobile layout regression checks: tutorial text and actions must remain reachable in short viewports.
  const html = fs.readFileSync('./index.html', 'utf8');
  assert(html.includes("#tutorialModal .tutorial-dialog{display:flex;flex-direction:column"), 'tutorial modal must use a constrained flex layout');
  assert(html.includes("#tutorialModal .tutorial-modal-body{flex:1 1 auto;min-height:0;overflow-y:auto"), 'tutorial body must scroll instead of clipping long steps');
  assert(html.includes("#tutorialModal .tutorial-modal-footer{flex:0 0 auto;position:sticky"), 'tutorial navigation must stay visible while reading');
  assert(html.includes("env(safe-area-inset-bottom)"), 'dialogs must respect mobile safe-area insets');
  assert(html.includes("bubble.style.maxHeight=Math.max(120,Math.min(viewH-2*edge,above?spaceAbove:spaceBelow))"), 'tutorial coach bubble must fit the visible viewport');
  assert(html.includes("target.scrollIntoView({behavior:'auto',block:'nearest',inline:'nearest'})"), 'tutorial coach must avoid forced recentering when opening a step');
   assert(html.includes("const editor=$('tutorialFaceEditor');if(editor)editor.hidden=true;"), 'legacy tutorial helper must not set hidden on a missing editor');
   assert(html.includes("function faceEditor(){const host=$('tutorialFaceEditor');if(!host)return;"), 'legacy tutorial editor must safely handle a missing host');
   assert(html.includes("box-shadow:0 0 0 9999px rgba(0,0,0,.58),0 0 0 3px rgba(90,83,232,.2);outline:3px solid #5a53e8"), 'tutorial spotlight must dim the outside area while keeping the target clear');
   assert(html.includes('window.addEventListener(\'scroll\',repositionCoach,true)'), 'tutorial coach must reposition or hide on mobile scrolling');
   assert(html.includes('if(r.bottom<visibleTop||r.top>visibleBottom||r.right<0||r.left>innerWidth)'), 'tutorial highlight must hide when its target leaves the visible viewport');
  assert(html.includes("function normalizeMetagrossExplosion()"), 'older saved Metagross records must receive the current Explosion rule in memory');
   assert(html.includes("m.cost={무색:4};m.damage=100;m.baseSelfDamage=120;"), 'Metagross Explosion must remain colorless x4, 100 damage, and 120 base self-damage');
   assert(html.includes("정방향일 때 이 기본 자해 피해를 무효화한다."), 'Metagross move-list description must explain that only the basic self-damage is cancelled in the upright posture');
   assert(html.includes("cancelSelfDamage:'정방향 효과: 기본 자해 피해 120 무효'"), 'Metagross tooltip must label the upright self-damage cancellation clearly');
  assert(html.includes('id="pvpResultRematch"'), 'PvP result popup must offer a rematch action');
  const pvp = fs.readFileSync('./pvp.js', 'utf8');
  assert(pvp.includes("a.kind==='rematch'&&roomState.over&&Object.keys(ps).length===2"), 'rematch must reset the completed two-player room');
  assert(pvp.includes("roomState.over=false;roomState.revealed=false;roomState.firstMovePending=false"), 'rematch must clear completed battle state');
  assert(pvp.includes("chosenMoves=[];updateMoves();publish();openSetupIfNeeded();return"), 'rematch must clear previous move choices and reopen setup');
  assert(pvp.includes("a.kind==='leave'&&ps[a.by]"), 'leaving after results must remove the player from the host room');
  assert(pvp.includes("if(roomState.players&&!roomState.players[playerId])"), 'a player removed from the room must return to the lobby');
  assert(html.includes("@media(max-height:560px)"), 'short-height devices must have a compact tutorial layout');
}


{
  const vm = require('node:vm');
  const index = fs.readFileSync('./index.html', 'utf8');
  function readDatabaseArray(declaration) {
    const start = index.indexOf(declaration);
    assert(start >= 0, declaration + ' must exist');
    const open = index.indexOf('[', start);
    let depth = 0, quote = null, escaped = false, end = -1;
    for (let i = open; i < index.length; i++) {
      const ch = index[i];
      if (quote) {
        if (escaped) escaped = false;
        else if (ch === '\\\\') escaped = true;
        else if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
      if (ch === '[') depth++;
      else if (ch === ']' && --depth === 0) { end = i + 1; break; }
    }
    assert(end > open, declaration + ' must parse');
    return vm.runInNewContext(index.slice(open, end), {
      makeMove: (name, cost, damage, effects = [], memo = '', base = {}) => ({ name, cost, damage, effects, memo, ...base })
    });
  }
  const starter = readDatabaseArray('const starterData=[');
  const expansion = readDatabaseArray('const expansionData=[');
  const all = starter.concat(expansion);
  assert.equal(starter.length, 15, 'legacy starter/expedition roster must remain intact');
  assert.equal(expansion.length, 14, 'all new expedition, starter and evolution Pokémon must be present');
  assert.equal(all.length, 29, 'complete Pokémon database should contain 29 Pokémon');
  const moves = all.reduce((sum, pokemon) => sum + pokemon.moves.length, 0);
  const canonicalStart = index.indexOf('const canonicalBaseMoves=');
  const canonicalEnd = index.indexOf('Object.entries(canonicalBaseMoves)', canonicalStart);
  const canonicalMoveCount = (index.slice(canonicalStart, canonicalEnd).match(/makeMove\(/g) || []).length;
  const effectiveMoveCount = moves + canonicalMoveCount;
  assert(effectiveMoveCount >= 243, 'complete runtime database should contain at least 243 move cards after canonical starter additions');
  assert(all.some(p => p.name === '어리짱'), 'approved Korean name 어리짱 must be used');
  assert(all.some(p => p.name === '레쿠쟈' && p.type === '드래곤'), 'Rayquaza must retain the official Dragon type');
  console.log('Expanded database coverage passed: ' + all.length + ' Pokémon, ' + effectiveMoveCount + ' runtime move cards.');
}


{
  const { result, ctx } = run(
    { type: 'bonusByEnergy', energyType: '번개', value: 20 },
    { counts: { 번개: 2, 물: 1 }, roll: [['번개'], ['번개'], ['물']] }
  );
  assert.equal(result.damage, 50, 'energy-count bonus must scale with matching rolled energy');
}
{
  const { result } = run(
    { type: 'healByEnergy', energyType: '풀', value: 10 },
    { counts: { 풀: 3 }, roll: [['풀'], ['풀'], ['풀']] }
  );
  assert.equal(result.heal, 30, 'energy-count healing must scale with matching energy');
}
{
  const effects = { immuneUnder: 40 };
  const result = core.applyDamageRules({ damage: 40, failed: false, targetEffects: effects, move: { cost: {} }, posture: '정방향' });
  assert.equal(result.damage, 0, 'threshold shield must stop damage at or below its threshold');
  assert.equal(effects.immuneUnder, null, 'threshold shield must be consumed after a successful hit check');
}
{
  const effects = { immuneUnder: 40 };
  const result = core.applyDamageRules({ damage: 50, failed: false, targetEffects: effects, move: { cost: {} }, posture: '정방향' });
  assert.equal(result.damage, 50, 'threshold shield must not stop damage above its threshold');
}
{
  const effects = { immunePostures: ['왼쪽', '오른쪽'] };
  const result = core.applyDamageRules({ damage: 70, failed: false, targetEffects: effects, move: { cost: {} }, posture: '왼쪽' });
  assert.equal(result.damage, 0, 'posture-specific immunity must stop matching posture damage');
  assert.deepEqual(effects.immunePostures, [], 'posture immunity must expire after the next eligible attack');
}
{
  const effects = { failPostures: ['엎드림', '왼쪽'] };
  const result = core.applyDamageRules({ damage: 70, failed: false, targetEffects: effects, move: { cost: {} }, posture: '왼쪽' });
  assert.equal(result.failed, true, 'posture-specific failure must fail the opponent move');
  assert.equal(result.damage, 0, 'failed posture move must deal no damage');
  assert.deepEqual(effects.failPostures, [], 'posture failure must last one turn');
}
{
  const own = {};
  const { result } = run(
    { type: 'rerollOwnPosture', value: 2, triggerPostures: ['정방향'] },
    { own, posture: '정방향' }
  );
  assert.equal(own.nextPostureRerolls, 2, 'upright trigger should grant two posture rerolls');
  const own2 = {};
  run({ type: 'rerollOwnPosture', value: 2, triggerPostures: ['정방향'] }, { own: own2, posture: '뒤로' });
  assert.equal(own2.nextPostureRerolls, 1, 'non-upright trigger should grant one posture reroll');
}
{
  const { result } = run(
    { type: 'postureBonusRoll', rolls: 3, value: 20, postures: ['정방향', '왼쪽'] },
    { rollPostures: () => ['정방향', '뒤로', '왼쪽'] }
  );
  assert.equal(result.damage, 50, 'extra posture rolls should add damage for each matching result');
}
{
  const { result } = run(
    { type: 'bonusIfTargetType', targetType: '드래곤', value: 40 },
    { targetType: '드래곤' }
  );
  assert.equal(result.damage, 50, 'target type conditional damage should apply to matching targets');
}
{
  const { result } = run(
    { type: 'bonusIfNoDamageLastTurn', value: 40 },
    { own: { lastDamageReceived: 0 } }
  );
  assert.equal(result.damage, 50, 'no-damage-last-turn bonus should apply when no damage was received');
}
{
  let chosen = null;
  const { result } = run(
    { type: 'forceOpponentMove' },
    { targetEffects: {}, chooseOpponentMove: () => ({ id: 'forced-move', name: '지정 기술' }) }
  );
  assert.equal(result.damage, 10);
  assert.equal(result.notes.some(n => n.includes('상대 다음 턴 기술 지정')), true);
}
{
  const { result } = run(
    { type: 'failMove', poses: ['엎드림'] },
    { posture: '엎드림', heal: 20, selfDamage: 30 }
  );
  assert.equal(result.failed, true, 'failMove should mark the attack as failed');
  assert.equal(result.damage, 0, 'failed move should deal no damage');
  assert.equal(result.heal, 0, 'failed move should not heal');
  assert.equal(result.selfDamage, 0, 'failed move should not apply recoil');
}
{
  const html = fs.readFileSync('./index.html', 'utf8');
  const moveUI = fs.readFileSync('./move-ui.js', 'utf8');
  ['kusa','hono','mizu','kami','chou','tou','aku','haga','dora','sora','mu'].forEach(file => {
    assert(html.includes(file) || moveUI.includes(file), 'type icon source must include ' + file);
  });
  assert(html.includes('function energyIconHtml'), 'energy dice must render image-backed type icons');
  assert(moveUI.includes('move-cost-icons'), 'move cards must render image-backed energy cost icons');
}


{
  const own = {};
  const { result } = run({ type: 'customizeEnergyDie', poses: ['정방향'] }, { own, posture: '정방향' });
  assert.equal(own.customizeEnergyDie, true, 'Transform Slash should grant an energy-die customization action');
  assert(result.notes.some(n => n.includes('커스텀칩')), 'customization effect should be reported');
}
{
  const html = fs.readFileSync('./index.html', 'utf8');
  assert(html.includes('id="energyDieCustomizeModal"'), 'Transform Slash should open a die customization modal');
  assert(html.includes('function saveEnergyDieCustomization()'), 'die customization should save the selected die faces');
  const pvp = fs.readFileSync('./pvp.js', 'utf8');
  assert(pvp.includes("a.kind==='customizeDice'"), 'PvP host must accept updated die-face configurations');
  assert(pvp.includes('window.plakoroPvpCustomizeDice'), 'PvP clients must submit customized dice to the room');
  assert(pvp.includes('energy-type-icon'), 'PvP roll display must use image-backed type icons');
  assert(html.includes("db.rules.diceFaces=all"), 'customized energy die faces should persist in the existing database');
}

{
 const roster=[{name:'이상해씨'},{name:'이상해풀'},{name:'이상해꽃'},{name:'파이리'},{name:'리자드'},{name:'리자몽'},{name:'꼬부기'},{name:'어니부기'},{name:'거북왕'}];
 assert.equal(core.getEvolutionTarget('이상해씨',roster).name,'이상해풀');
 assert.equal(core.getEvolutionTarget('이상해풀',roster).name,'이상해꽃');
 assert.equal(core.getEvolutionTarget('이상해꽃',roster),null);
 assert.equal(core.getEvolutionTarget('피카츄',roster),null);
 assert.equal(core.rollEvolutionDie(0),true);
 assert.equal(core.rollEvolutionDie(0.16),true);
 assert.equal(core.rollEvolutionDie(1/6),false);
 assert.equal(core.rollEvolutionDie(0.99),false);
}
