import { actionState, clamp, flightPose } from './tasks.js';

const wood = 0xdcb58c;
const steel = 0x65746d;
const cream = 0xffebce;
const teamColor = [0x6399b9, 0xbd705e];
const skin = [0xedbe92, 0xdbae86, 0xc9936f, 0x9b674f];
const hair = [0x383d42, 0x5b4034, 0x47322e, 0x664d37];
const deskPositions = [-4.6, -2.2, 2.2, 4.6];

function seat(student) {
  return [deskPositions[student.side * 2 + student.home % 2], 1 + Math.floor(student.home / 2) * 2.55];
}

function room(mesh) {
  box(mesh, 0, -.18, .25, 12.5, .36, 11.8, 0xd7b392);
  for (let x = -5.7; x <= 5.8; x += .75) {
    box(mesh, x, .006, .25, .018, .012, 11.7, 0xb28f70);
  }
  box(mesh, 0, 1.9, -5.65, 12.5, 3.8, .25, 0xe4ddc3);
  box(mesh, -6.2, 1.12, -1.85, .23, 2.24, 7.3, 0xc6cdb4);
  box(mesh, 0, 2.47, -5.46, 6.6, 2.08, .18, 0x89654a);
  box(mesh, 0, 2.48, -5.33, 6.32, 1.85, .14, 0x456257);
  box(mesh, 0, 1.45, -5.24, 6.6, .12, .3, wood);
  for (const [x, y, w] of [[-1.6, 2.9, 1.6], [-1.35, 2.55, 2.1], [-1.64, 2.2, 1.48], [1.2, 2.9, .85], [1.45, 2.55, 1.34]]) {
    box(mesh, x, y, -5.22, w, .046, .027, 0xbacdb5);
  }
  for (const x of [-4.78, 4.78]) {
    box(mesh, x, 2.55, -5.45, 1.55, 1.64, .18, 0x9e8066);
    box(mesh, x, 2.55, -5.33, 1.38, 1.45, .12, 0xacc9c6);
    box(mesh, x - .30, 2.19, -5.255, .70, .47, .024, 0x99b59e);
    box(mesh, x + .34, 2.11, -5.255, .63, .34, .024, 0x86a697);
    box(mesh, x, 1.77, -5.25, 1.65, .09, .35, cream);
    box(mesh, x, 2.55, -5.21, .075, 1.45, .05, cream);
    box(mesh, x, 2.55, -5.21, 1.38, .07, .05, cream);
  }
  // Clock, classroom notices and shelves along the distant wall.
  box(mesh, 0, 3.56, -5.42, .5, .5, .15, 0x775d47);
  box(mesh, 0, 3.56, -5.32, .39, .39, .07, cream);
  box(mesh, 0, 3.63, -5.26, .035, .14, .022, steel);
  box(mesh, .07, 3.55, -5.26, .13, .034, .022, steel);
  for (const [x, color] of [[-5.30, 0xb77f69], [-4.85, 0xeac885], [4.70, 0x718f7f], [5.12, 0x8aabbe]]) {
    box(mesh, x, 1.33, -5.45, .35, .46, .08, color);
    for (let line = 0; line < 3; line++) {
      box(mesh, x, 1.44 - line * .08, -5.39, .24 - line * .035, .018, .015, cream);
    }
  }
  box(mesh, -.3, .09, .50, .055, .035, 7.3, 0xeecc8e);
  box(mesh, 0, .11, -4.25, 7.1, .22, 1.9, 0xb69170);
  box(mesh, 2, .62, -4.16, 1.86, 1.02, .62, wood);
  box(mesh, 2, 1.18, -4.16, 2, .13, .78, cream);
  box(mesh, 2, 1.27, -4.16, .58, .06, .42, 0x877563);
  box(mesh, 2.06, 1.31, -4.16, .42, .018, .32, cream, -.14);
  box(mesh, 2.53, 1.33, -4.20, .20, .23, .20, 0x75989c);
  box(mesh, -5.28, .18, -4.85, .54, .35, .52, 0xaf795d);
  for (const [dx, dy, dz] of [[-.14,.54,-.06],[.13,.69,.06],[.03,.91,0],[-.17,.74,.08],[.17,.50,-.13]]) {
    box(mesh, -5.28 + dx, dy, -4.85 + dz, .27, .30, .20, 0x6d8c64, dx * 3);
  }
  for (const side of [0, 1]) for (const home of [0, 1, 2, 3]) {
    const [x, z] = seat({ side, home });
    box(mesh, x, .86, z - .37, 1.28, .14, .91, wood);
    box(mesh, x, .83, z + .105, 1.22, .11, .055, teamColor[side]);
    for (const dx of [-.5, .5]) {
      box(mesh, x + dx, .41, z - .37, .075, .82, .66, steel);
      box(mesh, x + dx * .64, .25, z + .65, .065, .50, .38, steel);
    }
    box(mesh, x, .49, z + .65, .72, .12, .62, wood);
    box(mesh, x, .76, z + .97, .70, .39, .12, wood);
    box(mesh, x - .38, .947, z - .57, .28, .035, .33, cream, .07);
    box(mesh, x - .38, .969, z - .57, .032, .014, .30, 0xc4b197, .07);
    box(mesh, x - .19, .961, z - .50, .036, .028, .27, 0xa87546, -.18);
    box(mesh, x, .60, z - .57, .98, .08, .48, 0xa9896e);
  }
}

