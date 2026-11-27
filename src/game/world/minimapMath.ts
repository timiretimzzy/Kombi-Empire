/**
 * Kombi Empire — Pure-TS Minimap Coordinate Projection & Compass Math (KE-PLAY1 / FB-005)
 * ---------------------------------------------------------------------------------------
 * Shared deterministic math aligning Harare's 1:1 3D world frame with both Heading-Up
 * and North-Up 2D canvas minimap rendering.
 *
 * World Coordinate Frame:
 *   +X = East, -Z = North, +Z = South (Three.js Y-up right-handed)
 *   headingRad = 0       -> South (+Z)
 *   headingRad = +PI / 2 -> East  (+X)
 *   headingRad = +PI     -> North (-Z)
 *   headingRad = -PI / 2 -> West  (-X)
 *   Forward unit vector: f = (sin(headingRad), cos(headingRad))
 *   Left normal vector:  L = (cos(headingRad), -sin(headingRad))
 *   Right normal vector: R = (-cos(headingRad), sin(headingRad))
 *
 * Pure TypeScript domain module — ZERO DOM / Canvas / Three.js / non-deterministic RNG imports.
 */

export interface MinimapPoint {
  x: number;
  y: number;
}

/**
 * Projects a world-space offset `(dx, dz)` relative to the player's kombi into
 * canvas-center-relative `(x, y)` pixel offsets (`+x` right, `+y` down on 2D canvas).
 *
 * - North-Up (`headingUp === false`): East (`+dx`) -> `+x`, South (`+dz`) -> `+y`, North (`-dz`) -> `-y`.
 * - Heading-Up (`headingUp === true`):
 *   - Straight ahead `d * f` -> `(0, -d * scale)` (UP)
 *   - Directly left  `d * L` -> `(-d * scale, 0)` (LEFT)
 *   - Directly right `d * R` -> `(+d * scale, 0)` (RIGHT)
 *   - Directly behind `-d * f` -> `(0, +d * scale)` (DOWN)
 */
export function projectWorldToMinimap(
  dx: number,
  dz: number,
  headingRad: number,
  scale: number,
  headingUp: boolean
): MinimapPoint {
  if (!headingUp) {
    return {
      x: dx * scale,
      y: dz * scale,
    };
  }
  const cosH = Math.cos(headingRad);
  const sinH = Math.sin(headingRad);
  // x = dot(v, R) * scale = (-dx * cosH + dz * sinH) * scale
  // y = -dot(v, f) * scale = (-dx * sinH - dz * cosH) * scale
  return {
    x: (-dx * cosH + dz * sinH) * scale,
    y: (-dx * sinH - dz * cosH) * scale,
  };
}

/**
 * Returns the exact 2D canvas `ctx.rotate(angle)` radian value such that rotating a
 * North-Up canvas point `(dx * scale, dz * scale)` around `(0, 0)` yields the exact
 * same `(x, y)` as `projectWorldToMinimap(dx, dz, headingRad, scale, headingUp)`.
 *
 * Proof:
 *   `ctx.rotate(a)` maps `(u, v) -> (u cos(a) - v sin(a), u sin(a) + v cos(a))`.
 *   For `a = headingRad - Math.PI`:
 *     `cos(a) = -cos(headingRad)`, `sin(a) = -sin(headingRad)`
 *     `u' = -u cos(h) + v sin(h)`, `v' = -u sin(h) - v cos(h)` — exact identity.
 */
export function getMinimapRotationRad(headingRad: number, headingUp: boolean): number {
  if (!headingUp) return 0;
  return headingRad - Math.PI;
}

/**
 * Returns the polar angle (in radians, standard 2D canvas angle where `0` = right `(+1, 0)`,
 * `-PI / 2` = top `(0, -1)`, `+PI / 2` = bottom `(0, +1)`, `PI` = left `(-1, 0)`) on the
 * minimap ring where the `'N'` compass badge should sit, pointing toward world North `(0, -1)`.
 *
 * Guaranteed identity: `(Math.cos(a), Math.sin(a))` equals `projectWorldToMinimap(0, -1, headingRad, 1, headingUp)`.
 */
export function getMinimapNorthAngleRad(headingRad: number, headingUp: boolean): number {
  if (!headingUp) return -Math.PI / 2;
  // projectWorldToMinimap(0, -1, h, 1, true) = (-sin(h), cos(h))
  return Math.atan2(Math.cos(headingRad), -Math.sin(headingRad));
}
