import { loadRecords, saveRecords } from '../../assets/records.js';
import { createSound } from '../../assets/sound.js';
import { allowedMistakes, createRun, props, totalLevels } from './rules.js';
import { createScene } from './scene.js';

const $ = id => document.getElementById(id);
const sound = createSound(document.querySelector('[data-sound]'));
const recordId = 'cat-campaign';
const draw = createScene($('scene'));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const directions = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 };
const notes = {
  start: [[392, 0, .10], [523, .08, .15]],
  miss: [[294, 0, .06]],
  slide: [[330, 0, .07], [262, .045, .08]],
  target: [[196, 0, .08], [587, .08, .13]],
  mistake: [[247, 0, .11], [175, .10, .16]],
  parked: [[349, 0, .09], [523, .07, .12]],
  time: [[140, 0, .13], [116, .22, .16], [98, .48, .28]],
  clear: [[440, 0, .12], [554, .10, .15], [659, .20, .22]],
  record: [[523, 0, .13], [659, .10, .14], [784, .20, .16], [1047, .30, .24]],
};
const ready = {
  label: $('panel-label').textContent,
  title: $('panel-title').textContent,
  description: $('panel-text').textContent,
  button: $('action').textContent,
};
const left = $('left');
const right = $('right');
const pushButton = $('push');
const stage = $('stage');
const overlay = $('overlay');
const action = $('action');
const keys = new Set();
const pointers = new Map();
const active = () => mode === 'playing' || mode === 'settling';
const text = (id, value) => {
  const node = $(id);
  const label = String(value);
  if (node.textContent !== label) node.textContent = label;
};

let run = createRun();
let best = loadRecords(recordId);
let mode = 'ready';
let resumeMode;
let pageEvents;
let inputEvents;
let frameId = null;
let lastFrame;
let steering = 0;
let previousLevel;
let previousRun;
let feedbackUntil = 0;

function refreshBest() {
  const stored = loadRecords(recordId);
  best = {
    score: Math.max(best.score, stored.score),
    time: Math.max(best.time, stored.time),
    progress: Math.max(best.progress, stored.progress),
  };
  text('best', best.score);
  if (mode === 'ready') text('result', `闖關最高 ${best.score} 分`);
}

function updateSteering() {
  const held = [...keys].map(code => directions[code]).concat([...pointers.values()].map(pointer => pointer.direction));
  const l = held.includes(-1);
  const r = held.includes(1);
  left.dataset.held = l;
  right.dataset.held = r;
  steering = Number(r) - Number(l);
}

function unbindInputs() {
  inputEvents?.abort();
  inputEvents = undefined;
  keys.clear();
  for (const [id, { button }] of pointers) {
    if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
  }
  pointers.clear();
  updateSteering();
}

function feedback(message, warning = false, until = 0) {
  text('feedback', message);
  $('feedback').dataset.warning = warning;
  feedbackUntil = until;
}

function push() {
  const result = run.push(steering);
  if (!result) return;
  sound.play(notes[result]);
  if (result === 'miss') feedback('靠近一點再推', false, run.snapshot().elapsed + .85);
}

function bindInputs() {
  inputEvents = new AbortController();
  const { signal } = inputEvents;
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (Object.hasOwn(directions, event.code)) {
      event.preventDefault();
      if (!event.repeat) keys.add(event.code);
      updateSteering();
    } else if (event.code === 'Space' &&
      (!event.target.closest?.('button, a') || event.target === pushButton)) {
      event.preventDefault();
      if (!event.repeat) push();
    }
  }, { signal });
  window.addEventListener('keyup', event => {
    if (keys.delete(event.code)) updateSteering();
  }, { signal });
  for (const [button, direction] of [[left, -1], [right, 1]]) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { button, direction });
      updateSteering();
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => {
        if (pointers.delete(event.pointerId)) updateSteering();
      }, { signal });
    }
    button.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  }
  pushButton.addEventListener('click', push, { signal });
}

