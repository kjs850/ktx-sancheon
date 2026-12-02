// The straight, concrete-lined collector ditch between the opening rice parcels.
import * as THREE from 'three/webgpu';
import { CHUNK_LEN, PADDY_DRAIN } from '../world/config.js';

export function createIrrigation({ scene, origin, world }) {
  const { track, terrain } = world;
  const chunks = new Map();
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9b9b90, roughness: 0.85, side: THREE.DoubleSide });
  const bankSoil = new THREE.MeshStandardMaterial({ color: 0x776b45, roughness: 0.98, side: THREE.DoubleSide });
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x405a55, roughness: 0.18, metalness: 0.22, clearcoat: 0.55, side: THREE.DoubleSide,
  });

  function strip(first, last, zRef, edges, material) {
    const positions = [], indices = [];
    const sections = Math.ceil((last - first) / 3);
    for (let i = 0; i <= sections; i++) {
      const z = THREE.MathUtils.lerp(first, last, i / sections);
      const x = PADDY_DRAIN.axis + PADDY_DRAIN.slope * z;
      const surface = track.Y(z) + PADDY_DRAIN.waterRel;
      positions.push(...edges(x, surface, z, zRef));
      if (i > 0) {
        const a = 2 * (i - 1);
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'paddy-irrigation';
    mesh.receiveShadow = true;
    scene.add(mesh);
    return origin.anchor(mesh, zRef);
  }

  return {
    addChunk({ index, z0 }) {
      const first = Math.max(PADDY_DRAIN.start + 18, z0);
      const last = Math.min(PADDY_DRAIN.end - 18, z0 + CHUNK_LEN);
      if (last <= first) return;
      const meshes = [strip(first, last, z0, (x, y, z, zRef) =>
        [x - 1.57, y, z - zRef, x + 1.57, y, z - zRef], water)];
      for (const side of [-1, 1]) {
        meshes.push(strip(first, last, z0, (x, y, z, zRef) =>
          [x + side * 1.45, y - 0.19, z - zRef, x + side * 2.8, y + 0.35, z - zRef], concrete));
        meshes.push(strip(first, last, z0, (x, y, z, zRef) => {
          const outer = x + side * 6.15;
          const bank = terrain.height(outer, z, false) + 0.019;
          return [x + side * 2.8, y + 0.35, z - zRef, outer, bank, z - zRef];
        }, bankSoil));
      }
      chunks.set(index, meshes);
    },
    removeChunk(index) {
      const meshes = chunks.get(index);
      if (!meshes) return;
      for (const mesh of meshes) {
        origin.release(mesh);
        scene.remove(mesh);
        mesh.geometry.dispose();
      }
      chunks.delete(index);
    },
  };
}
