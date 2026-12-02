import * as THREE from 'three/webgpu';
import { CHUNK_LEN, POLE_SPACING } from '../world/config.js';

const CONTACT_HEIGHT = 5.34;
const MESSENGER_HEIGHT = 6.56;
const MAST_OFFSET = -3.05;

export function createCatenary({ scene, origin, world }) {
  const { track, terrain } = world;
  const chunks = new Map();
  const geometry = new THREE.BoxGeometry();
  const material = new THREE.MeshStandardMaterial({ color: 0xd5d9db, roughness: 0.83 });
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const ink = new THREE.Color(0x51565c);
  const wire = new THREE.Color(0x34383d);
  const zinc = new THREE.Color(0xabb2b6);
  const ceramic = new THREE.Color(0x7a4d38);
  const transform = new THREE.Object3D();

  function point(z, lateral, height, zRef) {
    const f = track.frameAt(track.sOfZ(z), {});
    return [f.x + f.sx * lateral, f.y + height, f.z + f.sz * lateral - zRef];
  }

  function addChunk({ index, z0 }) {
    const parts = [];
    const add = (from, to, width, color) => parts.push({ from, to, width, color });
    const z1 = z0 + CHUNK_LEN;
    for (let z = Math.ceil(z0 / POLE_SPACING) * POLE_SPACING; z < z1; z += POLE_SPACING) {
      const next = z + POLE_SPACING;
      const state = terrain.lineStateAt(z);
      if (state.tunnel) continue;
      const p = (d, y) => point(z, d, y, z0);
      const base = state.bridge ? -0.6 : -0.86;
      add(p(MAST_OFFSET, base), p(MAST_OFFSET, 7.35), 0.22, zinc);
      add(p(MAST_OFFSET, base), p(MAST_OFFSET, base + 0.52), 0.44, ink);
      add(p(MAST_OFFSET, 6.62), p(0, MESSENGER_HEIGHT), 0.09, zinc);
      add(p(MAST_OFFSET, 7.17), p(0.15, MESSENGER_HEIGHT), 0.046, ink);
      add(p(MAST_OFFSET, 5.55), p(0.05, CONTACT_HEIGHT + 0.02), 0.044, ink);
      add(p(MAST_OFFSET + 0.16, 6.62), p(MAST_OFFSET + 0.55, MESSENGER_HEIGHT), 0.15, ceramic);
      if (terrain.lineStateAt(next).tunnel || terrain.lineStateAt((z + next) / 2).tunnel) continue;
      const mid = (z + next) / 2;
      add(p(0, CONTACT_HEIGHT), point(mid, 0, CONTACT_HEIGHT, z0), 0.027, wire);
      add(point(mid, 0, CONTACT_HEIGHT, z0), point(next, 0, CONTACT_HEIGHT, z0), 0.027, wire);
      for (let i = 0; i < 6; i++) {
        const height = (u) => MESSENGER_HEIGHT - 2.7 * u * (1 - u);
        const from = point(z + POLE_SPACING * i / 6, 0, height(i / 6), z0);
        const to = point(z + POLE_SPACING * (i + 1) / 6, 0, height((i + 1) / 6), z0);
        add(from, to, 0.027, wire);
        if (i) add(point(z + POLE_SPACING * i / 6, 0, CONTACT_HEIGHT, z0), from, 0.016, wire);
      }
    }
    if (!parts.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, parts.length);
    mesh.name = 'catenary';
    parts.forEach(({ from, to, width, color }, i) => {
      a.fromArray(from);
      b.fromArray(to);
      transform.position.copy(a).lerp(b, 0.5);
      transform.scale.set(width, a.distanceTo(b), width);
      transform.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, color);
    });
    origin.anchor(mesh, z0);
    scene.add(mesh);
    chunks.set(index, mesh);
  }

  return {
    addChunk,
    removeChunk(index) {
      const mesh = chunks.get(index);
      if (!mesh) return;
      origin.release(mesh);
      scene.remove(mesh);
      mesh.dispose();
      chunks.delete(index);
    },
  };
}
