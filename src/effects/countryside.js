import { createBirds } from './birds.js';

export async function create(ctx) {
  const birds = createBirds({ ctx });
  return {
    update: (frame) => birds.update(frame),
    onJump: (frame) => birds.scatter(frame),
    warmup: (on) => birds.warmup(on),
    debug: { birds },
  };
}
