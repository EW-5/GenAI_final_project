import { props, table } from './rules.js';

const art = {
  cup: `
    <path d="M18-52h12c16 0 14 24-4 27h-9" fill="none" stroke="#648479" stroke-width="8"/>
    <path d="M-23-59h46l-4 47Q17 0 0 0t-19-12Z" fill="#87a99a"/>
    <path d="M9-58h14l-4 46Q17-2 7-1Z" fill="#648479"/>
    <ellipse cy="-59" rx="23" ry="8" fill="#d4e2ce"/>
    <ellipse cy="-58" rx="17" ry="4" fill="#678478"/>
    <path d="M-13-44l2 25" stroke="#c4d8c7" stroke-width="4" stroke-linecap="round"/>`,
  box: `
    <path d="M-27-39-9-50l37 4v35L11 0l-38-7Z" fill="#bb896e"/>
    <path d="M11-33 28-46v35L11 0Z" fill="#9e6e5b"/>
    <path d="M-27-39-9-50l37 4-17 13Z" fill="#ecd0a9"/>
    <path d="m-13-47 36 6-5 4-36-6Z" fill="#f6e3c6"/>
    <path d="m-17-24 16 3v10l-16-3Z" fill="#f0d6b0"/>`,
  ball: `
    <circle cy="-23" r="23" fill="#d2ab68"/>
    <path d="M-22-26Q0-33 21-15a23 23 0 0 1-6 8Q-2-22-22-18Z" fill="#f6e3b3"/>
    <path d="M18-37A23 23 0 0 1-13-4q28-7 31-33Z" fill="#906a42" opacity=".25"/>
    <ellipse cx="-8" cy="-35" rx="7" ry="3" fill="#fff0ca" opacity=".7" transform="rotate(-20 -8 -35)"/>`,
  tin: `
    <path d="M-23-42h46v32q0 10-23 10t-23-10Z" fill="#a7a3ad"/>
    <ellipse cy="-42" rx="23" ry="7" fill="#dbd4d7"/>
    <path d="M-23-38q23 10 46 0v5q-23 10-46 0Z" fill="#7e7583"/>
    <path d="M-8-25h16v14H-8Z" fill="#eee5d8"/>
    <path d="M-4-18h8" stroke="#89808b" stroke-width="2"/>`,
  vase: `
    <path d="M0-62q-8-17-2-38m5 34q11-20 22-22m-27 14q-13-12-20-11" fill="none" stroke="#687d63" stroke-width="3"/>
    <path d="M-2-91q-14-7-8-16 11 3 8 16M14-82q3-14 16-12-1 12-16 12M-10-77q-17 0-18-12 14-1 18 12" fill="#8e9b72"/>
    <path d="M-12-64h24q-5 16 6 29Q35-7 15 0h-30q-20-7-3-35 11-13 6-29Z" fill="#be817c"/>
    <path d="M8-61q-3 16 9 28Q32-7 15 0H7q14-19 0-35-6-11-4-26Z" fill="#a56460"/>
    <ellipse cy="-64" rx="13" ry="4.5" fill="#f3c1b3"/>
    <path d="M-24-22q24 9 48 0m-48 8q24 9 48 0" fill="none" stroke="#f3c1b3" stroke-width="2.5"/>`,
};

const badge = {
  target: '<circle r="12" fill="#496453"/><path d="M-5 0h10M0-5v10" stroke="#fffaf0" stroke-width="2.5" stroke-linecap="round"/>',
  spare: '<circle r="12" fill="#635b69"/><path d="M-5 0h10" stroke="#fffaf0" stroke-width="2.5" stroke-linecap="round"/>',
  danger: '<path d="M0-13q2 0 4 3L13 7q2 4-3 4h-20q-5 0-3-4l9-17q2-3 4-3Z" fill="#a83e27"/><path d="M0-5v6m0 4v.5" stroke="#fffaf0" stroke-width="2.5" stroke-linecap="round"/>',
};

