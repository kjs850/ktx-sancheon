// Rural houses, utility sheds and low plastic greenhouses for the Honam scenery.
import { KIND } from './materials.js';
import { builtWriter, paint, wallFrame, window_, door, gableRoof } from './buildkit.js';

function house(w, { width, depth, wall, roof, storeys = 1, flat = false }) {
  const x = width / 2, z = depth / 2;
  const eaves = storeys === 2 ? 5.4 : 2.85;
  paint(w, KIND.COPING, 0x99978b);
  w.box(-x - 0.15, -0.7, -z - 0.16, x + 0.15, 0.24, z + 0.16, { top: true });
  paint(w, KIND.PLASTER, wall);
  w.box(-x, 0.23, -z, x, eaves, z, { top: true });
  if (flat) {
    paint(w, KIND.PAINT, roof);
    w.box(-x - 0.24, eaves, -z - 0.24, x + 0.24, eaves + 0.28, z + 0.24, { top: true });
    paint(w, KIND.IRON, 0x476f69);
    w.box(-x + 0.12, eaves + 0.22, -z + 0.12, x - 0.12, eaves + 0.29, z - 0.12, { top: true });
  } else {
    gableRoof(w, {
      cx: 0, cz: 0, sx: width, sz: depth, eaves, pitch: 0.31, kind: KIND.IRON, colour: roof,
      gable: { kind: KIND.PLASTER, colour: wall }, over: 0.42, verge: 0.3, ridge: roof, barge: roof,
    });
  }

  const front = wallFrame(0, 0, z, 0);
  const rear = wallFrame(0, 0, -z, Math.PI);
  const side = wallFrame(x, 0, 0, Math.PI / 2);
  door(w, front, 0.24, 0.24, 0.9, 2.02, { id: 1, surround: false, colour: 0xaab6b4 });
  for (let level = 0; level < storeys; level++) {
    for (const sign of [-1, 1]) {
      window_(w, front, sign * x * 0.63, 0.90 + 2.58 * level, 1.65, 1.08,
        { id: 2 + level * 2 + (sign > 0 ? 1 : 0), surround: false, frame: 0xd6d9d4 });
    }
  }
  window_(w, rear, 0.8, 1.1, 1.6, 0.85, { id: 9, surround: false, frame: 0xe3e0d5 });
  window_(w, side, 0, 1.1, 1.3, 0.85, { id: 10, surround: false, frame: 0xd6d9d4 });
  paint(w, KIND.IRON, 0x869191);
  w.box(-0.65, 2.43, z, 1.18, 2.55, z + 0.83, { top: true, bottom: true });
  paint(w, KIND.PAINT, 0xe2ded0);
  w.box(x - 1.1, 0.59, z + 0.03, x - 0.39, 1.12, z + 0.34);
  paint(w, KIND.IRON, 0x7b8380);
  for (let i = 0; i < 5; i++) w.box(x - 1.01, 0.68 + i * 0.067, z + 0.34, x - 0.48, 0.698 + i * 0.067, z + 0.36);
}

function shed(w) {
  paint(w, KIND.PAINT, 0xb6c0bd);
  w.box(-4.6, -0.4, -3.2, 4.6, 2.85, 3.2, { top: true });
  gableRoof(w, {
    cx: 0, cz: 0, sx: 9.2, sz: 6.4, eaves: 2.84, pitch: 0.24,
    kind: KIND.IRON, colour: 0x426f8e, gable: { kind: KIND.PAINT, colour: 0xb6c0bd }, gutter: false,
  });
  paint(w, KIND.IRON, 0x647e83);
  w.box(-1.92, 0.0, 3.18, 1.92, 2.48, 3.25);
  for (let x = -1.8; x < 1.93; x += 0.22) w.box(x, 0.14, 3.24, x + 0.025, 2.36, 3.27);
}

function greenhouse(w) {
  const radius = 3.15, half = 13.8, hoops = 12;
  const section = Array.from({ length: hoops + 1 }, (_, i) => {
    const angle = Math.PI * i / hoops;
    return [-radius * Math.cos(angle), 0.38 + 2.72 * Math.sin(angle)];
  });
  // Diffused light read through the vinyl. Ribs are separate narrow bands on the shell.
  for (let i = 0; i < hoops; i++) {
    const [x0, y0] = section[i], [x1, y1] = section[i + 1];
    const angle = (i + 0.5) * Math.PI / hoops;
    const n = [-Math.cos(angle), Math.sin(angle), 0];
    paint(w, KIND.IRON, i % 3 === 0 ? 0xc5d2cb : 0xd6e1db);
    w.quad([x0, y0, -half], [x1, y1, -half], [x1, y1, half], [x0, y0, half], n);
    paint(w, KIND.PAINT, 0x94a7a3);
    for (let z = -half; z <= half; z += 2.3) {
      w.quad([x0 + n[0] * 0.02, y0 + n[1] * 0.02, z], [x1 + n[0] * 0.02, y1 + n[1] * 0.02, z],
        [x1 + n[0] * 0.02, y1 + n[1] * 0.02, z + 0.04], [x0 + n[0] * 0.02, y0 + n[1] * 0.02, z + 0.04], n);
    }
  }
  paint(w, KIND.PAINT, 0x63726e);
  for (const sign of [-1, 1]) {
    const z = sign * half;
    w.box(sign * radius - 0.08, -0.38, -half, sign * radius + 0.08, 0.39, half);
    paint(w, KIND.PAINT, 0xb8c7bb);
    w.poly([[-radius, -0.38, z], ...section.map(([x, y]) => [x, y, z]), [radius, -0.38, z]], [0, 0, sign]);
    paint(w, KIND.IRON, 0x566d6c);
    w.box(-0.78, -0.22, z - 0.06, 0.78, 2.05, z + 0.06);
  }
}

export function createRuralPrefabs() {
  const homes = [
    { width: 8.6, depth: 6.8, wall: 0xd1cabb, roof: 0x46617c },
    { width: 9.8, depth: 6.9, wall: 0xc7c2ad, roof: 0x558879, flat: true },
    { width: 9.1, depth: 7.2, wall: 0xc89f87, roof: 0x5c646e },
    { width: 8.4, depth: 7.3, wall: 0xd0cebe, roof: 0x8b574d, storeys: 2 },
  ];
  return [...homes.map((options) => (writer) => house(writer, options)), shed, greenhouse].map((make) => {
    const w = builtWriter();
    make(w);
    return w.geometry();
  });
}

export function writeCommunityHall(w) {
  house(w, { width: 15.4, depth: 8.9, wall: 0xd0c5af, roof: 0x556273 });
}
