export const limits = { warning: 16, danger: 32, fail: 52, speed: 56 };
export const swipeLead = 1.5;
const firstSwipeAt = 8;
const swipePattern = [1, -1, -1, 1, -1, 1, 1, -1];

// Each row is a target; the coefficients glide to the next row over its interval.
export const stages = [
  { at: 0, label: '熟悉', force: 11, rate: .72, inertia: 1, assist: 1, gravity: .65, swipe: 85, spacing: 8, duration: 1.25 },
  { at: 20, label: '一般', force: 17, rate: .95, inertia: 1.10, assist: .98, gravity: .84, swipe: 145, spacing: 7, duration: 1.40 },
  { at: 45, label: '挑戰', force: 27, rate: 1.33, inertia: 1.22, assist: .95, gravity: 1.12, swipe: 220, spacing: 5.8, duration: 1.55 },
  { at: 75, label: '高手', force: 38, rate: 1.75, inertia: 1.33, assist: .92, gravity: 1.42, swipe: 270, spacing: 4.8, duration: 1.65 },
];

export function difficulty(time) {
  const index = stages.findLastIndex(stage => time >= stage.at);
  const current = stages[Math.max(0, index)];
  const next = stages[index + 1] ?? current;
  if (current === next) return current;
  const mix = (time - current.at) / (next.at - current.at);
  const values = { ...current };
  for (const key of ['force', 'rate', 'inertia', 'assist', 'gravity', 'swipe', 'spacing', 'duration']) {
    values[key] += (next[key] - values[key]) * mix;
  }
  return values;
}

const hz = 120;
const step = 1 / hz;
const clamp = (n, max) => Math.max(-max, Math.min(max, n));

export function createRun(phase = 0) {
  let steps = 0;
  let pending = 0;
  let angle = 0;
  let velocity = 0;
  let failed = false;
  let swipeIndex = 0;
  const firstDirection = Math.cos(phase) >= 0 ? 1 : -1;
  let swipe = planSwipe(firstSwipeAt);

  function planSwipe(at) {
    const settings = difficulty(at);
    return {
      at, duration: settings.duration, spacing: settings.spacing, force: settings.swipe,
      direction: firstDirection * swipePattern[swipeIndex++ % swipePattern.length],
    };
  }

  return {
    advance(seconds, direction = 0) {
      if (failed || !Number.isFinite(seconds) || seconds <= 0) return;
      pending += seconds * hz;
      while (pending >= 1 - 1e-8 && !failed) {
        pending -= 1;
        const time = ++steps / hz;
        const { force, rate, inertia, assist, gravity } = difficulty(time);
        // Integrate phase so crossing a stage never jumps the disturbance.
        phase += rate * step;
        const drift = force * (.56 * Math.sin(phase) + .29 * Math.sin(phase * 2.17 + 1)
          + .15 * Math.sin(phase * .43 + .6));
        if (time >= swipe.at + swipe.duration) swipe = planSwipe(swipe.at + swipe.spacing);
        const progress = (time - swipe.at) / swipe.duration;
        const tug = progress > 0 ? swipe.direction * swipe.force * Math.sin(Math.PI * progress) ** 1.5 : 0;
        const torque = clamp(direction, 1) * 106 * assist + drift + tug + angle * gravity - velocity * 2.9;
        velocity = clamp(velocity + torque * step / inertia, limits.speed);
        angle += velocity * step;
        failed = Math.abs(angle) >= limits.fail;
      }
    },
    snapshot() {
      const magnitude = Math.abs(angle);
      const time = steps / hz;
      const state = failed ? 'fail' : magnitude >= limits.danger ? 'danger'
        : magnitude >= limits.warning ? 'warning' : 'stable';
      const until = swipe.at - time;
      const cue = !failed && until <= swipeLead ? {
        direction: swipe.direction,
        phase: until > 0 ? 'incoming' : 'pulling',
        progress: until > 0 ? 1 - until / swipeLead : (time - swipe.at) / swipe.duration,
      } : null;
      return { time, angle, velocity, state, stage: difficulty(time).label, cue };
    },
  };
}
