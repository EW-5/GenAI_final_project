import { FIELD } from './rules.js';

const FLAVORS = [
  ['#f8deb1', '#fff1d0', '#eac18a', '#dba870'], // Vanilla
  ['#e8a59f', '#ffd1c5', '#ce837e', '#ba6d6f'], // Strawberry
  ['#b8876e', '#d7a787', '#9e6c57', '#835846'], // Chocolate
  ['#a8b88b', '#d3dab0', '#8b9e72', '#758958'], // Matcha
];

export function createScene(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let cameraX = 0;
  let cameraY = 0;

  function polygon(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  }

  function oval(color, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function cone() {
    oval('#6e4b3530', 3, 88, 38, 7);
    polygon('#bd8251', [[-39, 0], [-20, -8], [23, -8], [39, 0], [5, 83], [-3, 85]]);
    polygon('#dba66c', [[-39, 0], [0, 8], [-3, 85]]);
    polygon('#9f613c', [[0, 8], [39, 0], [5, 83], [-3, 85]]);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-39, 0);
    ctx.lineTo(39, 0);
    ctx.lineTo(4, 83);
    ctx.lineTo(-3, 85);
    ctx.closePath();
    ctx.clip();
    ctx.strokeStyle = '#70401e40';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = -74; x < 84; x += 14) {
      ctx.moveTo(x, 1); ctx.lineTo(x + 55, 88);
      ctx.moveTo(x, 1); ctx.lineTo(x - 55, 88);
    }
    ctx.stroke();
    ctx.restore();
    oval('#eabd82', 0, 0, 39, 10);
    oval('#98613e', 0, -1, 32, 5);
  }

  function scoop(x, y, flavor, rotation = 0, squash = 0) {
    const [base, light, mid, dark] = FLAVORS[flavor];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(1 + squash, 1 - squash);
    polygon(base, [[-39, 7], [-35, -8], [-23, -23], [-6, -29], [13, -28], [30, -18], [39, -2], [41, 11], [31, 19], [14, 18], [3, 22], [-16, 19], [-32, 20], [-43, 14]]);
    polygon(light, [[-35, -8], [-23, -23], [-6, -29], [13, -28], [22, -16], [2, -11], [-20, -14]]);
    polygon(mid, [[22, -16], [13, -28], [30, -18], [39, -2], [28, 5], [6, 1], [2, -11]]);
    polygon(dark, [[39, -2], [41, 11], [31, 19], [14, 18], [3, 22], [-16, 19], [-32, 20], [-43, 14], [-21, 12], [1, 15], [23, 12]]);
    polygon('#fff7e955', [[-27, -6], [-22, -12], [-13, -10], [-19, -5]]);
    ctx.restore();
  }

  function guide({ x, y }, activeY, { perfect, good, limit }, correction) {
    const lineY = y - 12;
    ctx.strokeStyle = '#8b644c80';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(x, activeY + 5);
    ctx.lineTo(x, lineY);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const [width, color] of [[limit, '#bc805a59'], [good, '#85976e94'], [perfect, '#718760']]) {
      ctx.fillStyle = color;
      ctx.fillRect(x - width, lineY, 2 * width, 3);
    }
    if (correction) {
      const aim = x + correction;
      ctx.strokeStyle = '#a83e27';
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.moveTo(aim, activeY + 8);
      ctx.lineTo(aim, lineY - 7);
      ctx.stroke();
      ctx.setLineDash([]);
      polygon('#a83e27', [[aim, lineY - 6], [aim + 5, lineY], [aim, lineY + 6], [aim - 5, lineY]]);
    }
  }

  function sparkle(feedback, age) {
    const t = age / .58;
    if (t >= 1) return;
    ctx.globalAlpha = 1 - t;
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      const x = feedback.x + Math.cos(angle) * (33 + 29 * t);
      const y = feedback.y + Math.sin(angle) * (25 + 21 * t);
      const r = i % 2 ? 2.5 : 4.5;
      polygon(i % 2 ? '#aa7744' : '#fff7c9', [[x, y - r], [x + r, y], [x, y + r], [x - r, y]]);
    }
    ctx.globalAlpha = 1;
  }

  return function draw(data, feedback, delta = 0, reset = false, reducedMotion = false) {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      reset = true;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const scale = Math.min(width / 405, height / 340, 1.4);
    const baseline = height * .66;
    const { landing, active, phase, phaseTime, scoops, tier, tipped, time } = data;
    const failing = phase === 'failing' || phase === 'over';
    // Follow the top of the tower while keeping enough space to aim above it.
    const targetX = landing.x;
    const targetY = Math.max(0, -landing.y - height * .105 / scale);
    const blend = reset || reducedMotion ? 1 : 1 - Math.exp(-delta * 14);
    cameraX += (targetX - cameraX) * blend;
    cameraY += (targetY - cameraY) * blend;
    ctx.translate(width / 2 - cameraX * scale, baseline + cameraY * scale);
    ctx.scale(scale, scale);
    const bottom = (height - baseline) / scale - cameraY;
    const fall = failing ? Math.min(1, phaseTime / FIELD.fail) : 0;
    const fallDirection = feedback?.direction ?? 1;

    if (bottom > -12) cone();
    if (phase === 'aiming') guide(landing, active.y, tier, data.correction);
    for (let i = Math.max(0, scoops.length - 16); i < scoops.length; i++) {
      const ball = scoops[i];
      if (ball.y > bottom + 30) continue;
      const age = time - ball.landedAt;
      const bounce = reducedMotion || age >= .28 ? 0 : Math.sin(age / .28 * Math.PI * 2) * (1 - age / .28);
      const fromTop = scoops.length - 1 - i;
      const tip = tipped && fromTop < 5 ? fall ** 2 * (1 - fromTop / 5) : 0;
      scoop(ball.x + fallDirection * tip * 180, ball.y - 8 * bounce + tip * 195,
        ball.flavor, fallDirection * tip * 3, -bounce * .095);
    }

    if (active) {
      scoop(active.x + fallDirection * 78 * fall, active.y + 290 * fall ** 2,
        active.flavor, fallDirection * fall * 2.8);
    }
    if (feedback?.grade === 'perfect' && !reducedMotion) sparkle(feedback, time - feedback.at);
  };
}
