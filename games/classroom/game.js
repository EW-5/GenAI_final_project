import { createSound } from '../../assets/sound.js';
import { loadHistory, saveHistory } from './history.js';
import { createRun } from './rules.js';
import { createClassroom } from './scene.js';
import { BALLOON, DIFFICULTIES, TASKS } from './settings.js';
import { bottleTarget, clamp, planeTarget } from './tasks.js';

const $ = id => document.getElementById(id);
const sound = createSound(document.querySelector('[data-sound]'));
const canvas = $('room');
const options = () => ({ difficulty: $('difficulty').value, minutes: Number($('minutes').value), initial: Number($('initial').value) });
const live = (id, value) => { if ($(id).textContent !== value) $(id).textContent = value; };
const percent = value => `${Math.min(value === 1 ? 100 : 99, Math.round(value * 100))}%`;
const clock = time => [Math.floor(time / 60), time % 60].map(part => String(part).padStart(2, '0')).join(':');
const timeLabel = time => `${Math.floor(time / 60)} 分 ${(time % 60).toFixed(1)} 秒`;
const phases = {
  teaching: '老師面向黑板 · 可以動作',
  turning: '老師準備轉身 · 放手藏好道具',
  watching: '老師正在巡視 · 停止動作',
  returning: '老師轉回黑板 · 再等一下',
};

const notes = {
  warning: [[390, 0, .11], [540, .12, .12]],
  caught: [[220, 0, .22], [155, .13, .23]],
  hit: [[620, 0, .12]],
  miss: [[240, 0, .12]],
  complete: [[550, 0, .11], [740, .1, .16], [880, .19, .22]],
  win: [[520, 0, .15], [650, .14, .15], [780, .26, .31]],
  loss: [[520, 0, .16], [407, .14, .16], [320, .28, .25]],
  draw: [[480, 0, .15], [480, .17, .22]],
};

for (const [id, task] of TASKS.entries()) $('initial').add(new Option(task.name, id));
const rows = ['blue', 'red'].map((side, team) => {
  const list = $(`${side}-tasks`);
  const heading = document.createElement('h2');
  heading.textContent = team ? '紅隊' : '藍隊';
  list.append(heading);
  return TASKS.map((task, i) => {
    const row = document.createElement(team ? 'div' : 'button');
    row.className = 'classroom-row';
    const name = document.createElement('span');
    name.textContent = task.name;
    const value = document.createElement('b');
    const bar = document.createElement('progress');
    bar.max = 1;
    bar.setAttribute('aria-label', task.name);
    const state = document.createElement('small');
    row.append(name, value, bar, state);
    list.append(row);
    if (!team) {
      row.type = 'button';
      row.addEventListener('click', () => {
        if (view === 'playing' && run.assist(i)) {
          clearInput();
          render();
          $('main-action').focus({ preventScroll: true });
        }
      });
    }
    return { row, value, bar, state };
  });
});

let renderer;
let resize;
let bindings;
let run;
let view;
let resumeView;
let countdown;
let frame = 0;
let previous = 0;
let lastHUD = 0;
let source = null;
let pointerStart = null;
let message = '';
let messageUntil = 0;

function updateHistory() {
  const { difficulty, minutes } = options();
  const record = loadHistory(difficulty, minutes);
  const count = record.win + record.loss + record.draw;
  live('history', `共 ${count} 場 · ${record.win} 勝 ${record.loss} 敗 ${record.draw} 和 · 勝率 ${count ? percent(record.win / count) : '—'}\n最高藍隊進度 ${percent(record.progress)} · 最快完成 ${record.best ? timeLabel(record.best) : '—'}`);
}

function clearInput() {
  const pointer = source;
  source = null;
  pointerStart = null;
  run?.cancel();
  if (typeof pointer === 'number' && $('main-action').hasPointerCapture(pointer)) $('main-action').releasePointerCapture(pointer);
}

function setup() {
  stopFrame();
  clearInput();
  view = 'setup';
  run = createRun(options());
  message = '';
  messageUntil = 0;
  live('setup-hint', TASKS[options().initial].hint + (renderer ? '' : ' 目前無法顯示 WebGL 教室，仍可依老師狀態提示遊玩。'));
  updateHistory();
  render();
}

function start() {
  if (document.hidden) return;
  sound.unlock();
  clearInput();
  run = createRun(options());
  countdown = 3;
  view = 'countdown';
  message = '';
  messageUntil = 0;
  render();
  $('match-view').scrollIntoView({ block: 'start' });
  schedule();
}

