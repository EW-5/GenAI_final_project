const vertexSource = `
  attribute vec3 position;
  attribute vec3 color;
  uniform vec2 frameScale;
  varying vec3 shade;
  void main() {
    vec3 p = position - vec3(0.0, 0.58, 0.0);
    float x = dot(p, vec3(0.866, 0.0, -0.5));
    float y = dot(p, vec3(-0.283, 0.825, -0.49));
    float z = dot(p, vec3(0.413, 0.566, 0.714));
    gl_Position = vec4(x * frameScale.x, y * frameScale.y, -z / 28.0, 1.0);
    shade = color;
  }
`;

const fragmentSource = `
  precision mediump float;
  varying vec3 shade;
  void main() { gl_FragColor = vec4(shade, 1.0); }
`;

const corners = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
  [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
const faces = [[0,1,2,3], [4,5,6,7], [0,4,7,3], [1,5,6,2], [3,2,6,7], [0,1,5,4]];
const faceLight = [0.76, 0.9, 0.74, 0.82, 1.02, 0.65];

function box(mesh, x, y, z, width, height, depth, color, angle = 0) {
  const rgb = [16, 8, 0].map(shift => ((color >> shift) & 255) / 255);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const points = corners.map(([a, b, c]) => [
    x + a * width * cos / 2 + c * depth * sin / 2,
    y + b * height / 2,
    z + c * depth * cos / 2 - a * width * sin / 2,
  ]);
  faces.forEach((face, index) => {
    const shade = rgb.map(value => value * faceLight[index]);
    for (const corner of [0, 1, 2, 0, 2, 3]) mesh.push(...points[face[corner]], ...shade);
  });
}

const wood = 0xe6cba7;
const cream = 0xf2ebe0;
const steel = 0x555b57;
const clay = 0xc87054;
const moss = 0x819586;
const windowWalkwayHeight = 0.56;
const colleagues = [
  { x: -3.23, z: -1.14, shirt: 0x778f9b, skin: 0xdcb898, hair: 0x745a45 },
  { x: 3.34, z: -1.31, shirt: 0xa88779, skin: 0xb98060, hair: 0x514641 },
];

function desk(mesh, x, z, primary = false) {
  box(mesh, x, 0.81, z, 2.24, 0.13, 1.03, wood);
  box(mesh, x - 0.98, 0.4, z, 0.1, 0.8, 0.87, steel);
  box(mesh, x + 0.77, 0.39, z - 0.07, 0.52, 0.78, 0.75, cream);
  for (const y of [0.23, 0.49, 0.69]) box(mesh, x + 0.77, y, z + 0.316, 0.22, 0.025, 0.03, steel);
  box(mesh, x, 1.25, z - 0.23, 1.10, 0.59, 0.13, steel);
  box(mesh, x, 0.96, z - 0.23, 0.13, 0.24, 0.16, steel);
  box(mesh, x, 0.89, z - 0.21, 0.44, 0.035, 0.28, steel);
  box(mesh, x, 0.895, z + 0.19, 0.7, 0.045, 0.24, cream);
  box(mesh, x + 0.54, 0.9, z + 0.22, 0.15, 0.054, 0.20, cream);
  box(mesh, x + 0.83, 0.95, z - 0.23, 0.15, 0.15, 0.15, primary ? clay : moss);
  box(mesh, x - 0.78, 0.885, z + 0.13, 0.37, 0.025, 0.38, 0xf8f4ed, 0.17);
  box(mesh, x, 0.035, z + 0.97, 1.25, 0.014, 1.07, primary ? 0xb5a58b : 0xc9bca8);
  box(mesh, x, 0.11, z + 1.07, 0.63, 0.07, 0.54, steel);
  box(mesh, x, 0.27, z + 1.07, 0.11, 0.35, 0.11, steel);
  box(mesh, x, 0.47, z + 1.07, 0.6, 0.13, 0.59, primary ? clay : moss);
  box(mesh, x, 0.72, z + 1.34, 0.60, 0.55, 0.12, primary ? clay : moss);
}

function plant(mesh, x, z) {
  box(mesh, x, 0.22, z, 0.39, 0.43, 0.39, 0xb18c72);
  box(mesh, x, 0.51, z, 0.055, 0.29, 0.055, steel);
  box(mesh, x - 0.12, 0.71, z, 0.36, 0.24, 0.26, moss, 0.47);
  box(mesh, x + 0.10, 0.88, z, 0.30, 0.30, 0.32, 0x78876f, 0.7);
}

function makeRoom() {
  const mesh = [];
  box(mesh, 0, -0.18, 0, 10.55, 0.34, 6.95, 0xbba687);
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 7; j++) {
      const color = [0xd6c9b3, 0xdcd0bc, 0xe0d4c1][(i * 7 + j * 2) % 3];
      box(mesh, (i - 4.5) * 1.05, 0, (j - 3) * 0.98, 1.035, 0.033, 0.965, color);
    }
  }
  // The back wall leaves actual openings for the center window and the door.
  for (const [left, right] of [[-5.275, -1.64], [-0.10, 3.47], [4.69, 5.275]]) {
    box(mesh, (left + right) / 2, 1.21, -3.41, right - left, 2.43, 0.16, cream);
  }
  box(mesh, -0.87, 0.465, -3.41, 1.54, 0.93, 0.16, cream);
  box(mesh, -0.87, 2.295, -3.41, 1.54, 0.26, 0.16, cream);
  box(mesh, 4.08, 2.26, -3.41, 1.22, 0.33, 0.16, cream);
  box(mesh, -5.19, 0.84, -1.96, 0.16, 1.7, 2.78, 0xded8ca);
  box(mesh, -0.88, 0.11, -3.31, 8.65, 0.20, 0.1, 0xbeb2a1);
  for (const x of [-2.55, 0.85]) {
    box(mesh, x, 1.56, -3.30, 1.61, 1.22, 0.07, 0xb1a694);
    box(mesh, x, 1.56, -3.25, 1.48, 1.09, 0.03, 0xc1cecb);
    box(mesh, x, 1.49, -3.22, 1.48, 0.035, 0.04, cream);
    box(mesh, x, 1.56, -3.22, 0.044, 1.09, 0.04, cream);
    box(mesh, x, 0.95, -3.21, 1.66, 0.09, 0.22, wood);
  }
  box(mesh, -0.87, 0.95, -3.25, 1.66, 0.09, 0.22, wood);
  box(mesh, -0.87, 2.17, -3.31, 1.66, 0.08, 0.11, 0xb1a694);
  box(mesh, -1.56, 1.56, -3.31, 0.17, 1.22, 0.10, 0xb1a694);
  box(mesh, -0.14, 1.56, -3.31, 0.10, 1.22, 0.10, 0xb1a694);
  box(mesh, -1.17, windowWalkwayHeight - 0.08, -3.83, 2.04, 0.16, 0.78, 0xa99e89);
  box(mesh, 4.08, 2.06, -3.27, 1.24, 0.11, 0.18, 0xa79d89);
  for (const x of [3.49, 4.67]) box(mesh, x, 1.02, -3.27, 0.105, 2.08, 0.18, 0xa79d89);
  box(mesh, 4.08, 2.26, -3.27, 0.54, 0.14, 0.08, moss);
  box(mesh, 0.25, 0.55, -1.0, 3.0, 1.10, 0.13, 0xb4ada0);
  box(mesh, 0.25, 1.13, -1.0, 3.03, 0.05, 0.16, cream);
  for (const x of [-1.29, 1.79]) {
    box(mesh, x, 0.55, -0.42, 0.11, 1.10, 1.25, 0xc0b8aa);
    box(mesh, x, 1.13, -0.42, 0.14, 0.05, 1.29, cream);
  }
  for (const { x, z } of colleagues) {
    desk(mesh, x, z);
    screen(mesh, false, x, z);
  }
  desk(mesh, 0.25, -0.12, true);
  plant(mesh, -4.67, 0.79);
  plant(mesh, 4.76, -2.76);
  box(mesh, 0.25, 0.04, 2.45, 9.9, 0.018, 0.91, 0xc8b9a1);
  for (let i = -4; i <= 4; i++) {
    box(mesh, i * 1.08 + 0.25, 0.055, 2.88, 0.45, 0.012, 0.026, 0xe9ddc8);
  }
  return mesh;
}

