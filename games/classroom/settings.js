export const TASKS = [
  { name: '打爆氣球', hint: '連按空白鍵或打氣鈕。停止打氣後，氣球會慢慢洩氣。' },
  { name: '偷偷吃東西', hint: '按住空白鍵咀嚼，咀嚼完成後按 Enter 吞嚥。放手可藏起食物。' },
  { name: '紙飛機投射', hint: '按住空白鍵摺紙。摺好後用 ←／→ 瞄準，按住空白鍵蓄力，放手投出。' },
  { name: '水瓶翻轉挑戰', hint: '用 ←／→ 調角度，按住空白鍵蓄力，放手拋瓶。也可以拖曳拋瓶鈕。' },
];

export const DIFFICULTIES = {
  easy: { label: '簡單', safe: [10, 16], watch: [1.3, 2.5], warning: 1.5, fake: 0,
    opponent: .80, response: .75, error: .19, pump: 4.2, leak: .95, chew: 1.05,
    fold: 2.4, distance: 6, planeWidth: 1.15, planeDepth: 1.25, bottleAngle: .95, deskWidth: .68 },
  normal: { label: '普通', safe: [7, 13], watch: [1.7, 3.1], warning: 1, fake: .16,
    opponent: 1, response: .48, error: .13, pump: 4, leak: 1.15, chew: 1.35,
    fold: 3, distance: 6.4, planeWidth: .9, planeDepth: .95, bottleAngle: .73, deskWidth: .55 },
  hard: { label: '困難', safe: [5, 11], watch: [2, 3.8], warning: .65, fake: .27,
    opponent: 1.16, response: .27, error: .08, pump: 3.8, leak: 1.40, chew: 1.65,
    fold: 3.5, distance: 6.8, planeWidth: .69, planeDepth: .72, bottleAngle: .53, deskWidth: .45 },
};

export const BALLOON = {
  pumpWindow: .09,
  idleAfter: .5,
  pressureLeak: 2.2,
  idleMultiplier: 3.1,
};

export const AI_PACING = {
  individual: [.22, .35],
  supportMultiplier: .55,
  supportDelay: [2.2, 3.8],
  pumpPaceFloor: .68,
  throwPaceFloor: .40,
  betweenThrows: [4.4, 7.0],
};

export const WORKLOADS = {
  10: [505, 30, 7, 13],
  15: [600, 35, 8, 16],
  20: [695, 41, 9, 19],
};