function stopFrame() {
  cancelAnimationFrame(frame);
  frame = 0;
  previous = 0;
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(animate);
}

function pause() {
  if (view !== 'playing' && view !== 'countdown') return;
  resumeView = view;
  view = 'paused';
  clearInput();
  stopFrame();
  render();
}

function resume() {
  if (view !== 'paused' || document.hidden) return;
  sound.unlock();
  view = resumeView;
  render();
  schedule();
}

function animate(now) {
  frame = 0;
  const dt = previous ? Math.max(0, (now - previous) / 1000) : 0;
  previous = now;
  if (view === 'countdown') {
    countdown -= dt;
    if (countdown <= 0) {
      view = 'playing';

    }
    render();
    if (view === 'playing') $('main-action').focus({ preventScroll: true });
  } else if (view === 'playing') {
    run.advance(dt);
    processEvents();
    if (now - lastHUD >= 75 || view === 'over') {
      render();
      lastHUD = now;
    } else renderer?.draw(run.snapshot());
  }
  if (view === 'playing' || view === 'countdown') schedule();
}

function processEvents() {
  const match = run.snapshot();
  for (const event of run.drainEvents()) {
    if (event.type === 'end') {
      view = 'over';
      clearInput();
      finish(match);
    } else if (event.type === 'warning' || event.type === 'complete' || event.type === 'caught' || event.student?.player) {
      const shouldPlay = event.type !== 'complete' || event.student.side === 0;
      if (shouldPlay) sound.play(notes[event.type]);
      if (event.type === 'caught') {
        message = event.player ? '被老師抓到了！目前的任務歸零。' : '有人被老師抓到了，相關任務歸零。';
        messageUntil = match.elapsed + 2.2;
        if (event.player) clearInput();
      }
      if (event.type === 'complete' && event.student.side === 0) {
        message = `${TASKS[event.task].name}完成！`;
        messageUntil = match.elapsed + 2;
      }
    }
  }
}

function finish(match) {
  saveHistory(match);
  const [blue, red] = match.teams;
  const title = { win: '藍隊勝利！', loss: '紅隊勝利', draw: '平手' }[match.result];
  live('result-title', title);
  live('result-summary', `${DIFFICULTIES[match.difficulty].label} · ${match.minutes} 分鐘場 · 實戰 ${timeLabel(match.elapsed)}`);
  const contributions = match.contribution.map((amount, i) => amount ? `${TASKS[i].name} ${i === 0 ? amount.toFixed(1) + ' 氣量' : amount + ' 次'}` : '').filter(Boolean);
  const stats = [
    ['隊伍進度', `藍隊 ${percent(blue.progress)} · 紅隊 ${percent(red.progress)}`],
    ['初始任務', TASKS[match.initial].name],
    ['完成時間', match.playerFinishedAt === null ? '未完成' : timeLabel(match.playerFinishedAt)],
    ['支援過', match.helped.map(i => TASKS[i].name).join('、') || '—'],
    ['本場累計貢獻', contributions.join('、') || '—'],
    ['被發現', `${match.caught} 次`],
  ];
  $('result-details').replaceChildren(...stats.flatMap(([name, value]) => {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = name;
    dd.textContent = value;
    return [dt, dd];
  }));
  $('results').hidden = false;
  $('result-title').focus({ preventScroll: true });
  sound.play(notes[match.result]);
}

