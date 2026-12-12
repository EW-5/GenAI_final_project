export const STEP = 1 / 60;
export const TAU = 2 * Math.PI;
export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const planeTarget = settings => (settings.distance - 2) / 7;
export const bottleTarget = .60;

export function createAction() {
  return { held: false, active: 0, chew: 0, fold: 0, charge: 0, dragging: false, aim: 0,
    flight: null, rest: 0, outcome: '', next: 0 };
}

export function actionState(action) {
  if (action.held || action.active > 0 || (action.flight && !action.flight.landed)) return 'active';
  return action.chew || action.fold ? 'idle' : 'hidden';
}

export function begin(student, settings, add) {
  const action = student.action;
  if (action.flight || action.rest || action.held) return;
  if (student.task === 0) {
    if (action.active > .11) return;
    action.active = .22;
    add(student, settings.pump);
    return;
  }
  action.held = true;
}

export function release(student, launch) {
  const action = student.action;
  if (!action.held) return;
  action.held = false;
  if (launch && action.charge >= .035) {
    const power = action.charge;
    const aim = action.aim;
    const plane = student.task === 2;
    const speed = 2.35 + power * 3.6;
    action.flight = plane
      ? { elapsed: 0, duration: .65 + power * .62, x: Math.sin(aim) * (2 + 7 * power),
          z: Math.cos(aim) * (2 + 7 * power), angle: aim, plane }
      : { elapsed: 0, duration: 2 * speed / 9.8, x: Math.sin(aim) * power * 2.1,
          z: (power - bottleTarget) * 1.35, speed, spin: (3.83 + power * 5.1) * (1 + Math.abs(aim) * .2),
          angle: 0, plane };
  }
  action.charge = 0;
  action.dragging = false;
}

export function swallow(student, settings, add) {
  const action = student.action;
  if (action.chew < settings.chew) return false;
  action.chew = 0;
  action.active = .22;
  add(student, 1);
  return true;
}

export function moveAim(student, amount) {
  const action = student.action;
  if (action.flight || (student.task !== 3 && !(student.task === 2 && action.fold >= 1))) return;
  action.aim = clamp(action.aim + amount, -.65, .65);
  action.active = .18;
}

export function advanceAction(student, settings, dt, efficiency, add, emit) {
  const action = student.action;
  action.active = Math.max(0, action.active - dt);
  action.rest = Math.max(0, action.rest - dt);
  if (action.held) {
    switch (student.task) {
      case 1:
        action.chew = Math.min(settings.chew, action.chew + dt * efficiency);
        break;
      case 2:
        if (action.fold < 1) {
          action.fold = Math.min(1, action.fold + dt * efficiency / settings.fold);
          if (action.fold === 1) action.held = false;
          break;
        }
        // Falls through to the shared charge mechanic once a plane is ready.
      case 3:
        if (!action.dragging) action.charge = clamp(action.charge + dt * efficiency / 1.24);
        break;
    }
  }
  const flight = action.flight;
  if (!flight) return;
  flight.elapsed += dt;
  if (!flight.landed && flight.elapsed >= flight.duration) {
    flight.landed = true;
    if (flight.plane) {
      flight.success = Math.abs(flight.x) <= settings.planeWidth
        && Math.abs(flight.z - settings.distance) <= settings.planeDepth;
      action.fold = 0;
    } else {
      flight.angle = flight.duration * flight.spin;
      flight.success = Math.abs(flight.x) <= settings.deskWidth
        && Math.abs(flight.z) <= .36 && flight.angle >= TAU
        && Math.abs(flight.angle - TAU) <= settings.bottleAngle;
    }
  }
  const settle = flight.plane ? .16 : .32;
  if (flight.elapsed < flight.duration + settle) return;
  action.flight = null;
  action.rest = flight.plane ? 1.1 : 1.35;
  action.outcome = flight.success ? '成功！' : flight.plane ? '落在目標外，重新摺紙。' : '沒有站穩，調整角度和力道再試。';
  emit({ type: flight.success ? 'hit' : 'miss', student });
  if (flight.success) add(student, 1);
}

export function flightPose(flight) {
  const t = Math.min(flight.elapsed, flight.duration);
  const ratio = t / flight.duration;
  if (flight.plane) return {
    x: flight.x * ratio, z: flight.z * ratio, y: 4 * ratio * (1 - ratio) * .95,
    angle: flight.angle,
  };
  const settle = clamp((flight.elapsed - flight.duration) / .32);
  const endAngle = flight.success ? TAU : Math.round((flight.angle || TAU) / (Math.PI / 2)) * Math.PI / 2;
  const damping = 1 - (1 - settle) ** 3;
  return {
    x: flight.x * ratio, z: flight.z * ratio, y: Math.max(0, flight.speed * t - 4.9 * t ** 2),
    angle: t * flight.spin + (endAngle - t * flight.spin) * damping,
  };
}

