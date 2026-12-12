import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRun, decide } from '../games/classroom/rules.js';
import { loadHistory, saveHistory } from '../games/classroom/history.js';
import { BALLOON, DIFFICULTIES, WORKLOADS } from '../games/classroom/settings.js';
import { actionState, planeTarget } from '../games/classroom/tasks.js';

const random = () => .5;
function game(initial = 0, difficulty = 'normal') {
  const run = createRun({ difficulty, initial, minutes: 10 }, random);
  const match = run.snapshot();
  match.teacher.duration = 95;
  return { run, match, task: match.teams[0].tasks[initial] };
}

test('all nine variations start eight students and assign equal workloads', () => {
  for (const difficulty of Object.keys(DIFFICULTIES)) for (const minutes of [10, 15, 20]) {
    const run = createRun({ difficulty, minutes, initial: 2 }, random);
    const match = run.snapshot();
    assert.equal(match.students.length, 8);
    assert.strictEqual(match.player, match.students[2]);
    assert.equal(match.remaining, minutes * 60);
    for (const team of match.teams) assert.deepEqual(team.tasks.map(task => task.target), WORKLOADS[minutes]);
    run.advance(3.2);
    assert.ok(match.teams.every(team => team.progress > 0));
    assert.ok(match.students.filter(student => !student.player).every(student => student.pace > 0));
  }
});

test('balloon leaks while hidden and fills only with distinct presses', () => {
  const { run, match, task } = game();
  run.press();
  const first = task.value;
  run.press();
  assert.equal(task.value, first);
  run.advance(.15);
  assert.equal(task.leaking, true);
  assert.ok(task.value < first);
  const beforeWatch = task.value;
  match.teacher.phase = 'watching';
  match.teacher.age = 0;
  run.advance(.7);
  assert.equal(task.leaking, true);
  assert.ok(task.value < beforeWatch && task.value > 0);
  match.teacher.phase = 'teaching';
  task.value = task.target * .75;
  run.press();
  const afterPump = task.value;
  run.advance(.4);
  const quickPauseLoss = afterPump - task.value;
  const beforeIdle = task.value;
  run.advance(.55);
  assert.ok((beforeIdle - task.value) / .55 > quickPauseLoss / .4 * 1.7);
  task.value = 0;
  const minimumNetPump = match.settings.pump - (match.settings.leak + BALLOON.pressureLeak) * .15;
  const maxPumps = Math.ceil(task.target / minimumNetPump) + 1;
  for (let i = 0; i < maxPumps && !task.done; i++) {
    run.press();
    run.advance(.15);
  }
  assert.equal(task.progress, 1);
  assert.ok(match.playerFinishedAt > 0);
  run.advance(2);
  assert.equal(task.value, task.target);
  assert.equal(task.leaking, false);
});

test('chewing can pause, and swallowing alone counts a bite', () => {
  const { run, match, task } = game(1);
  run.press();
  run.advance(.65);
  run.swallow();
  assert.equal(task.value, 0);
  run.release(false);
  const chew = match.player.action.chew;
  run.advance(.4);
  assert.equal(match.player.action.chew, chew);
  assert.equal(actionState(match.player.action), 'idle');
  run.press();
  run.advance(1);
  run.release();
  run.swallow();
  assert.equal(task.value, 1);
});

test('plane misses preserve hits and centered charge can land', () => {
  const { run, match, task } = game(2);
  task.target = 2;
  for (const power of [.96, planeTarget(match.settings)]) {
    run.press();
    run.advance(match.settings.fold + .03);
    assert.equal(match.player.action.fold, 1);
    run.release();
    run.press();
    run.advance(power * 1.24);
    run.release();
    assert.equal(actionState(match.player.action), 'active');
    run.advance(3);
    assert.equal(task.value, power === .96 ? 0 : 1);
  }
});

