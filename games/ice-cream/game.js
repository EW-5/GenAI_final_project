import { loadRecords, saveRecords } from '../../assets/records.js';
import { createSound } from '../../assets/sound.js';
import { createRun } from './rules.js';
import { createScene } from './scene.js';

const view = Object.fromEntries([
  'scoops', 'stage', 'notice', 'overlay', 'panel-label', 'panel-title', 'panel-text', 'action', 'result',
  'new-record', 'level', 'difficulty', 'balance', 'balance-value', 'status', 'drop', 'score', 'best-score', 'perfect', 'streak',
  'modes', 'mode-hint', 'lean', 'lean-label', 'aim-hint',
].map(id => [id, document.getElementById(id)]));
const sound = createSound(document.querySelector('[data-sound]'));
const draw = createScene(view.scoops);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const modes = {
  relaxed: { label: '悠閒', hint: '移動較慢，塔偏一點也接得住。', record: 'ice-cream-relaxed' },
  standard: { label: '標準', hint: '逐步加速，越高越容易偏重。', record: 'ice-cream' },
  expert: { label: '挑戰', hint: '移動更快，落點與重心都要更準。', record: 'ice-cream-expert' },
};
const outcomes = {
  perfect: ['Perfect！對得很準', [[523, 0, .13], [659, .08, .16], [784, .16, .19]]],
  good: ['Good！穩穩接住', [[392, 0, .15]]],
  danger: ['Danger！穩定度下降', [[291, 0, .14]]],
  miss: ['Miss！冰淇淋掉下去了', [[294, 0, .15], [165, .13, .27]]],
};

const instructions = view['panel-text'].textContent;
let mode = 'standard';
let run = createRun(() => .5, mode);
let best = loadRecords(modes[mode].record);
let feedback;
let playing = false;
let frameId = null;
let lastFrame;
let inputs;

function paint(data = run.snapshot(), delta = 0, reset = false) {
  draw?.(data, feedback, delta, reset, reducedMotion.matches);
  if (feedback && data.time - feedback.at > .95) view.notice.hidden = true;
}

function render(data = run.snapshot()) {
  const aiming = playing && data.phase === 'aiming';
  view.level.textContent = data.phase === 'over' ? `疊了 ${data.score} 層` : `第 ${data.score + Number(!data.tipped)} 球`;
  view.difficulty.textContent = `${modes[mode].label} · ${data.tier.label}`;
  view.balance.value = data.balance;
  view.balance.dataset.low = String(data.balance <= 35);
  view['balance-value'].textContent = `${data.balance}%`;
  const lean = Math.max(-100, Math.min(100, Math.round(data.lean * 100)));
  const leanLabel = Math.abs(lean) < 5 ? '重心居中' : `偏${lean < 0 ? '左' : '右'} ${Math.abs(lean)}%`;
  view['lean-label'].textContent = leanLabel;
  view.lean.setAttribute('aria-valuenow', String(lean));
  view.lean.setAttribute('aria-valuetext', leanLabel);
  view.lean.style.setProperty('--lean', `${50 + lean / 2}%`);
  view.lean.dataset.risk = String(Math.abs(lean) >= 45);
  view['aim-hint'].textContent = playing && data.correction
    ? `瞄準紅色菱形，往${data.correction < 0 ? '左' : '右'}修正`
    : '對準虛線中央，點遊戲區或按空白鍵';
  view.score.textContent = data.score;
  view['best-score'].textContent = Math.max(data.score, best.score);
  view.perfect.textContent = data.perfect;
  view.streak.textContent = data.streak;
  view.stage.dataset.aiming = String(aiming);
  view.drop.disabled = !playing;
  view.drop.setAttribute('aria-disabled', String(!aiming));
}

function updateBest() {
  const stored = loadRecords(modes[mode].record);
  if (stored.score > best.score) best = stored;
}

function finish(data) {
  playing = false;
  stopFrame();
  unbindInputs();
  updateBest();
  const isRecord = data.score > best.score;
  best = saveRecords(modes[mode].record, data.score, Math.floor(data.time), best);
  render(data);
  view['panel-label'].textContent = '本局成績 / SCOOP REPORT';
  view['panel-title'].textContent = data.tipped ? '冰淇淋塔倒了！' : '冰淇淋掉下去了！';
  view['panel-text'].textContent = data.failure === 'lean' ? '整座塔偏出甜筒了。下次看到紅色菱形，就試著提早修正。' : data.tipped ? '穩定度用完了。接得準可以補回穩定度。' : '冰淇淋球太偏，上一球沒有接住。';
  view['new-record'].hidden = !isRecord;
  view.result.textContent = `本局 ${data.score} 層 · Perfect ${data.perfect} 次\n${modes[mode].label}最高 ${best.score} 層`;
  view.status.textContent = '本局結束';
  view.action.textContent = '再玩一次';
  view.notice.hidden = true;
  view.overlay.hidden = false;
  view.action.focus({ preventScroll: true });
}