function updateControls() {
  left.disabled = right.disabled = pushButton.disabled = mode !== 'playing';
  $('pause').disabled = !active();
}

function paint(data = run.snapshot()) {
  if (previousLevel !== data.level || previousRun !== run) {
    previousLevel = data.level;
    previousRun = run;
    const targets = new Map();
    for (const { kind } of data.items) {
      if (props[kind].role === 'target') targets.set(kind, (targets.get(kind) ?? 0) + 1);
    }
    const mission = [...targets].map(([kind, count]) => `${props[kind].name} × ${count}`).join('、');
    text('mission', `第 ${data.level} / ${totalLevels} 關 · ${data.name}`);
    text('targets', mission);
    $('timer').max = data.duration;
  }
  const seconds = Math.ceil(data.remaining);
  text('time', seconds);
  $('timer').value = data.remaining;
  $('clock').dataset.urgent = seconds <= 5;
  text('clock-label', seconds === 0 ? '主人回家了' : seconds <= 5 ? '主人快到家了！' : '距離主人回家');
  text('progress', `${data.pushed} / ${data.targetCount}`);
  $('parking').hidden = data.coasterCount === 0;
  text('parked', `${data.parked} / ${data.coasterCount}`);
  text('score', data.score);
  text('mistakes', `${data.mistakes} / ${allowedMistakes}`);
  text('cleared', `${data.cleared} 關`);
  const target = data.items[data.aimed];
  let hint = '從物品內側朝桌緣推。';
  if (target?.coaster !== undefined) hint = `花瓶的杯墊在${target.coaster < target.x ? '左' : '右'}邊。`;
  else if (target) hint = `面前是${props[target.kind].name}${target.kind === 'vase' ? '，小心！' : ''}`;
  else if (data.parked < data.coasterCount) hint = '把花瓶推向桌上的綠色杯墊，讓出通道。';
  text('hint', hint);
  draw(data, reduceMotion.matches);
}

function showPanel({ label, title, description, button, result, record = false, instructions = false }) {
  text('panel-label', label);
  text('panel-title', title);
  text('panel-text', description);
  text('action', button);
  text('result', result ?? '');
  $('result').hidden = !result;
  $('new-record').hidden = !record;
  $('instructions').hidden = !instructions;
  overlay.hidden = false;
  stage.dataset.panel = true;
}

function endRound(data) {
  mode = data.phase;
  updateControls();
  if (mode === 'clear') {
    showPanel({
      label: '任務達成 / TABLE CLEARED',
      title: `第 ${data.level} 關完成！`,
      description: data.level === 3 ? '下關開始，把擋路的花瓶推到綠色杯墊上。'
        : data.level === totalLevels - 1 ? '最後一關有 12 件物品。主人再 15 秒就到家。'
          : '桌上的任務完成了。準備好就繼續巡邏。',
      button: '下一關',
      result: `過關獎勵 ＋${data.bonus} 分（含時間及連闖獎勵）\n累積 ${data.score} 分`,
    });
    sound.play(notes.clear);
  } else {
    refreshBest();
    const record = data.score > best.score;
    best = saveRecords(recordId, data.score, Math.floor(data.elapsed), best, data.cleared);
    refreshBest();
    const endings = {
      won: ['全關通過 / MISSION COMPLETE', '搶在主人回家前完成！', '十張桌子都巡完了，花瓶也都好好的。貓咪跳下桌，假裝一直在睡覺。'],
      time: ['主人回家了 / CAUGHT', '「地上怎麼都是東西？」', '門一開，主人就看見桌邊的狼藉。「又是你！下來！」貓咪縮起了耳朵。'],
      vase: ['本局成績 / CAT REPORT', '糟糕，花瓶掉下去了！', '有綠色杯墊時，試著先把擋路的花瓶推過去。'],
      mistakes: ['本局成績 / CAT REPORT', '點心罐掉太多了！', '試著先清掉桌緣的目標，給連鎖推動留點空間。'],
    };
    const [label, title, description] = endings[mode === 'won' ? 'won' : data.reason];
    showPanel({
      label, title, description,
      button: '重新挑戰',
      result: `本局 ${data.score} 分 · 通過 ${data.cleared} / ${totalLevels} 關\n闖關最高 ${best.score} 分`,
      record,
    });
    if (record && data.reason !== 'time') sound.play(notes.record);
    else if (mode === 'won') sound.play(notes.clear);
  }
  action.focus({ preventScroll: true });
}

