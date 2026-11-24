import * as THREE from 'three';

/**
 * 1 simulation grid tile = 4.0 meters in Three.js 3D world space.
 * Grid (0..18, 0..18) centers around (9, 9) -> World (0, 0, 0).
 * Mapping:
 *   worldX = (gx - 9.0) * TILE_METERS
 *   worldZ = (gy - 9.0) * TILE_METERS
 *   worldY = elevation in meters (0 = asphalt road level)
 */
export const TILE_METERS = 4.0;
export const GRID_CENTER = 9.0;

export function gridToWorld3D(
  gx: number,
  gy: number,
  elevationMeters: number = 0
): THREE.Vector3 {
  return new THREE.Vector3(
    (gx - GRID_CENTER) * TILE_METERS,
    elevationMeters,
    (gy - GRID_CENTER) * TILE_METERS
  );
}

export function world3DToGrid(pos: THREE.Vector3): { x: number; y: number } {
  return {
    x: pos.x / TILE_METERS + GRID_CENTER,
    y: pos.z / TILE_METERS + GRID_CENTER,
  };
}
