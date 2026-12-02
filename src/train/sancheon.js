// Procedural Sancheon prototype. Dimensions are in metres, with +Z facing forward.
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMERA_COACH, COACH } from './consist.js';
import { createSancheonBody } from './sancheon-nose.js';

const TAU = Math.PI * 2;
const BOX = new THREE.BoxGeometry();
const seatBase = new RoundedBoxGeometry(0.43, 0.19, 0.48, 2, 0.057);
const seatBack = new RoundedBoxGeometry(0.43, 0.82, 0.16, 2, 0.074);
const headrest = new RoundedBoxGeometry(0.32, 0.24, 0.18, 2, 0.062);
const armrest = new RoundedBoxGeometry(0.055, 0.07, 0.39, 2, 0.023);
const WHEEL = new THREE.CylinderGeometry(0.46, 0.46, 0.15, 20).rotateZ(Math.PI / 2);
const material = (color, roughness = 0.58, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

const steel = material(0xc6cbca, 0.34, { metalness: 0.28 });
const pearl = material(0xe0e5e7, 0.29, { metalness: 0.11 });
const blue = material(0x183863, 0.33, { metalness: 0.18, side: THREE.DoubleSide });
const underframe = material(0x262b31, 0.75);
const rubber = material(0x303139);
const glass = material(0x112030, 0.13, { metalness: 0.28, side: THREE.DoubleSide });
const clearGlass = material(0x97bcca, 0.18, {
  transparent: true, opacity: 0.11, depthWrite: false, side: THREE.DoubleSide,
});
const plastic = material(0xd7d9d8, 0.64, { side: THREE.DoubleSide });
const carpet = material(0x484a4d, 0.91);
const upholstery = material(0x365879, 0.88);
const bolster = material(0x2a415d, 0.85);
const fabric = material(0xc1c3bf, 0.83);
const ceilingLight = material(0xfff1d8, 0.3, { emissive: 0xffe8be, emissiveIntensity: 1.15 });
function part(parent, geometry, surface, x = 0, y = 0, z = 0, castsShadow = false) {
  const mesh = new THREE.Mesh(geometry, surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = castsShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent, surface, x, y, z, width, height, length, castsShadow = false) {
  const mesh = part(parent, BOX, surface, x, y, z, castsShadow);
  mesh.scale.set(width, height, length);
  return mesh;
}

function beam(parent, surface, a, b, width) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const center = start.clone().lerp(end, 0.5);
  const mesh = box(parent, surface, ...center, width, start.distanceTo(end), width);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize());
  return mesh;
}