function person(mesh, { x, y, z, angle, color, head, hand, caught, teacher }) {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const part = (dx, dy, dz, w, h, d, shade) =>
    box(mesh, x + dx * cos + dz * sin, y + dy, z + dz * cos - dx * sin, w, h, d, shade, angle);
  part(0, -.27, 0, .58, .60, .36, color);
  part(0, .17, 0, .43, .42, .38, skin[head]);
  part(0, .34, -.042, .46, .18, .43, hair[head]);
  part(0, .16, -.18, .43, .32, .07, hair[head]);
  for (const dx of [-.29, .29]) {
    part(dx, -.23 + hand * .3, .1 + hand * .17, .16, .33, .16, color);
    part(dx, -.36 + hand * .53, .24 + hand * .25, .13, .15, .21, skin[head]);
  }
  for (const dx of [-.10, .10]) part(dx, .195, .199, .042, .045, .02, 0x40322b);
  part(0, .088, .196, caught ? .10 : .075, caught ? .071 : .027, .02, 0x7f4c40);
  if (teacher) {
    for (const dx of [-.16, .16]) part(dx, -.88, 0, .21, .65, .25, 0x4b524e);
    for (const dx of [-.16, .16]) part(dx, -1.18, .08, .24, .16, .42, 0x41413f);
    if (hand > .5) part(.3, -.34 + hand * .53, .39 + hand * .25, .052, .052, .15, cream);
  }
}

function balloon(mesh, x, y, z, radius, color) {
  const shades = [.78, .91, 1, .87, .75, .68, .74, .89];
  const ring = shades.map((_, i) => [x + radius * Math.cos(i * Math.PI / 4), y, z + radius * Math.sin(i * Math.PI / 4)]);
  const rgb = [16, 8, 0].map(shift => ((color >> shift) & 255) / 255);
  for (const [i, point] of ring.entries()) {
    const next = ring[(i + 1) % ring.length];
    for (const [height, light] of [[1.22, 1.08], [-.94, .88]]) {
      const shade = rgb.map(value => value * shades[i] * light);
      mesh.push(x, y + radius * height, z, ...shade, ...point, ...shade, ...next, ...shade);
    }
  }
}

function plane(mesh, x, y, z, angle, size) {
  const point = (a, b, c) => [
    x + size * (a * Math.cos(angle) + c * Math.sin(angle)), y + size * b,
    z + size * (a * Math.sin(angle) - c * Math.cos(angle)),
  ];
  for (const sign of [-1, 1]) {
    const shade = sign < 0 ? [.98, .95, .84] : [.78, .86, .88];
    for (const vertex of [point(0, .03, .57), point(sign * .59, 0, -.31), point(0, .15, -.19)]) {
      mesh.push(...vertex, ...shade);
    }
  }
}

