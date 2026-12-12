import assert from 'node:assert/strict';
import test from 'node:test';
import { createRun, difficultyFor, FIELD, gradeFor } from '../games/ice-cream/rules.js';

function land(run, offset) {
  const { active, landing, tier } = run.snapshot();
  const direction = Math.sign(landing.x - active.x);
  run.advance((Math.abs(active.x - landing.x) + direction * offset) / tier.speed);
  assert.equal(run.drop(), true);
  assert.equal(run.drop(), false, 'a falling scoop cannot be dropped twice');
  assert.equal(run.advance(FIELD.fall / 2), undefined);
  assert.ok(Math.abs(run.snapshot().active.x - (landing.x + offset)) < 1e-8);
  return run.advance(FIELD.fall / 2);
}

test('grades are symmetric and include their exact cutoff at all difficulty tiers', () => {
  for (const layer of [1, 6, 11, 21]) {
    const tier = difficultyFor(layer);
    for (const sign of [-1, 1]) {
      for (const [offset, grade] of [[tier.perfect, 'perfect'], [tier.perfect + .01, 'good'],
        [tier.good, 'good'], [tier.good + .01, 'danger'], [tier.limit, 'danger'], [tier.limit + .01, 'miss']]) {
        assert.equal(gradeFor(sign * offset, tier), grade);
      }
    }
  }
});

test('successful drops track score, streak and stability; a miss freezes the final score', () => {
  const run = createRun(() => 0);
  for (const [distance, grade, score, perfect, streak, balance] of [
    [0, 'perfect', 1, 1, 1, 100], [0, 'perfect', 2, 2, 2, 100], [40, 'danger', 3, 2, 0, 65],
    [-21, 'good', 4, 2, 0, 74], [0, 'perfect', 5, 3, 1, 96], [60, 'miss', 5, 3, 0, 96],
  ]) {
    assert.equal(land(run, distance).grade, grade);
    const data = run.snapshot();
    assert.deepEqual([data.score, data.perfect, data.streak, data.balance], [score, perfect, streak, balance]);
  }
  assert.equal(run.snapshot().phase, 'failing');
  assert.equal(run.drop(), false);
  run.advance(FIELD.fail);
  assert.equal(run.snapshot().phase, 'over');
  run.advance(10);
  assert.equal(run.snapshot().score, 5);
});

test('three off-center landings exhaust stability and the last successful scoop still counts', () => {
  const run = createRun(() => .5);
  for (const offset of [40, -40, 40]) assert.equal(land(run, offset).grade, 'danger');
  const { balance, score, phase, tipped, active, failure } = run.snapshot();
  assert.deepEqual({ balance, score, phase, tipped, active }, { balance: 0, score: 3, phase: 'failing', tipped: true, active: null });
  assert.equal(failure, 'balance');
  run.advance(FIELD.fail);
  assert.equal(run.snapshot().phase, 'over');
  assert.equal(createRun().snapshot().score, 0);
});

test('local Perfects can still tip an off-center tower; inward drops recover the lean on either side', () => {
  for (const side of [1, -1]) {
    const tilted = createRun(() => 0);
    const corrected = createRun(() => 0);
    for (const run of [tilted, corrected]) assert.equal(land(run, 40 * side).grade, 'danger');
    const before = corrected.snapshot();
    assert.equal(Math.sign(before.lean), side);
    assert.equal(Math.sign(before.correction), -side);
    assert.equal(land(corrected, before.correction).grade, 'good');
    assert.ok(Math.abs(corrected.snapshot().lean) < Math.abs(before.lean));
    for (let layer = 2; layer <= 21 && !tilted.snapshot().tipped; layer++) {
      assert.equal(land(tilted, 0).grade, 'perfect');
    }
    assert.equal(tilted.snapshot().failure, 'lean');
    assert.ok(tilted.snapshot().balance > 0);
    assert.equal(corrected.snapshot().phase, 'aiming');
  }
});

test('difficulty modes change timing, landing tolerance and tower support', () => {
  for (const layer of [1, 6, 11, 21, 80]) {
    const [relaxed, standard, expert] = ['relaxed', 'standard', 'expert'].map(mode => difficultyFor(layer, mode));
    assert.ok(relaxed.speed < standard.speed && standard.speed < expert.speed);
    assert.ok(relaxed.limit > standard.limit && standard.limit > expert.limit);
  }
  const relaxed = createRun(() => 0, 'relaxed');
  const expert = createRun(() => 0, 'expert');
  for (const run of [relaxed, expert]) {
    land(run, 25);
    land(run, 25);
  }
  assert.equal(relaxed.snapshot().phase, 'aiming');
  assert.equal(expert.snapshot().failure, 'lean');
});

test('a tall tower advances through four tiers without increasing speed beyond layer 21', () => {
  const run = createRun(() => .75);
  let priorTier;
  const changes = [];
  for (let layer = 1; layer <= 80; layer++) {
    const { tier, landing, scoops } = run.snapshot();
    if (tier !== priorTier) {
      changes.push(layer);
      if (priorTier) {
        assert.ok(tier.speed > priorTier.speed);
        assert.ok(tier.limit < priorTier.limit);
      }
      priorTier = tier;
    }
    assert.equal(landing.y, FIELD.firstY - (layer - 1) * FIELD.spacing);
    assert.equal(landing.x, scoops.at(-1)?.x ?? 0);
    assert.equal(land(run, 0).grade, 'perfect');
  }
  assert.deepEqual(changes, [1, 6, 11, 21]);
  assert.equal(run.snapshot().score, 80);
});
