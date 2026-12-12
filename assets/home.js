import { createClassroom } from '../games/classroom/scene.js';
import { createRun } from '../games/classroom/rules.js';
import { createOffice } from '../games/boss/office.js';
import { createScene } from '../games/cat/scene.js';
import { createSound } from './sound.js';

createSound(document.querySelector('[data-sound]'));
const canvas = document.querySelector('#office-preview');
const draw = createOffice(canvas);
if (draw) {
  const preview = { bossPosition: [2.65, 2.44], danger: true };
  draw(preview);
  new ResizeObserver(() => draw(preview)).observe(canvas);
}

const previewItems = [
  { kind: 'vase', x: 207 },
  { kind: 'cup', x: 528 },
  { kind: 'box', x: 675 },
  { kind: 'ball', x: 806 },
];
const drawCat = createScene(document.querySelector('#cat-preview'));
drawCat({
  level: 1,
  cat: { x: 419, facing: 1, pushing: 1, paw: .5 },
  items: previewItems.map((item, id) => ({ ...item, id, fall: null })),
}, true, true);

const classroomCanvas = document.querySelector('#classroom-preview');
const classroom = createClassroom(classroomCanvas);
if (classroom) {
  const lesson = createRun({}, () => .5);
  for (let step = 0; step < 28; step++) {
    lesson.press();
    lesson.advance(.2);
  }
  const drawClassroom = () => classroom.draw(lesson.snapshot());
  new ResizeObserver(drawClassroom).observe(classroomCanvas);
  drawClassroom();
}
