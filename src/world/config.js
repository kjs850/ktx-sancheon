// World-wide constants shared by every system.
import { deg } from '../core/math.js';

export const SEED = 1927;
export const CHUNK_LEN = 200;            // metres of line per streamed chunk
export const ORIGIN_STEP = 1024;         // floating origin snaps by this; every world-space pattern must tile in a divisor of it
export const START_Z = 1675;
export const LAYOUT_BEGIN_Z = -2000;

// Open paddy country at the start, followed by foothills approaching the first tunnel.
export const OPENING_STRETCH = { z0: 700, z1: 2470, near: -630, far: 630 };
export const PADDY_DRAIN = { start: 1290, end: 2380, axis: -306, slope: 0.14, waterRel: -2.05 };

// One sun drives sky, light, shadows, haze, water glitter and the baked terrain horizon shadows.
// Azimuth is measured from +Z (direction of travel) toward +X. Only elevation changes over time.
export const SUN_AZIMUTH = deg(38);
export const SUN_DIR_XZ = [Math.sin(SUN_AZIMUTH), Math.cos(SUN_AZIMUTH)];

// Track geometry (metres). Y(z) is the height of the rail head.
export const GAUGE = 1.435;
export const RAIL_HEAD_W = 0.07;
export const RAIL_CENTRE = GAUGE / 2 + RAIL_HEAD_W / 2;
export const SLEEPER_TOP = -0.17;        // relative to rail head
export const BALLAST_TOP = -0.22;
export const FORMATION = -0.78;          // terrain level under the ballast prism

// Tunnel bore cross-section (relative to rail head).
export const TUNNEL_HALF_W = 5.0;
export const TUNNEL_SPRING = 3.0;        // wall height before the semicircular arch starts
export const TUNNEL_CROWN = TUNNEL_SPRING + TUNNEL_HALF_W;
export const TUNNEL_COVER = 11.0;        // natural ground must be this far above the rail at the portal
export const PORTAL_HALF_W = 9.0;        // stone facade half-width; terrain quads inside it at the portal are omitted

// Lateral reach of the terrain on each side of the line.
export const TERRAIN_HALF_W = 2600;

// Ground data window used by grass/wheat: lateral offsets -128..128 m around the line.
export const GROUND_HALF_D = 128;
export const GROUND_COLS = 257;          // 1 m spacing laterally
export const GROUND_ROW_STEP = 2;        // metres along the line
export const GROUND_ROWS = CHUNK_LEN / GROUND_ROW_STEP + 1;

export const TREE = { SPRUCE: 0, PINE: 1, OAK: 2, POPLAR: 3, BUSH: 4 };
export const TREE_TYPES = 5;
export const TREE_STRIDE = 8;            // x, y, z (chunk-local), scale, yaw, tint, seed, horizonTan
export const TREE_CELL = 50;

// Spacing of the quarter-mile posts (also read by the trackside camera, which keeps clear of them).
export const MILE_QUARTER = 402.34;
// Telegraph poles along the line. The trackside camera frames one, so it needs the same figure.
export const POLE_SPACING = 46;