const catArt = `
  <path data-tail fill="none" stroke="#9b6d54" stroke-width="16" stroke-linecap="round"/>
  <ellipse cx="-12" cy="-30" rx="40" ry="27" fill="#d6a57a"/>
  <path d="M-48-41q23-26 62-7l-8 9q-34-12-50 7Z" fill="#e7ba8b"/>
  <path d="m-26-53 7 22m9-23 6 20" fill="none" stroke="#ad795d" stroke-width="5" stroke-linecap="round"/>
  <path data-feet fill="none" stroke="#c28e6b" stroke-width="15" stroke-linecap="round"/>
  <path d="M6-60 9-94 33-77l20-13 7 33q3 24-27 25Q4-33 6-60Z" fill="#dfaf84"/>
  <path d="m12-85 13 11-12 6Zm37 3 5 16-13-9Z" fill="#bc7c73"/>
  <path d="M18-55q7 0 14 6 12-7 24-5l-1 8q-10 15-24 14-14-2-17-10Z" fill="#f7dfbf"/>
  <path d="M29-71l5 8m3-9 3 7" stroke="#ad795d" stroke-width="3" stroke-linecap="round"/>
  <path d="M26-55v3m21-5v3" stroke="#433a31" stroke-width="4.5" stroke-linecap="round"/>
  <path d="m40-47 5-1-2 4Z" fill="#a46158"/>
  <path d="M24-44 8-48m17 8-16 1m45-7 10-6m-9 10 12-1" fill="none" stroke="#875f4d" stroke-width="1.5" stroke-linecap="round"/>`;