function bottle(mesh, x, y, z, angle) {
  for (const [offset, w, h, color] of [[0, .22, .30, 0x8bbfc1], [-.08, .225, .13, 0x619caa],
    [.18, .145, .12, 0xafd4cf], [.25, .155, .065, 0x537b9b]]) {
    const centerX = x + offset * Math.sin(angle);
    const centerY = y + offset * Math.cos(angle);
    const rgb = [16, 8, 0].map(shift => ((color >> shift) & 255) / 255);
    const points = corners.map(([a, b, c]) => [
      centerX + a * w * Math.cos(angle) / 2 + b * h * Math.sin(angle) / 2,
      centerY - a * w * Math.sin(angle) / 2 + b * h * Math.cos(angle) / 2,
      z + c * w / 2,
    ]);
    faces.forEach((face, index) => {
      const shade = rgb.map(value => value * faceLight[index]);
      for (const corner of [0, 1, 2, 0, 2, 3]) mesh.push(...points[face[corner]], ...shade);
    });
  }
}

function actors(mesh, match) {
  const { teacher, elapsed, settings } = match;
  const phase = clamp(teacher.age / teacher.duration);
  const ease = phase * phase * (3 - 2 * phase);
  const turn = { teaching: 0, turning: ease * (teacher.fake ? .48 : 1),
    watching: 1, returning: (1 - ease) * (teacher.fake ? .48 : 1) }[teacher.phase];
  const scan = teacher.phase === 'watching' ? Math.sin(teacher.age * 3) * .18 : 0;
  person(mesh, { x: -.5, y: 1.49, z: -4.67, angle: Math.PI * (1 - turn) + scan, color: 0x83647d,
    head: 1, teacher: true, hand: teacher.phase === 'teaching' ? .84 + Math.sin(elapsed * 9) * .13 : 0 });

  for (const student of match.students) {
    const [x, z] = seat(student);
    const { action } = student;
    const team = match.teams[student.side];
    const active = actionState(action) === 'active';
    const caught = elapsed - student.caughtAt < 1.5;
    const gesture = student.task === 1 ? .81 + Math.sin(elapsed * 20) * .16 : .42 + Math.sin(elapsed * 22) * .27;
    if (student.player) {
      box(mesh, x, .035, z + .22, 1.6, .066, 1.93, 0x668fa8);
      balloon(mesh, x, 2.1 + Math.sin(elapsed * 4) * .065, z + .48, .18, 0xffcc61);
    }
    person(mesh, { x, y: 1.14, z: z + .57, angle: Math.PI, color: teamColor[student.side],
      head: (student.home + student.side) % 4, hand: active ? gesture : 0, caught });
    if (caught) {
      box(mesh, x, 1.95, z + .55, .082, .23, .082, 0xb9402a);
      box(mesh, x, 1.78, z + .55, .082, .075, .082, 0xb9402a);
    }

    const task = team.tasks[student.task];
    const taskIndex = student.task ?? student.home;
    const homeTask = team.tasks[student.home];
    if (student.home === 0 && elapsed - homeTask.doneAt < .55) {
      const delta = elapsed - homeTask.doneAt;
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        box(mesh, x + Math.cos(angle) * delta * 2, 1.72 - delta ** 2, z + Math.sin(angle) * delta * 2,
          .12 * (1 - delta), .1, .09, teamColor[student.side], angle);
      }
    }
    if (student.task === null) continue;
    const px = x + .18;
    const pz = z - .33;
    const show = teacher.phase === 'teaching' || active || action.flight;
    if (taskIndex === 0) {
      box(mesh, px - .25, 1.07 + (active ? action.active * .6 : 0), pz, .14, .24, .14, 0x546c64);
      box(mesh, px - .25, 1.21 + (active ? action.active * .6 : 0), pz, .28, .075, .14, cream);
      if (show && student.home === 0) {
        const r = .13 + .59 * task.progress;
        balloon(mesh, px + .18, .99 + r, pz, r, teamColor[student.side]);
        if (task.leaking && task.progress > .04) {
          for (let i = 0; i < 3; i++) {
            const drift = (elapsed * 1.8 + i * .28) % 1;
            const puff = .045 * (1 - drift);
            balloon(mesh, px + .18 + drift * .56, 1.03 + drift * .32, pz - i * .09, puff, 0xd2e5db);
          }
        }
      }
    } else if (taskIndex === 1 && show) {
      const bite = active && action.chew > 0;
      const y = bite ? 1.22 : .97;
      const foodZ = bite ? z + .24 : pz;
      for (let i = 0; i < Math.min(3, Math.ceil((1 - task.progress) * 3)); i++) {
        box(mesh, px + .11 * i, y, foodZ, .15, .08, .22, 0xca8449, .20);
        box(mesh, px + .11 * i, y + .032, foodZ, .16, .022, .223, 0x759858, .20);
        box(mesh, px + .11 * i, y + .055, foodZ, .16, .035, .21, 0xe7b278, .20);
      }
    } else if (taskIndex === 2) {
      const targetZ = -3.47;
      if (student.player) {
        box(mesh, px, .24, targetZ, settings.planeWidth * 2, .026, .76, 0xeee0a0);
        box(mesh, px, .26, targetZ, .26, .015, .26, 0x69856d);
        if (action.fold === 1 && !action.flight && show) {
          for (let i = 1; i <= 5; i++) {
            box(mesh, px + Math.tan(action.aim) * i * .46, .065, pz - i * (pz - targetZ) / 6,
              .07, .02, .15, 0xfdf3cf);
          }
        }
      }
      if (action.flight) {
        const pose = flightPose(action.flight);
        const fraction = pose.z / settings.distance;
        plane(mesh, px + pose.x, .98 * (1 - Math.min(1, fraction)) + .27 * Math.min(1, fraction) + pose.y,
          pz + (targetZ - pz) * fraction, pose.angle, .89);
      } else if (show && action.fold >= 1) plane(mesh, px, 1.03, pz, action.aim, .6);
      else if (show) box(mesh, px, .96 + (active ? Math.sin(elapsed * 15) * .025 : 0),
        pz, .34 - action.fold * .1, .032, .29, cream, action.fold);
    } else if (taskIndex === 3 && show) {
      const pose = action.flight ? flightPose(action.flight) : { x: 0, y: 0, z: 0, angle: action.aim * action.charge };
      bottle(mesh, px + pose.x, 1.08 + pose.y, pz + pose.z, pose.angle);
    }
  }
}

