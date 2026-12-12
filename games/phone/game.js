import { loadRecords, saveRecords } from '../../assets/records.js';
import { createSound } from '../../assets/sound.js';
import { createRun, limits } from './rules.js';

const $ = id => document.getElementById(id);
const sound = createSound(document.querySelector('[data-sound]'));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const recordId = 'phone';
const keys = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 };
const labels = {
  stable: 'Stable · 平穩', warning: 'Warning · 開始傾斜',
  danger: 'Danger · 快掉了', fail: 'Fail · 手機掉落',
};
const notes = {
  start: [[392, 0, .12], [523, .09, .19]],
  swipe: [[466, 0, .09], [622, .08, .13]],
  danger: [[330, 0, .13], [294, .14, .16]],
  impact: [[247, 0, .10], [131, .07, .16]],
  record: [[523, 0, .15], [659, .11, .16], [784, .22, .28]],
};
const [left, right] = [$('left'), $('right')];
const overlay = $('overlay');
const action = $('action');
const stage = $('stage');
const pauseButton = $('pause');
const needle = $('needle');
const momentum = $('momentum');
const sceneMomentum = $('scene-momentum');
const swipeCue = $('swipe-cue');
const swipeFill = $('swipe-fill');
const handset = $('handset');
const arms = $('forearms');
const wrists = $('wrists');
const shadow = $('phone-shadow');
const startInstructions = $('panel-text').textContent;
const text = (id, value) => {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
};
const format = tenths => (tenths / 10).toFixed(1);
const tenths = time => Math.floor(time * 10);
const active = () => mode === 'playing' || mode === 'falling';

let run = createRun();
let mode = 'ready';
let resumeMode;
let best = loadRecords(recordId);
let frameId = null;
let lastFrame;
let fallTime = 0;
let lastDanger = -Infinity;
let pageEvents;
let inputEvents;
let steering = 0;
const heldKeys = new Set();
const heldPointers = new Map();

function refreshBest() {
  const stored = loadRecords(recordId);
  if (stored.time > best.time) best = stored;
  text('best', format(best.time));
}

function updateSteering() {
  const held = [...heldKeys].map(code => keys[code]).concat([...heldPointers.values()].map(pointer => pointer.direction));
  left.dataset.held = held.includes(-1);
  right.dataset.held = held.includes(1);
  steering = Number(held.includes(1)) - Number(held.includes(-1));
}

function clearInputs() {
  heldKeys.clear();
  for (const [id, { button }] of heldPointers) {
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
  }
  heldPointers.clear();
  updateSteering();
}

function unbindInputs() {
  inputEvents?.abort();
  inputEvents = undefined;
  clearInputs();
}

function bindInputs() {
  inputEvents = new AbortController();
  const { signal } = inputEvents;
  window.addEventListener('keydown', event => {
    if (!Object.hasOwn(keys, event.code) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (!event.repeat) heldKeys.add(event.code);
    updateSteering();
  }, { signal });
  window.addEventListener('keyup', event => {
    if (heldKeys.delete(event.code)) updateSteering();
  }, { signal });
  for (const [button, direction] of [[left, -1], [right, 1]]) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      heldPointers.set(event.pointerId, { button, direction });
      updateSteering();
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => {
        if (heldPointers.delete(event.pointerId)) updateSteering();
      }, { signal });
    }
    button.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  }
}

function controls() {
  left.disabled = right.disabled = mode !== 'playing';
  pauseButton.disabled = !active();
}

