const TIERS = [
  { through: 5, label: '新手', speed: 116, perfect: 14, good: 33, limit: 48 },
  { through: 10, label: '一般', speed: 151, perfect: 12, good: 28, limit: 42 },
  { through: 20, label: '挑戰', speed: 191, perfect: 10, good: 24, limit: 35 },
  { through: Infinity, label: '高手', speed: 232, perfect: 9, good: 20, limit: 30 },
];

export const FIELD = Object.freeze({ travel: 146, lift: 116, spacing: 41, firstY: -20, fall: .27, fail: .68 });
const BALANCE_CHANGE = { perfect: 22, good: 9, danger: -35 };
const MODES = {
  relaxed: { speed: .78, width: 1.18, support: 65 },
  standard: { speed: 1, width: 1, support: 50 },
  expert: { speed: 1.24, width: .85, support: 39 },
};
const MODE_TIERS = Object.fromEntries(Object.entries(MODES).map(([id, mode]) => [id, TIERS.map(tier => ({
  ...tier,
  speed: tier.speed * mode.speed,
  perfect: Math.round(tier.perfect * mode.width),
  good: Math.round(tier.good * mode.width),
  limit: Math.round(tier.limit * mode.width),
}))]));

export function difficultyFor(layer, mode = 'standard') {
  return MODE_TIERS[mode].find(tier => layer <= tier.through);
}

export function gradeFor(offset, { perfect, good, limit }) {
  const distance = Math.abs(offset);
  if (distance <= perfect) return 'perfect';
  if (distance <= good) return 'good';
  return distance <= limit ? 'danger' : 'miss';
}

export function createRun(random = Math.random, mode = 'standard') {
  const scoops = [];
  let phase = 'aiming';
  let phaseTime = 0;
  let time = 0;
  let balance = 100;
  let perfect = 0;
  let streak = 0;
  let startDistance;
  let direction;
  let lockedX;
  let tipped = false;
  let towerX = 0;
  let lean = 0;
  let failure = null;

  const tierForNext = () => difficultyFor(scoops.length + 1, mode);

  function spawn(offset = 0) {
    phase = 'aiming';
    phaseTime = 0;
    startDistance = random() * 55;
    direction = Math.sign(offset) || (scoops.length % 2 === 0 ? 1 : -1);
  }

  function target() {
    return { x: scoops.at(-1)?.x ?? 0, y: FIELD.firstY - scoops.length * FIELD.spacing };
  }

  function aimX() {
    const { travel } = FIELD;
    const distance = startDistance + phaseTime * tierForNext().speed;
    const reflected = 2 * travel - Math.abs(distance % (4 * travel) - 2 * travel);
    return target().x + direction * (reflected - travel);
  }

  function drop() {
    if (phase !== 'aiming') return false;
    lockedX = aimX();
    phase = 'dropping';
    phaseTime = 0;
    return true;
  }

  function advance(delta) {
    if (phase === 'over') return;
    time += delta;
    phaseTime += delta;
    if (phase === 'failing' && phaseTime >= FIELD.fail) phase = 'over';
    if (phase !== 'dropping' || phaseTime < FIELD.fall) return;

    const { x, y } = target();
    const offset = lockedX - x;
    const grade = gradeFor(offset, tierForNext());
    if (grade === 'miss') {
      streak = 0;
      phase = 'failing';
      phaseTime = 0;
      return { grade, x: lockedX, y, offset };
    }

    if (grade === 'perfect') {
      perfect++;
      streak++;
    } else {
      streak = 0;
    }
    const scoop = { x: lockedX, y, flavor: scoops.length % 4, landedAt: time };
    scoops.push(scoop);
    // The entire stack carries weight. The top contributes extra leverage, and tall towers have a narrower margin.
    towerX += (scoop.x - towerX) / scoops.length;
    const support = MODES[mode].support / (1 + Math.min(scoops.length - 1, 20) * .03);
    lean = (.8 * towerX + .2 * scoop.x) / support;
    const penalty = Math.round(Math.max(0, Math.abs(lean) - .45) * 38);
    balance = Math.max(0, Math.min(100, balance + BALANCE_CHANGE[grade] - penalty));
    failure = Math.abs(lean) >= 1 ? 'lean' : balance === 0 ? 'balance' : null;
    tipped = failure !== null;
    if (tipped) {
      phase = 'failing';
      phaseTime = 0;
    } else {
      spawn(offset);
    }
    return { grade, x: scoop.x, y, offset, tipped, failure };
  }

  function snapshot() {
    const landing = target();
    const tier = tierForNext();
    const correction = Math.abs(lean) >= .24 ? -Math.sign(lean) * Math.min(tier.good * .8, Math.abs(lean) * 34) : 0;
    return {
      phase, phaseTime, time, scoops, score: scoops.length, balance, perfect, streak, tipped, failure,
      lean, correction, tier, landing,
      active: tipped ? null : {
        x: phase === 'aiming' ? aimX() : lockedX,
        y: landing.y - FIELD.lift * (phase === 'aiming' ? 1 :
          phase === 'dropping' ? 1 - (phaseTime / FIELD.fall) ** 2 : 0),
        flavor: scoops.length % 4,
      },
    };
  }

  spawn();
  return { drop, advance, snapshot };
}
