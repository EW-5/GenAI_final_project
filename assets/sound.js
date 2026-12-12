import { setSoundEnabled, soundEnabled } from './records.js';

export function createSound(button) {
  let enabled = soundEnabled();
  let context;
  let output;

  async function unlock() {
    if (!enabled || !window.AudioContext) return;
    try {
      if (!context) {
        context = new AudioContext();
        output = context.createGain();
        output.connect(context.destination);
      }
      await context.resume();
    } catch {
      // Visual warnings also work when audio is unavailable.
    }
  }

  function sync() {
    button.textContent = enabled ? '♪ 音效開啟' : '♪ 音效關閉';
    button.setAttribute('aria-pressed', String(enabled));
    if (output) output.gain.value = Number(enabled);
  }

  function play(notes) {
    if (!enabled || context?.state !== 'running') return;
    notes.forEach(([frequency, offset, length]) => {
      const time = context.currentTime + offset;
      const tone = context.createOscillator();
      const envelope = context.createGain();
      tone.type = 'triangle';
      tone.frequency.value = frequency;
      envelope.gain.setValueAtTime(0.001, time);
      envelope.gain.exponentialRampToValueAtTime(0.10, time + 0.025);
      envelope.gain.exponentialRampToValueAtTime(0.001, time + length);
      tone.connect(envelope).connect(output);
      tone.start(time);
      tone.stop(time + length);
    });
  }

  button.addEventListener('click', () => {
    enabled = !enabled;
    setSoundEnabled(enabled);
    sync();
    if (enabled) unlock();
  });
  sync();
  return { unlock, play, refresh() {
    enabled = soundEnabled();
    sync();
  } };
}