function renderTask(match) {
  const { player, teams, initial, teacher, settings } = match;
  const { action, task } = player;
  const done = teams[0].tasks[initial].done;
  live('task-title', task === null ? '選擇支援任務' : `${task !== initial ? '支援 · ' : ''}${TASKS[task].name}`);
  const current = teams[0].tasks[task];
  live('task-score', current ? percent(current.progress) : '');
  const units = ['氣量', '口', '次命中', '次直立'];
  live('task-detail', !current ? '藍隊清單上有「點選支援」的任務可以加入。' :
    `${current.helper === player ? '雙人共同進度 · ' : ''}${task === 0 ? current.value.toFixed(1) : current.value} / ${current.target} ${units[task]}`);
  const hint = task === null ? '你的任務已完成。點選藍隊尚未完成的任務加入支援。' : TASKS[task].hint;
  live('task-hint', `${hint} 被發現 ${match.caught} 次。`);
  const throwing = task === 3 || (task === 2 && action.fold === 1);
  const primaryText = task === 0 ? '打氣' : task === 1 ? '按住咀嚼' : throwing ? '按住蓄力 · 放手拋出' : '按住摺紙';
  live('main-action', primaryText);
  $('main-action').hidden = task === null;
  $('main-action').disabled = view !== 'playing' || Boolean(action.flight || action.rest);
  $('main-action').dataset.held = String(action.held);
  $('swallow').hidden = task !== 1;
  $('swallow').disabled = action.chew < settings.chew;
  for (const id of ['aim-left', 'aim-right', 'hide-prop']) {
    $(id).hidden = !throwing;
    $(id).disabled = view !== 'playing' || Boolean(action.flight);
  }
  $('meter').hidden = task === null;
  const chargeTarget = task === 2 ? planeTarget(settings) : bottleTarget + .028;
  const tolerance = task === 2 ? settings.planeDepth / 7 : settings.bottleAngle / 15;
  const progress = task === 0 ? current.progress
    : task === 1 ? action.chew / settings.chew : throwing ? action.charge : action.fold;
  const rapidLeak = task === 0 && match.elapsed - current.pumpedAt >= BALLOON.idleAfter;
  const leakLabel = rapidLeak ? ' · 快速洩氣 ↓' : ' · 洩氣中 ↓';
  const pressure = task === 0 ? `氣量 ${current.value.toFixed(1)} / ${current.target}${current.leaking ? leakLabel : ''}` : '';
  live('meter-label', task === 0 ? pressure : task === 1 ? `咀嚼 ${percent(progress)}` : throwing
    ? `力道 ${percent(progress)} · 角度 ${Math.round(action.aim * 180 / Math.PI)}° · 建議力道 ${percent(chargeTarget)}`
    : `摺紙 ${percent(progress)}`);
  $('meter-fill').style.width = `${progress * 100}%`;
  $('meter-target').hidden = !throwing;
  $('meter-target').style.left = `${(chargeTarget - tolerance) * 100}%`;
  $('meter-target').style.width = `${tolerance * 200}%`;
  const flightNote = action.flight && !action.flight.landed ? '道具仍在空中，老師看見就會被抓。' : '';
  const note = messageUntil > match.elapsed ? message
    : flightNote || (teacher.phase === 'turning' ? '放開咀嚼或摺紙。正在蓄力時按 C 或點「收起」，避免放手拋出。'
      : action.rest ? action.outcome : task === 1 && action.chew >= settings.chew ? '可以吞嚥。' : done ? '初始任務已完成。' : '');
  live('feedback', note);
  $('feedback').dataset.caught = String(messageUntil > match.elapsed && message.includes('抓到'));
}

function render() {
  const match = run.snapshot();
  $('settings').hidden = view !== 'setup';
  $('match-view').hidden = view === 'setup';
  $('task-console').hidden = view !== 'playing' && view !== 'paused';
  $('results').hidden = view !== 'over';
  $('overlay').hidden = view !== 'paused' && view !== 'countdown';
  $('count-panel').hidden = view !== 'countdown';
  $('pause-panel').hidden = view !== 'paused';
  $('pause').disabled = !['playing', 'countdown', 'paused'].includes(view);
  live('pause', view === 'paused' ? '繼續' : '暫停');
  live('countdown', String(Math.max(1, Math.ceil(countdown || 3))));
  live('clock', clock(Math.ceil(match.remaining - 1e-7)));
  live('teacher', phases[match.teacher.phase]);
  $('teacher').dataset.phase = match.teacher.phase;
  for (const [side, team] of match.teams.entries()) {
    const color = side ? 'red' : 'blue';
    live(`${color}-score`, percent(team.progress));
    live(`${color}-count`, `${side ? '紅' : '藍'}隊 · ${team.completeCount} / 4`);
    team.tasks.forEach((task, i) => {
      const { row, value, bar, state } = rows[side][i];
      const canHelp = view === 'playing' && side === 0 && team.tasks[match.initial].done && !task.done && match.player.task !== i;
      const statuses = [];
      if (side === 0 && match.initial === i) statuses.push('你的初始任務');
      if (task.done) statuses.push('完成');
      if (task.helper) statuses.push(task.helper.player ? '你正在支援' : '隊友支援中');
      if (match.elapsed - task.caughtAt < 2.1) statuses.push('被發現');
      if (canHelp) statuses.push('點選支援');
      state.hidden = !statuses.length;
      state.textContent = statuses.join(' · ');
      value.textContent = percent(task.progress);
      bar.value = task.progress;
      if (side === 0) {
        row.setAttribute('aria-disabled', String(!canHelp));
        row.tabIndex = canHelp ? 0 : -1;
      }
    });
  }
  if (view === 'playing' || view === 'paused') renderTask(match);
  if (view !== 'setup') renderer?.draw(match);
}

