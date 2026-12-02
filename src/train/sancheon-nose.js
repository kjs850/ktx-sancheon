// Lead and tail cars of the original blue KTX-Sancheon. The photos are visual
// references for the body and livery. All geometry and paint maps are made here.
import * as THREE from 'three/webgpu';

const WIDTH = 1536;
const HEIGHT = 1024;
const BOTTOM = 0.78;
const ROOF = 3.96;
const SHOULDER = 4.55;
const REAR = -11.25;
const BLUE = '#3155ae';
const SILVER = '#a6abae';
const WHITE = '#e4e6e5';

// Horizontal sections giving rail height, half width and the foremost point.
const sections = [
  [BOTTOM, 0.001, 9.58],
  [0.85, 0.88, 9.97],
  [1.04, 1.22, 10.65],
  [1.32, 1.42, 11.02],
  [1.67, 1.48, 11.23],
  [1.91, 1.48, 11.25],
  [2.18, 1.48, 11.12],
  [2.50, 1.48, 10.81],
  [2.76, 1.48, 10.42],
  [3.02, 1.47, 9.91],
  [3.29, 1.43, 9.24],
  [3.54, 1.34, 8.61],
  [3.74, 1.18, 8.00],
  [3.88, 0.93, 7.32],
  [3.94, 0.59, 6.69],
  [ROOF, 0.001, 6.29],
];

function sectionAt(y) {
  const i = Math.max(1, sections.findIndex(([height]) => height >= y));
  const [ya, ...a] = sections[i - 1];
  const [yb, ...b] = sections[i];
  const previous = sections[i - 2] ?? sections[i - 1];
  const next = sections[i + 1] ?? sections[i];
  const u = (y - ya) / (yb - ya);
  return a.map((value, j) => {
    const rise = (b[j] - value) / (yb - ya);
    const before = (value - previous[j + 1]) / (ya - previous[0] || 1);
    const after = (next[j + 1] - b[j]) / (next[0] - yb || 1);
    const tangent = (other) => rise * other > 0 ? 2 * rise * other / (rise + other) : 0;
    return THREE.MathUtils.lerp(value, b[j], u * u * (3 - 2 * u))
      + (yb - ya) * u * (1 - u) * ((1 - u) * tangent(i === 1 ? rise : before)
        - u * tangent(i === sections.length - 1 ? rise : after));
  });
}

function nosePoint(u, y, offset = 0) {
  const [width, front] = sectionAt(y);
  const angle = (u - 0.5) * Math.PI;
  const across = Math.sin(angle);
  const forward = Math.cos(angle);
  return [across * (width + offset), y, SHOULDER + (front - SHOULDER) * forward ** 0.74 + forward * offset];
}

