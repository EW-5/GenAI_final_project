export const table = { left: 85, right: 915 };
export const allowedMistakes = 1;
export const props = {
  cup: { name: '杯子', radius: 24, distance: 128, role: 'target' },
  box: { name: '小盒子', radius: 28, distance: 110, role: 'target' },
  ball: { name: '玩具球', radius: 22, distance: 166, role: 'target' },
  tin: { name: '點心罐', radius: 23, distance: 114, role: 'spare' },
  vase: { name: '花瓶', radius: 26, distance: 96, role: 'danger' },
};

// Props run from left to right. A vase's third value marks its coaster.
const levels = [
  ['兩只杯子', 28, [['cup', 109], ['cup', 891]]],
  ['玩具也要下桌', 25, [['box', 109], ['ball', 786], ['cup', 891]]],
  ['花瓶別掉', 23, [['cup', 109], ['box', 214], ['vase', 500], ['ball', 891]]],
  ['借過一下', 23, [['ball', 125], ['vase', 278, 365], ['cup', 443], ['box', 733], ['cup', 873]]],
  ['點心時間', 22, [['box', 115], ['cup', 205], ['tin', 294], ['ball', 454], ['vase', 674, 584], ['box', 764], ['cup', 886]]],
  ['茶具滿桌', 21, [['cup', 117], ['ball', 206], ['tin', 297], ['tin', 386], ['box', 515], ['vase', 662, 569], ['cup', 765], ['box', 889]]],
  ['先清哪一邊', 19, [['cup', 111], ['box', 183], ['vase', 268, 348], ['ball', 365], ['cup', 464], ['box', 645], ['tin', 724], ['cup', 805], ['ball', 893]]],
  ['兩頭都有花瓶', 18, [['vase', 169, 262], ['cup', 250], ['box', 334], ['ball', 420], ['tin', 506], ['cup', 580], ['box', 660], ['vase', 775, 688], ['ball', 895]]],
  ['桌邊險招', 17, [['cup', 109], ['vase', 185, 270], ['box', 271], ['ball', 353], ['cup', 430], ['tin', 508], ['box', 587], ['cup', 662], ['vase', 743, 829], ['box', 817], ['ball', 893]]],
  ['主人快到家了', 15, [['box', 109], ['cup', 175], ['vase', 249, 340], ['ball', 322], ['cup', 396], ['box', 472], ['tin', 547], ['ball', 622], ['vase', 700, 610], ['cup', 773], ['box', 841], ['ball', 905]]],
];

export const totalLevels = levels.length;

export function levelConfig(level) {
  const [name, seconds, layout] = levels[level - 1];
  return { name, seconds, items: layout.map(([kind, x, coaster]) => ({ kind, x, coaster })) };
}

const reach = 115;
const speed = 355;
const strokeTime = .28;
const cooldown = .36;
const fallTime = .66;
const step = 1 / 120;

