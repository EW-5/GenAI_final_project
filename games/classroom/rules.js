import { AI_PACING, BALLOON, DIFFICULTIES, WORKLOADS } from './settings.js';
import { STEP, actionState, advanceAction, begin, bottleTarget, clamp, createAction,
  moveAim, planeTarget, release, swallow } from './tasks.js';

export function decide(teams) {
  const [blue, red] = teams;
  if (blue.complete && red.complete) {
    return Math.abs(blue.finishedAt - red.finishedAt) < 1e-7 ? 'draw'
      : blue.finishedAt < red.finishedAt ? 'win' : 'loss';
  }
  const difference = blue.progress - red.progress;
  if (Math.abs(difference) > 1e-7) return difference > 0 ? 'win' : 'loss';
  return blue.completeCount === red.completeCount ? 'draw' : blue.completeCount > red.completeCount ? 'win' : 'loss';
}

export function createRun({ difficulty = 'normal', minutes = 10, initial = 0 } = {}, random = Math.random) {
  const settings = DIFFICULTIES[difficulty];
  const between = (low, high) => low + (high - low) * random();
  const teams = [0, 1].map(() => ({
    tasks: WORKLOADS[minutes].map(target => ({ target, value: 0, done: false, caughtAt: -Infinity,
      doneAt: -Infinity, helper: null, progress: 0, leaking: false, pumpedAt: -Infinity })),
    progress: 0, completeCount: 0, complete: false, finishedAt: Infinity,
  }));
  const students = teams.flatMap((team, side) => team.tasks.map((_, home) => ({
    side, home, task: home, action: createAction(),
    player: side === 0 && home === initial,
    pace: between(...AI_PACING.individual) * (side ? settings.opponent : .98),
    react: between(.5, 1.5) * (side ? settings.response : .47),
    error: side ? settings.error : .11, caughtAt: -Infinity,
    delay: home * .19 + between(.1, .65),
  })));
  const player = students[initial];
  const match = {
    difficulty, minutes, initial, settings, teams, students, player, elapsed: 0, remaining: minutes * 60,
    result: null, caught: 0, playerFinishedAt: null,
    contribution: [0, 0, 0, 0], helped: [],
    teacher: { phase: 'teaching', age: 0, duration: between(...settings.safe), fake: false, quick: false },
  };
  const events = [];
  let accumulator = 0;
  const emit = event => events.push(event);
  const teamOf = student => teams[student.side];
  const taskOf = student => teamOf(student).tasks[student.task];

  function assign(student, task) {
    if (student.task === task) return;
    const old = taskOf(student);
    if (old?.helper === student) old.helper = null;
    student.task = task;
    student.action = createAction();
    if (task !== null && task !== student.home) taskOf(student).helper = student;
  }

  function add(student, amount) {
    const team = teamOf(student);
    const task = taskOf(student);
    if (!task || task.done) return;
    const change = Math.min(task.target - task.value, amount);
    task.value += change;
    if (student.task === 0) {
      task.pumpedAt = match.elapsed;
      task.leaking = false;
    }
    if (student.player) match.contribution[student.task] += change;
    if (task.value < task.target) return;
    task.done = true;
    task.doneAt = match.elapsed;
    if (student.side === 0 && student.task === initial) match.playerFinishedAt = match.elapsed;
    if (team.tasks.every(item => item.done)) team.finishedAt = match.elapsed;
    emit({ type: 'complete', student, task: student.task });
    const owner = students[student.side * 4 + student.task];
    if (task.helper) assign(task.helper, null);
    assign(owner, null);
  }

  function catchActive() {
    const offenders = students.filter(student => taskOf(student) && !taskOf(student).done
      && actionState(student.action) === 'active');
    const groups = new Set(offenders.map(taskOf));
    for (const offender of offenders) offender.caughtAt = match.elapsed;
    if (offenders.includes(player)) match.caught++;
    for (const task of groups) {
      task.value = 0;
      task.leaking = false;
      task.caughtAt = match.elapsed;
      for (const student of students) {
        if (taskOf(student) === task) student.action = createAction();
      }
    }
    if (groups.size) emit({ type: 'caught', player: offenders.includes(player) });
  }

  function turn(quick = false) {
    const teacher = match.teacher;
    Object.assign(teacher, { phase: 'turning', age: 0, duration: settings.warning,
      fake: !quick && random() < settings.fake, quick });
    for (const student of students) {
      if (!student.player) student.stopAfter = student.react +
        (random() < student.error ? settings.warning : 0);
    }
    emit({ type: 'warning' });
  }

  function advanceTeacher(dt) {
    const teacher = match.teacher;
    teacher.age += dt;
    if (teacher.age + 1e-9 < teacher.duration) return;
    teacher.age = 0;
    switch (teacher.phase) {
      case 'teaching':
        turn(teacher.quick);
        break;
      case 'turning':
        if (teacher.fake) {
          Object.assign(teacher, { phase: 'returning', duration: .4, quick: false });
        } else {
          Object.assign(teacher, { phase: 'watching', duration: between(...settings.watch) });
          catchActive();
        }
        break;
      case 'watching':
        Object.assign(teacher, { phase: 'returning', duration: .58,
          quick: !teacher.quick && random() < settings.fake * .8 });
        break;
      case 'returning':
        Object.assign(teacher, { phase: 'teaching', duration: teacher.quick ? between(.45, .95) : between(...settings.safe) });
        break;
    }
  }

  function assist(index) {
    const task = teams[0].tasks[index];
    if (match.result || !teams[0].tasks[initial].done || !task || task.done
        || player.task === index || actionState(player.action) === 'active') return false;
    if (task.helper) assign(task.helper, null);
    assign(player, index);
    if (!match.helped.includes(index)) match.helped.push(index);
    return true;
  }

  function aiPace(student) {
    return student.pace * (student.task === student.home ? 1 : AI_PACING.supportMultiplier);
  }

  function playAI(student) {
    if (student.task === null) {
      const open = teamOf(student).tasks
        .map((task, index) => ({ task, index }))
        .filter(({ task }) => !task.done && !task.helper)
        .sort((a, b) => a.task.progress - b.task.progress)[0];
      if (!open) return;
      assign(student, open.index);
      student.delay = match.elapsed + between(...AI_PACING.supportDelay);
    }
    const { teacher } = match;
    const action = student.action;
    if (teacher.phase !== 'teaching') {
      if (teacher.phase !== 'turning' || teacher.age >= student.stopAfter) release(student, false);
      return;
    }
    if (match.elapsed < student.delay || action.flight || action.rest) return;
    switch (student.task) {
      case 0:
        begin(student, settings, add);
        student.delay = match.elapsed + between(.24, .47) / Math.max(aiPace(student), AI_PACING.pumpPaceFloor);
        break;
      case 1:
        if (swallow(student, settings, add)) {
          release(student, false);
          student.delay = match.elapsed + between(.44, .82) / aiPace(student);
        } else begin(student, settings, add);
        break;
      case 2:
      case 3:
        if (!action.held && !action.charge) {
          const miss = random() < student.error + .12;
          action.aim = between(-1, 1) * (miss ? .37 : .08);
          action.desired = student.task === 2 ? planeTarget(settings) + between(-1, 1) * (miss ? .29 : .09)
            : bottleTarget + between(miss ? -.30 : .008, miss ? .27 : .043);
          begin(student, settings, add);
        } else if (action.charge >= action.desired) {
          release(student, true);
          student.delay = match.elapsed + between(...AI_PACING.betweenThrows) / Math.sqrt(aiPace(student));
        }
        break;
    }
  }

  function refresh() {
    for (const [side, team] of teams.entries()) {
      for (const [index, task] of team.tasks.entries()) {
        const work = index === 2 ? Math.max(...[students[side * 4 + index], task.helper]
          .filter(student => student?.task === index).map(student => student.action.fold * .28), 0) : 0;
        task.progress = task.done ? 1 : clamp((task.value + work) / task.target);
      }
      team.progress = team.tasks.reduce((sum, task) => sum + task.progress, 0) / 4;
      team.completeCount = team.tasks.filter(task => task.done).length;
      team.complete = team.completeCount === 4;
    }
  }

  function tick(dt) {
    match.elapsed += dt;
    match.remaining = Math.max(0, minutes * 60 - match.elapsed);
    advanceTeacher(dt);
    for (const team of teams) {
      const balloon = team.tasks[0];
      const sincePump = match.elapsed - balloon.pumpedAt;
      balloon.leaking = !balloon.done && sincePump > BALLOON.pumpWindow && balloon.value > 0;
      if (balloon.leaking) {
        const pressure = balloon.value / balloon.target;
        const rate = settings.leak + BALLOON.pressureLeak * pressure;
        const idleMultiplier = sincePump >= BALLOON.idleAfter ? BALLOON.idleMultiplier : 1;
        balloon.value = Math.max(0, balloon.value - rate * idleMultiplier * dt);
      }
    }
    for (const student of students) {
      if (!student.player) playAI(student);
      if (student.task !== null) {
        const pace = student.player ? 1 : Math.max(aiPace(student), student.task >= 2 ? AI_PACING.throwPaceFloor : 0);
        advanceAction(student, settings, dt, pace, add, emit);
      }
    }
    refresh();
    if (teams.some(team => team.complete) || match.remaining < 1e-7) {
      match.result = decide(teams);
      match.remaining = match.remaining < 1e-7 ? 0 : match.remaining;
      emit({ type: 'end' });
    }
  }

  function permit() {
    if (match.result || player.task === null) return false;
    if (match.teacher.phase === 'watching') catchAttempt();
    return match.teacher.phase === 'teaching' || match.teacher.phase === 'turning';
  }

  function catchAttempt() {
    const task = taskOf(player);
    if (task.caughtAt >= match.elapsed - match.teacher.age - 1e-7) return;
    player.action.active = .2;
    catchActive();
    refresh();
  }

  return {
    snapshot: () => match,
    assist,
    advance(seconds) {
      accumulator += seconds;
      while (accumulator + 1e-9 >= STEP && !match.result) {
        tick(STEP);
        accumulator -= STEP;
      }
    },
    press() {
      if (!permit()) return;
      begin(player, settings, add);
      refresh();
    },
    release(launch = true) {
      release(player, launch && ['teaching', 'turning'].includes(match.teacher.phase) && !match.result);
    },
    swallow() {
      if (permit() && player.task === 1) {
        if (swallow(player, settings, add)) emit({ type: 'hit', student: player });
        refresh();
      }
    },
    aim(amount) {
      if (player.task >= 2 && permit()) moveAim(player, amount);
    },
    drag(power, direction) {
      if (player.task === 3 && player.action.held && permit()) {
        player.action.dragging = true;
        player.action.charge = clamp(power);
        player.action.aim = clamp(direction, -.65, .65);
      }
    },
    cancel() {
      release(player, false);
    },
    drainEvents: () => events.splice(0),
  };
}
