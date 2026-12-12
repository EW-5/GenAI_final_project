export const COUNTDOWN = 3;
export const MIN_WARNING = 1.5;
export const SHIFTS = [
  { name: '早上', seconds: 28, goal: 120, idle: 3.8, speed: 0.15, endHour: 12 },
  { name: '中午', seconds: 32, goal: 155, idle: 1.75, speed: 0.6, endHour: 13 },
  { name: '下午', seconds: 35, goal: 190, idle: 0.85, speed: 0.95, endHour: 18 },
];
const BASE_RATE = 10;
const routeNames = ['aisle', 'door', 'window'];

function makeRoute(name, direction, speed) {
  if (name === 'door') return {
    approach: [[4.08, -3.1], [4.64, -2.15], [4.53, 0.13], [3.72, 1.53], [1.35, 2.06]],
    inspect: [[1.35, 2.06]],
    depart: [[1.35, 2.06], [3.72, 1.53], [4.53, 0.13], [4.64, -2.15], [4.08, -3.1]],
    approachTime: 2.1 - speed * 0.35,
    inspectTime: 1.1 + speed * 1.7,
    departTime: 2.0 - speed * 0.35,
  };
  if (name === 'window') return {
    approach: [[-1.86, -3.75], [-0.93, -3.75]],
    inspect: [[-0.93, -3.75]],
    depart: [[-0.93, -3.75], [-1.86, -3.75]],
    approachTime: 1.2 - speed * 0.25,
    inspectTime: 0.85 + speed * 1.4,
    departTime: 0.65,
  };

  const point = offset => [0.25 + direction * offset, 2.44];
  return {
    approach: [point(4.7), point(1.05)],
    inspect: [point(1.05), point(-1.05)],
    depart: [point(-1.05), point(-4.7)],
    approachTime: 1.35 - speed * 0.35,
    inspectTime: 0.8 + speed * 1.25,
    departTime: 1.1 - speed * 0.3,
  };
}

function positionOn(path, progress) {
  if (path.length === 1) return path[0];
  const index = progress * (path.length - 1);
  const leg = Math.min(Math.floor(index), path.length - 2);
  return path[leg].map((coordinate, axis) =>
    coordinate + (path[leg + 1][axis] - coordinate) * (index - leg));
}

export function multiplier(streak) {
  if (streak >= 10) return 2;
  if (streak >= 5) return 1.5;
  return 1;
}

function streakPoints(seconds) {
  return BASE_RATE * (seconds + 0.5 * Math.max(0, seconds - 5) + 0.5 * Math.max(0, seconds - 10));
}

export function createRun(random = Math.random) {
  let time = 0;
  let streakStart = null;
  let banked = 0;
  let routeName;
  let route;
  let direction;
  let warningLength;
  let bag = [];
  let phase = 'clear';
  let phaseStart = 0;
  let phaseEnd = 0;
  let caught = false;
  let missedGoal = false;
  let completed = false;
  let clockedOut = false;
  let betweenStages = false;
  let stageIndex = 0;
  let stage = SHIFTS[0];
  let stageEnd = stage.seconds;
  let stageStartPoints = 0;

  function points() {
    return banked + (streakStart === null ? 0 : streakPoints(time - streakStart));
  }

  function stageScore() {
    return Math.floor(points() - stageStartPoints + 1e-9);
  }

  function atCheckpoint() {
    return completed && stageIndex === SHIFTS.length - 1;
  }

  function canPlay() {
    return !caught && !missedGoal && !betweenStages && !atCheckpoint();
  }

  function enter(next, length) {
    phase = next;
    phaseStart = time;
    phaseEnd = time + length;
  }

  function schedule() {
    const first = !route;
    const difficulty = first ? 0 : stage.speed;
    if (!bag.length) bag = [...routeNames];
    [routeName] = bag.splice(Math.floor(random() * bag.length), 1);
    direction = random() < 0.5 ? -1 : 1;
    route = makeRoute(routeName, direction, difficulty);
    warningLength = first ? 2.1 : Math.max(MIN_WARNING, 1.95 - 0.5 * difficulty);
    const idle = first ? 7.1 + random() * 1.1 : stage.idle + random() * 0.55;
    enter('clear', idle);
  }

  function transition() {
    switch (phase) {
      case 'clear': enter('warning', warningLength); break;
      case 'warning': enter('approach', route.approachTime); break;
      case 'approach': enter('inspect', route.inspectTime); break;
      case 'inspect': enter('depart', route.departTime); break;
      case 'depart': schedule(); break;
    }
  }

  function setSlacking(active) {
    if (!canPlay() || active === (streakStart !== null)) return;
    if (active) {
      streakStart = time;
      if (phase === 'inspect') caught = true;
    } else {
      banked += streakPoints(time - streakStart);
      streakStart = null;
    }
  }

  function nextStage() {
    stageIndex++;
    const overtime = stageIndex - SHIFTS.length;
    stage = SHIFTS[stageIndex] ?? {
      name: `加班第 ${overtime + 1} 輪`,
      seconds: 20,
      goal: Math.min(112 + overtime * 6, 134),
      idle: Math.max(0.4, 0.7 - overtime * 0.09),
      speed: 1,
      endHour: (19 + overtime) % 24,
    };
    stageStartPoints = points();
    stageEnd = time + stage.seconds;
  }

  function finishStage() {
    if (stageScore() < stage.goal) {
      missedGoal = true;
    } else {
      setSlacking(false);
      if (stageIndex === SHIFTS.length - 1) completed = true;
      else betweenStages = true;
    }
  }

  function continueStage() {
    if (!betweenStages && (!atCheckpoint() || clockedOut)) return;
    if (phase === 'clear' || phase === 'warning' || phase === 'approach') bag.push(routeName);
    betweenStages = false;
    nextStage();
    schedule();
  }

  function leave() {
    if (atCheckpoint()) clockedOut = true;
  }

  function advance(seconds) {
    if (!canPlay() || !Number.isFinite(seconds) || seconds <= 0) return;
    const target = time + seconds;
    while (canPlay()) {
      const nextEvent = Math.min(phaseEnd, stageEnd);
      if (nextEvent > target) {
        time = target;
        return;
      }
      time = nextEvent;
      if (time === phaseEnd) {
        transition();
        caught = phase === 'inspect' && streakStart !== null;
      }
      if (!caught && time === stageEnd) finishStage();
    }
  }

  function snapshot() {
    const progress = (time - phaseStart) / (phaseEnd - phaseStart);
    const path = route[phase];
    const bossPosition = path ? positionOn(path, progress) : null;
    const streak = streakStart === null ? 0 : time - streakStart;
    return {
      time, phase, route: routeName, direction, bossPosition, caught, missedGoal, completed,
      checkpoint: atCheckpoint() && !clockedOut,
      betweenStages,
      stage, stageIndex, stageScore: stageScore(), stageRemaining: stageEnd - time,
      progressRank: stageIndex + 1 + Number(completed),
      walking: path?.length > 1,
      slacking: streakStart !== null,
      score: Math.floor(points() + 1e-9),
      multiplier: multiplier(streak),
    };
  }

  schedule();
  return { advance, setSlacking, snapshot, continueStage, leave };
}
