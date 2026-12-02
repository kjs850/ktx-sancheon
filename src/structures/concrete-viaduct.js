import * as THREE from 'three/webgpu';
import { createBridgeContext, DECK } from './bridgekit.js';

const concrete = new THREE.MeshStandardMaterial({ color: 0xaaa8a3, roughness: 0.87 });
const parapet = new THREE.MeshStandardMaterial({ color: 0x8f9293, roughness: 0.7 });

export function* buildConcreteViaduct({ helpers }, seg, emit) {
  const [a, b] = helpers.terrain.bridgeSpan(seg);
  const start = helpers.track.sOfZ(a), end = helpers.track.sOfZ(b);
  const zRef = Math.round((a + b) / 2);
  const kit = createBridgeContext(helpers, zRef, 0.4, start, end);
  const width = 3.55;
  const deck = kit.makeWriter();
  const rails = kit.makeWriter();

  for (let s = start; s < end; s += 5) {
    const t = Math.min(s + 5, end);
    kit.block(deck, { s0: s, s1: t, d0: -width, d1: width, y: DECK },
      { s0: s, s1: t, d0: -2.15, d1: 2.15, y: -2.72 },
      {}, { s0: s > start, s1: t < end });
    for (const dir of [-1, 1]) {
      const edges = { s0: s, s1: t, d0: (width - 0.29) * dir, d1: width * dir };
      kit.block(rails, { ...edges, y: 0.48 }, { ...edges, y: DECK },
        {}, { s0: s > start, s1: t < end });
    }
    if (deck.size > 240) yield;
  }
  emit(deck.geometry(), concrete, zRef, { name: 'concrete-viaduct-deck' });
  emit(rails.geometry(), parapet, zRef, { name: 'concrete-viaduct-parapet' });

  const pierCount = Math.max(3, Math.round((end - start) / 32));
  const piers = kit.makeWriter();
  for (let i = 0; i <= pierCount; i++) {
    const s = start + i * (end - start) / pierCount;
    const base = Math.min(-4, kit.ground(s, 0) - 0.7);
    kit.block(piers, { s0: s - 1.8, s1: s + 1.8, d0: -2.43, d1: 2.43, y: -2.47 },
      { s0: s - 1.38, s1: s + 1.38, d0: -1.12, d1: 1.12, y: -4 });
    kit.block(piers, { s0: s - 1.38, s1: s + 1.38, d0: -1.12, d1: 1.12, y: -4 },
      { s0: s - 1.54, s1: s + 1.54, d0: -1.42, d1: 1.42, y: base });
    yield;
  }
  emit(piers.geometry(), concrete, zRef, { name: 'concrete-viaduct-piers' });
}