export function createClassroom(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
  if (!gl) return null;
  const shaders = [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]].map(([type, source]) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  });
  const program = gl.createProgram();
  for (const shader of shaders) {
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const staticBuffer = gl.createBuffer();
  const movingBuffer = gl.createBuffer();
  const mesh = [];
  room(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, staticBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const position = gl.getAttribLocation(program, 'position');
  const color = gl.getAttribLocation(program, 'color');
  const scale = gl.getUniformLocation(program, 'frameScale');
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(color);

  function render(buffer, length) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(color, 3, gl.FLOAT, false, 24, 12);
    gl.drawArrays(gl.TRIANGLES, 0, length / 6);
  }

  return {
    draw(match) {
      const ratio = Math.min(devicePixelRatio || 1, 1.75);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (!width || !height || gl.isContextLost()) return;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      const unit = Math.min(width / 15.5, height / 9.8);
      gl.uniform2f(scale, 2 * unit / width, 2 * unit / height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      render(staticBuffer, mesh.length);
      const moving = [];
      actors(moving, match);
      gl.bindBuffer(gl.ARRAY_BUFFER, movingBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(moving), gl.DYNAMIC_DRAW);
      render(movingBuffer, moving.length);
    },
    dispose() {
      gl.deleteBuffer(staticBuffer);
      gl.deleteBuffer(movingBuffer);
      gl.deleteProgram(program);
    },
  };
}

const vertexSource = `
  attribute vec3 position;
  attribute vec3 color;
  uniform vec2 frameScale;
  varying vec3 shade;
  void main() {
    vec3 p = position - vec3(0.0, 0.85, -0.65);
    float x = dot(p, vec3(0.970, 0.0, -0.243));
    float y = dot(p, vec3(-0.138, 0.825, -0.549));
    float z = dot(p, vec3(0.201, 0.566, 0.800));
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