function bodyGeometry(columns, sample) {
  const positions = [], uv = [], indices = [];
  // Tight rings at the roof and floor keep the turned edges smooth.
  const heights = [...new Set(sections.flatMap(([height], i) => {
    if (!i) return [height];
    const from = sections[i - 1][0];
    return [0.25, 0.5, 0.75, 1].map((fraction) => THREE.MathUtils.lerp(from, height, fraction));
  }))];
  for (const y of heights) {
    for (let j = 0; j <= columns; j++) {
      const u = j / columns;
      positions.push(...sample(u, y));
      uv.push(u, (y - BOTTOM) / (ROOF - BOTTOM));
    }
  }
  for (let i = 0; i < heights.length - 1; i++) {
    for (let j = 0; j < columns; j++) {
      const a = i * (columns + 1) + j;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function paintMap(base, draw, colorSpace = THREE.SRGBColorSpace) {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext('2d');
  pen.fillStyle = base;
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  draw(pen);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.anisotropy = 8;
  return texture;
}

function path(pen, instructions, fill, stroke, lineWidth = 2.4) {
  pen.beginPath();
  for (const [op, ...coords] of instructions) pen[op](...coords);
  if (fill) { pen.fillStyle = fill; pen.fill(); }
  if (stroke) {
    pen.strokeStyle = stroke;
    pen.lineWidth = lineWidth;
    pen.lineJoin = 'round';
    pen.stroke();
  }
}

const move = (...coords) => ['moveTo', ...coords];
const line = (...coords) => ['lineTo', ...coords];
const curve = (...coords) => ['bezierCurveTo', ...coords];
const close = ['closePath'];

const windscreen = [
  move(430, 269), curve(437, 181, 466, 94, 500, 80),
  curve(620, 65, 916, 65, 1036, 80), curve(1070, 94, 1099, 181, 1106, 269),
  curve(982, 290, 554, 290, 430, 269), close,
];
const sideGlass = [
  move(78, 239), curve(118, 196, 191, 205, 303, 289),
  curve(282, 315, 197, 332, 115, 319), curve(98, 298, 86, 271, 78, 239), close,
];
const lampHousing = [
  move(414, 338), curve(456, 353, 507, 379, 526, 400),
  line(570, 497), curve(557, 504, 493, 511, 476, 499),
  curve(452, 474, 430, 411, 414, 338), close,
];
const couplerDoor = [
  move(553, 532), curve(640, 509, 897, 509, 983, 532),
  curve(1043, 565, 1017, 675, 981, 731), curve(947, 782, 916, 804, 883, 812),
  curve(824, 824, 713, 824, 654, 812), curve(620, 804, 589, 782, 555, 731),
  curve(518, 675, 493, 565, 553, 532), close,
];

function ellipse(pen, x, y, rx, ry, fill, rotation = 0) {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  pen.fillStyle = fill;
  pen.fill();
}

function frontPaint(pen, rear) {
  path(pen, [
    move(0, 0), line(WIDTH, 0), line(WIDTH, 185),
    curve(1460, 205, 1445, 364, 1310, 365),
    curve(1160, 366, 1134, 313, 1050, 305),
    curve(919, 295, 617, 295, 486, 305),
    curve(402, 313, 376, 366, 226, 365),
    curve(91, 364, 76, 205, 0, 185), close,
  ], BLUE);
  path(pen, [
    move(0, 708), curve(197, 704, 351, 691, 507, 609),
    curve(606, 548, 928, 548, 1029, 609),
    curve(1185, 691, 1339, 704, WIDTH, 708),
    line(WIDTH, HEIGHT), line(0, HEIGHT), close,
  ], SILVER);
  path(pen, couplerDoor, null, '#525b63', 3.8);
  path(pen, [move(768, 518), curve(774, 585, 773, 750, 768, 820)], null, '#68727a', 2.3);

  const tint = pen.createLinearGradient(0, 73, 0, 287);
  tint.addColorStop(0, '#2b3840');
  tint.addColorStop(0.47, '#334550');
  tint.addColorStop(0.8, '#19242e');
  tint.addColorStop(1, '#1c272e');
  ellipse(pen, WIDTH / 2, 39, 51, 15, '#293b58');
  ellipse(pen, WIDTH / 2, 39, 37, 10, '#7d919d');
  path(pen, windscreen, tint, '#141c25', 11);
  path(pen, [
    move(466, 171), curve(633, 141, 922, 141, 1070, 171),
    line(1075, 184), curve(922, 160, 633, 160, 461, 184), close,
  ], '#495960');

  for (const mirror of [false, true]) {
    pen.save();
    if (mirror) { pen.translate(WIDTH, 0); pen.scale(-1, 1); }
    path(pen, sideGlass, '#202c36', '#263545', 5);
    path(pen, [move(145, 231), curve(178, 236, 196, 246, 211, 257), line(222, 288),
      line(157, 286), close], '#43525b', '#1d2934', 5);
    path(pen, lampHousing, '#252c35', '#1b2229', 4);
    ellipse(pen, 480, 405, 21, 22, rear ? '#ea5859' : '#822c3d', -0.42);
    ellipse(pen, 505, 459, 27, 25, '#798287', -0.42);
    ellipse(pen, 505, 459, 20, 18, rear ? '#aab4b8' : '#e7f0f4', -0.42);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) ellipse(pen, 558 + col * 14 + row * 13, 390 + row * 21, 3.5, 4.4, '#4f575b', -0.4);
    }
    path(pen, [move(225, 415), line(316, 399), curve(336, 417, 345, 508, 335, 565),
      line(235, 584), curve(224, 555, 217, 439, 225, 415), close], null, '#7a8287', 2.2);
    pen.restore();
  }
  for (const x of [126, WIDTH - 126]) {
    pen.textAlign = 'center';
    pen.fillStyle = '#21447a';
    pen.font = 'italic bold 45px sans-serif';
    pen.fillText('KTX 산천', x, 420, 165);
    pen.font = '600 19px sans-serif';
    pen.fillText('SANCHEON', x, 445, 128);
  }

}

function sidePaint(pen, right) {
  const x = (u) => (right ? u : 1 - u) * WIDTH;
  pen.fillStyle = BLUE;
  pen.fillRect(0, 0, WIDTH, 185);
  pen.fillStyle = SILVER;
  pen.fillRect(0, 708, WIDTH, HEIGHT - 708);
  const left = Math.min(x(0.08), x(0.19));
  const wide = Math.abs(x(0.19) - x(0.08));
  pen.fillStyle = '#bbc4cb';
  pen.fillRect(left, 220, wide, 361);
  pen.strokeStyle = '#747e88';
  pen.lineWidth = 2;
  pen.strokeRect(left, 220, wide, 361);
  pen.fillStyle = '#2a3846';
  pen.fillRect(left + wide * 0.27, 258, wide * 0.46, 78);
  pen.fillStyle = '#303b48';
  for (let i = 0; i < 16; i++) pen.fillRect(x(0.70 + i * 0.008), 247, 4, 62);
  pen.strokeStyle = '#a1aab1';
  pen.strokeRect(Math.min(x(0.28), x(0.65)), 383, Math.abs(x(0.65) - x(0.28)), 205);
}

function addWipers(group) {
  const wiper = new THREE.MeshStandardMaterial({ color: 0x141c24, roughness: 0.53 });
  function arm(chain, radius) {
    const points = chain.map(([x, y]) => {
      const height = ROOF - y * (ROOF - BOTTOM) / HEIGHT;
      return new THREE.Vector3(...nosePoint(x / WIDTH, height, 0.022));
    });
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 12, radius, 5, false), wiper));
  }
  arm([[680, 257], [652, 227], [562, 162]], 0.012);
  arm([[582, 222], [565, 171], [548, 129]], 0.010);
  arm([[879, 258], [900, 224], [989, 151]], 0.012);
  arm([[957, 220], [981, 169], [1000, 125]], 0.010);
}

