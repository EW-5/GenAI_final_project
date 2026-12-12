import { loadRecords, saveRecords } from '../../assets/records.js';
import { createSound } from '../../assets/sound.js';
import { createOffice } from './office.js';
import { COUNTDOWN, SHIFTS, createRun } from './rules.js';

const $ = id => document.getElementById(id);
const view = Object.fromEntries([
  'office', 'stage', 'notice', 'overlay', 'panel', 'panel-label', 'panel-title',
  'panel-text', 'result', 'action', 'exit', 'countdown', 'pause', 'status',
  'control-hint', 'hold', 'score', 'multiplier', 'best-stage', 'best-score', 'best-time', 'how-to',
  'shift-name', 'shift-time', 'shift-goal', 'shift-progress', 'shift-gap', 'clock-out',
  'closing-clock', 'clock-label', 'clock-time', 'clock-beat',
].map(id => [id, $(id)]));
const sound = createSound(document.querySelector('[data-sound]'));
const draw = createOffice(view.office);
const gameId = 'boss-day';

const patrols = {
  aisle: { location: '走道', warning: '走道傳來腳步聲', notes: [[175, 0, 0.12], [220, 0.18, 0.18]] },
  door: { location: '門口', warning: '有人轉動門把', notes: [[135, 0, 0.10], [135, 0.13, 0.12]] },
  window: { location: '窗邊', warning: '窗邊傳來敲擊聲', notes: [[460, 0, 0.09], [365, 0.12, 0.15]] },
};

function noticeFor({ route, phase }) {
  const { location, warning } = patrols[route];
  if (phase === 'warning') return `${warning}，準備放手！`;
  if (phase === 'approach') return `老闆從${location}接近，快放手！`;
  if (phase === 'inspect') return `老闆正在${location}檢查！`;
  return '';
}

let state = 'ready';
let run = createRun();
let best = loadRecords(gameId);
let remaining = COUNTDOWN;
let lastFrame;
let lastPhase;
let spaceHeld = false;
let pointerId = null;
let lastDraw = -Infinity;
let pausedFrom;

function formatTime(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map(part => String(part).padStart(2, '0')).join(':');
}

function updateText(element, content) {
  content = String(content);
  if (element.textContent !== content) element.textContent = content;
}

function formatProgress(rank) {
  if (rank === 0) return '—';
  if (rank <= SHIFTS.length) return SHIFTS[rank - 1].name;
  if (rank === SHIFTS.length + 1) return '平安下班';
  return `加班第 ${rank - SHIFTS.length - 1} 輪`;
}

function panel(label, title, text, button, options = {}) {
  updateText(view['panel-label'], label);
  updateText(view['panel-title'], title);
  updateText(view['panel-text'], text);
  view['panel-text'].hidden = !text;
  updateText(view.action, button);
  view.result.hidden = !options.result;
  if (options.result) updateText(view.result, options.result);
  view.exit.hidden = !options.exit;
  view.action.hidden = !button;
}

function render() {
  const data = run.snapshot();
  const playing = state === 'playing';
  const message = playing ? noticeFor(data) : '';
  const showPanel = ['ready', 'paused', 'between', 'checkpoint', 'over', 'unavailable'].includes(state);
  view.overlay.hidden = playing;
  view.panel.hidden = !showPanel;
  view['clock-out'].hidden = state !== 'checkpoint';
  view['how-to'].hidden = state !== 'ready';
  view.countdown.hidden = state !== 'countdown';
  if (state === 'countdown') updateText(view.countdown, Math.ceil(remaining));
  view.notice.hidden = !message;
  view.notice.dataset.phase = data.phase;
  if (message) updateText(view.notice, message);
  view.stage.dataset.danger = String(Boolean(message));
  view.pause.disabled = !playing && state !== 'countdown';
  view.hold.disabled = !playing;
  view.hold.dataset.held = String(playing && data.slacking);
  updateText(view.score, data.score);
  updateText(view.multiplier, `×${data.multiplier}`);
  const { stage, stageIndex, stageRemaining, stageScore } = data;
  updateText(view['shift-name'], stageIndex < SHIFTS.length ? `第 ${stageIndex + 1} 關 / ${stage.name}` : stage.name);
  const secondsLeft = Math.ceil(stageRemaining);
  const gap = Math.max(0, stage.goal - stageScore);
  updateText(view['shift-time'], `剩 ${secondsLeft} 秒`);
  updateText(view['shift-goal'], `本關 ${stageScore} / ${stage.goal} 分`);
  view['shift-progress'].max = stage.goal;
  view['shift-progress'].value = Math.min(stageScore, stage.goal);
  view['shift-progress'].dataset.reached = String(stageScore >= stage.goal);
  updateText(view['shift-gap'], gap ? `還差 ${gap} 分` : '已達標，保持安全');
  view['shift-gap'].dataset.reached = String(!gap);
  renderClosingClock(stage.endHour, playing ? secondsLeft : 0, gap);
  updateText(view['best-stage'], formatProgress(best.progress));
  updateText(view['best-score'], best.score);
  updateText(view['best-time'], formatTime(best.time));
  const endStatus = data.caught ? '被老闆抓到了' : data.missedGoal ? '分數未達標' : '平安下班';
  const statuses = { ready: '尚未打卡', countdown: '準備上班', paused: '已暫停', between: '本關通過', checkpoint: '平安下班', over: endStatus, unavailable: '無法載入 3D' };
  updateText(view.status, playing ? (data.slacking ? '摸魚中' : '工作中') : statuses[state]);
  updateText(view['control-hint'], playing && data.slacking ? '放開按鍵，立刻恢復工作' : '按住空白鍵摸魚，放開恢復工作');
}