function screen(mesh, slacking, x = 0.25, z = -0.12) {
  const display = (offset, y, depth, ...size) => box(mesh, x + offset, y, z + depth, ...size);
  display(0, 1.25, -0.158, 0.98, 0.48, 0.018, slacking ? 0x6c9890 : 0xe3e9dd);
  if (slacking) {
    display(-0.05, 1.25, -0.142, 0.29, 0.16, 0.012, 0xf4c979);
    display(0.14, 1.25, -0.142, 0.09, 0.10, 0.012, 0xf4c979, 0.28);
    display(-0.146, 1.27, -0.133, 0.028, 0.028, 0.012, steel);
    display(0.34, 1.15, -0.143, 0.10, 0.035, 0.012, 0xd2e2d7);
  } else {
    display(0, 1.435, -0.143, 0.95, 0.08, 0.012, 0x6a8676);
    for (let i = 0; i < 4; i++) {
      display(-0.02, 1.34 - i * 0.075, -0.144, 0.85, 0.014, 0.012, 0xb2c6b7);
      display(-0.15, 1.34 - i * 0.075, -0.135, 0.10 + i * 0.09, 0.03, 0.012, 0x829f8a);
    }
  }
}

function employee(mesh, slacking, time, { x = 0.25, z = -0.12, shirt = moss, skin = 0xd9aa8a, hair = 0x494640 } = {}) {
  const lean = slacking ? 0.035 : 0;
  box(mesh, x, 0.76, z + 1.01 + lean, 0.40, 0.53, 0.27, shirt);
  box(mesh, x, 1.18, z + 0.95 + lean, 0.30, 0.33, 0.28, skin);
  box(mesh, x, 1.32, z + 0.98 + lean, 0.32, 0.12, 0.30, hair);
  box(mesh, x, 1.22, z + 1.094 + lean, 0.32, 0.18, 0.08, hair);
  for (const direction of [-1, 1]) {
    const reach = Math.sin(time * (slacking ? 9 : 6) + direction) * 0.045;
    box(mesh, x + direction * 0.22, 0.83, z + 0.77 + reach, 0.12, 0.13, 0.43, shirt);
    box(mesh, x + direction * 0.22, 0.84, z + 0.55 + reach, 0.10, 0.095, 0.16, skin);
  }
}