export function createSancheonBody(rear) {
  const group = new THREE.Group();
  const front = new THREE.Mesh(bodyGeometry(112, nosePoint), new THREE.MeshStandardMaterial({
    map: paintMap(WHITE, (pen) => frontPaint(pen, rear)),
    roughnessMap: paintMap('#6e6e6e', (pen) => path(pen, windscreen, '#313131'), THREE.NoColorSpace),
    emissiveMap: paintMap('#000000', (pen) => {
      const x = rear ? 480 : 505, y = rear ? 405 : 459;
      for (const lampX of [x, WIDTH - x]) ellipse(pen, lampX, y, rear ? 20 : 19, rear ? 21 : 17, rear ? '#ff2835' : '#b3d5eb');
    }),
    emissive: 0xffffff, emissiveIntensity: 1.9, roughness: 0.82, metalness: 0.14,
  }));
  front.castShadow = front.receiveShadow = true;
  group.add(front);
  for (const side of [-1, 1]) {
    const right = side > 0;
    const geometry = bodyGeometry(20, (u, y) => {
      const [width] = sectionAt(y);
      const z = THREE.MathUtils.lerp(SHOULDER, REAR, right ? u : 1 - u);
      const taper = THREE.MathUtils.smoothstep(z, REAR, REAR + 0.6);
      return [side * width * THREE.MathUtils.lerp(0.9, 1, taper), y, z];
    });
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      map: paintMap(WHITE, (pen) => sidePaint(pen, right)), roughness: 0.32, metalness: 0.12,
    }));
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  addWipers(group);
  return group;
}
