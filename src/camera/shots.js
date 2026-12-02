// The cinematic rigs and the driver's view. Each one knows when the world suits it (`fits`), where to send
// the train if it does not (`place`), and how to move while it is on screen (`create(...).update`).
// All positions are true world coordinates; the cameraman applies the floating origin.
import * as THREE from 'three/webgpu';
import { clamp, lerp, smoothstep, smootherstep } from '../core/math.js';
import { CAMERA_COACH, COACH } from '../train/consist.js';
import { TUNNEL_CROWN, MILE_QUARTER, POLE_SPACING } from '../world/config.js';
import { hashFloat } from '../core/rng.js';

const f = {};
const p = new THREE.Vector3();

export function createShots({ world, consist }) {
  const { track, terrain, layout, noise } = world;

  const lineAt = (s) => terrain.lineStateAt(track.zOfS(s));

  function inTunnelBetween(s0, s1, step = 24) {
    for (let s = s0; s <= s1; s += step) if (lineAt(s).tunnel) return true;
    return lineAt(s1).tunnel;
  }

  /** True when no ground rises into the sight line. */
  function lineClear(from, to, margin = 1.2, samples = 26) {
    for (let i = 1; i < samples; i++) {
      const t = i / samples;
      const x = lerp(from.x, to.x, t), y = lerp(from.y, to.y, t), z = lerp(from.z, to.z, t);
      if (terrain.height(x, z, false) > y - margin * (1 - t)) return false;
    }
    return true;
  }

  /** Extra height needed to clear a forest canopy at (x, z). */
  function canopyAt(z) {
    const b = terrain.biomeAt(z);
    return Math.max(b.pine, b.tunnel * 0.8) * 13;
  }

  function nextSegment(type, z, accept) {
    let from = z;
    for (let i = 0; i < 6; i++) {
      const seg = layout.nextOfType(type, from);
      if (!accept || accept(seg)) return seg;
      from = seg.zc + 1;
    }
    return null;
  }

  // ---------------------------------------------------------------- drone chase
  // Two ways of flying. A composed take (`place` given: the opening) rides behind the engine and holds it
  // and the horizon on chosen marks. Every other take chases from the front quarter, 30 to 45 degrees off
  // square and drifting about that angle, so the line runs diagonally across the frame with the engine
  // nearest, on a third, and the coaches running back into the country behind it.
  const CHASE_ANCHOR = 5;                    // metres behind the front buffer: the point held on the third
  const drone = {
    id: 'drone', label: 'Drone chase', minTime: 7, maxTime: 10,
    fits: (c) => !inTunnelBetween(c.sFront - consist.length, c.sFront + c.speed * 10 + 45),
    place(c) {
      for (let s = c.sFront + 260; s < c.sFront + 6000; s += 70) if (drone.fits({ sFront: s, speed: c.speed })) return s;
      return null;
    },
    create(c, rng, opts = {}) {
      const side = opts.side ?? (rng.chance(0.7) ? -1 : 1);   // -1 is the shadow side: long shadows come toward the lens
      const place = opts.place ?? null;                       // [engine x, horizon y] at the start and end of the move
      // composed take: where the lens rides, as metres behind the engine's front, sideways and up
      const back = opts.back ?? 13;
      const lat = [opts.lat0 ?? 19, opts.lat1 ?? 17];
      const up = [opts.up0 ?? 4.5, opts.up1 ?? 4];
      const along = [opts.along0 ?? -15.5, opts.along1 ?? -18];
      // chase: angle off square (degrees), distance, height as a share of the distance, the engine's mark
      const swing = [opts.yaw0 ?? rng.range(33, 42), 0];
      swing[1] = opts.yaw1 ?? clamp(swing[0] + rng.range(-6, 6), 32, 43);
      const reach = [opts.dist0 ?? rng.range(37, 47), 0];
      reach[1] = opts.dist1 ?? reach[0] * rng.range(0.9, 1.07);
      const rise = opts.rise ?? rng.range(0.215, 0.285);
      const markX = opts.markX ?? rng.range(0.63, 0.68);
      const markY = opts.markY ?? rng.range(0.62, 0.67);
      const fov = opts.fov ?? rng.range(32, 37);
      const seed = rng.range(0, 100);
      const clear = opts.clear ?? 5.5;       // lowest the lens may ride over the ground
      const crop = opts.crop ?? 0;           // composed take: crop this tall must never hide the running gear
      const sight = opts.sight ?? 3.2;       // how well the ground must clear the line of sight
      const aim = new THREE.Vector3();
      let lift = null;
      // A pole whose wires are too fine to see stood by the engine like a stake, so a chase leaves the
      // telegraph line out over the ground it covers. It is whole again as soon as the view cuts away.
      const z0 = track.zOfS(c.sFront);
      const clearPoles = opts.clearPoles ?? (place ? null : [z0 - 320, z0 + c.speed * 12 + 160]);
      return {
        look: { yaw: Math.PI, pitch: 0.9 },
        clearPoles,
        update(ctx, dt, t, out) {
          const u = 0.5 - 0.5 * Math.cos(Math.PI * clamp(t / 11, 0, 1));
          const drift = Math.max(0, t - 11);
          // A composed take is only known to be safe where it was composed. Left running (manual mode), it
          // climbs, swings out and drops back to an ordinary chase, clear of platforms, roofs and trees,
          // with the whole engine in the frame.
          const retire = place ? smoothstep(0, 14, drift) : 0;
          if (place) {
            const a = lerp(along[0], along[1], u) + 14 * Math.sin(drift * 0.07) - 13 * retire;
            const l = lerp(lat[0], lat[1], u) + 3 * Math.sin(drift * 0.053) + 9 * retire;
            const h = lerp(up[0], up[1], u) + 1.1 * Math.sin(drift * 0.041) + 6.5 * retire;
            consist.pointAlong(ctx.sFront, back - a, side * l, h, out.position);
            consist.pointAlong(ctx.sFront, 6.3, 0, 2.2, out.target);
          } else {
            // Flown in the engine's own frame, so the angle holds however the line bends.
            const wave = 3.5 * Math.sin(t * 0.19 + seed) * smoothstep(0, 3, t);
            const off = (clamp(lerp(swing[0], swing[1], u) + wave, 31, 45) * Math.PI) / 180;
            const dist = lerp(reach[0], reach[1], u) + 5 * Math.sin(drift * 0.057);
            track.frameAt(ctx.sFront - CHASE_ANCHOR, f);
            const flat = Math.hypot(f.tx, f.tz) || 1;
            const ahead = dist * Math.sin(off), abeam = side * dist * Math.cos(off);
            out.target.set(f.x, f.y + 2.6, f.z);
            out.position.set(
              f.x + (f.tx / flat) * ahead + f.sx * abeam,
              f.y + 2.6 + dist * rise + 1.4 * Math.sin(drift * 0.043),
              f.z + (f.tz / flat) * ahead + f.sz * abeam,
            );
          }
          const sway = place ? 0.4 : 1;
          out.position.x += 0.28 * sway * noise.noise1(t * 0.31, seed);
          out.position.y += 0.2 * sway * noise.noise1(t * 0.27, seed + 1);

          // Stay above ground and canopy, and rise until the train is actually visible.
          const floor = terrain.height(out.position.x, out.position.z, false) + clear + canopyAt(out.position.z);
          let need = Math.max(0, floor - out.position.y);
          if (crop > 0 && retire < 1) {
            // Where the ground rises toward the line, standing wheat would swallow the wheels: look over it.
            // Only ever a small lift, and only while the composed move lasts (later the engine may be deep
            // in a tunnel, where this line of sight runs through a whole hill).
            consist.pointAlong(ctx.sFront, 8, 0, 0.35, p);
            let over = 0;
            for (let i = 3; i <= 14; i++) {
              const s = i / 18;
              const top = terrain.height(lerp(out.position.x, p.x, s), lerp(out.position.z, p.z, s), false) + crop;
              over = Math.max(over, (top - p.y * s) / (1 - s) - out.position.y);
            }
            need = Math.max(need, Math.min(over, 2.5) * (1 - retire));
          }
          p.copy(out.position); p.y += need;
          for (let i = 0; i < 7 && !lineClear(p, out.target, sight, 18); i++) { p.y += 5; need += 5; }
          lift = lift === null ? need : lift + (need - lift) * (1 - Math.exp(-dt * (need > lift ? 2.4 : 0.7)));
          out.position.y += lift;

          // Turn the lens so the engine lands on its mark.
          const tanV = Math.tan((fov * Math.PI) / 360), tanH = tanV * (16 / 9);
          const ex = place ? lerp(place[0], place[2], u) : side < 0 ? markX : 1 - markX;
          aim.subVectors(out.target, out.position);
          const yaw = Math.atan2(aim.x, aim.z) + Math.atan((ex * 2 - 1) * tanH);   // +yaw turns the lens left
          const level = Math.atan2(aim.y, Math.hypot(aim.x, aim.z));
          let pitch;
          if (place) {
            // The composed take holds the horizon where it was asked for; as it retires it holds the
            // engine instead, however high the ground or the trees have made it climb.
            const hz = lerp(place[1], place[3], u);
            pitch = lerp(Math.atan((hz * 2 - 1) * tanV), level + Math.atan((2 * 0.63 - 1) * tanV), retire);
          } else {
            pitch = level + Math.atan((2 * markY - 1) * tanV);
          }
          out.target.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
            .multiplyScalar(40).add(out.position);
          out.fov = fov;
          out.near = 0.6;
        },
      };
    },
  };

  // ---------------------------------------------------------------- beside the rails
  function tracksideSpot(s) {
    const z = track.zOfS(s);
    for (let dz = -26; dz <= 26; dz += 13) {
      const st = terrain.lineStateAt(z + dz);
      if (st.tunnel || st.bridge) return null;
    }
    // A post right under the lens would loom over the whole frame.
    if (Math.abs(s - Math.round(s / MILE_QUARTER) * MILE_QUARTER) < 7) return null;
    track.frameAt(s, f);
    const options = [];
    for (const side of [-1, 1]) {
      const x = f.x + f.sx * side * 4.3, zz = f.z + f.sz * side * 4.3;
      const ground = terrain.height(x, zz);
      const level = terrain.waterLevelAt(x, zz);
      if (ground > f.y + 0.15 || ground < f.y - 2.6 || (level !== null && ground < level + 0.2)) continue;
      // Not inside a station platform, and not standing on the level crossing.
      const station = terrain.townInfluence(x, zz)?.plan.station;
      if (station) {
        if (Math.sign(x - track.X(zz)) === station.side && Math.abs(zz - station.zc) < station.platformLen / 2 + 8) continue;
        if (Math.abs(zz - station.crossingZ) < 6) continue;
      }
      // The approach has to be visible too.
      const from = new THREE.Vector3(x, Math.max(ground + 0.7, f.y - 0.1), zz);
      const to = consist.pointAlong(s - 45, 0, 0, 2.4);
      if (!lineClear(from, to, 0.5, 20)) continue;
      options.push({ side, ground, town: terrain.townInfluence(x, zz) ? 1 : 0 });
    }
    return options.length ? options : null;
  }

  // The camera sets up a little way beyond a telegraph pole, so that one stands near in the frame, clear
  // of the engine, with its insulators and the wires swinging away from it. Poles stand every POLE_SPACING
  // metres (structures/lineside.js uses the same spacing and jitter).
  const POLE_AHEAD = 17;
  function besidePole(s) {
    const z = track.zOfS(s);
    const nearest = Math.round((z - POLE_AHEAD) / POLE_SPACING);
    for (const k of [nearest, nearest + 1, nearest - 1]) {
      const spot = track.sOfZ(k * POLE_SPACING + (hashFloat(k, 301) - 0.5) * 4 + POLE_AHEAD);
      // never so much closer than asked that the engine is upon the camera as soon as the shot opens
      if (spot - s > -30 && spot - s < POLE_SPACING && tracksideSpot(spot)) return spot;
    }
    return s;
  }

  const trackside = {
    id: 'trackside', label: 'Beside the rails', minTime: 7.2, maxTime: 9,
    lead: (speed) => Math.max(9, speed) * 3.0 + 8,
    /** Where the camera will stand for a train whose front is at sFront now. */
    spotFor: (sFront, speed) => besidePole(sFront + trackside.lead(speed)),
    fits: (c) => c.speed > 3 && !!tracksideSpot(c.sFront + trackside.lead(c.speed)),
    place(c) {
      for (let s = c.sFront + 300; s < c.sFront + 6000; s += 45) if (trackside.fits({ sFront: s, speed: c.speed })) return s;
      return null;
    },
    create(c, rng) {
      let spot = trackside.spotFor(c.sFront, c.speed);
      let choice, height, lateral;
      const seed = rng.range(0, 100);
      const target = new THREE.Vector3();
      const aim = new THREE.Vector3();
      let primed = false;
      function arm(s) {
        spot = s;
        const options = tracksideSpot(s) || [{ side: -1, ground: track.Y(track.zOfS(s)) - 0.8 }];
        choice = options.find((o) => o.side === -1 && rng.chance(0.72)) || rng.pick(options);
        track.frameAt(s, f);
        height = Math.max(choice.ground - f.y + 0.55, -0.22) + rng.range(0, 0.55);
        lateral = rng.range(3.7, 4.5);
        primed = false;
      }
      arm(spot);
      return {
        look: { yaw: Math.PI, pitch: 0.7 },
        /** Manual mode: once the train is well past, set up again further down the line. */
        rearm(ctx) {
          if (ctx.sFront - consist.length > spot + 55) {
            const s = trackside.spotFor(ctx.sFront, ctx.speed);
            if (tracksideSpot(s)) { arm(s); return true; }
          }
          return false;
        },
        update(ctx, dt, t, out) {
          consist.pointAlong(spot, 0, choice.side * lateral, height, out.position);
          const gap = spot - ctx.sFront;                  // metres until the engine draws level
          const w = smoothstep(17, -9, gap);
          consist.pointAlong(ctx.sFront, 1.2, 0, 2.35, aim);
          const back = clamp(ctx.sFront - spot + 8.5, 2, consist.length - 1.5);
          consist.pointAlong(ctx.sFront, back, 0, 2.15, p);
          aim.lerp(p, w);
          if (!primed) { target.copy(aim); primed = true; }
          target.lerp(aim, 1 - Math.exp(-dt * 9));
          out.target.copy(target);

          // The ground shakes as the engine arrives and keeps drumming while the coaches pass.
          const abreast = smoothstep(26, 4, gap) * smoothstep(consist.length + 22, consist.length - 6, -gap);
          const amp = abreast * Math.min(1, ctx.speed / 18) * (0.55 + 0.45 * smoothstep(14, 0, Math.abs(gap)));
          out.position.x += 0.013 * amp * noise.noise1(t * 23, seed);
          out.position.y += 0.017 * amp * noise.noise1(t * 27, seed + 1);
          out.target.x += 0.045 * amp * noise.noise1(t * 19, seed + 2);
          out.target.y += 0.05 * amp * noise.noise1(t * 21, seed + 3);
          out.roll = 0.006 * amp * noise.noise1(t * 17, seed + 4);
          out.fov = lerp(37, 55, w);
          out.near = 0.15;
        },
      };
    },
  };

  // ---------------------------------------------------------------- the viaduct, seen small in a big valley
  function viaductNear(s) {
    const z = track.zOfS(s);
    for (const seg of layout.inRange(z - 700, z + 700)) {
      if (seg.type !== 'viaduct') continue;
      const [a, b] = terrain.bridgeSpan(seg);
      const s0 = track.sOfZ(a), s1 = track.sOfZ(b);
      if (s > s0 + 45 && s < s1 + 35) return { seg, s0, s1, a, b };
    }
    return null;
  }

  const bridge = {
    id: 'bridge', label: 'Viaduct', minTime: 7.5, maxTime: 10,
    fits: (c) => !!viaductNear(c.sFront),
    entry: (s0) => s0 + 120,
    place(c) {
      const z = track.zOfS(c.sFront);
      const seg = nextSegment('viaduct', z, (q) => track.sOfZ(terrain.bridgeSpan(q)[0]) + 120 > c.sFront + 60);
      return seg ? bridge.entry(track.sOfZ(terrain.bridgeSpan(seg)[0])) : null;
    },
    /** Arc position at which a natural cut to this shot should happen, if one is coming up. */
    naturalStart(c) {
      const z = track.zOfS(c.sFront);
      for (const seg of layout.inRange(z, z + 900)) {
        if (seg.type !== 'viaduct') continue;
        const s = bridge.entry(track.sOfZ(terrain.bridgeSpan(seg)[0]));
        if (s > c.sFront) return s;
      }
      return null;
    },
    create(c, rng) {
      const hit = viaductNear(c.sFront) || viaductNear(bridge.entry(track.sOfZ(terrain.bridgeSpan(layout.nextOfType('viaduct', track.zOfS(c.sFront)))[0])));
      const v = terrain.features(hit.seg);
      const [a, b] = [hit.a, hit.b];
      const mid = (a + b) / 2;
      const deck = [0.12, 0.32, 0.5, 0.68, 0.88].map((t) => {
        const z = lerp(a, b, t);
        return new THREE.Vector3(track.X(z), track.Y(z) - 3, z);
      });
      // Scout the valley for a viewpoint that sees the whole span, and from which the train on the deck
      // stands clear against the sky and the haze rather than against a dark wooded hillside.
      const rise = new THREE.Vector3();
      const openBehind = (from, d) => {
        rise.subVectors(d, from);
        rise.y += 6;                       // the coaches, a little above the parapet
        const run = Math.hypot(rise.x, rise.z);
        for (let t = 120; t < 2000; t += 130) {
          const k = 1 + t / run;
          if (terrain.natural(from.x + rise.x * k, from.z + rise.z * k, false) > from.y + rise.y * k - 4) return false;
        }
        return true;
      };
      let best = null;
      for (const side of [-1, 1]) {
        for (const dz of [-190, -125, -70, 70, 125, 190]) {
          for (const lat of [255, 320, 395]) {
            const x = track.X(mid) + side * lat, z = mid + dz;
            const ground = terrain.height(x, z, false);
            const y = Math.max(v.floorY + 24 + 18 * rng.next(), ground + 9);
            const pos = new THREE.Vector3(x, y, z);
            let seen = 0, open = 0;
            for (const d of deck) {
              if (!lineClear(pos, d, 4, 30)) continue;
              seen++;
              if (openBehind(pos, d)) open++;
            }
            const score = seen * 3 + open * 1.1 - Math.max(0, y - v.deckY - 8) * 0.08 + (side === -1 ? 1.4 : 0.4) + rng.next() * 1.6 - Math.abs(lat - 320) * 0.004;
            if (!best || score > best.score) best = { score, pos, side };
          }
        }
      }
      const target = new THREE.Vector3(track.X(mid), v.floorY + v.depth * 0.68, mid);
      const dist = best.pos.distanceTo(target);
      const hfov = 2 * Math.atan(((b - a) * 0.68) / dist);
      const fov = clamp((2 * Math.atan(Math.tan(hfov / 2) / (16 / 9)) * 180) / Math.PI, 25, 44);
      const toTarget = target.clone().sub(best.pos).normalize();
      const right = new THREE.Vector3().crossVectors(toTarget, new THREE.Vector3(0, 1, 0)).normalize();
      const drift = rng.sign();
      return {
        look: { yaw: Math.PI, pitch: 0.7 },
        span: hit,
        update(ctx, dt, t, out) {
          const u = smootherstep(0, 1, t / 13);
          out.position.copy(best.pos).addScaledVector(toTarget, 26 * u).addScaledVector(right, drift * 16 * u);
          out.position.y += 2.5 * u;
          out.target.copy(target);
          out.fov = fov - 2.5 * u;
          out.near = 1.5;
        },
      };
    },
  };

  // ---------------------------------------------------------------- window seat
  const interior = {
    id: 'interior', label: 'Window seat', minTime: 6.5, maxTime: 9.5,
    fits: (c) => !inTunnelBetween(c.sFront - 110, c.sFront + c.speed * 8 - 20),
    place(c) {
      for (let s = c.sFront + 260; s < c.sFront + 6000; s += 70) if (interior.fits({ sFront: s, speed: c.speed })) return s;
      return null;
    },
    create(c, rng, opts = {}) {
      // The sun is low ahead on the +x side and its light travels back down the car, so both views look
      // back along the train: that way the lit faces of the seats and the window are in frame together.
      const side = opts.side ?? 1;
      const variant = opts.variant ?? (rng.chance(0.6) ? 0 : 1);
      const zk = COACH.windowCentres[opts.bay ?? rng.int(2, 4)];
      const eye = new THREE.Vector3(), aim = new THREE.Vector3();
      const q = new THREE.Quaternion();
      return {
        look: { yaw: 2.3, pitch: 0.75 },
        interior: true,
        update(ctx, dt, t, out) {
          const u = smootherstep(0, 1, t / 11);
          const breathe = Math.sin(t * 0.55) * 0.012;
          if (variant === 0) {
            // In the window seat: over the table to the sunlit chair facing, the country sliding by beside it.
            eye.set(side * (0.6 - 0.03 * u), COACH.floorY + 1.25 + breathe, zk + 0.9 - 0.12 * u);
            aim.set(side * (1.42 - 0.03 * u), 2.48 + breathe, zk - 0.46 + 0.16 * u);
          } else {
            // Across the aisle: one table, its lamp and the sunlit armchair against the window. The lens sits
            // at a seated eye and looks nearly level, so the country and its sky fill the upper frame.
            eye.set(-side * (0.4 - 0.08 * u), COACH.floorY + 1.31 + breathe, zk + 0.8 - 0.12 * u);
            aim.set(side * 1.22, 2.48 + breathe * 0.5, zk - 0.39 + 0.12 * u);
          }
          consist.localToWorld(CAMERA_COACH, eye.x, eye.y, eye.z, out.position);
          consist.localToWorld(CAMERA_COACH, aim.x, aim.y, aim.z, out.target);
          q.copy(consist.vehicles[CAMERA_COACH].quaternion);
          out.up.set(0, 1, 0).applyQuaternion(q);
          out.fov = variant === 0 ? 60 : 52;
          out.near = 0.04;
        },
      };
    },
  };

  // Cut points are fractions of the bore so all four takes fit a short tunnel at full speed.
  const BORE_CUT = 0.23;
  const RIDGE_CUT = 0.59;
  const EXIT_CUT = 0.92;
  const alongBore = (span, fraction) => lerp(span.entry, span.exit, fraction);

  function tunnelPortals(seg) {
    const [a, b] = terrain.tunnelSpan(seg);
    return { entry: track.sOfZ(a), exit: track.sOfZ(b) };
  }

  function nearbyTunnels(c) {
    const z = track.zOfS(c.sFront);
    return layout.inRange(z - 500, z + 950)
      .filter((seg) => seg.type === 'tunnel').map(tunnelPortals);
  }

  const tunnelCut = (id, span, fraction) => ({
    id, at: alongBore(span, fraction), options: { span },
  });

  function portalShot(entering) {
    const id = entering ? 'tunnelEntry' : 'tunnel';
    const lead = (speed) => clamp(speed, 12, 84) * (entering ? 2.65 : 0.95);

    function start(span, speed) {
      return (entering ? span.entry : span.exit) - lead(speed);
    }

    function matches(c, span) {
      const gap = (entering ? span.entry : span.exit) - c.sFront;
      const ideal = lead(c.speed);
      return gap > ideal * 0.7 && gap < ideal * 1.25;
    }

    const shot = {
      id, label: entering ? 'Tunnel approach' : 'Tunnel exit', minTime: 6.4, maxTime: 7.5,
      fits: (c) => c.speed >= 3 && nearbyTunnels(c).some((span) => matches(c, span)),
      naturalStart(c) {
        const span = nearbyTunnels(c).find((candidate) => start(candidate, c.speed) > c.sFront);
        return span ? start(span, c.speed) : null;
      },
      place(c) {
        const seg = nextSegment('tunnel', track.zOfS(c.sFront) - 500,
          (candidate) => start(tunnelPortals(candidate), c.speed) > c.sFront + 6);
        return seg ? start(tunnelPortals(seg), c.speed) : null;
      },
      create(c, rng, options = {}) {
        const spans = nearbyTunnels(c);
        const span = options.span ?? spans.find((candidate) => matches(c, candidate))
          ?? spans.find((candidate) => start(candidate, c.speed) >= c.sFront - 30);
        const portal = span ? (entering ? span.entry : span.exit) : c.sFront + lead(c.speed);
        const seed = rng.range(0, 100);

        return {
          look: { yaw: 0.8, pitch: 0.6 },
          exposure: entering ? 1.12 : 1,
          glare: 0,
          followUp: entering && span ? tunnelCut('tunnelBore', span, BORE_CUT) : null,
          update(ctx, dt, t, out) {
            const past = ctx.sFront - portal;
            const drift = Math.sin(t * 0.66) * 0.9;
            const float = 0.36 * noise.noise1(t * 0.83, seed);
            if (entering) {
              // Behind the train and high over the approach, moving toward the cut as the cars disappear.
              const closing = smootherstep(-lead(c.speed), 65, past);
              consist.pointAlong(portal - lerp(140, 61, closing), 0, lerp(9, 4.5, closing) + drift,
                lerp(102, 58, closing) + float, out.position);
              consist.pointAlong(portal - lerp(68, 9, closing), 0, 0, 2.5, out.target);
              out.fov = lerp(55, 42, closing);
            } else {
              // Hold the mouth in frame for the headlights, then lift and pull ahead of the train.
              const reveal = smootherstep(5, 126, past);
              const retreat = Math.max(0, past - 9) * smoothstep(9, 77, past);
              const flash = smoothstep(-11, 13, past) * (1 - smoothstep(21, 83, past));
              consist.pointAlong(portal + 56 + retreat, 0, lerp(1.8, 18, reveal) + drift,
                lerp(13, 42, reveal) + float, out.position);
              consist.pointAlong(portal + 1.5 + Math.max(0, past - 22) * smoothstep(22, 97, past),
                0, 0, lerp(2.7, 3.5, reveal), out.target);
              this.exposure = 1 + 0.19 * flash;
              this.glare = 0.30 * flash;
              out.fov = lerp(31, 45, reveal);
            }
            const ground = terrain.height(out.position.x, out.position.z, false);
            out.position.y = Math.max(out.position.y, ground + (entering ? 9 : 3.5));
            out.roll = 0.012 * Math.sin(t * 0.72 + seed);
            out.near = 0.65;
          },
        };
      },
    };
    return shot;
  }

  const tunnelEntry = portalShot(true);
  const tunnel = portalShot(false);

  function tunnelInsert(inside) {
    const id = inside ? 'tunnelBore' : 'tunnelRidge';
    const fraction = inside ? BORE_CUT : RIDGE_CUT;
    return {
      id, label: inside ? 'Inside the tunnel' : 'Over the ridge', minTime: 2, maxTime: 2.8,
      fits(c) {
        return nearbyTunnels(c).some((span) => Math.abs(c.sFront - alongBore(span, fraction)) < 24);
      },
      place(c) {
        const seg = nextSegment('tunnel', track.zOfS(c.sFront) - 500,
          (candidate) => alongBore(tunnelPortals(candidate), fraction) > c.sFront + 3);
        return seg ? alongBore(tunnelPortals(seg), fraction) : null;
      },
      create(c, rng, options = {}) {
        const span = options.span ?? nearbyTunnels(c).find(({ entry, exit }) => c.sFront >= entry && c.sFront < exit);
        const entry = span?.entry ?? c.sFront - 65;
        const exit = span?.exit ?? entry + 290;
        const middle = (entry + exit) / 2;
        const length = exit - entry;
        const followUp = span
          ? tunnelCut(inside ? 'tunnelRidge' : 'tunnel', span, inside ? RIDGE_CUT : EXIT_CUT)
          : null;
        const centre = consist.pointAlong(middle, 0, 0, 0);
        const ridge = terrain.height(centre.x, centre.z, false);
        return {
          look: { yaw: 0.55, pitch: 0.42 },
          followUp,
          update(ctx, dt, t, out) {
            if (inside) {
              const cameraS = Math.min(ctx.sFront + 13, exit - 6);
              const nose = Math.min(ctx.sFront - 3.2, exit + 28);
              const shiver = 0.016 * noise.noise1(t * 19, 15);
              consist.pointAlong(cameraS, 0, 3.15 + shiver, 2.66 + shiver, out.position);
              consist.pointAlong(nose, 0, -0.15, 2.8, out.target);
              out.roll = 0.014 * Math.sin(t * 3.6);
              out.fov = 54;
              out.near = 0.16;
            } else {
              const sweep = smootherstep(0, 4, t);
              const lateral = Math.max(260, length * 1.23);
              consist.pointAlong(middle + 125 - 100 * sweep, 0, lateral + 16 * sweep, 0, out.position);
              const ground = terrain.height(out.position.x, out.position.z, false);
              out.position.y = Math.max(ground + 94, ridge + 142) + 13 * sweep;
              out.target.set(centre.x, centre.y + (ridge - centre.y) * 0.55 + 24, centre.z);
              out.fov = 53;
              out.near = 1;
            }
          },
        };
      },
    };
  }

  const tunnelBore = tunnelInsert(true);
  const tunnelRidge = tunnelInsert(false);

  // Travel just above the windscreen for the driver's forward view.
  const cab = {
    id: 'cab', label: 'Driver’s view', minTime: 8, maxTime: 10,
    fits: () => true,
    place: (c) => c.sFront,
    create() {
      return {
        look: { yaw: 0, pitch: 0.15 },
        update(ctx, dt, t, out) {
          consist.localToWorld(0, 0.14, 3.72, 8.55, out.position);
          consist.pointAlong(ctx.sFront + 110, 0, 0, 0.95, out.target);
          out.up.set(0, 1, 0).applyQuaternion(consist.vehicles[0].quaternion);
          out.fov = 59;
          out.near = 0.1;
        },
      };
    },
  };

  // ---------------------------------------------------------------- free inspection (tools only, no key)
  const inspect = {
    id: 'inspect', label: 'Inspect', minTime: 1e9, maxTime: 1e9,
    fits: () => true,
    place: (c) => c.sFront,
    create(c, rng, opts = {}) {
      const eye = opts.eye ?? [20, -14, 6];
      const look = opts.target ?? [8, 0, 2.5];
      const q = new THREE.Quaternion();
      return {
        look: { yaw: Math.PI, pitch: 1.4 },
        interior: !!opts.interior,
        update(ctx, dt, t, out) {
          if (opts.space === 'world') {
            out.position.fromArray(eye);
            out.target.fromArray(look);
          } else if (opts.space === 'vehicle') {
            const index = opts.vehicle ?? CAMERA_COACH;
            consist.localToWorld(index, eye[0], eye[1], eye[2], out.position);
            consist.localToWorld(index, look[0], look[1], look[2], out.target);
            q.copy(consist.vehicles[index].quaternion);
            out.up.set(0, 1, 0).applyQuaternion(q);
          } else {
            // 'train' space: [metres behind the front buffer, sideways (+ is the sun side), height above rail]
            consist.pointAlong(ctx.sFront, eye[0], eye[1], eye[2], out.position);
            consist.pointAlong(ctx.sFront, look[0], look[1], look[2], out.target);
          }
          out.fov = opts.fov ?? 40;
          out.near = opts.near ?? 0.1;
        },
      };
    },
  };

  /**
   * How dark a viewer's surroundings are, for the eye: unlike the light reaching the camera it stays at 1
   * right up to the mouth ahead, so the daylight beyond burns out until the camera is itself out in it.
   * Written by insideTunnel().
   */
  const eye = { dark: 0 };

  /** Is a camera at this true position inside a tunnel bore? */
  function insideTunnel(position) {
    eye.dark = 0;
    const state = terrain.lineStateAt(position.z);
    if (!state.tunnel) return 0;
    const dx = Math.abs(position.x - track.X(position.z));
    const dy = position.y - track.Y(position.z);
    if (dx > 6.2 || dy > TUNNEL_CROWN + 0.5) return 0;
    const [a, b] = state.span;
    eye.dark = Math.min(smoothstep(0, 24, position.z - a), smoothstep(-0.6, 1.8, b - position.z));
    return smoothstep(0, 34, Math.min(position.z - a, b - position.z));
  }

  return { list: { drone, trackside, bridge, interior, tunnelEntry, tunnelBore, tunnelRidge, tunnel, cab, inspect }, insideTunnel, eye, lineClear };
}
