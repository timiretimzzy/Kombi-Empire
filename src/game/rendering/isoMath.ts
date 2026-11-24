import type { GridPoint } from '../simulation/types';

export const ISO_TILE_WIDTH = 76;
export const ISO_TILE_HEIGHT = 38;

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface CameraTransform {
  /** World-space iso offset (pan center in iso pixels) */
  panX: number;
  panY: number;
  zoom: number;
  viewportWidth: number;
  viewportHeight: number;
}

/**
 * Projects floating-point grid coordinates (gx, gy) into unscaled 2:1 isometric space.
 */
export function gridToIso(
  gx: number,
  gy: number,
  tileW: number = ISO_TILE_WIDTH,
  tileH: number = ISO_TILE_HEIGHT
): ScreenPoint {
  return {
    x: (gx - gy) * (tileW / 2),
    y: (gx + gy) * (tileH / 2),
  };
}

/**
 * Exact inverse of gridToIso: converts unscaled isometric coordinates back to grid space.
 */
export function isoToGrid(
  isoX: number,
  isoY: number,
  tileW: number = ISO_TILE_WIDTH,
  tileH: number = ISO_TILE_HEIGHT
): GridPoint {
  const halfW = tileW / 2;
  const halfH = tileH / 2;
  const gx = (isoX / halfW + isoY / halfH) / 2;
  const gy = (isoY / halfH - isoX / halfW) / 2;
  return { x: gx, y: gy };
}

/**
 * Projects grid coordinates directly to viewport screen pixels given a camera transform.
 */
export function gridToScreen(
  gx: number,
  gy: number,
  camera: CameraTransform,
  elevationPx: number = 0
): ScreenPoint {
  const iso = gridToIso(gx, gy);
  return {
    x: (iso.x - camera.panX) * camera.zoom + camera.viewportWidth / 2,
    y:
      (iso.y - elevationPx - camera.panY) * camera.zoom +
      camera.viewportHeight / 2,
  };
}

/**
 * Converts viewport screen pixels back into continuous ground-plane grid coordinates.
 */
export function screenToGrid(
  screenX: number,
  screenY: number,
  camera: CameraTransform
): GridPoint {
  const isoX = (screenX - camera.viewportWidth / 2) / camera.zoom + camera.panX;
  const isoY = (screenY - camera.viewportHeight / 2) / camera.zoom + camera.panY;
  return isoToGrid(isoX, isoY);
}

/**
 * Returns the four screen-space diamond corners of an axis-aligned grid rectangle.
 */
export function getFootprintCorners(
  x: number,
  y: number,
  width: number,
  depth: number,
  camera: CameraTransform,
  elevationPx: number = 0
): { top: ScreenPoint; right: ScreenPoint; bottom: ScreenPoint; left: ScreenPoint } {
  return {
    top: gridToScreen(x, y, camera, elevationPx),
    right: gridToScreen(x + width, y, camera, elevationPx),
    bottom: gridToScreen(x + width, y + depth, camera, elevationPx),
    left: gridToScreen(x, y + depth, camera, elevationPx),
  };
}

/**
 * Painter's algorithm sort key: higher values render closer to the viewer (on top).
 */
export function computeDepthKey(gx: number, gy: number, layerBias: number = 0): number {
  return gx + gy + layerBias;
}