function paint(data = run.snapshot()) {
  const angle = Math.max(-limits.fail, Math.min(limits.fail, data.angle));
  const position = value => Math.max(0, Math.min(100, 50 + 50 * value / limits.fail));
  const tilt = Math.round(Math.abs(angle));
  text('time', format(tenths(data.time)));
  text('difficulty', data.stage);
  text('balance-state', labels[data.state]);
  text('tilt-text', tilt < 2 ? '角度居中' : `偏${angle < 0 ? '左' : '右'} ${tilt}°`);
  const cue = data.cue;
  const incoming = cue?.phase === 'incoming';
  const arrow = cue?.direction < 0 ? '← 向左拉' : '向右拉 →';
  swipeCue.dataset.phase = cue?.phase ?? 'idle';
  text('swipe-message', cue ? `${incoming ? '即將滑動' : '滑動中'}：${arrow}` : '滑動預告 · 暫無');
  swipeFill.style.transform = `scaleX(${cue ? incoming ? cue.progress : 1 - cue.progress : 0})`;
  text('hint', mode === 'paused' ? '已暫停' : data.state === 'fail' ? '手機掉下去了！'
    : incoming ? '先向反側留空間' : cue ? '穩住，等拉力退去'
      : angle * data.velocity < 0 && Math.abs(data.velocity) > 12 ? '快回正了，提早收力'
        : '按住施力 · 放手仍會滑動');
  stage.parentElement.dataset.balance = data.state;
  const projected = position(angle + data.velocity * .32);
  const current = position(angle);
  needle.style.left = `${current}%`;
  momentum.hidden = Math.abs(projected - current) < 3 || data.state === 'fail';
  momentum.style.left = `${projected}%`;

  const motion = !reduceMotion.matches;
  const drop = Math.min(1, fallTime / .48);
  const landing = drop ** 2;
  const impact = drop === 1;
  const side = Math.sign(angle);
  const rotation = data.state === 'fail' ? angle + side * 75 * landing : angle;
  const bounce = motion && impact ? Math.max(0, Math.sin(Math.min(1, (fallTime - .48) / .20) * Math.PI)) * 9 : 0;
  const breath = motion ? Math.sin(data.time * 2.1) * 1.6 : 0;
  const x = 360 + angle * .40 * (1 - landing);
  const y = 145 + breath + (motion ? landing * 98 - bounce : impact ? 98 : 0);
  const handAngle = angle * Math.PI / 180;
  const handOffset = data.state === 'fail' ? Math.min(1, drop * 2) : 0;
  const gripX = 360 + angle * .40;
  const l = [gripX - 32 * Math.cos(handAngle) - handOffset * 22, 148 + breath - 32 * Math.sin(handAngle) + handOffset * 22];
  const r = [gripX + 32 * Math.cos(handAngle) + handOffset * 22, 148 + breath + 32 * Math.sin(handAngle) + handOffset * 22];
  arms.setAttribute('d', `M273 265Q258 217 ${l.join(' ')} M447 265Q462 217 ${r.join(' ')}`);
  wrists.setAttribute('d', `M${l.join(' ')}h.1 M${r.join(' ')}h.1`);
  handset.setAttribute('transform', `translate(${x} ${y}) rotate(${motion || !impact ? rotation : angle}) scale(${1 - .29 * landing})`);
  const moving = Math.sign(data.velocity);
  const speed = Math.abs(data.velocity);
  sceneMomentum.setAttribute('transform', `translate(${x + moving * 58} ${y}) scale(${moving || 1} 1)`);
  sceneMomentum.setAttribute('opacity', mode === 'playing' && !momentum.hidden ? Math.min(.92, speed / 28) : 0);
  shadow.setAttribute('cx', x);
  shadow.setAttribute('cy', 219 + 23 * landing);
  stage.dataset.impact = String(impact);
}

function showPanel(label, title, description, button, { result, record, instructions } = {}) {
  text('panel-label', label);
  text('panel-title', title);
  text('panel-text', description);
  text('action', button);
  text('result', result ?? '');
  $('result').hidden = !result;
  $('new-record').hidden = !record;
  $('instructions').hidden = !instructions;
  overlay.hidden = false;
}

