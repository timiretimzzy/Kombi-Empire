import { gridToIso, type CameraTransform } from './isoMath';

export const MIN_CAMERA_ZOOM = 0.55;
export const MAX_CAMERA_ZOOM = 2.15;

export class IsometricCamera {
  private panX: number;
  private panY: number;
  private targetPanX: number;
  private targetPanY: number;
  private zoom: number;
  private targetZoom: number;
  private viewportWidth = 1280;
  private viewportHeight = 720;

  constructor(initialGridX: number = 8.8, initialGridY: number = 8.4, initialZoom: number = 1.05) {
    const iso = gridToIso(initialGridX, initialGridY);
    this.panX = iso.x;
    this.panY = iso.y;
    this.targetPanX = iso.x;
    this.targetPanY = iso.y;
    this.zoom = initialZoom;
    this.targetZoom = initialZoom;
  }

  public setViewport(width: number, height: number): void {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
  }

  public getTransform(): CameraTransform {
    return {
      panX: this.panX,
      panY: this.panY,
      zoom: this.zoom,
      viewportWidth: this.viewportWidth,
      viewportHeight: this.viewportHeight,
    };
  }

  public getZoom(): number {
    return this.zoom;
  }

  public getTargetZoom(): number {
    return this.targetZoom;
  }

  public panByScreenDelta(dxScreen: number, dyScreen: number): void {
    const dxIso = dxScreen / this.zoom;
    const dyIso = dyScreen / this.zoom;
    this.targetPanX = this.clampPanX(this.targetPanX - dxIso);
    this.targetPanY = this.clampPanY(this.targetPanY - dyIso);
    this.panX = this.targetPanX;
    this.panY = this.targetPanY;
  }

  public panByVelocity(dxIso: number, dyIso: number): void {
    this.targetPanX = this.clampPanX(this.targetPanX + dxIso);
    this.targetPanY = this.clampPanY(this.targetPanY + dyIso);
  }

  public focusOnGrid(gx: number, gy: number, instant: boolean = false): void {
    const iso = gridToIso(gx, gy);
    this.targetPanX = this.clampPanX(iso.x);
    this.targetPanY = this.clampPanY(iso.y);
    if (instant) {
      this.panX = this.targetPanX;
      this.panY = this.targetPanY;
    }
  }

  public zoomByFactor(factor: number, anchorScreenX?: number, anchorScreenY?: number): void {
    const oldTargetZoom = this.targetZoom;
    const nextZoom = Math.max(
      MIN_CAMERA_ZOOM,
      Math.min(MAX_CAMERA_ZOOM, oldTargetZoom * factor)
    );
    if (Math.abs(nextZoom - oldTargetZoom) < 1e-4) return;

    if (anchorScreenX !== undefined && anchorScreenY !== undefined) {
      const worldXBefore =
        (anchorScreenX - this.viewportWidth / 2) / this.zoom + this.panX;
      const worldYBefore =
        (anchorScreenY - this.viewportHeight / 2) / this.zoom + this.panY;

      this.targetZoom = nextZoom;
      this.zoom = nextZoom;

      this.targetPanX = this.clampPanX(
        worldXBefore - (anchorScreenX - this.viewportWidth / 2) / this.zoom
      );
      this.targetPanY = this.clampPanY(
        worldYBefore - (anchorScreenY - this.viewportHeight / 2) / this.zoom
      );
      this.panX = this.targetPanX;
      this.panY = this.targetPanY;
    } else {
      this.targetZoom = nextZoom;
    }
  }

  public resetView(): void {
    this.focusOnGrid(8.8, 8.4, false);
    this.targetZoom = this.viewportWidth < 768 ? 0.78 : 1.05;
  }

  public update(dtSeconds: number): void {
    const smooth = 1 - Math.exp(-Math.min(0.1, dtSeconds) * 12);
    this.panX += (this.targetPanX - this.panX) * smooth;
    this.panY += (this.targetPanY - this.panY) * smooth;
    this.zoom += (this.targetZoom - this.zoom) * smooth;
  }

  private clampPanX(x: number): number {
    return Math.max(-680, Math.min(680, x));
  }

  private clampPanY(y: number): number {
    return Math.max(-40, Math.min(760, y));
  }
}