function press(id) {
  if (view !== 'playing' || source !== null) return false;
  source = id;
  run.press();
  processEvents();
  return source === id;
}

function release(id, launch) {
  if (source !== id) return;
  source = null;
  pointerStart = null;
  run.release(launch);
}

function bind() {
  bindings = new AbortController();
  const on = (target, event, handler) => target.addEventListener(event, handler, { signal: bindings.signal });
  for (const id of ['difficulty', 'minutes', 'initial']) on($(id), 'change', setup);
  on($('setup'), 'submit', event => { event.preventDefault(); start(); });
  on($('replay'), 'click', start);
  on($('expand-room'), 'click', () => {
    const expanded = $('match-view').classList.toggle('room-expanded');
    $('expand-room').setAttribute('aria-pressed', String(expanded));
    live('expand-room', expanded ? '還原教室' : '放大教室');
    $('match-view').scrollIntoView({ block: 'start' });
  });
  on($('change'), 'click', () => { setup(); $('difficulty').focus(); });
  on($('pause'), 'click', () => view === 'paused' ? resume() : pause());
  on($('resume'), 'click', resume);
  on($('swallow'), 'click', () => { if (view === 'playing') run.swallow(); });
  on($('hide-prop'), 'click', clearInput);
  on($('aim-left'), 'click', () => { if (view === 'playing') run.aim(-.055); });
  on($('aim-right'), 'click', () => { if (view === 'playing') run.aim(.055); });
  const button = $('main-action');
  on(button, 'pointerdown', event => {
    if (event.button !== 0 || !press(event.pointerId)) return;
    button.setPointerCapture(event.pointerId);
    if (run.snapshot().player.task === 3) pointerStart = { x: event.clientX, y: event.clientY };
  });
  on(button, 'pointermove', event => {
    if (view !== 'playing' || source !== event.pointerId || !pointerStart) return;
    const x = event.clientX - pointerStart.x;
    const y = event.clientY - pointerStart.y;
    if (Math.hypot(x, y) > 8) run.drag(Math.hypot(x, y) / 122, clamp(x / 115, -.65, .65));
  });
  for (const [event, launch] of [['pointerup', true], ['pointercancel', false], ['lostpointercapture', false]]) {
    on(button, event, input => release(input.pointerId, launch));
  }
  on(window, 'keydown', event => {
    if (event.code === 'Escape' && ['paused', 'playing', 'countdown'].includes(view)) {
      event.preventDefault();
      if (!event.repeat) view === 'paused' ? resume() : pause();
      return;
    }
    if (view !== 'playing' || event.target.matches('select, input, textarea, a')) return;
    if (event.code === 'Space' && (!event.target.closest('button') || event.target === button)) {
      event.preventDefault();
      if (!event.repeat) press('Space');
    } else if (event.code === 'Enter' && run.snapshot().player.task === 1
        && (!event.target.closest('button') || event.target === button)) {
      event.preventDefault();
      if (!event.repeat) run.swallow();
    } else if (['ArrowLeft', 'ArrowRight'].includes(event.code) && run.snapshot().player.task >= 2) {
      event.preventDefault();
      run.aim(event.code === 'ArrowLeft' ? -.055 : .055);
    } else if (event.code === 'KeyC') clearInput();
  });
  on(window, 'keyup', event => { if (event.code === 'Space') release('Space', true); });
  on(window, 'blur', pause);
  on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
  on(window, 'storage', () => {
    sound.refresh();
    if (view === 'setup') updateHistory();
  });
  on(canvas, 'webglcontextlost', event => { event.preventDefault(); });
  on(canvas, 'webglcontextrestored', () => {
    renderer = createClassroom(canvas);
    render();
  });
}

function mount() {
  renderer = createClassroom(canvas);
  bind();
  resize = new ResizeObserver(() => renderer?.draw(run.snapshot()));
  resize.observe(canvas);
  sound.refresh();
  setup();
}

window.addEventListener('pagehide', () => {
  clearInput();
  stopFrame();
  bindings.abort();
  resize.disconnect();
  renderer?.dispose();
  renderer = null;
});
window.addEventListener('pageshow', event => { if (event.persisted) mount(); });
mount();