function finish(data) {
  mode = 'over';
  refreshBest();
  const score = tenths(data.time);
  const isRecord = score > best.time;
  // For this game the shared integer time field is measured in tenths of a second.
  best = saveRecords(recordId, 0, score, best);
  refreshBest();
  controls();
  showPanel('本局成績 / SURVIVAL REPORT', '咚！手機先睡了。',
    '滑動前先留一點空間，快回正時提早放手。', '重新挑戰', {
      result: `本局存活 ${format(score)} 秒\n歷史最長 ${format(best.time)} 秒`, record: isRecord,
    });
  if (isRecord) sound.play(notes.record);
  action.focus({ preventScroll: true });
}

function frame(now) {
  frameId = null;
  if (!active() || document.hidden) return;
  const delta = Math.min(.10, Math.max(0, (now - (lastFrame ?? now)) / 1000));
  lastFrame = now;
  const previous = run.snapshot();
  if (mode === 'playing') run.advance(delta, steering);
  const data = run.snapshot();
  if (mode === 'playing') {
    if (data.state === 'fail') {
      mode = 'falling';
      unbindInputs();
      controls();
    } else if (data.state === 'danger' && previous.state !== 'danger' && data.time - lastDanger >= 1.25) {
      lastDanger = data.time;
      sound.play(notes.danger);
    } else if (data.cue?.phase === 'incoming' && !previous.cue) {
      sound.play(notes.swipe);
    }
  } else {
    const wasAirborne = fallTime < .48;
    fallTime += delta;
    if (wasAirborne && fallTime >= .48) sound.play(notes.impact);
  }
  paint(data);
  if (mode === 'falling' && fallTime >= .95) finish(data);
  else queueFrame();
}

function queueFrame() {
  if (frameId === null && active() && !document.hidden) frameId = requestAnimationFrame(frame);
}

function stopFrame() {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  lastFrame = undefined;
}

function pause() {
  if (!active()) return;
  resumeMode = mode;
  mode = 'paused';
  stopFrame();
  unbindInputs();
  controls();
  paint();
  showPanel('暫停 / PAUSED', '先休息一下。', '時間已停住，準備好了再繼續。', '繼續遊戲');
  action.focus({ preventScroll: true });
}

function beginOrResume() {
  if (active() || document.hidden) return;
  const fresh = mode !== 'paused';
  if (fresh) {
    refreshBest();
    run = createRun(Math.random() * Math.PI * 2);
    fallTime = 0;
    lastDanger = -Infinity;
  }
  mode = fresh ? 'playing' : resumeMode;
  overlay.hidden = true;
  controls();
  if (mode === 'playing') bindInputs();
  paint();
  stage.focus({ preventScroll: true });
  queueFrame();
  const started = run;
  sound.unlock().then(() => {
    if (fresh && run === started && mode === 'playing') sound.play(notes.start);
  });
}

function bindPage() {
  pageEvents = new AbortController();
  const { signal } = pageEvents;
  action.addEventListener('click', beginOrResume, { signal });
  pauseButton.addEventListener('click', pause, { signal });
  window.addEventListener('keydown', event => {
    if (event.code === 'Escape' && active()) {
      event.preventDefault();
      pause();
    }
  }, { signal });
  window.addEventListener('blur', pause, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  }, { signal });
  window.addEventListener('storage', event => {
    if (event.key === 'tiny-break:sound' || event.key === null) sound.refresh();
    if (event.key === `tiny-break:records:${recordId}` || event.key === null) refreshBest();
  }, { signal });
}

window.addEventListener('pagehide', () => {
  stopFrame();
  unbindInputs();
  pageEvents.abort();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  mode = 'ready';
  run = createRun();
  fallTime = 0;
  sound.refresh();
  refreshBest();
  controls();
  paint();
  showPanel('04 / 睡前五分鐘', '再滑一下就睡。',
    startInstructions, '開始遊戲', { instructions: true });
  bindPage();
});

stage.tabIndex = -1;
bindPage();
refreshBest();
paint();