export function createRun() {
  let level = 0;
  let score = 0;
  let cleared = 0;
  let elapsed = 0;
  let name, remaining, duration, items, targetCount, pushed, coasterCount, parked, mistakes, phase, reason, bonus;
  let x, facing, stride, moving, paw, pushing, shot, carry;

  function nextLevel() {
    if (level === totalLevels || (level && phase !== 'clear')) return;
    level++;
    const config = levelConfig(level);
    name = config.name;
    duration = remaining = config.seconds;
    items = config.items.map((item, id) => ({ ...item, id, fall: null, side: 0, parked: false }));
    targetCount = items.filter(item => props[item.kind].role === 'target').length;
    coasterCount = items.filter(item => item.coaster !== undefined).length;
    pushed = parked = mistakes = bonus = 0;
    phase = 'playing';
    reason = null;
    x = 500;
    facing = pushing = 1;
    stride = paw = carry = 0;
    moving = false;
    shot = null;
  }

  function aimedItem() {
    let nearest;
    let distance = reach + 1;
    for (const item of items) {
      const ahead = (item.x - x) * facing;
      if (item.fall === null && !item.parked && ahead >= 12 && ahead <= reach && ahead < distance) {
        nearest = item;
        distance = ahead;
      }
    }
    return nearest;
  }

  function push(direction = 0) {
    if (phase !== 'playing' || paw > 0) return null;
    if (direction) facing = direction;
    pushing = facing;
    paw = cooldown;
    const item = aimedItem();
    if (!item) return 'miss';
    shot = { item, direction: facing, time: 0, distance: props[item.kind].distance };
    return 'slide';
  }

  function drop(item, direction, events) {
    item.fall = 0;
    item.side = direction;
    const { role } = props[item.kind];
    if (role === 'target') {
      pushed++;
      score += 100;
      events.push('target');
    } else {
      mistakes++;
      events.push('mistake');
      if (role === 'danger') reason = 'vase';
      else if (mistakes > allowedMistakes) reason = 'mistakes';
    }
  }

  function moveShot(dt, events) {
    if (!shot) return;
    const { item, direction, distance, time } = shot;
    const next = Math.min(1, time + dt / strokeTime);
    const displacement = distance * ((1 - time) ** 2 - (1 - next) ** 2);
    let frontier = item.x + direction * displacement;
    for (let id = item.id; id >= 0 && id < items.length; id += direction) {
      const current = items[id];
      if (current.fall !== null || current.parked) continue;
      const radius = props[current.kind].radius;
      const position = id === item.id ? frontier : frontier + direction * radius;
      if ((position - current.x) * direction <= 0) break;
      if (current.coaster !== undefined && (current.coaster - current.x) * direction >= 0 &&
          (position - current.coaster) * direction >= 0) {
        current.x = current.coaster;
        current.parked = true;
        parked++;
        events.push('parked');
        break;
      }
      current.x = position;
      frontier = position + direction * radius;
      if (position < table.left || position > table.right) {
        drop(current, direction, events);
        if (reason) break;
      }
    }
    shot.time = next;
    if (next === 1 || item.fall !== null || item.parked) shot = null;
  }

  function tick(direction, events) {
    for (const item of items) {
      if (item.fall !== null) item.fall = Math.min(fallTime, item.fall + step);
    }
    paw = Math.max(0, paw - step);
    if (phase === 'playing') {
      elapsed += step;
      remaining = remaining <= step + 1e-9 ? 0 : remaining - step;
      if (remaining === 0) {
        reason = 'time';
        moving = false;
        shot = null;
        phase = 'over';
        events.push('time');
        return;
      }
      const previousX = x;
      if (direction) {
        facing = direction;
        x = Math.max(table.left + 15, Math.min(table.right - 15, x + direction * speed * step));
      }
      moving = previousX !== x;
      if (moving) stride += step;
      moveShot(step, events);
      if (reason || (pushed === targetCount && parked === coasterCount)) {
        if (!reason) {
          cleared++;
          bonus = 300 + Math.floor(remaining) * 5 + Math.min(cleared - 1, 5) * 20;
          score += bonus;
        }
        moving = false;
        shot = null;
        phase = 'settling';
      }
    }
    if (phase === 'settling' && items.every(item => item.fall === null || item.fall >= fallTime)) {
      phase = reason ? 'over' : level === totalLevels ? 'won' : 'clear';
    }
  }

  function advance(seconds, direction = 0) {
    const events = [];
    carry += seconds;
    while (carry >= step && (phase === 'playing' || phase === 'settling')) {
      carry -= step;
      tick(direction, events);
    }
    return events;
  }

  function snapshot() {
    return {
      level, name, score, cleared, elapsed, remaining, duration, targetCount, pushed, coasterCount, parked,
      mistakes, phase, reason, bonus,
      cat: { x, facing, stride, moving, paw: paw / cooldown, pushing },
      aimed: phase === 'playing' ? aimedItem()?.id : undefined,
      items: items.map(item => ({ ...item, fall: item.fall === null ? null : item.fall / fallTime })),
    };
  }

  nextLevel();
  return { advance, push, nextLevel, snapshot };
}
