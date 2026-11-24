import { describe, expect, it } from 'vitest';
import {
  computeDepthKey,
  gridToIso,
  gridToScreen,
  ISO_TILE_HEIGHT,
  ISO_TILE_WIDTH,
  isoToGrid,
  screenToGrid,
  type CameraTransform,
} from '../../src/game/rendering/isoMath';

describe('Isometric Coordinate Conversion (isoMath)', () => {
  it('projects origin (0, 0) to (0, 0)', () => {
    expect(gridToIso(0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('projects unit grid steps according to 2:1 diamond dimensions', () => {
    expect(gridToIso(1, 0)).toEqual({
      x: ISO_TILE_WIDTH / 2,
      y: ISO_TILE_HEIGHT / 2,
    });
    expect(gridToIso(0, 1)).toEqual({
      x: -ISO_TILE_WIDTH / 2,
      y: ISO_TILE_HEIGHT / 2,
    });
  });

  it('round-trips gridToIso and isoToGrid accurately for fractional coordinates', () => {
    const samples = [
      { x: 0, y: 0 },
      { x: 7.2, y: 7.95 },
      { x: 14.16, y: 3.16 },
      { x: 17.5, y: 12.25 },
    ];
    for (const pt of samples) {
      const iso = gridToIso(pt.x, pt.y);
      const back = isoToGrid(iso.x, iso.y);
      expect(back.x).toBeCloseTo(pt.x, 6);
      expect(back.y).toBeCloseTo(pt.y, 6);
    }
  });

  it('round-trips gridToScreen and screenToGrid under arbitrary pan and zoom', () => {
    const camera: CameraTransform = {
      panX: 112.5,
      panY: 318.2,
      zoom: 1.45,
      viewportWidth: 1440,
      viewportHeight: 900,
    };

    const gridPt = { x: 8.8, y: 7.95 };
    const screen = gridToScreen(gridPt.x, gridPt.y, camera, 0);
    const back = screenToGrid(screen.x, screen.y, camera);

    expect(back.x).toBeCloseTo(gridPt.x, 6);
    expect(back.y).toBeCloseTo(gridPt.y, 6);
  });

  it('orders southern/closer entities above northern/further entities via depth key', () => {
    const northBldg = computeDepthKey(7, 4);
    const centralRank = computeDepthKey(8.8, 7.0);
    const southMarket = computeDepthKey(6, 11);

    expect(northBldg).toBeLessThan(centralRank);
    expect(centralRank).toBeLessThan(southMarket);
  });
});