test('water bottle uses angle and charge and a normal miss keeps the previous hit', () => {
  const { run, task } = game(3);
  for (const [power, angle] of [[.63, 0], [.94, .65]]) {
    run.press();
    run.drag(power, angle);
    run.advance(.25);
    run.release();
    run.advance(3);
    assert.equal(task.value, 1);
  }
});

test('cooperation shares a task and resets both actors once per inspection', () => {
  const { run, match, task } = game();
  task.target = 4;
  run.press();
  run.advance(.04);
  assert.ok(task.done);
  assert.equal(run.assist(1), true);
  const student = match.students[1];
  const shared = match.teams[0].tasks[1];
  run.press();
  run.advance(1.7);
  run.swallow();
  assert.ok(shared.value >= 1);
  assert.equal(shared.helper, match.player);
  assert.notEqual(student.action, match.player.action);
  match.teacher.phase = 'turning';
  match.teacher.age = 0;
  match.teacher.duration = .02;
  match.teacher.fake = false;
  run.press();
  run.advance(.04);
  assert.equal(match.teacher.phase, 'watching');
  assert.equal(shared.value, 0);
  assert.equal(task.progress, 1);
  assert.equal(match.caught, 1);
  assert.equal(student.action.chew, 0);
  run.press();
  assert.equal(match.caught, 1);
});

test('teacher gives a warning without penalizing a stopped player', () => {
  const { run, match, task } = game(2, 'hard');
  match.teacher.duration = .5;
  run.press();
  run.advance(.52);
  assert.equal(match.teacher.phase, 'turning');
  run.release(false);
  const folded = match.player.action.fold;
  run.advance(.67);
  assert.equal(match.teacher.phase, 'watching');
  assert.equal(match.caught, 0);
  assert.equal(match.player.action.fold, folded);
  run.press();
  assert.equal(task.progress, 0);
  assert.equal(match.caught, 1);
});

test('completed AI can assist and the match locks at time-out or early completion', () => {
  const { run, match } = game();
  let sawSupport = false;
  for (let second = 0; second < 180 && !match.result; second++) {
    run.advance(1);
    sawSupport ||= match.students.some(student => !student.player && student.task !== null && student.task !== student.home);
    if (second === 89) assert.equal(match.result, null);
  }
  assert.ok(sawSupport);
  run.advance(match.minutes * 60);
  assert.ok(match.result);
  const elapsed = match.elapsed;
  const result = match.result;
  run.advance(20);
  assert.equal(match.elapsed, elapsed);
  assert.equal(match.result, result);

  const timeout = game();
  timeout.match.elapsed = timeout.match.minutes * 60 - .01;
  timeout.run.advance(.02);
  assert.equal(timeout.match.remaining, 0);
  assert.ok(timeout.match.result);
});

test('winner uses raw progress, completed tasks, and exact ordering of early finishes', () => {
  const team = (progress, completeCount, finishedAt = Infinity) => ({
    progress, completeCount, complete: completeCount === 4, finishedAt,
  });
  assert.equal(decide([team(.431, 0), team(.43, 1)]), 'win');
  assert.equal(decide([team(.5, 1), team(.5, 2)]), 'loss');
  assert.equal(decide([team(.5, 1), team(.5 + 1e-10, 1)]), 'draw');
  assert.equal(decide([team(1, 4, 14), team(1, 4, 13.97)]), 'loss');
  assert.equal(decide([team(1, 4, 14), team(1, 4, 14)]), 'draw');
});

test('history records wins and fastest full completion independently per settings', () => {
  const data = new Map();
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  } });
  try {
    const result = { difficulty: 'easy', minutes: 5, result: 'win', elapsed: 33, teams: [{ complete: true, progress: 1 }] };
    saveHistory(result);
    saveHistory({ ...result, elapsed: 35 });
    saveHistory({ ...result, elapsed: 31 });
    assert.deepEqual(loadHistory('easy', 5), { win: 3, loss: 0, draw: 0, progress: 1, best: 31 });
    assert.equal(loadHistory('normal', 5).win, 0);
    assert.equal(loadHistory('easy', 10).win, 0);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