function queueFrame() {
  if (frameId === null && active() && !document.hidden) frameId = requestAnimationFrame(frame);
}

function stopFrame() {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  lastFrame = undefined;
}

function frame(now) {
  frameId = null;
  if (!active() || document.hidden) return;
  const delta = Math.max(0, (now - (lastFrame ?? now)) / 1000);
  lastFrame = now;
  const events = run.advance(delta, steering);
  const data = run.snapshot();
  if (events.includes('time')) {
    feedback('主人回家了！', true);
    sound.play(notes.time);
  } else if (events.includes('mistake')) {
    const message = data.reason === 'vase' ? '花瓶掉落！' : '點心罐掉落 · 失誤 ＋1';
    feedback(message, true, data.elapsed + 1.25);
    sound.play(notes.mistake);
  } else if (events.includes('target')) {
    feedback('目標掉落 · ＋100 分', false, data.elapsed + 1.15);
    sound.play(notes.target);
  } else if (events.includes('parked')) {
    feedback('花瓶已就位，通道打開了！', false, data.elapsed + 1.15);
    sound.play(notes.parked);
  } else if (feedbackUntil && data.elapsed >= feedbackUntil) {
    feedback('');
  }
  paint(data);
  if (data.phase !== 'playing' && mode === 'playing') {
    unbindInputs();
    mode = 'settling';
    updateControls();
  }
  if (data.phase === 'over' || data.phase === 'clear' || data.phase === 'won') {
    stopFrame();
    endRound(data);
  } else {
    queueFrame();
  }
}

function pause() {
  if (!active()) return;
  resumeMode = mode;
  mode = 'paused';
  stopFrame();
  unbindInputs();
  updateControls();
  showPanel({
    label: '暫停 / PAUSED',
    title: '先收起貓掌。',
    description: '時間已停住，準備好了再繼續。',
    button: '繼續遊戲',
  });
  action.focus({ preventScroll: true });
}

function beginOrResume() {
  if (active() || document.hidden) return;
  const paused = mode === 'paused';
  if (!paused) {
    if (mode === 'clear') run.nextLevel();
    else run = createRun();
    refreshBest();
    feedback('');
  }
  mode = paused ? resumeMode : 'playing';
  overlay.hidden = true;
  stage.dataset.panel = false;
  updateControls();
  if (mode === 'playing') bindInputs();
  paint();
  stage.focus({ preventScroll: true });
  lastFrame = performance.now();
  queueFrame();
  const started = run;
  sound.unlock().then(() => {
    if (!paused && run === started && mode === 'playing') sound.play(notes.start);
  });
}

function bindPage() {
  pageEvents = new AbortController();
  const { signal } = pageEvents;
  action.addEventListener('click', beginOrResume, { signal });
  $('pause').addEventListener('click', pause, { signal });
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

function resetPage() {
  mode = 'ready';
  run = createRun();
  sound.refresh();
  refreshBest();
  feedback('');
  updateControls();
  paint();
  showPanel({ ...ready, result: `闖關最高 ${best.score} 分`, instructions: true });
  bindPage();
}

window.addEventListener('pagehide', () => {
  stopFrame();
  unbindInputs();
  pageEvents.abort();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) resetPage();
});

resetPage();
