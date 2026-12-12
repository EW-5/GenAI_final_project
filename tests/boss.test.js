import assert from 'node:assert/strict';
import test from 'node:test';
import { createRun, MIN_WARNING, SHIFTS } from '../games/boss/rules.js';

const workday = SHIFTS.reduce((total, stage) => total + stage.seconds, 0);

function playUntil(run, stop) {
  let phase;
  let phaseStarted = 0;
  for (let i = 0; i < 20000; i++) {
    const data = run.snapshot();
    if (stop(data)) return data;
    assert.equal(data.caught || data.missedGoal, false);
    if (data.betweenStages) {
      run.continueStage();
      phase = undefined;
      continue;
    }
    if (phase !== data.phase) {
      phase = data.phase;
      phaseStarted = data.time;
    }
    run.setSlacking(['clear', 'warning', 'depart'].includes(phase)
      || (phase === 'approach' && data.time - phaseStarted < 0.8));
    run.advance(0.01);
  }
  assert.fail('未到達預期的遊戲狀態');
}

test('得分依摸魚時間跨越兩個倍率，放開後重新計算連續時間', () => {
  const run = createRun(() => 0);
  run.setSlacking(true);
  run.advance(5);
  assert.equal(run.snapshot().score, 50);
  assert.equal(run.snapshot().multiplier, 1.5);
  run.setSlacking(true);
  run.advance(5);
  assert.equal(run.snapshot().score, 125);
  assert.equal(run.snapshot().multiplier, 2);
  run.advance(0.25);
  assert.equal(run.snapshot().score, 130);
  run.setSlacking(false);
  run.advance(2);
  assert.equal(run.snapshot().score, 130);
  assert.equal(run.snapshot().multiplier, 1);
  run.setSlacking(true);
  run.advance(1);
  assert.equal(run.snapshot().score, 140);
});

test('持續摸魚會在進入檢查範圍的當下結束，之後凍結成績', () => {
  const run = createRun(() => 0);
  run.setSlacking(true);
  run.advance(100);
  const caught = run.snapshot();
  assert.equal(caught.phase, 'inspect');
  assert.equal(caught.caught, true);
  assert.ok(Math.abs(caught.time - 10.55) < 1e-9);
  run.advance(10);
  assert.deepEqual(run.snapshot(), caught);
});

test('看到預警後放開就能存活，在檢查中重新摸魚才會被抓', () => {
  const run = createRun(() => 0.8);
  run.setSlacking(true);
  run.advance(8.1);
  assert.equal(run.snapshot().phase, 'warning');
  run.setSlacking(false);
  run.advance(3.3);
  assert.equal(run.snapshot().phase, 'inspect');
  assert.equal(run.snapshot().caught, false);
  run.setSlacking(true);
  assert.equal(run.snapshot().caught, true);
});

test('巡視頻率隨時間增加，每一輪皆保有最短預警時間', () => {
  const run = createRun(() => 0.3);
  const clearTimes = [];
  const warningTimes = [];
  let lastPhase = 'clear';
  let start = 0;
  playUntil(run, ({ phase, time, checkpoint, betweenStages }) => {
    if (checkpoint) return true;
    if (betweenStages) {
      lastPhase = undefined;
    } else if (phase !== lastPhase) {
      if (lastPhase === 'clear') clearTimes.push(time - start);
      if (lastPhase === 'warning' && phase === 'approach') warningTimes.push(time - start);
      lastPhase = phase;
      start = time;
    }
    return false;
  });
  assert.ok(clearTimes.at(-1) < clearTimes[1]);
  assert.ok(warningTimes.every(time => time >= MIN_WARNING - 0.01));
});

test('前三次巡查走不同路線，而且每條路線都會檢查', () => {
  for (const value of [0, 0.5, 0.99]) {
    const run = createRun(() => value);
    const inspected = new Set();
    let lastPhase;
    for (let i = 0; i < workday * 100 && inspected.size < 3; i++) {
      if (run.snapshot().betweenStages) run.continueStage();
      run.setSlacking(['clear', 'warning', 'depart'].includes(run.snapshot().phase));
      run.advance(0.01);
      const { phase, route, direction, bossPosition } = run.snapshot();
      if (phase === 'inspect' && lastPhase !== 'inspect') {
        assert.equal(inspected.has(route), false);
        const expected = { aisle: [0.25 + direction * 1.05, 2.44], door: [1.35, 2.06], window: [-0.93, -3.75] };
        assert.ok(Math.hypot(...bossPosition.map((coordinate, i) => coordinate - expected[route][i])) < 0.03);
        inspected.add(route);
      }
      lastPhase = phase;
    }
    assert.deepEqual([...inspected].sort(), ['aisle', 'door', 'window']);
  }
});

test('就算沒被抓，時間到卻沒達標仍會出局', () => {
  const run = createRun(() => 0.5);
  run.setSlacking(true);
  run.advance(3);
  run.setSlacking(false);
  run.advance(100);
  const result = run.snapshot();
  assert.equal(result.completed, false);
  assert.equal(result.missedGoal, true);
  assert.equal(result.caught, false);
  assert.equal(result.time, SHIFTS[0].seconds);
  assert.equal(result.score, 30);
  run.setSlacking(true);
  run.advance(10);
  assert.deepEqual(run.snapshot(), result);
});

test('各關分數獨立，三關全過才平安下班，並可選擇結算或挑戰加班', () => {
  const run = createRun(() => 0.5);
  const morning = playUntil(run, data => data.betweenStages);
  assert.equal(morning.time, SHIFTS[0].seconds);
  assert.ok(morning.stageScore >= SHIFTS[0].goal);
  run.advance(99);
  run.setSlacking(true);
  assert.deepEqual(run.snapshot(), morning);
  run.continueStage();
  const noon = run.snapshot();
  assert.equal(noon.stageIndex, 1);
  assert.equal(noon.stageRemaining, SHIFTS[1].seconds);
  assert.equal(noon.stageScore, 0);
  assert.equal(noon.checkpoint, false);
  const afternoon = playUntil(run, data => data.stageIndex === 2);
  assert.equal(afternoon.stageScore, 0);
  assert.equal(afternoon.checkpoint, false);
  const result = playUntil(run, data => data.checkpoint);
  assert.equal(result.time, workday);
  assert.equal(result.completed, true);
  run.advance(99);
  assert.deepEqual(run.snapshot(), result);

  run.continueStage();
  assert.equal(run.snapshot().stage.name, '加班第 1 輪');
  assert.equal(run.snapshot().stageScore, 0);
  assert.equal(run.snapshot().score, result.score);
  const overtimeBreak = playUntil(run, data => data.betweenStages);
  run.advance(99);
  assert.deepEqual(run.snapshot(), overtimeBreak);
  run.continueStage();
  const secondRound = run.snapshot();
  assert.equal(secondRound.stageIndex, 4);
  assert.ok(secondRound.stage.goal > overtimeBreak.stage.goal);
  run.advance(99);
  assert.ok(run.snapshot().missedGoal || run.snapshot().caught);

  const anotherRun = createRun(() => 0.5);
  playUntil(anotherRun, data => data.checkpoint);
  anotherRun.leave();
  anotherRun.continueStage();
  anotherRun.advance(99);
  assert.equal(anotherRun.snapshot().time, workday);
  assert.equal(anotherRun.snapshot().checkpoint, false);
});
