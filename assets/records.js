function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // The game remains playable if browser storage is unavailable.
  }
}

export function soundEnabled() {
  return read('tiny-break:sound', true) === true;
}

export function setSoundEnabled(enabled) {
  write('tiny-break:sound', enabled);
}

export function loadRecords(game) {
  const record = read(`tiny-break:records:${game}`, {});
  return {
    score: validRecord(record.score),
    time: validRecord(record.time),
    progress: validRecord(record.progress),
  };
}

function validRecord(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function saveRecords(game, score, time, previous, progress = 0) {
  const stored = loadRecords(game);
  const record = {
    score: Math.max(score, previous.score, stored.score),
    time: Math.max(time, previous.time, stored.time),
    progress: Math.max(progress, previous.progress ?? 0, stored.progress),
  };
  write(`tiny-break:records:${game}`, record);
  return record;
}