export function createScene(svg) {
  const floor = 389;
  const base = 234;
  svg.setAttribute('viewBox', '0 0 1000 410');
  svg.innerHTML = `
    <path d="M0 320h1000v90H0z" fill="#aa987c" opacity=".12"/>
    <path d="M0 320h1000m-1000 42h1000" stroke="#8e7d62" stroke-opacity=".14"/>
    <rect x="139" y="45" width="128" height="99" rx="9" fill="#c8bc9d"/>
    <rect x="145" y="51" width="116" height="87" rx="5" fill="#e9e4c9"/>
    <circle cx="220" cy="78" r="12" fill="#d1ad75"/>
    <path d="m151 129 39-42 33 28 13-11 19 25Z" fill="#a3a98b"/>
    <path d="M181 52v85m-35-45h114" stroke="#f4ead3" stroke-width="3" opacity=".68"/>
    <path d="M746 57h110v7H746z" fill="#aa896d"/>
    <path d="M761 56V32h10v24m3 0V25h10v31m4 0V35h12v21m31 0 12-28 9 4-11 24" fill="#adb399"/>
    <g data-owner visibility="hidden">
      <path d="M850 146V27h101v119" fill="#b58971" stroke="#846352" stroke-width="6"/>
      <path d="M860 146V36h82v110" fill="#f1d5a7"/>
      <path d="M867 145v-21q0-24 32-24t33 24v21" fill="#776375"/>
      <path d="M874 76q0-26 26-26t27 26l-3 13h-48Z" fill="#5a4641"/>
      <path d="M880 76q11-3 24-12l17 11v10q0 19-20 21-21-2-21-21Z" fill="#dfac89"/>
      <path d="m887 80 8 3m18-3-8 3m-8 11q4-5 8 0" fill="none" stroke="#5a4641" stroke-width="3" stroke-linecap="round"/>
      <path d="M966 52v18m0 7v2" stroke="#a83e27" stroke-width="6" stroke-linecap="round"/>
    </g>
    <ellipse cx="500" cy="382" rx="399" ry="22" fill="#695b47" opacity=".17"/>
    <path d="M133 264h52l-12 117h-20Z" fill="#a97f5f"/>
    <path d="M808 264h55l-16 117h-22Z" fill="#a97f5f"/>
    <path d="M174 265h11l-12 116h-9Zm678 0h11l-16 116h-9Z" fill="#86674e"/>
    <path d="M85 255h830v23H85z" fill="#ab795b"/>
    <path d="M85 255h830v8H85z" fill="#cf9e75"/>
    <path d="M85 255 122 151h756l37 104Z" fill="#e4bd93"/>
    <path d="M103 232h794M109 215h782m-771-30h760" fill="none" stroke="#b48a68" stroke-opacity=".33"/>
    <path d="M93 248h814" stroke="#f6d7b0" stroke-width="3"/>
    <path d="M107 242l23-73m763 73-23-73" fill="none" stroke="#835e45" stroke-width="2" stroke-dasharray="5 6" opacity=".72"/>
    <path d="m56 225-10 9 10 9m-16-18-10 9 10 9m904-18 10 9-10 9m16-18 10 9-10 9" fill="none" stroke="#7b694d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <g data-coasters></g>
    <ellipse data-shadow cy="176" rx="50" ry="12" fill="#785e45" opacity=".19"/>
    <g data-cat>${catArt}</g>
    <path data-paw fill="none" stroke="#e7b98d" stroke-width="16" stroke-linecap="round" visibility="hidden"/>
    <g data-items></g>`;

  const group = svg.querySelector('[data-items]');
  const coasters = svg.querySelector('[data-coasters]');
  const owner = svg.querySelector('[data-owner]');
  const cat = svg.querySelector('[data-cat]');
  const tail = svg.querySelector('[data-tail]');
  const feet = svg.querySelector('[data-feet]');
  const paw = svg.querySelector('[data-paw]');
  const shadow = svg.querySelector('[data-shadow]');
  let level;
  let nodes = [];
  let parkedNodes = new Map();

  return (data, reduced = false, preview = false) => {
    if (level !== data.level) {
      level = data.level;
      const vases = data.items.filter(item => item.coaster !== undefined);
      coasters.innerHTML = vases.map(item => `
        <g transform="translate(${item.coaster} 192)">
          <ellipse rx="29" ry="10" fill="#73917b" stroke="#f7edd2" stroke-width="3"/>
          <ellipse rx="21" ry="5" fill="none" stroke="#e2e9cb" stroke-width="2" stroke-dasharray="3 4"/>
          <g data-parked>${art.vase}</g>
        </g>`).join('');
      parkedNodes = new Map([...coasters.querySelectorAll('[data-parked]')].map((node, index) => [vases[index].id, node]));
      group.innerHTML = data.items.map(item => `
        <g>
          <ellipse data-base rx="29" ry="7" fill="#76583e" opacity=".19"/>
          <g data-prop>${art[item.kind]}</g>
          <g data-mark>
            <circle data-ring r="16" fill="none" stroke="#fff9e9" stroke-width="3"/>
            ${badge[props[item.kind].role]}
          </g>
        </g>`).join('');
      nodes = [...group.children].map(node => ['base', 'prop', 'mark', 'ring'].map(part => node.querySelector(`[data-${part}]`)));
    }
    owner.setAttribute('visibility', data.reason === 'time' ? 'visible' : 'hidden');
    const { x, facing, moving, stride, pushing } = data.cat;
    const gait = moving && !reduced ? Math.sin(stride * 29) : 0;
    cat.setAttribute('transform', `translate(${x} ${177 - Math.abs(gait) * 3}) scale(${facing} 1)`);
    shadow.setAttribute('cx', x);
    tail.setAttribute('d', `M-42-29Q-72-19-76-47t-20 ${-22 + gait * 12}`);
    feet.setAttribute('d', `M-32-14l${gait * 13} 12 M11-13l${-gait * 13} 10`);
    const stretch = data.cat.paw ? Math.sin(data.cat.paw * Math.PI) : 0;
    paw.setAttribute('visibility', stretch ? 'visible' : 'hidden');
    paw.setAttribute('d', `M${x + pushing * 28} 161q${pushing * (17 + 26 * stretch)} 10 ${pushing * (18 + 85 * stretch)} ${7 + 39 * stretch}`);

    for (const item of data.items) {
      const [baseShadow, prop, mark, ring] = nodes[item.id];
      const drop = item.fall ?? 0;
      const edge = item.side < 0 ? table.left : table.right;
      const airborne = item.fall !== null;
      const land = Math.min(1, drop / .8);
      const bounce = drop > .8 && !reduced ? Math.sin((drop - .8) * 5 * Math.PI) * 10 : 0;
      const y = base + (floor - base) * land ** 2 - bounce;
      const px = airborne ? edge + item.side * (item.kind === 'vase' ? 50 : 62) * land : item.x;
      const roll = item.kind === 'ball' && !reduced ? item.x * 2.4 : 0;
      const spin = reduced ? 0 : item.side * land * 158;
      const visible = drop < 1 && !item.parked;
      parkedNodes.get(item.id)?.setAttribute('visibility', item.parked ? 'visible' : 'hidden');
      baseShadow.setAttribute('transform', `translate(${px} ${airborne ? floor : base})`);
      baseShadow.setAttribute('visibility', visible ? 'visible' : 'hidden');
      const tilt = item.kind === 'ball' ? `rotate(${roll + spin} 0 -23)` : `rotate(${spin} 0 -18)`;
      prop.setAttribute('transform', `translate(${px} ${y}) ${tilt}`);
      prop.setAttribute('opacity', visible ? Math.min(1, (1 - drop) * 6) : 0);
      mark.setAttribute('transform', `translate(${item.x} 252)`);
      mark.setAttribute('visibility', airborne || item.parked || preview ? 'hidden' : 'visible');
      ring.setAttribute('visibility', item.id === data.aimed ? 'visible' : 'hidden');
    }
  };
}