function boss(mesh, [x, z], time, walking, danger, elevation) {
  const start = mesh.length;
  const stride = walking ? Math.sin(time * 13) * 0.17 : 0;
  const bounce = Math.abs(stride) * 0.25;
  box(mesh, x, 0.072, z, 0.65, 0.025, 0.46, danger ? 0xbd654d : 0xab9c85);
  for (const direction of [-1, 1]) {
    box(mesh, x + direction * (0.115 + stride), 0.27, z + direction * 0.06, 0.145, 0.45, 0.15, steel);
    box(mesh, x + direction * (0.115 + stride), 0.076, z + direction * 0.06, 0.17, 0.09, 0.23, 0x413e39);
    box(mesh, x + direction * 0.30, 0.68 + bounce, z + direction * stride * 0.6, 0.13, 0.38, 0.14, 0x655b55);
  }
  box(mesh, x, 0.73 + bounce, z, 0.48, 0.52, 0.29, 0x655b55);
  box(mesh, x, 0.79 + bounce, z + 0.154, 0.14, 0.34, 0.026, cream);
  box(mesh, x, 0.80 + bounce, z + 0.173, 0.052, 0.24, 0.023, clay);
  box(mesh, x, 1.13 + bounce, z, 0.34, 0.33, 0.31, 0xd6a889);
  box(mesh, x, 1.29 + bounce, z - 0.025, 0.36, 0.13, 0.32, 0x504742);
  for (const direction of [-1, 1]) {
    box(mesh, x + direction * 0.085, 1.15 + bounce, z + 0.16, 0.10, 0.06, 0.03, steel);
  }
  if (danger) {
    box(mesh, x, 1.76, z, 0.09, 0.24, 0.09, 0xe16a4b);
    box(mesh, x, 1.55, z, 0.09, 0.09, 0.09, 0xe16a4b);
  }
  for (let index = start + 1; index < mesh.length; index += 6) mesh[index] += elevation;
}

function officeDoor(mesh, open) {
  const angle = open ? -1.45 : 0;
  const hinge = 4.62;
  const x = distance => hinge - distance * Math.cos(angle);
  const z = distance => -3.25 + distance * Math.sin(angle);
  box(mesh, x(0.54), 1.04, z(0.54), 1.08, 2.0, 0.075, 0xb8ab94, angle);
  box(mesh, x(0.94), 0.99, z(0.94) + 0.06, 0.16, 0.05, 0.08, steel, angle);
}

function warningMarker(mesh, route, direction) {
  const [x, y, z] = route === 'window' ? [-0.87, 2.34, -3.2]
    : route === 'door' ? [4.08, 2.48, -3.2]
      : [0.25 + 4.62 * direction, 0.5, 2.44];
  box(mesh, x, y + 0.10, z, 0.11, 0.25, 0.11, 0xe16a4b);
  box(mesh, x, y - 0.10, z, 0.11, 0.10, 0.11, 0xe16a4b);
}

export function createOffice(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return null;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  const position = gl.getAttribLocation(program, 'position');
  const color = gl.getAttribLocation(program, 'color');
  const frameScale = gl.getUniformLocation(program, 'frameScale');
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(color);

  const room = new Float32Array(makeRoom());
  const staticBuffer = gl.createBuffer();
  const dynamicBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, staticBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, room, gl.STATIC_DRAW);

  function drawBuffer(buffer, length) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(color, 3, gl.FLOAT, false, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, length / 6);
  }

  return function draw({ slacking = false, time = 0, bossPosition = null, route = 'aisle', direction = 1, walking = false, danger = false } = {}) {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const unit = Math.min(width / 14, height / 8.9);
    gl.uniform2f(frameScale, 2 * unit / width, 2 * unit / height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    drawBuffer(staticBuffer, room.length);

    const actors = [];
    screen(actors, slacking);
    employee(actors, slacking, time);
    colleagues.forEach((colleague, index) => employee(actors, false, time * (0.76 + index * 0.4) + index, colleague));
    officeDoor(actors, route === 'door' && bossPosition !== null);
    if (bossPosition) boss(actors, bossPosition, time, walking, danger, route === 'window' ? windowWalkwayHeight : 0);
    else if (danger) warningMarker(actors, route, direction);
    gl.bindBuffer(gl.ARRAY_BUFFER, dynamicBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(actors), gl.DYNAMIC_DRAW);
    drawBuffer(dynamicBuffer, actors.length);
  };
}