function surface(rows, columns, sample) {
  const positions = [], indices = [];
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= columns; j++) positions.push(...sample(i / rows, j / columns));
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < columns; j++) {
      const a = i * (columns + 1) + j;
      const b = a + columns + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function powerCar(rear) {
  const group = new THREE.Group();
  group.add(createSancheonBody(rear));
  box(group, underframe, 0, 0.86, -2.1, 2.55, 0.57, 18.5);
  box(group, rubber, 0, 1.92, -11.19, 2.38, 2.35, 0.14);
  box(group, underframe, 0, 3.98, -6.9, 1.26, 0.16, 3.1);
  for (const x of [-0.48, 0.48]) {
    box(group, rubber, x, 4.16, -7.54, 0.16, 0.27, 0.21);
    beam(group, underframe, [x, 4.25, -7.55], [x * 0.53, 4.98, -6.28], 0.055);
    beam(group, underframe, [x * 0.53, 4.98, -6.28], [x * 0.50, 5.34, -7.08], 0.05);
  }
  box(group, underframe, 0, 5.34, -7.08, 1.36, 0.061, 0.17);
  return group;
}

function coachCar(length, interior) {
  const car = new THREE.Group();
  const innerLength = length - 0.1;
  const width = 1.46;
  const floor = COACH.floorY;
  box(car, underframe, 0, 0.97, 0, 2.52, 0.68, innerLength);
  box(car, steel, 0, 1.2, 0, 2.91, 0.23, innerLength, true);
  const roof = surface(1, 36, (u, v) => {
    const angle = v * Math.PI;
    return [-Math.cos(angle) * width, 3.20 + Math.sin(angle) ** 0.6 * 0.65, (u - 0.5) * innerLength];
  });
  part(car, roof, pearl, 0, 0, 0, true);
  for (const dir of [-1, 1]) {
    box(car, rubber, 0, 2.16, dir * length / 2, 2.45, 2.32, 0.23);
    box(car, pearl, 0, 2.18, dir * (length / 2 - 0.13), 2.9, 2.39, 0.12);
    box(car, steel, 0, 3.8, dir * 4.95, 0.97, 0.13, 1.9);
  }

  for (const side of [-1, 1]) {
    const x = side * (width - 0.045);
    box(car, pearl, x, 1.56, 0, 0.09, 0.6, innerLength, true);
    box(car, blue, x + side * 0.01, 1.86, 0, 0.10, 0.28, innerLength);
    box(car, pearl, x, 3.11, 0, 0.09, 0.26, innerLength, true);
    let end = -innerLength / 2;
    for (const window of COACH.windowCentres) {
      const halfWindow = 0.84;
      const next = window - halfWindow;
      box(car, pearl, x, 2.5, (end + next) / 2, 0.09, 1.02, next - end);
      box(car, rubber, x, 2.04, window, 0.1, 0.073, halfWindow * 2);
      box(car, rubber, x, 2.99, window, 0.10, 0.064, halfWindow * 2);
      box(car, interior ? clearGlass : glass, x, 2.51, window, 0.055, 0.92, halfWindow * 2);
      end = window + halfWindow;
    }
    box(car, pearl, x, 2.5, (end + innerLength / 2) / 2, 0.09, 1.02, innerLength / 2 - end);
    for (const dir of [-1, 1]) {
      box(car, steel, side * 1.465, 2.25, dir * 8.46, 0.04, 1.82, 0.98);
      box(car, glass, side * 1.49, 2.59, dir * 8.46, 0.02, 0.61, 0.42);
      box(car, blue, side * 1.492, 1.84, dir * 8.46, 0.018, 0.27, 0.98);
    }
  }
  if (interior) {
    box(car, carpet, 0, floor, 0, 2.82, 0.055, innerLength);
    box(car, plastic, 0, 3.29, 0, 2.76, 0.08, innerLength);
    for (const x of [-0.52, 0.52]) {
      box(car, ceilingLight, x, 3.23, 0, 0.15, 0.03, innerLength - 1.8);
      box(car, plastic, Math.sign(x) * 1.19, 3.09, 0, 0.46, 0.07, innerLength - 1.9);
    }
    for (const z of COACH.windowCentres) {
      for (const x of [-1.11, -0.63, 0.63, 1.11]) {
        box(car, rubber, x, 1.55, z - 0.45, 0.25, 0.46, 0.31);
        part(car, seatBase, upholstery, x, 1.82, z - 0.45);
        part(car, seatBack, bolster, x, 2.22, z - 0.72).rotation.x = -0.11;
        part(car, headrest, fabric, x, 2.56, z - 0.696).rotation.x = -0.11;
        part(car, armrest, plastic, x + 0.22, 1.99, z - 0.43);
      }
    }
    const lamp = new THREE.PointLight(0xffeed6, 12, 7, 1.8);
    lamp.position.set(0, 2.98, 0);
    car.add(lamp);
  }
  return car;
}

// Batch the opaque parts of each car by material and shadow settings.
function batchCar(car) {
  const batches = new Map();
  for (const mesh of [...car.children]) {
    if (!mesh.isMesh || mesh.material.transparent) continue;
    const key = `${mesh.material.id}:${mesh.castShadow}`;
    let batch = batches.get(key);
    if (!batch) {
      batch = { material: mesh.material, castsShadow: mesh.castShadow, geometries: [] };
      batches.set(key, batch);
    }
    mesh.updateMatrix();
    const copy = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    copy.deleteAttribute('uv');
    copy.applyMatrix4(mesh.matrix);
    batch.geometries.push(copy);
    car.remove(mesh);
  }
  for (const { material, castsShadow, geometries } of batches.values()) {
    part(car, mergeGeometries(geometries), material, 0, 0, 0, castsShadow);
    for (const geometry of geometries) geometry.dispose();
  }
  return car;
}

export async function create({ scene, consist, world }) {
  const coach = batchCar(coachCar(consist.vehicles[1].length, false));
  const groups = consist.vehicles.map((vehicle) => {
    const { type, index } = vehicle;
    const outer = new THREE.Group();
    outer.name = `sancheon-${type}-${index}`;
    const car = type === 'coach'
      ? (index === CAMERA_COACH ? batchCar(coachCar(vehicle.length, true)) : coach.clone())
      : batchCar(powerCar(type === 'tail'));
    if (type === 'tail') car.rotation.y = Math.PI;
    outer.add(car);
    scene.add(outer);
    return outer;
  });

  const axleOffsets = [];
  for (const vehicle of consist.vehicles) {
    // Two shared bogies between adjoining passenger cars would render over one another.
    const pivots = vehicle.type === 'coach' && vehicle.index > 1
      ? [vehicle.pivotRear]
      : [vehicle.pivotFront, vehicle.pivotRear];
    for (const pivot of pivots) axleOffsets.push(vehicle.front + pivot);
  }
  const bogies = new THREE.InstancedMesh(BOX, underframe, axleOffsets.length);
  const wheels = new THREE.InstancedMesh(WHEEL, rubber, axleOffsets.length * 4);
  for (const mesh of [bogies, wheels]) {
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const rail = {};
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
  const trackMatrix = new THREE.Matrix4(), matrix = new THREE.Matrix4(), shape = new THREE.Matrix4();
  const { track } = world;

  return {
    update(frame) {
      consist.vehicles.forEach((v, i) => {
        const group = groups[i];
        group.position.set(v.position.x, v.position.y, v.position.z - frame.originZ);
        group.quaternion.copy(v.quaternion);
      });
      let wheel = 0;
      axleOffsets.forEach((offset, i) => {
        track.frameAt(frame.sFront - offset, rail);
        x.set(rail.sx, 0, rail.sz);
        z.set(rail.tx, rail.ty, rail.tz);
        y.crossVectors(z, x).normalize();
        trackMatrix.makeBasis(x, y, z).setPosition(rail.x, rail.y, rail.z - frame.originZ);
        shape.makeScale(2.26, 0.40, 3.0).setPosition(0, 0.63, 0);
        bogies.setMatrixAt(i, matrix.multiplyMatrices(trackMatrix, shape));
        for (const lateral of [-0.75, 0.75]) {
          for (const longitudinal of [-1.22, 1.22]) {
            shape.makeRotationX((frame.sFront / 0.46) % TAU).setPosition(lateral, 0.46, longitudinal);
            wheels.setMatrixAt(wheel++, matrix.multiplyMatrices(trackMatrix, shape));
          }
        }
      });
      bogies.instanceMatrix.needsUpdate = true;
      wheels.instanceMatrix.needsUpdate = true;
    },
  };
}
