import assert from 'node:assert/strict';
import test from 'node:test';
import { createRun, difficulty, limits } from '../games/phone/rules.js';

test('steering moves in the held direction and coasts when released', () => {
  const left = createRun(2);
  const right = createRun(2);
  left.advance(.25, -1);
  right.advance(.25, 1);
  const released = right.snapshot();
  assert.ok(left.snapshot().angle < 0 && released.angle > 0);
  right.advance(.10);
  assert.ok(right.snapshot().angle > released.angle);
  assert.ok(right.snapshot().velocity < released.velocity);
  right.advance(.5, -1);
  assert.ok(right.snapshot().velocity < 0);
});

test('warning and danger precede the fall, which freezes survival time', () => {
  const run = createRun();
  const seen = new Map();
  for (let frame = 0; frame < 60 * 30; frame++) {
    const { state, time } = run.snapshot();
    if (!seen.has(state)) seen.set(state, time);
    if (state === 'fail') break;
    run.advance(1 / 60, 1);
  }
  assert.deepEqual([...seen.keys()], ['stable', 'warning', 'danger', 'fail']);
  assert.ok(seen.get('fail') - seen.get('danger') >= (limits.fail - limits.danger) / limits.speed - 1 / 60);
  const end = run.snapshot();
  assert.ok(Math.abs(end.angle) >= limits.fail);
  run.advance(2, -1);
  assert.deepEqual(run.snapshot(), end);
});

test('equivalent time and input produce the same result at different frame rates', () => {
  const smooth = createRun(3);
  const coarse = createRun(3);
  for (let i = 0; i < 144; i++) smooth.advance(1 / 144);
  for (let i = 0; i < 30; i++) coarse.advance(1 / 30);
  assert.deepEqual(smooth.snapshot(), coarse.snapshot());
  assert.equal(smooth.snapshot().time, 1);
});

test('difficulty ramps through four stages and caps while remaining controllable', () => {
  assert.deepEqual([0, 20, 45, 75].map(time => difficulty(time).label), ['熟悉', '一般', '挑戰', '高手']);
  for (const boundary of [20, 45, 75]) {
    const before = difficulty(boundary - .01);
    const after = difficulty(boundary);
    assert.ok(after.force > before.force && after.force - before.force < .01);
    assert.ok(after.rate > before.rate && after.rate - before.rate < .01);
  }
  assert.deepEqual(difficulty(1000), difficulty(75));
  const early = difficulty(0);
  const late = difficulty(75);
  assert.ok(late.swipe > early.swipe && late.spacing < early.spacing && late.duration > early.duration);
});

test('a swipe is announced before it pulls, and keeps the announced direction', () => {
  for (const [seed, direction] of [[0, 1], [Math.PI, -1]]) {
    const run = createRun(seed);
    run.advance(6.4);
    assert.equal(run.snapshot().cue, null);
    run.advance(.1);
    assert.deepEqual(run.snapshot().cue, { phase: 'incoming', direction, progress: 0 });
    run.advance(1.5);
    assert.deepEqual(run.snapshot().cue, { phase: 'pulling', direction, progress: 0 });
    run.advance(.5);
    const { cue, velocity } = run.snapshot();
    assert.ok(cue.progress > 0 && cue.progress < 1);
    assert.ok(velocity * direction > 0);
  }
});

test('anticipating swipes and braking outlast angle-only correction', () => {
  function play(seed, anticipates) {
    const run = createRun(seed);
    for (let i = 0; i < 120 * 30; i++) {
      const { time, state, angle, velocity, cue } = run.snapshot();
      if (state === 'fail') break;
      let target = 0;
      if (anticipates && cue) {
        const room = Math.min(26, Math.max(6, (difficulty(time).swipe - 62) * .16));
        const weight = cue.phase === 'incoming' ? Math.min(1, cue.progress * 1.25) : Math.max(0, 1 - cue.progress * 1.4);
        target = -cue.direction * room * weight;
      }
      const error = angle + (anticipates ? .32 * velocity : 0) - target;
      run.advance(1 / 30, Math.abs(error) > (anticipates ? 3 : 9) ? -Math.sign(error) : 0);
    }
    return run.snapshot();
  }

  for (const seed of [0, 2, 3, 5]) {
    const reactive = play(seed, false);
    assert.equal(reactive.state, 'fail');
    assert.ok(reactive.time > 45 && reactive.time < 75);
    assert.equal(play(seed, true).time, 120);
  }
});
