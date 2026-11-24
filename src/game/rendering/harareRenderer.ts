import type { SimulationSnapshot } from '../simulation/engine';
import type {
  HarareMapData,
  RoadFeature,
  TileGroundType,
  WorldStructure,
} from '../simulation/harareMap';
import type { PedestrianAgent } from '../simulation/types';
import {
  computeDepthKey,
  getFootprintCorners,
  gridToScreen,
  type CameraTransform,
  type ScreenPoint,
} from './isoMath';
import { drawIsometricKombi, type HitBox } from './kombiRenderer';

export interface SelectionState {
  kind: 'vehicle' | 'rank' | null;
  id: string | null;
}

interface DrawableItem {
  depth: number;
  draw: () => void;
}

const TILE_PALETTE: Record<
  TileGroundType,
  { fill: string; stroke: string; edge: string }
> = {
  grass: { fill: '#5F8C52', stroke: 'rgba(36, 74, 42, 0.25)', edge: '#466C3C' },
  red_earth: { fill: '#A85E42', stroke: 'rgba(110, 56, 36, 0.25)', edge: '#84462F' },
  sidewalk: { fill: '#DFCFAF', stroke: 'rgba(130, 114, 88, 0.28)', edge: '#BEA984' },
  plaza: { fill: '#E8DAC0', stroke: 'rgba(155, 134, 102, 0.32)', edge: '#C7B492' },
  market_ground: { fill: '#CFA47C', stroke: 'rgba(138, 92, 58, 0.3)', edge: '#AD8058' },
  road_h: { fill: '#3A414E', stroke: 'rgba(30, 35, 45, 0.35)', edge: '#2A303C' },
  road_v: { fill: '#3A414E', stroke: 'rgba(30, 35, 45, 0.35)', edge: '#2A303C' },
  road_cross: { fill: '#363D49', stroke: 'rgba(30, 35, 45, 0.35)', edge: '#2A303C' },
  rank_apron: { fill: '#454C59', stroke: 'rgba(217, 138, 43, 0.32)', edge: '#333944' },
};

export class HarareCityRenderer {
  private lastHitBoxes: HitBox[] = [];
  private groundCacheCanvas: HTMLCanvasElement | null = null;
  private groundCacheOriginX = 0;
  private groundCacheOriginY = 0;
  private groundCacheScale = 2;

  public hitTest(screenX: number, screenY: number): HitBox | null {
    // Iterate in reverse render order (front-most object wins)
    for (let i = this.lastHitBoxes.length - 1; i >= 0; i -= 1) {
      const box = this.lastHitBoxes[i];
      const dx = (screenX - box.cx) / Math.max(1, box.rx);
      const dy = (screenY - box.cy) / Math.max(1, box.ry);
      if (dx * dx + dy * dy <= 1.0) {
        return box;
      }
    }
    return null;
  }

