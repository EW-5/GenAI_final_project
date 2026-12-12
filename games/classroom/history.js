const key = (difficulty, minutes) => `tiny-break:records:classroom:${difficulty}:${minutes}`;
const metric = value => Number.isFinite(value) && value >= 0 ? value : 0;

export function loadHistory(difficulty, minutes) {
  let record;
  try { record = JSON.parse(localStorage.getItem(key(difficulty, minutes))); } catch { /* Unavailable storage. */ }
  return {
    win: metric(record?.win), loss: metric(record?.loss), draw: metric(record?.draw),
    progress: metric(record?.progress), best: metric(record?.best),
  };
}

export function saveHistory(match) {
  const record = loadHistory(match.difficulty, match.minutes);
  record[match.result]++;
  record.progress = Math.max(record.progress, match.teams[0].progress);
  if (match.teams[0].complete) record.best = Math.min(record.best || Infinity, match.elapsed);
  try { localStorage.setItem(key(match.difficulty, match.minutes), JSON.stringify(record)); } catch { /* Optional persistence. */ }
  return record;
}