function renderClosingClock(endHour, secondsLeft, gap) {
  const clock = view['closing-clock'];
  clock.hidden = secondsLeft < 1 || secondsLeft > 3;
  if (clock.hidden) {
    updateText(view['clock-beat'], '');
    return;
  }
  const hour = String((endHour + 23) % 24).padStart(2, '0');
  updateText(view['clock-time'], `${hour}:59:${60 - secondsLeft}`);
  updateText(view['clock-label'], gap ? `還差 ${gap} 分` : '已達標');
  const beat = view['clock-beat'];
  if (beat.textContent !== String(secondsLeft)) {
    updateText(beat, secondsLeft);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      beat.animate([{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
    }
  }
}

function renderOffice() {
  const data = run.snapshot();
  draw?.({
    ...data,
    danger: (state === 'playing' || data.caught) && Boolean(noticeFor(data)),
    walking: state === 'playing' && data.walking,
  });
}

function clearInput() {
  spaceHeld = false;
  const captured = pointerId;
  pointerId = null;
  if (captured !== null && view.hold.hasPointerCapture(captured)) view.hold.releasePointerCapture(captured);
  run.setSlacking(false);
}

function recordRun() {
  const data = run.snapshot();
  if (data.time > 0) best = saveRecords(gameId, data.score, Math.floor(data.time), best, data.progressRank);
}

function finish(data) {
  state = data.checkpoint ? 'checkpoint' : 'over';
  clearInput();
  recordRun();
  const failed = data.caught || data.missedGoal;
  sound.play(failed ? [[260, 0, 0.15], [147, 0.15, 0.26]] : [[392, 0, 0.13], [523, 0.14, 0.22]]);
  let title = '平安下班！';
  let message = data.checkpoint ? '三關都通過了。要下班，還是挑戰分數逐輪提高的加班？' : '早上、中午、下午全數通過。';
  if (data.caught) {
    title = '被老闆抓到了！';
    message = `${data.stage.name}被老闆從${patrols[data.route].location}發現。`;
  } else if (data.missedGoal) {
    title = '摸魚分數未達標！';
    message = `${data.stage.name}拿到 ${data.stageScore} 分，還差 ${data.stage.goal - data.stageScore} 分。`;
  }
  panel(data.checkpoint ? '18:00 / 下班時間' : '本日成績 / SHIFT REPORT', title, message, data.checkpoint ? '挑戰加班' : '再挑戰一次', {
    result: `本次 ${data.score} 分 · ${formatProgress(data.progressRank)}\n最高 ${best.score} 分 · 最佳 ${formatProgress(best.progress)}`,
    exit: !data.checkpoint,
  });
  render();
  renderOffice();
  view.action.focus({ preventScroll: true });
}

function showIntermission(data) {
  state = 'between';
  clearInput();
  recordRun();
  sound.play([[350, 0, 0.12], [440, 0.14, 0.16]]);
  const next = SHIFTS[data.stageIndex + 1];
  const message = next ? `接下來是${next.name}。老闆巡查更頻繁，停留也更久。` : '下一輪加班的空檔更短，分數門檻也會逐步提高。';
  panel(`整點 ${String(data.stage.endHour).padStart(2, '0')}:00`, `${data.stage.name}通過！`, message, '繼續', {
    result: `本關 ${data.stageScore} / ${data.stage.goal} 分 · 累計 ${data.score} 分`,
    exit: true,
  });
  render();
  renderOffice();
  view.action.focus({ preventScroll: true });
}

function step(now) {
  if (state !== 'playing' && state !== 'countdown') return;
  const delta = Math.max(0, Math.min((now - lastFrame) / 1000, 0.10));
  lastFrame = now;
  if (state === 'countdown') {
    remaining -= delta;
    if (remaining > 0) return;
    state = 'playing';
    run.advance(-remaining);
    view.hold.focus({ preventScroll: true });
  } else {
    run.advance(delta);
  }
  const data = run.snapshot();
  if (data.caught || data.missedGoal || data.checkpoint) {
    finish(data);
    return;
  }
  if (data.betweenStages) {
    showIntermission(data);
    return;
  }
  if (data.phase !== lastPhase) {
    lastPhase = data.phase;
    if (data.phase === 'warning') sound.play(patrols[data.route].notes);
  }
}

function frame(now) {
  if (state === 'playing' || state === 'countdown') {
    step(now);
    render();
    if (now - lastDraw >= 30) {
      renderOffice();
      lastDraw = now;
    }
  }
  requestAnimationFrame(frame);
}

function pause() {
  if (state !== 'playing' && state !== 'countdown') return;
  pausedFrom = state;
  state = 'paused';
  clearInput();
  panel('暫停 / ON BREAK', '休息一下', '時間已暫停。回到座位後，再按一次繼續。', '繼續上班', { exit: true });
  render();
  renderOffice();
  view.action.focus({ preventScroll: true });
}

function changeHold() {
  if (state !== 'playing') return;
  step(performance.now());
  if (state !== 'playing') return;
  run.setSlacking(spaceHeld || pointerId !== null);
  const data = run.snapshot();
  if (data.caught) finish(data);
  else {
    render();
    renderOffice();
  }
}

view.action.addEventListener('click', () => {
  sound.unlock();
  if (state === 'paused') {
    state = pausedFrom;
    const data = run.snapshot();
    if (state === 'playing' && data.phase === 'warning') {
      sound.play(patrols[data.route].notes);
    }
  } else if (state === 'checkpoint' || state === 'between') {
    run.continueStage();
    lastPhase = null;
    state = 'countdown';
    remaining = COUNTDOWN;
  } else {
    run = createRun();
    lastPhase = null;
    state = 'countdown';
    remaining = COUNTDOWN;
    clearInput();
  }
  lastFrame = performance.now();
  render();
  if (state === 'playing') view.hold.focus({ preventScroll: true });
});

view['clock-out'].addEventListener('click', () => {
  run.leave();
  finish(run.snapshot());
});

view.pause.addEventListener('click', pause);
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('pagehide', recordRun);

window.addEventListener('keydown', event => {
  if (event.code === 'Escape') pause();
  if (event.code !== 'Space') return;
  if (event.repeat) {
    event.preventDefault();
    return;
  }
  if (state === 'countdown') event.preventDefault();
  if (state !== 'playing') return;
  event.preventDefault();
  if (!spaceHeld) {
    spaceHeld = true;
    changeHold();
  }
});
window.addEventListener('keyup', event => {
  if (event.code !== 'Space' || !spaceHeld) return;
  event.preventDefault();
  spaceHeld = false;
  changeHold();
});

view.hold.addEventListener('pointerdown', event => {
  if (state !== 'playing' || pointerId !== null || event.button !== 0) return;
  event.preventDefault();
  view.hold.focus({ preventScroll: true });
  view.hold.setPointerCapture(event.pointerId);
  pointerId = event.pointerId;
  changeHold();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  view.hold.addEventListener(type, event => {
    if (pointerId !== event.pointerId) return;
    pointerId = null;
    changeHold();
  });
}
view.hold.addEventListener('contextmenu', event => event.preventDefault());

if (draw) {
  new ResizeObserver(renderOffice).observe(view.office);
  requestAnimationFrame(frame);
} else {
  state = 'unavailable';
  panel('3D / WEBGL', '無法開啟辦公室', '請在支援 WebGL 且已開啟硬體加速的瀏覽器重新載入。', '', { exit: true });
}
render();