function frame(now) {
  frameId = null;
  if (!playing || document.hidden) return;
  const delta = Math.max(0, Math.min(.08, (now - (lastFrame ?? now)) / 1000));
  lastFrame = now;
  const outcome = run.advance(delta);
  const data = run.snapshot();
  if (outcome) {
    const [message, notes] = outcomes[outcome.grade];
    const status = outcome.tipped ? '整座塔失去平衡！' : message;
    feedback = { ...outcome, at: data.time, direction: Math.sign(outcome.tipped ? data.lean : outcome.offset) || 1 };
    view.notice.dataset.grade = outcome.tipped ? 'danger' : outcome.grade;
    view.notice.textContent = status;
    view.notice.hidden = false;
    view.status.textContent = status;
    sound.play(outcome.tipped ? outcomes.miss[1] : notes);
    render(data);
  }
  paint(data, delta);
  if (data.phase === 'over') finish(data);
  else queueFrame();
}

function queueFrame() {
  if (playing && !document.hidden && frameId === null) frameId = requestAnimationFrame(frame);
}

function stopFrame() {
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
  lastFrame = undefined;
}

function drop() {
  if (!playing || document.hidden || !run.drop()) return;
  // Lock the position from the most recently drawn frame and start the fall immediately.
  lastFrame = performance.now();
  view.status.textContent = '落下中…';
  view.notice.hidden = true;
  render();
  paint();
}

function bindInputs() {
  if (inputs || !playing) return;
  inputs = new AbortController();
  const { signal } = inputs;
  view.stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || run.snapshot().phase !== 'aiming') return;
    event.preventDefault();
    drop();
  }, { signal });
  view.drop.addEventListener('click', drop, { signal });
  window.addEventListener('keydown', event => {
    if (event.code !== 'Space' || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target !== view.drop && event.target.closest?.('a, button')) return;
    event.preventDefault();
    if (!event.repeat) drop();
  }, { signal });
}

function unbindInputs() {
  inputs?.abort();
  inputs = undefined;
}

view.action.addEventListener('click', () => {
  if (!draw || playing) return;
  sound.unlock();
  updateBest();
  run = createRun(Math.random, mode);
  feedback = undefined;
  playing = true;
  view.overlay.hidden = true;
  view.notice.hidden = true;
  view.status.textContent = '對準中心，放下冰淇淋球';
  render();
  paint(run.snapshot(), 0, true);
  view.drop.focus({ preventScroll: true });
  bindInputs();
  queueFrame();
});

function showModeRecord() {
  view.result.textContent = `${modes[mode].label}最高 ${best.score} 層`;
}

view.modes.addEventListener('change', event => {
  if (playing || event.target.name !== 'mode') return;
  mode = event.target.value;
  run = createRun(() => .5, mode);
  best = loadRecords(modes[mode].record);
  feedback = undefined;
  view['panel-label'].textContent = '03 / 今日口味';
  view['panel-title'].textContent = '你能疊幾球？';
  view['panel-text'].textContent = instructions;
  view['mode-hint'].textContent = modes[mode].hint;
  view['new-record'].hidden = true;
  view.status.textContent = '準備疊冰淇淋';
  view.action.textContent = '開始遊戲';
  showModeRecord();
  render();
  paint(run.snapshot(), 0, true);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopFrame();
  else queueFrame();
});
const resize = new ResizeObserver(() => paint());
if (draw) resize.observe(view.scoops);
window.addEventListener('pagehide', () => {
  stopFrame();
  unbindInputs();
  resize.disconnect();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  sound.refresh();
  updateBest();
  if (!playing && view.action.textContent === '開始遊戲') showModeRecord();
  render();
  if (draw) resize.observe(view.scoops);
  bindInputs();
  queueFrame();
});
window.addEventListener('storage', event => {
  if (event.key === 'tiny-break:sound' || event.key === null) sound.refresh();
});

showModeRecord();
render();
if (draw) paint();
else {
  view['panel-title'].textContent = '無法顯示冰淇淋';
  view['panel-text'].textContent = '請使用支援 Canvas 的瀏覽器重新載入。';
  view.action.hidden = true;
}
