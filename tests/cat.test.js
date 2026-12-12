import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allowedMistakes, createRun, levelConfig, props, table, totalLevels } from '../games/cat/rules.js';

const frame = 1 / 120;

function moveTo(run, x, facing) {
  let gap = x - run.snapshot().cat.x;
  while (Math.abs(gap) > 3) {
    run.advance(frame, Math.sign(gap));
    const { level, phase, reason, cat } = run.snapshot();
    assert.equal(phase, 'playing', `Level ${level}: move from ${cat.x} to ${x} (${reason})`);
    gap = x - run.snapshot().cat.x;
  }
  run.advance(frame, facing);
}

function pushOut(run, id, direction) {
  const events = [];
  for (let attempt = 0; attempt < 10; attempt++) {
    const item = run.snapshot().items[id];
    if (item.fall !== null) return events;
    moveTo(run, item.x - direction * 36, direction);
    assert.equal(run.snapshot().aimed, id);
    assert.equal(run.push(), 'slide');
    events.push(...run.advance(.37));
  }
  assert.fail(`Item ${id} could not be pushed off`);
}

function clearLevel(run) {
  const { level, items } = run.snapshot();
  for (const item of items.filter(item => item.coaster !== undefined)) {
    const direction = Math.sign(item.coaster - item.x);
    moveTo(run, item.x - direction * 35, direction);
    assert.equal(run.snapshot().aimed, item.id);
    assert.equal(run.push(), 'slide');
    assert.ok(run.advance(.37).includes('parked'), `Level ${level}: park vase ${item.id}`);
  }
  const targets = run.snapshot().items.filter(item => props[item.kind].role === 'target');
  const split = items.find(item => item.kind === 'tin')?.id ?? items.findIndex(item => item.x >= 500);
  const left = targets.filter(item => item.id < split).reverse();
  const right = targets.filter(item => item.id >= split);
  for (const item of left) pushOut(run, item.id, -1);
  for (const item of right) pushOut(run, item.id, 1);
  run.advance(.7);
  assert.equal(run.snapshot().phase, level === totalLevels ? 'won' : 'clear');
}

function reachLevel(level) {
  const run = createRun();
  for (let stage = 1; stage < level; stage++) {
    clearLevel(run);
    run.nextLevel();
  }
  return run;
}

test('cat can move, turn, miss, and push one item once per paw stroke', () => {
  const run = createRun();
  assert.equal(run.push(), 'miss');
  assert.equal(run.push(), null);
  run.advance(.5);
  const cup = run.snapshot().items[0];
  moveTo(run, cup.x + 40, -1);
  assert.equal(run.snapshot().cat.facing, -1);
  assert.equal(run.snapshot().aimed, cup.id);
  assert.equal(run.push(), 'slide');
  assert.equal(run.push(), null);
  assert.deepEqual(run.advance(.1), ['target']);
  assert.equal(run.snapshot().pushed, 1);
  assert.equal(run.snapshot().score, 100);
  assert.ok(run.snapshot().items[cup.id].x < table.left);
  assert.deepEqual(run.advance(1), []);
  assert.equal(run.snapshot().items[cup.id].fall, 1);
});

test('pushing into another prop slides it without overlap', () => {
  const run = reachLevel(2);
  const ball = run.snapshot().items.find(item => item.kind === 'ball');
  const cup = run.snapshot().items.find(item => item.kind === 'cup');
  moveTo(run, ball.x - 40, 1);
  assert.equal(run.push(), 'slide');
  run.advance(.06);
  const after = run.snapshot().items;
  assert.ok(after[cup.id].x > cup.x);
  assert.ok(after[cup.id].x - after[ball.id].x >= props.ball.radius + props.cup.radius - 1e-9);
  assert.deepEqual(run.advance(.25), ['target', 'target']);
  assert.equal(run.snapshot().pushed, 2);
});

