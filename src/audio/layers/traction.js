import { attenuate, dopplerFactor, ramp, relate } from '../spatial.js';

export function createTraction(graph, consist) {
  const { audio } = graph;
  const sources = [consist.vehicles[0], consist.vehicles.at(-1)].map((vehicle) => {
    const pan = graph.panner(graph.buses.loco);
    const gain = graph.gain(0, pan);
    const fundamental = audio.createOscillator();
    const harmonic = audio.createOscillator();
    const harmonicGain = graph.gain(0.16, gain);
    fundamental.connect(gain);
    harmonic.connect(harmonicGain);
    fundamental.start();
    harmonic.start();
    return { vehicle, pan, gain, fundamental, harmonic, rel: {} };
  });

  return {
    update(s) {
      for (const { vehicle, pan, gain, fundamental, harmonic, rel } of sources) {
        const p = vehicle.position;
        relate(s.listener, p.x, p.y + 1, p.z, rel);
        const space = attenuate(rel.d, 20, 1.4) * s.hidden[vehicle.index];
        const relativeX = s.listener.vx - s.v * vehicle.forward.x;
        const relativeZ = s.listener.vz - s.v * vehicle.forward.z;
        const pitch = (59 + s.v * 2.0) * dopplerFactor(relativeX * rel.ux + relativeZ * rel.uz);
        const power = s.running ? 0.046 * space * Math.min(1, s.v / 9) : 0;
        ramp(pan.pan, rel.pan, s.now, s.tau);
        ramp(gain.gain, power, s.now, s.tau);
        ramp(fundamental.frequency, pitch, s.now, s.tau);
        ramp(harmonic.frequency, pitch * 3.02, s.now, s.tau);
      }
    },
  };
}