  private ensureGroundCache(map: HarareMapData): void {
    if (this.groundCacheCanvas) return;
    if (typeof document === 'undefined') return;

    const scale = this.groundCacheScale;
    const size = map.gridSize;
    // Total unscaled iso width = size * 76, height = size * 38 + base slab thickness + margins
    const logicalW = size * 76 + 120;
    const logicalH = size * 38 + 140;
    this.groundCacheOriginX = logicalW / 2;
    this.groundCacheOriginY = 40;

    const off = document.createElement('canvas');
    off.width = Math.ceil(logicalW * scale);
    off.height = Math.ceil(logicalH * scale);
    const octx = off.getContext('2d');
    if (!octx) return;

    octx.setTransform(scale, 0, 0, scale, 0, 0);

    // Camera positioned so iso (0,0) maps to (originX, originY) at zoom=1
    const staticCam: CameraTransform = {
      panX: 0,
      panY: 0,
      zoom: 1,
      viewportWidth: this.groundCacheOriginX * 2,
      viewportHeight: this.groundCacheOriginY * 2,
    };

    this.drawBaseSlab(octx, map.gridSize, staticCam);
    this.drawGroundTiles(octx, map, staticCam);
    this.drawStaticRoadMarkings(octx, map, staticCam);
    this.groundCacheCanvas = off;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    map: HarareMapData,
    snapshot: SimulationSnapshot,
    camera: CameraTransform,
    selection: SelectionState,
    hovered: SelectionState,
    timeSeconds: number
  ): void {
    const { viewportWidth: w, viewportHeight: h } = camera;
    this.lastHitBoxes = [];
    this.ensureGroundCache(map);

    // 1. Warm Harare Highveld Sky / Horizon Backdrop
    this.drawBackdrop(ctx, w, h, snapshot.daylightFactor);

    // 2. Blit cached Isometric Ground Slab + Tiles + Static Road Markings in 1 draw call
    if (this.groundCacheCanvas) {
      const originScreen = gridToScreen(0, 0, camera, 0);
      const drawX = originScreen.x - this.groundCacheOriginX * camera.zoom;
      const drawY = originScreen.y - this.groundCacheOriginY * camera.zoom;
      const drawW = (this.groundCacheCanvas.width / this.groundCacheScale) * camera.zoom;
      const drawH = (this.groundCacheCanvas.height / this.groundCacheScale) * camera.zoom;
      ctx.drawImage(this.groundCacheCanvas, drawX, drawY, drawW, drawH);
    } else {
      this.drawBaseSlab(ctx, map.gridSize, camera);
      this.drawGroundTiles(ctx, map, camera);
      this.drawStaticRoadMarkings(ctx, map, camera);
    }

    // 3. Dynamic Rank Loading Bay Highlights
    this.drawRankBayOverlays(ctx, snapshot, camera);

    // 4. Selected Kombi Route Overlay (crisp animated corridor path on asphalt)
    if (selection.kind === 'vehicle' && selection.id) {
      const selectedVehicle = snapshot.fleet.find((v) => v.id === selection.id);
      if (selectedVehicle) {
        const route = snapshot.routes.find(
          (r) => r.id === selectedVehicle.assignedRouteId
        );
        if (route) {
          this.drawRouteHighlight(
            ctx,
            route.waypoints,
            selectedVehicle.customization.stripeColor,
            camera,
            timeSeconds
          );
        }
      }
    }

    // 5. Build Depth-Sorted Scene Queue (Buildings, Rank Canopy, Market, Trees, Pedestrians, Kombis)
    const drawables: DrawableItem[] = [];

    for (const s of map.structures) {
      // Depth key anchored to front-most corner of footprint
      const depth = computeDepthKey(
        s.x + s.width * 0.85,
        s.y + s.depth * 0.85,
        s.kind === 'street_lamp' ? 0.15 : 0
      );
      drawables.push({
        depth,
        draw: () => {
          const hit = this.drawStructure(
            ctx,
            s,
            camera,
            snapshot,
            selection,
            hovered,
            timeSeconds
          );
          if (hit) {
            this.lastHitBoxes.push(hit);
          }
        },
      });
    }

    for (const ped of snapshot.pedestrians) {
      drawables.push({
        depth: computeDepthKey(ped.x, ped.y, 0.05),
        draw: () => this.drawPedestrian(ctx, ped, camera),
      });
    }

    for (const vehicle of snapshot.fleet) {
      drawables.push({
        depth: computeDepthKey(vehicle.position.x, vehicle.position.y, 0.25),
        draw: () => {
          const hit = drawIsometricKombi(ctx, vehicle, camera, {
            selected: selection.kind === 'vehicle' && selection.id === vehicle.id,
            hovered: hovered.kind === 'vehicle' && hovered.id === vehicle.id,
            daylightFactor: snapshot.daylightFactor,
            timeSeconds,
          });
          this.lastHitBoxes.push(hit);
        },
      });
    }

    // Sort back-to-front
    drawables.sort((a, b) => a.depth - b.depth);
    for (const item of drawables) {
      item.draw();
    }

    // 6. Atmospheric Day/Night Warm-to-Midnight Grading Overlay
    this.drawAtmosphericGrading(ctx, w, h, snapshot.daylightFactor);
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    daylight: number
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (daylight > 0.78) {
      grad.addColorStop(0, '#182840');
      grad.addColorStop(0.52, '#243854');
      grad.addColorStop(1, '#172336');
    } else if (daylight > 0.5) {
      grad.addColorStop(0, '#1A243C');
      grad.addColorStop(0.58, '#382D42');
      grad.addColorStop(1, '#231D2E');
    } else {
      grad.addColorStop(0, '#0C1524');
      grad.addColorStop(1, '#132036');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  private drawBaseSlab(
    ctx: CanvasRenderingContext2D,
    gridSize: number,
    camera: CameraTransform
  ): void {
    const c = getFootprintCorners(0, 0, gridSize, gridSize, camera, 0);
    const thickness = 22 * camera.zoom;

    // Drop shadow beneath the isometric Harare district diorama
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c.left.x, c.left.y + thickness + 12 * camera.zoom);
    ctx.lineTo(c.bottom.x, c.bottom.y + thickness + 16 * camera.zoom);
    ctx.lineTo(c.right.x, c.right.y + thickness + 12 * camera.zoom);
    ctx.lineTo(c.top.x, c.top.y + thickness + 12 * camera.zoom);
    ctx.closePath();
    ctx.fillStyle = 'rgba(7, 12, 22, 0.42)';
    ctx.fill();

    // Left earth strata cliff (Zimbabwe terracotta red soil)
    ctx.beginPath();
    ctx.moveTo(c.left.x, c.left.y);
    ctx.lineTo(c.bottom.x, c.bottom.y);
    ctx.lineTo(c.bottom.x, c.bottom.y + thickness);
    ctx.lineTo(c.left.x, c.left.y + thickness);
    ctx.closePath();
    ctx.fillStyle = '#7C3E2A';
    ctx.fill();

    // Right earth strata cliff (deeper shade)
    ctx.beginPath();
    ctx.moveTo(c.bottom.x, c.bottom.y);
    ctx.lineTo(c.right.x, c.right.y);
    ctx.lineTo(c.right.x, c.right.y + thickness);
    ctx.lineTo(c.bottom.x, c.bottom.y + thickness);
    ctx.closePath();
    ctx.fillStyle = '#5E2D1E';
    ctx.fill();
    ctx.restore();
  }

  private drawGroundTiles(
    ctx: CanvasRenderingContext2D,
    map: HarareMapData,
    camera: CameraTransform
  ): void {
    const size = map.gridSize;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const type = map.tiles[y][x];
        const palette = TILE_PALETTE[type];
        const corners = getFootprintCorners(x, y, 1, 1, camera, 0);

        ctx.beginPath();
        ctx.moveTo(corners.top.x, corners.top.y);
        ctx.lineTo(corners.right.x, corners.right.y);
        ctx.lineTo(corners.bottom.x, corners.bottom.y);
        ctx.lineTo(corners.left.x, corners.left.y);
        ctx.closePath();

        // Subtle checkerboard tonal richness on grass & sidewalks
        let fill = palette.fill;
        if ((x + y) % 2 === 1 && (type === 'grass' || type === 'sidewalk')) {
          fill = type === 'grass' ? '#5A854D' : '#D9C8A6';
        }
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = palette.stroke;
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // Scattered purple jacaranda petals on park/sidewalk tiles near trees
        if (type === 'grass' && x >= 9 && x <= 12 && y >= 10 && y <= 12) {
          ctx.fillStyle = 'rgba(154, 118, 214, 0.45)';
          const center = gridToScreen(x + 0.5, y + 0.5, camera, 0);
          ctx.beginPath();
          ctx.ellipse(
            center.x,
            center.y,
            6 * camera.zoom,
            3 * camera.zoom,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      }
    }
  }

  private drawStaticRoadMarkings(
    ctx: CanvasRenderingContext2D,
    map: HarareMapData,
    camera: CameraTransform
  ): void {
    const z = camera.zoom;
    ctx.save();

    // Dashed ivory centerlines on horizontal avenues (y = 3, 8, 14)
    for (const row of [3, 8, 14]) {
      for (let x = 3; x <= 14; x += 1) {
        if (x === 3 || x === 14) continue;
        if (row === 8 && x >= 6 && x <= 11) continue; // Rank apron has bay lines instead
        const p1 = gridToScreen(x + 0.2, row + 0.5, camera, 0);
        const p2 = gridToScreen(x + 0.8, row + 0.5, camera, 0);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = 'rgba(249, 245, 235, 0.72)';
        ctx.lineWidth = 1.6 * z;
        ctx.stroke();
      }
    }

    // Dashed ivory centerlines on vertical avenues (x = 3, 14)
    for (const col of [3, 14]) {
      for (let y = 3; y <= 14; y += 1) {
        if (y === 3 || y === 8 || y === 14) continue;
        const p1 = gridToScreen(col + 0.5, y + 0.2, camera, 0);
        const p2 = gridToScreen(col + 0.5, y + 0.8, camera, 0);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = 'rgba(249, 245, 235, 0.72)';
        ctx.lineWidth = 1.6 * z;
        ctx.stroke();
      }
    }

    // Yellow Zimbabwean commuter rank curb along apron (x=6..11, y=8)
    const curbA = gridToScreen(6, 8.02, camera, 0);
    const curbB = gridToScreen(12, 8.02, camera, 0);
    ctx.beginPath();
    ctx.moveTo(curbA.x, curbA.y);
    ctx.lineTo(curbB.x, curbB.y);
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 2.6 * z;
    ctx.stroke();

    // Zebra Crossings & Speed Humps
    for (const feat of map.roadFeatures) {
      this.drawRoadFeature(ctx, feat, camera);
    }

    ctx.restore();
  }

  private drawRankBayOverlays(
    ctx: CanvasRenderingContext2D,
    snapshot: SimulationSnapshot,
    camera: CameraTransform
  ): void {
    const z = camera.zoom;
    ctx.save();

    // Draw 3 numbered Rank Loading Bays on apron
    for (const bay of snapshot.rank.bays) {
      const bayCorners = getFootprintCorners(
        bay.tile.x - 0.55,
        bay.tile.y - 0.3,
        1.1,
        0.65,
        camera,
        0
      );
      ctx.beginPath();
      ctx.moveTo(bayCorners.top.x, bayCorners.top.y);
      ctx.lineTo(bayCorners.right.x, bayCorners.right.y);
      ctx.lineTo(bayCorners.bottom.x, bayCorners.bottom.y);
      ctx.lineTo(bayCorners.left.x, bayCorners.left.y);
      ctx.closePath();
      ctx.fillStyle = bay.occupiedByVehicleId
        ? 'rgba(217, 138, 43, 0.24)'
        : 'rgba(249, 245, 235, 0.08)';
      ctx.fill();
      ctx.strokeStyle = '#D98A2B';
      ctx.lineWidth = 1.5 * z;
      ctx.stroke();

      const labelPos = gridToScreen(bay.tile.x, bay.tile.y + 0.42, camera, 0);
      ctx.font = `700 ${Math.max(8, Math.round(9 * z))}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = '#F2C14E';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`BAY ${bay.bayNumber}`, labelPos.x, labelPos.y);
    }

    ctx.restore();
  }

  private drawRoadFeature(
    ctx: CanvasRenderingContext2D,
    feat: RoadFeature,
    camera: CameraTransform
  ): void {
    const z = camera.zoom;
    if (feat.kind === 'zebra_h') {
      ctx.strokeStyle = 'rgba(249, 245, 235, 0.85)';
      ctx.lineWidth = 2.2 * z;
      for (let i = 0; i < 4; i += 1) {
        const yOff = 0.18 + i * 0.21;
        const a = gridToScreen(feat.x - 0.14, feat.y + yOff, camera, 0);
        const b = gridToScreen(feat.x + 0.14, feat.y + yOff, camera, 0);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (feat.kind === 'zebra_v') {
      ctx.strokeStyle = 'rgba(249, 245, 235, 0.85)';
      ctx.lineWidth = 2.2 * z;
      for (let i = 0; i < 4; i += 1) {
        const xOff = 0.18 + i * 0.21;
        const a = gridToScreen(feat.x + xOff, feat.y - 0.14, camera, 0);
        const b = gridToScreen(feat.x + xOff, feat.y + 0.14, camera, 0);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (feat.kind === 'speed_hump_h') {
      const a = gridToScreen(feat.x, feat.y + 0.1, camera, 0);
      const b = gridToScreen(feat.x, feat.y + 0.9, camera, 0);
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 3.2 * z;
      ctx.setLineDash([4 * z, 4 * z]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  private drawRouteHighlight(
    ctx: CanvasRenderingContext2D,
    waypoints: { x: number; y: number }[],
    color: string,
    camera: CameraTransform,
    timeSeconds: number
  ): void {
    if (waypoints.length < 2) return;
    ctx.save();
    ctx.beginPath();
    const first = gridToScreen(waypoints[0].x, waypoints[0].y, camera, 1.5);
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < waypoints.length; i += 1) {
      const pt = gridToScreen(waypoints[i].x, waypoints[i].y, camera, 1.5);
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 4 * camera.zoom;
    ctx.setLineDash([10 * camera.zoom, 7 * camera.zoom]);
    ctx.lineDashOffset = -timeSeconds * 36 * camera.zoom;
    ctx.stroke();
    ctx.restore();
  }

  private drawStructure(
    ctx: CanvasRenderingContext2D,
    s: WorldStructure,
    camera: CameraTransform,
    snapshot: SimulationSnapshot,
    selection: SelectionState,
    hovered: SelectionState,
    timeSeconds: number
  ): HitBox | null {
    switch (s.kind) {
      case 'rank_canopy':
        return this.drawRankCanopy(
          ctx,
          s,
          camera,
          snapshot,
          selection.kind === 'rank' && selection.id === s.rankId,
          hovered.kind === 'rank' && hovered.id === s.rankId,
          timeSeconds
        );
      case 'marshal_booth':
        this.drawExtrudedBox(
          ctx,
          s.x,
          s.y,
          s.width,
          s.depth,
          s.heightPx,
          camera,
          s.wallColor ?? '#F2E7CF',
          s.roofColor ?? '#132036',
          s.accentColor ?? '#D98A2B',
          { windows: 1, stories: 1, daylight: snapshot.daylightFactor }
        );
        return null;
      case 'cbd_tower':
        this.drawExtrudedBox(
          ctx,
          s.x,
          s.y,
          s.width,
          s.depth,
          s.heightPx,
          camera,
          s.wallColor ?? '#DEC9A6',
          s.roofColor ?? '#2A3B54',
          s.accentColor ?? '#B84A32',
          {
            windows: 4,
            stories: 5,
            sunBreakers: true,
            rooftopDetails: true,
            label: s.label,
            daylight: snapshot.daylightFactor,
          }
        );
        return null;
      case 'commercial_shop':
      case 'bakery_cafe':
      case 'auto_spares':
      case 'mobile_money_kiosk':
        this.drawExtrudedBox(
          ctx,
          s.x,
          s.y,
          s.width,
          s.depth,
          s.heightPx,
          camera,
          s.wallColor ?? '#D5C4A1',
          s.roofColor ?? '#B84A32',
          s.accentColor ?? '#D98A2B',
          {
            windows: 3,
            stories: s.heightPx > 45 ? 2 : 1,
            awning: true,
            label: s.label,
            daylight: snapshot.daylightFactor,
          }
        );
        return null;
      case 'residential_flat':
        this.drawExtrudedBox(
          ctx,
          s.x,
          s.y,
          s.width,
          s.depth,
          s.heightPx,
          camera,
          s.wallColor ?? '#E3D0AE',
          s.roofColor ?? '#B84A32',
          s.accentColor ?? '#2D6A4F',
          {
            windows: 3,
            stories: 3,
            sunBreakers: true,
            daylight: snapshot.daylightFactor,
          }
        );
        return null;
      case 'market_stall':
        this.drawMarketStall(ctx, s, camera);
        return null;
      case 'vendor_umbrella':
        this.drawVendorUmbrella(ctx, s, camera);
        return null;
      case 'bus_shelter':
        this.drawBusShelter(ctx, s, camera);
        return null;
      case 'billboard':
        this.drawBillboard(ctx, s, camera);
        return null;
      case 'jacaranda_tree':
        this.drawTree(ctx, s, camera, 'jacaranda');
        return null;
      case 'acacia_tree':
        this.drawTree(ctx, s, camera, 'acacia');
        return null;
      case 'street_lamp':
        this.drawStreetLamp(ctx, s, camera, snapshot.daylightFactor);
        return null;
    }
  }

  private drawRankCanopy(
    ctx: CanvasRenderingContext2D,
    s: WorldStructure,
    camera: CameraTransform,
    snapshot: SimulationSnapshot,
    selected: boolean,
    hovered: boolean,
    timeSeconds: number
  ): HitBox {
    const z = camera.zoom;
    const base = getFootprintCorners(s.x, s.y, s.width, s.depth, camera, 0);
    const roof = getFootprintCorners(
      s.x - 0.08,
      s.y - 0.08,
      s.width + 0.16,
      s.depth + 0.16,
      camera,
      s.heightPx
    );

    ctx.save();

    // Platform Highlight when selected or hovered
    if (selected || hovered) {
      ctx.beginPath();
      ctx.moveTo(base.top.x, base.top.y);
      ctx.lineTo(base.right.x, base.right.y);
      ctx.lineTo(base.bottom.x, base.bottom.y);
      ctx.lineTo(base.left.x, base.left.y);
      ctx.closePath();
      ctx.fillStyle = selected
        ? 'rgba(217, 138, 43, 0.28)'
        : 'rgba(249, 245, 235, 0.16)';
      ctx.fill();
      ctx.strokeStyle = selected ? '#F2B84B' : '#F9F5EB';
      ctx.lineWidth = (selected ? 2.6 : 1.6) * z;
      ctx.stroke();
    }

    // Canopy Ground Shadow
    ctx.beginPath();
    ctx.moveTo(base.top.x + 12 * z, base.top.y + 6 * z);
    ctx.lineTo(base.right.x + 14 * z, base.right.y + 6 * z);
    ctx.lineTo(base.bottom.x + 12 * z, base.bottom.y + 8 * z);
    ctx.lineTo(base.left.x + 8 * z, base.left.y + 6 * z);
    ctx.closePath();
    ctx.fillStyle = 'rgba(15, 23, 38, 0.24)';
    ctx.fill();

    // Waiting commuter dots clustered neatly inside the 3 bays under the canopy
    for (const bay of snapshot.rank.bays) {
      const count = Math.min(8, Math.max(2, Math.floor(bay.waitingPassengers / 3)));
      for (let i = 0; i < count; i += 1) {
        const px = bay.tile.x - 0.35 + (i % 4) * 0.22;
        const py = s.y + s.depth - 0.25 - Math.floor(i / 4) * 0.22;
        const pt = gridToScreen(px, py, camera, 0);
        const bob = Math.sin(timeSeconds * 3 + i * 1.4 + bay.bayNumber) * 0.6 * z;
        ctx.fillStyle = i % 2 === 0 ? '#D98A2B' : '#2D6A4F';
        ctx.fillRect(pt.x - 1.5 * z, pt.y - 6 * z + bob, 3 * z, 4.5 * z);
        ctx.fillStyle = '#5A3825';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - 7.5 * z + bob, 1.8 * z, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Steel Support Pillars (4 pairs along the platform)
    ctx.strokeStyle = '#24344D';
    ctx.lineWidth = 3 * z;
    for (let i = 0; i <= 3; i += 1) {
      const t = i / 3;
      const gx = s.x + 0.15 + t * (s.width - 0.3);
      for (const gy of [s.y + 0.18, s.y + s.depth - 0.18]) {
        const foot = gridToScreen(gx, gy, camera, 0);
        const top = gridToScreen(gx, gy, camera, s.heightPx);
        ctx.beginPath();
        ctx.moveTo(foot.x, foot.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
      }
    }

    // Fascia Signboard Beam (Front-South edge facing the apron)
    const fasciaH = 8 * z;
    ctx.beginPath();
    ctx.moveTo(roof.left.x, roof.left.y);
    ctx.lineTo(roof.bottom.x, roof.bottom.y);
    ctx.lineTo(roof.bottom.x, roof.bottom.y + fasciaH);
    ctx.lineTo(roof.left.x, roof.left.y + fasciaH);
    ctx.closePath();
    ctx.fillStyle = '#132036';
    ctx.fill();

    // Warm Ochre accent trim stripe on fascia
    ctx.beginPath();
    ctx.moveTo(roof.left.x, roof.left.y + fasciaH - 1.8 * z);
    ctx.lineTo(roof.bottom.x, roof.bottom.y + fasciaH - 1.8 * z);
    ctx.strokeStyle = '#D98A2B';
    ctx.lineWidth = 2.2 * z;
    ctx.stroke();

    // Right end fascia
    ctx.beginPath();
    ctx.moveTo(roof.bottom.x, roof.bottom.y);
    ctx.lineTo(roof.right.x, roof.right.y);
    ctx.lineTo(roof.right.x, roof.right.y + fasciaH);
    ctx.lineTo(roof.bottom.x, roof.bottom.y + fasciaH);
    ctx.closePath();
    ctx.fillStyle = '#0E1829';
    ctx.fill();

    // Corrugated Terracotta Pitched Roof Deck
    ctx.beginPath();
    ctx.moveTo(roof.top.x, roof.top.y);
    ctx.lineTo(roof.right.x, roof.right.y);
    ctx.lineTo(roof.bottom.x, roof.bottom.y);
    ctx.lineTo(roof.left.x, roof.left.y);
    ctx.closePath();
    ctx.fillStyle = '#B84A32';
    ctx.fill();
    ctx.strokeStyle = '#823120';
    ctx.lineWidth = 1.2 * z;
    ctx.stroke();

    // Corrugation ribs across the rank canopy roof
    ctx.strokeStyle = 'rgba(249, 245, 235, 0.2)';
    ctx.lineWidth = 1 * z;
    const ribs = 14;
    for (let i = 1; i < ribs; i += 1) {
      const f = i / ribs;
      const a = {
        x: roof.top.x + (roof.right.x - roof.top.x) * f,
        y: roof.top.y + (roof.right.y - roof.top.y) * f,
      };
      const b = {
        x: roof.left.x + (roof.bottom.x - roof.left.x) * f,
        y: roof.left.y + (roof.bottom.y - roof.left.y) * f,
      };
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Floating Crisp Landmark Sign Badge above Rank Canopy
    const badgeX = (roof.top.x + roof.bottom.x) / 2;
    const badgeY = (roof.top.y + roof.right.y) / 2 - 14 * z;
    const totalWaiting = Math.round(
      snapshot.rank.bays.reduce((sum, b) => sum + b.waitingPassengers, 0)
    );
    const title = `CENTRAL KOMBI RANK · ${totalWaiting} WAITING`;
    ctx.font = `700 ${Math.max(9, Math.round(10.5 * z))}px "Segoe UI", system-ui, sans-serif`;
    const tw = ctx.measureText(title).width;
    const pw = tw + 16 * z;
    const ph = 18 * z;
    ctx.fillStyle = selected
      ? 'rgba(217, 138, 43, 0.96)'
      : 'rgba(19, 32, 54, 0.9)';
    ctx.beginPath();
    ctx.roundRect(badgeX - pw / 2, badgeY - ph / 2, pw, ph, 6 * z);
    ctx.fill();
    ctx.strokeStyle = selected ? '#F9F5EB' : '#D98A2B';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = selected ? '#132036' : '#F9F5EB';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, badgeX, badgeY + 0.5);

    ctx.restore();

    return {
      kind: 'rank',
      id: s.rankId ?? 'rank-harare-central',
      cx: (roof.left.x + roof.right.x) / 2,
      cy: (roof.top.y + base.bottom.y) / 2,
      rx: Math.abs(roof.right.x - roof.left.x) * 0.45,
      ry: Math.abs(base.bottom.y - roof.top.y) * 0.52,
    };
  }

  private drawExtrudedBox(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    depth: number,
    heightPx: number,
    camera: CameraTransform,
    wallColor: string,
    roofColor: string,
    accentColor: string,
    opts: {
      windows: number;
      stories: number;
      sunBreakers?: boolean;
      awning?: boolean;
      rooftopDetails?: boolean;
      label?: string;
      daylight: number;
    }
  ): void {
    const z = camera.zoom;
    const base = getFootprintCorners(x, y, width, depth, camera, 0);
    const top = getFootprintCorners(x, y, width, depth, camera, heightPx);

    ctx.save();

    // Soft architectural ground shadow
    ctx.beginPath();
    ctx.moveTo(base.right.x, base.right.y);
    ctx.lineTo(base.right.x + heightPx * 0.22 * z, base.right.y + heightPx * 0.1 * z);
    ctx.lineTo(base.bottom.x + heightPx * 0.22 * z, base.bottom.y + heightPx * 0.1 * z);
    ctx.lineTo(base.bottom.x, base.bottom.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(13, 21, 36, 0.22)';
    ctx.fill();

    // Left-South Wall (warm shadow side)
    ctx.beginPath();
    ctx.moveTo(base.left.x, base.left.y);
    ctx.lineTo(base.bottom.x, base.bottom.y);
    ctx.lineTo(top.bottom.x, top.bottom.y);
    ctx.lineTo(top.left.x, top.left.y);
    ctx.closePath();
    ctx.fillStyle = adjustBrightness(wallColor, -14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(19, 32, 54, 0.35)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Right-South Wall (sunlit facade)
    ctx.beginPath();
    ctx.moveTo(base.bottom.x, base.bottom.y);
    ctx.lineTo(base.right.x, base.right.y);
    ctx.lineTo(top.right.x, top.right.y);
    ctx.lineTo(top.bottom.x, top.bottom.y);
    ctx.closePath();
    ctx.fillStyle = wallColor;
    ctx.fill();
    ctx.stroke();

    // Windows on both facades
    const windowColor =
      opts.daylight < 0.65 ? '#F6D379' : 'rgba(26, 46, 74, 0.78)';
    this.drawFacadeWindows(
      ctx,
      base.left,
      base.bottom,
      top.left,
      top.bottom,
      opts.stories,
      opts.windows,
      windowColor
    );
    this.drawFacadeWindows(
      ctx,
      base.bottom,
      base.right,
      top.bottom,
      top.right,
      opts.stories,
      opts.windows,
      windowColor
    );

    // Modernist Harare Horizontal Sun-Breaker Bands
    if (opts.sunBreakers) {
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2.2 * z;
      for (let st = 1; st < opts.stories; st += 1) {
        const v = st / opts.stories;
        const pL = lerpPt(base.left, top.left, v);
        const pB = lerpPt(base.bottom, top.bottom, v);
        const pR = lerpPt(base.right, top.right, v);
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pB.x, pB.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.stroke();
      }
    }

    // Ground-floor shopfront striped awning
    if (opts.awning) {
      const a1 = lerpPt(base.left, top.left, 0.36);
      const a2 = lerpPt(base.bottom, top.bottom, 0.36);
      const a3 = { x: a2.x - 5 * z, y: a2.y + 4 * z };
      const a4 = { x: a1.x - 5 * z, y: a1.y + 4 * z };
      ctx.beginPath();
      ctx.moveTo(a1.x, a1.y);
      ctx.lineTo(a2.x, a2.y);
      ctx.lineTo(a3.x, a3.y);
      ctx.lineTo(a4.x, a4.y);
      ctx.closePath();
      ctx.fillStyle = accentColor;
      ctx.fill();
    }

    // Roof Parapet
    ctx.beginPath();
    ctx.moveTo(top.top.x, top.top.y);
    ctx.lineTo(top.right.x, top.right.y);
    ctx.lineTo(top.bottom.x, top.bottom.y);
    ctx.lineTo(top.left.x, top.left.y);
    ctx.closePath();
    ctx.fillStyle = roofColor;
    ctx.fill();
    ctx.strokeStyle = 'rgba(249, 245, 235, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Rooftop details (water tank / AC / comms mast on CBD towers)
    if (opts.rooftopDetails) {
      const mid = gridToScreen(
        x + width * 0.5,
        y + depth * 0.5,
        camera,
        heightPx + 2
      );
      ctx.fillStyle = '#3B4D67';
      ctx.fillRect(mid.x - 8 * z, mid.y - 8 * z, 16 * z, 9 * z);
      ctx.strokeStyle = '#D98A2B';
      ctx.lineWidth = 1.6 * z;
      ctx.beginPath();
      ctx.moveTo(mid.x + 5 * z, mid.y - 8 * z);
      ctx.lineTo(mid.x + 5 * z, mid.y - 26 * z);
      ctx.stroke();
    }

    // Subtle Crisp Facade Signboard Label on key Harare shops/towers
    if (opts.label && z >= 0.78) {
      const signPos = lerpPt(top.top, top.bottom, 0.52);
      ctx.font = `700 ${Math.max(7, Math.round(7.5 * z))}px "Segoe UI", system-ui, sans-serif`;
      const tw = ctx.measureText(opts.label).width + 8 * z;
      const th = 11 * z;
      ctx.fillStyle = 'rgba(19, 32, 54, 0.86)';
      ctx.fillRect(signPos.x - tw / 2, signPos.y - th / 2, tw, th);
      ctx.fillStyle = '#F9F5EB';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.label, signPos.x, signPos.y + 0.5);
    }

    ctx.restore();
  }

  private drawFacadeWindows(
    ctx: CanvasRenderingContext2D,
    b0: ScreenPoint,
    b1: ScreenPoint,
    t0: ScreenPoint,
    t1: ScreenPoint,
    stories: number,
    cols: number,
    color: string
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let s = 0; s < stories; s += 1) {
      const v0 = (s + 0.25) / stories;
      const v1 = (s + 0.72) / stories;
      for (let c = 0; c < cols; c += 1) {
        const u0 = (c + 0.2) / cols;
        const u1 = (c + 0.75) / cols;
        const p1 = biLerp(b0, b1, t0, t1, u0, v0);
        const p2 = biLerp(b0, b1, t0, t1, u1, v0);
        const p3 = biLerp(b0, b1, t0, t1, u1, v1);
        const p4 = biLerp(b0, b1, t0, t1, u0, v1);
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
      }
    }
    ctx.fill();
  }

  private drawMarketStall(
    ctx: CanvasRenderingContext2D,
    s: WorldStructure,
    camera: CameraTransform
  ): void {
    const z = camera.zoom;
    const base = getFootprintCorners(s.x, s.y, s.width, s.depth, camera, 0);
    const roof = getFootprintCorners(s.x, s.y, s.width, s.depth, camera, s.heightPx);

    ctx.save();
    // Timber posts
    ctx.strokeStyle = '#5C3D28';
    ctx.lineWidth = 2 * z;
    for (const [b, t] of [
      [base.top, roof.top],
      [base.right, roof.right],
      [base.bottom, roof.bottom],
      [base.left, roof.left],
    ]) {
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(t.x, t.y);
      ctx.stroke();
    }

    // Produce crates under the stall (tomatoes, greens, maize)
    const crateCenter = gridToScreen(s.x + s.width * 0.5, s.y + s.depth * 0.5, camera, 3);
    ctx.fillStyle = '#C94A38';
    ctx.fillRect(crateCenter.x - 8 * z, crateCenter.y - 3 * z, 5 * z, 4 * z);
    ctx.fillStyle = '#2D6A4F';
    ctx.fillRect(crateCenter.x - 2 * z, crateCenter.y - 2 * z, 5 * z, 4 * z);
    ctx.fillStyle = '#E5B442';
    ctx.fillRect(crateCenter.x + 4 * z, crateCenter.y - 3 * z, 5 * z, 4 * z);

    // Colorful tarpaulin roof
    ctx.beginPath();
    ctx.moveTo(roof.top.x, roof.top.y - 2 * z);
    ctx.lineTo(roof.right.x, roof.right.y);
    ctx.lineTo(roof.bottom.x, roof.bottom.y);
    ctx.lineTo(roof.left.x, roof.left.y);
    ctx.closePath();
    ctx.fillStyle = s.roofColor ?? '#D98A2B';
    ctx.fill();
    ctx.strokeStyle = s.accentColor ?? '#F9F5EB';
    ctx.lineWidth = 1.4 * z;
    ctx.stroke();
    ctx.restore();
  }

  private drawVendorUmbrella(
    ctx: CanvasRenderingContext2D,
    s: WorldStructure,
    camera: CameraTransform
  ): void {
    const z = camera.zoom;
    const base = gridToScreen(s.x + 0.35, s.y + 0.35, camera, 0);
    const top = gridToScreen(s.x + 0.35, s.y + 0.35, camera, s.heightPx);

    ctx.save();
    // Shadow
    ctx.fillStyle = 'rgba(19, 32, 54, 0.25)';
    ctx.beginPath();
    ctx.ellipse(base.x + 2 * z, base.y + 2 * z, 11 * z, 5.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pole
    ctx.strokeStyle = '#3B3F4A';
    ctx.lineWidth = 1.6 * z;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();

    // Striped canopy dome
    ctx.beginPath();
    ctx.ellipse(top.x, top.y + 2 * z, 12 * z, 6.5 * z, 0, 0, Math.PI * 2);
    ctx.fillStyle = s.roofColor ?? '#D98A2B';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(top.x, top.y - 4 * z);
    ctx.lineTo(top.x - 10 * z, top.y + 3 * z);
    ctx.lineTo(top.x - 3 * z, top.y + 7 * z);
    ctx.closePath();
    ctx.fillStyle = s.accentColor ?? '#F9F5EB';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(top.x, top.y - 4 * z);
    ctx.lineTo(top.x + 10 * z, top.y + 3 * z);
    ctx.lineTo(top.x + 3 * z, top.y + 7 * z);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawBusShelter(
    ctx: CanvasRenderingContext2D,
    s: WorldStructure,
    camera: CameraTransform
  ): void {
    const z = camera.zoom;
    const base = getFootprintCorners(s.x, s.y, s.width, s.depth, camera, 0);
    const roof = getFootprintCorners(s.x, s.y, s.width, s.depth, camera, s.heightPx);

    ctx.save();
    ctx.strokeStyle = '#1E2D45';
    ctx.lineWidth = 2 * z;
    ctx.beginPath();
    ctx.moveTo(base.top.x, base.top.y);
    ctx.lineTo(roof.top.x, roof.top.y);
    ctx.moveTo(base.right.x, base.right.y);
    ctx.lineTo(roof.right.x, roof.right.y);
    ctx.stroke();

    // Back translucent panel
    ctx.beginPath();
    ctx.moveTo(base.top.x, base.top.y);
    ctx.lineTo(base.right.x, base.right.y);
    ctx.lineTo(roof.right.x, roof.right.y);
    ctx.lineTo(roof.top.x, roof.top.y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(217, 138, 43, 0.35)';
    ctx.fill();

    // Roof
    ctx.beginPath();
    ctx.moveTo(roof.top.x, roof.top.y);
    ctx.lineTo(roof.right.x, roof.right.y);
    ctx.lineTo(roof.bottom.x, roof.bottom.y);
    ctx.lineTo(roof.left.x, roof.left.y);
    ctx.closePath();
    ctx.fillStyle = s.roofColor ?? '#132036';
    ctx.fill();
    ctx.restore();
  }

  private drawBillboard(
    ctx: CanvasRenderingContext2D,
    s: WorldStructure,
    camera: CameraTransform
  ): void {
    const z = camera.zoom;
    const p1 = gridToScreen(s.x, s.y, camera, 0);
    const p2 = gridToScreen(s.x + s.width, s.y, camera, 0);
    const t1 = gridToScreen(s.x, s.y, camera, s.heightPx);
    const t2 = gridToScreen(s.x + s.width, s.y, camera, s.heightPx);
    const b1 = gridToScreen(s.x, s.y, camera, s.heightPx * 0.45);
    const b2 = gridToScreen(s.x + s.width, s.y, camera, s.heightPx * 0.45);

    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4 * z;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.moveTo(p2.x, p2.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(b1.x, b1.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.closePath();
    ctx.fillStyle = s.wallColor ?? '#132036';
    ctx.fill();
    ctx.strokeStyle = s.accentColor ?? '#D98A2B';
    ctx.lineWidth = 1.8 * z;
    ctx.stroke();

    if (s.label && z >= 0.7) {
      const mx = (b1.x + t2.x) / 2;
      const my = (b1.y + t2.y) / 2;
      ctx.font = `800 ${Math.max(7, Math.round(8 * z))}px "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = s.accentColor ?? '#D98A2B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.label, mx, my);
    }
    ctx.restore();
  }

  private drawTree(
    ctx: CanvasRenderingContext2D,
    s: WorldStructure,
    camera: CameraTransform,
    species: 'jacaranda' | 'acacia'
  ): void {
    const z = camera.zoom;
    const base = gridToScreen(s.x + 0.45, s.y + 0.45, camera, 0);
    const crown = gridToScreen(s.x + 0.45, s.y + 0.45, camera, s.heightPx * 0.72);

    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(13, 21, 36, 0.24)';
    ctx.beginPath();
    ctx.ellipse(base.x + 4 * z, base.y + 2 * z, 15 * z, 7.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.strokeStyle = '#5D4037';
    ctx.lineWidth = 3.2 * z;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(crown.x, crown.y + 4 * z);
    ctx.stroke();

    if (species === 'jacaranda') {
      // Signature Harare blooming Jacaranda purple cloud clusters
      const puffs = [
        { ox: -7, oy: 2, r: 9.5, c: '#7451B0' },
        { ox: 7, oy: 1, r: 9.5, c: '#815EC0' },
        { ox: 0, oy: -5, r: 11, c: '#9470D1' },
        { ox: -3, oy: -7, r: 6.5, c: '#B090E6' },
      ];
      for (const p of puffs) {
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(crown.x + p.ox * z, crown.y + p.oy * z, p.r * z, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Flat-topped Southern African Acacia / Msasa canopy
      ctx.fillStyle = '#24573F';
      ctx.beginPath();
      ctx.ellipse(crown.x, crown.y + 2 * z, 17 * z, 7 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2D6A4F';
      ctx.beginPath();
      ctx.ellipse(crown.x - 2 * z, crown.y - 2 * z, 14 * z, 6 * z, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#40916C';
      ctx.beginPath();
      ctx.ellipse(crown.x - 4 * z, crown.y - 4 * z, 8 * z, 3.6 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawStreetLamp(
    ctx: CanvasRenderingContext2D,
    s: WorldStructure,
    camera: CameraTransform,
    daylight: number
  ): void {
    const z = camera.zoom;
    const foot = gridToScreen(s.x, s.y, camera, 0);
    const top = gridToScreen(s.x, s.y, camera, s.heightPx);

    ctx.save();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2 * z;
    ctx.beginPath();
    ctx.moveTo(foot.x, foot.y);
    ctx.lineTo(top.x, top.y);
    ctx.lineTo(top.x + 5 * z, top.y + 1.5 * z);
    ctx.stroke();

    const bulbX = top.x + 5 * z;
    const bulbY = top.y + 2 * z;
    ctx.fillStyle = daylight < 0.72 ? '#FFE382' : '#CBD5E1';
    ctx.beginPath();
    ctx.arc(bulbX, bulbY, 2.2 * z, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden streetlamp pool during dawn/dusk/night
    if (daylight < 0.75) {
      const intensity = (0.75 - daylight) * 0.7;
      const grad = ctx.createRadialGradient(
        foot.x,
        foot.y,
        2 * z,
        foot.x,
        foot.y,
        28 * z
      );
      grad.addColorStop(0, `rgba(255, 212, 112, ${intensity.toFixed(2)})`);
      grad.addColorStop(1, 'rgba(255, 212, 112, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(foot.x, foot.y, 28 * z, 14 * z, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPedestrian(
    ctx: CanvasRenderingContext2D,
    ped: PedestrianAgent,
    camera: CameraTransform
  ): void {
    const z = camera.zoom;
    if (z < 0.58) return; // Zoom LOD cull tiny pedestrians when zoomed far out

    const pos = gridToScreen(ped.x, ped.y, camera, 0);
    const stride = Math.sin(ped.walkPhase) * 1.4 * z;
    const bob = Math.abs(Math.cos(ped.walkPhase)) * 1.0 * z;

    ctx.save();
    // Tiny shadow
    ctx.fillStyle = 'rgba(13, 21, 36, 0.3)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 1 * z, 3.2 * z, 1.6 * z, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    ctx.strokeStyle = ped.pantsColor;
    ctx.lineWidth = 1.5 * z;
    ctx.beginPath();
    ctx.moveTo(pos.x - 0.8 * z, pos.y - 3 * z);
    ctx.lineTo(pos.x - 1.2 * z + stride, pos.y);
    ctx.moveTo(pos.x + 0.8 * z, pos.y - 3 * z);
    ctx.lineTo(pos.x + 1.2 * z - stride, pos.y);
    ctx.stroke();

    // Torso
    ctx.fillStyle = ped.shirtColor;
    ctx.fillRect(pos.x - 2 * z, pos.y - 7.5 * z - bob, 4 * z, 4.8 * z);

    // Head
    ctx.fillStyle = ped.skinTone;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - 9.2 * z - bob, 1.9 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawAtmosphericGrading(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    daylight: number
  ): void {
    if (daylight >= 0.92) return;
    ctx.save();
    if (daylight >= 0.55) {
      // Warm Harare golden-hour amber glaze
      const alpha = (0.92 - daylight) * 0.25;
      ctx.fillStyle = `rgba(217, 138, 43, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    } else {
      // Cool Midnight Navy evening/night tint
      const alpha = (0.55 - daylight) * 0.65 + 0.08;
      ctx.fillStyle = `rgba(14, 24, 46, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }
}

function lerpPt(a: ScreenPoint, b: ScreenPoint, t: number): ScreenPoint {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function biLerp(
  b0: ScreenPoint,
  b1: ScreenPoint,
  t0: ScreenPoint,
  t1: ScreenPoint,
  u: number,
  v: number
): ScreenPoint {
  const bottom = lerpPt(b0, b1, u);
  const top = lerpPt(t0, t1, u);
  return lerpPt(bottom, top, v);
}

function adjustBrightness(hex: string, deltaPercent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const factor = 1 + deltaPercent / 100;
  const r = clamp(((num >> 16) & 0xff) * factor);
  const g = clamp(((num >> 8) & 0xff) * factor);
  const b = clamp((num & 0xff) * factor);
  return `rgb(${r}, ${g}, ${b})`;
}