test('every campaign layout has a safe timed route, and the final stage wins the run', () => {
  const run = createRun();
  for (let level = 1; level <= totalLevels; level++) {
    const config = levelConfig(level);
    for (let index = 1; index < config.items.length; index++) {
      const a = config.items[index - 1];
      const b = config.items[index];
      assert.ok(b.x - a.x > props[a.kind].radius + props[b.kind].radius);
    }
    const before = run.snapshot();
    clearLevel(run);
    const after = run.snapshot();
    const expectedBonus = 300 + Math.floor(after.remaining) * 5 + Math.min(level - 1, 5) * 20;
    assert.equal(after.mistakes, 0);
    assert.equal(after.cleared, level);
    assert.equal(after.pushed, before.targetCount);
    assert.equal(after.parked, before.coasterCount);
    assert.equal(after.score - before.score, before.targetCount * 100 + expectedBonus);
    assert.ok(after.remaining > 0);
    run.nextLevel();
    assert.equal(run.snapshot().level, Math.min(totalLevels, level + 1));
    assert.equal(run.snapshot().score, after.score);
  }
});

test('a falling vase is counted immediately and only once, even with a spare mistake', () => {
  const run = reachLevel(3);
  const { items, score } = run.snapshot();
  const ball = items.find(item => item.kind === 'ball');
  const vase = items.find(item => item.kind === 'vase');
  pushOut(run, ball.id, 1);
  assert.deepEqual(pushOut(run, vase.id, 1), ['mistake']);
  const data = run.snapshot();
  assert.equal(data.reason, 'vase');
  assert.notEqual(data.phase, 'playing');
  assert.equal(data.mistakes, 1);
  assert.equal(data.score, score + 100);
  assert.equal(run.push(), null);
  assert.deepEqual(run.advance(5), []);
  assert.equal(run.snapshot().phase, 'over');
  assert.equal(run.snapshot().mistakes, 1);
});

test('the first dropped tin is tolerated and the next ends the run', () => {
  const run = reachLevel(6);
  const left = run.snapshot().items.filter(item => item.x < 500);
  for (const item of left.filter(item => props[item.kind].role === 'target')) pushOut(run, item.id, -1);
  const [first, second] = left.filter(item => item.kind === 'tin');
  assert.deepEqual(pushOut(run, first.id, -1), ['mistake']);
  assert.equal(run.snapshot().phase, 'playing');
  assert.equal(run.snapshot().mistakes, allowedMistakes);
  assert.deepEqual(pushOut(run, second.id, -1), ['mistake']);
  run.advance(1);
  assert.equal(run.snapshot().phase, 'over');
  assert.equal(run.snapshot().reason, 'mistakes');
  assert.equal(run.snapshot().mistakes, allowedMistakes + 1);
});

test('timeout ends the run and a new run resets progress and score', () => {
  const run = createRun();
  pushOut(run, 0, -1);
  moveTo(run, 850, 1);
  run.advance(run.snapshot().remaining - .01);
  assert.equal(run.push(), 'slide');
  assert.deepEqual(run.advance(.1), ['time']);
  assert.equal(run.snapshot().remaining, 0);
  assert.equal(run.snapshot().phase, 'over');
  assert.equal(run.snapshot().reason, 'time');
  assert.equal(run.snapshot().score, 100);
  run.nextLevel();
  assert.equal(run.snapshot().level, 1);
  assert.equal(createRun().snapshot().score, 0);
});

test('a vase stays in play until its coaster is reached, then leaves the collision lane', () => {
  const run = reachLevel(4);
  const vase = run.snapshot().items.find(item => item.kind === 'vase');
  moveTo(run, vase.x - 35, 1);
  assert.equal(run.push(), 'slide');
  assert.deepEqual(run.advance(.05), []);
  assert.equal(run.snapshot().parked, 0);
  assert.deepEqual(run.advance(.32), ['parked']);
  assert.equal(run.snapshot().items[vase.id].x, vase.coaster);
  assert.equal(run.snapshot().mistakes, 0);
  moveTo(run, vase.coaster - 35, 1);
  assert.notEqual(run.snapshot().aimed, vase.id);
});
