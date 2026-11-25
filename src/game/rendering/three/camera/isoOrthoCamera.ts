import * as THREE from 'three';
import { gridToWorld3D } from '../coords';

export const MIN_ORTHO_ZOOM = 0.42;
export const MAX_ORTHO_ZOOM = 4.2;

/**
 * True Orthographic Isometric 3D Camera for Kombi Empire.
 * Views the Harare world from a classic 45-degree azimuth / ~35.264-degree isometric pitch
 * with smooth inertial panning, zoom-to-detail (up to 4.2x close-up inspection!),
 * orbit yaw rotation, and vehicle follow locking.
 */
export class IsoOrthoCameraController {
  public readonly camera: THREE.OrthographicCamera;

  private readonly baseFrustumHeight = 38; // meters visible vertically at zoom = 1.0
  private aspect = 16 / 9;

  private target = new THREE.Vector3(0, 0, -4);
  private desiredTarget = new THREE.Vector3(0, 0, -4);

  private zoom = 1.05;
  private desiredZoom = 1.05;

  private azimuthRad = Math.PI / 4; // 45 deg classic isometric
  private desiredAzimuthRad = Math.PI / 4;
  private readonly elevationRad = Math.atan(1 / Math.SQRT2); // ~35.264 deg true isometric
  private readonly distance = 95;

  constructor(viewportWidth: number, viewportHeight: number) {
    this.aspect = Math.max(0.5, viewportWidth / Math.max(1, viewportHeight));
    const halfH = this.baseFrustumHeight / 2;
    const halfW = halfH * this.aspect;

    this.camera = new THREE.OrthographicCamera(
      -halfW,
      halfW,
      halfH,
      -halfH,
      0.5,
      320
    );

    const initialCenter = gridToWorld3D(8.8, 8.2, 0);
    this.target.copy(initialCenter);
    this.desiredTarget.copy(initialCenter);
    this.zoom = viewportWidth < 768 ? 0.78 : 1.08;
    this.desiredZoom = this.zoom;
    this.syncCameraPose();
  }

  public setViewport(width: number, height: number): void {
    this.aspect = Math.max(0.5, width / Math.max(1, height));
    const halfH = this.baseFrustumHeight / 2;
    const halfW = halfH * this.aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  public getZoom(): number {
    return this.zoom;
  }

  public getTargetZoom(): number {
    return this.desiredZoom;
  }

  public getTarget(): THREE.Vector3 {
    return this.target.clone();
  }

  public panByScreenDelta(
    dxPixels: number,
    dyPixels: number,
    viewportHeight: number
  ): void {
    const metersPerPixel = this.baseFrustumHeight / (Math.max(1, viewportHeight) * this.zoom);

    // Camera right vector on XZ plane
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    const moveRight = -dxPixels * metersPerPixel;
    const moveForward = (dyPixels * metersPerPixel) / Math.sin(this.elevationRad);

    this.desiredTarget.addScaledVector(right, moveRight);
    this.desiredTarget.addScaledVector(forward, moveForward);
    this.clampTarget(this.desiredTarget);
    this.target.copy(this.desiredTarget);
    this.syncCameraPose();
  }

  public panByAxes(rightDelta: number, forwardDelta: number): void {
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    this.desiredTarget.addScaledVector(right, rightDelta);
    this.desiredTarget.addScaledVector(forward, forwardDelta);
    this.clampTarget(this.desiredTarget);
  }

  public zoomByFactor(factor: number): void {
    this.desiredZoom = Math.max(
      MIN_ORTHO_ZOOM,
      Math.min(MAX_ORTHO_ZOOM, this.desiredZoom * factor)
    );
  }

  public rotateByDegrees(deltaDeg: number): void {
    this.desiredAzimuthRad += THREE.MathUtils.degToRad(deltaDeg);
  }

  public focusOnGrid(gx: number, gy: number, instant: boolean = false, zoom?: number): void {
    const world = gridToWorld3D(gx, gy, 0);
    this.clampTarget(world);
    this.desiredTarget.copy(world);
    if (zoom !== undefined) {
      this.desiredZoom = Math.max(MIN_ORTHO_ZOOM, Math.min(MAX_ORTHO_ZOOM, zoom));
    }
    if (instant) {
      this.target.copy(this.desiredTarget);
      this.zoom = this.desiredZoom;
      this.syncCameraPose();
    }
  }

  public focusOnWorld(
    x: number,
    y: number,
    z: number,
    zoom: number,
    azimuthDeg?: number,
    instant: boolean = true
  ): void {
    this.desiredTarget.set(x, y, z);
    this.desiredZoom = Math.max(MIN_ORTHO_ZOOM, Math.min(MAX_ORTHO_ZOOM, zoom));
    if (azimuthDeg !== undefined) {
      this.desiredAzimuthRad = THREE.MathUtils.degToRad(azimuthDeg);
    }
    if (instant) {
      this.target.copy(this.desiredTarget);
      this.zoom = this.desiredZoom;
      this.azimuthRad = this.desiredAzimuthRad;
      this.syncCameraPose();
    }
  }

  public resetView(viewportWidth: number): void {
    const center = gridToWorld3D(8.8, 8.2, 0);
    this.desiredTarget.copy(center);
    this.desiredZoom = viewportWidth < 768 ? 0.78 : 1.08;
    this.desiredAzimuthRad = Math.PI / 4;
  }

  public update(dtSeconds: number): void {
    const alpha = 1 - Math.exp(-Math.min(0.1, dtSeconds) * 11);
    this.target.lerp(this.desiredTarget, alpha);
    this.zoom += (this.desiredZoom - this.zoom) * alpha;
    this.azimuthRad += (this.desiredAzimuthRad - this.azimuthRad) * alpha;
    this.syncCameraPose();
  }

  private syncCameraPose(): void {
    const horizDist = this.distance * Math.cos(this.elevationRad);
    const vertDist = this.distance * Math.sin(this.elevationRad);
    this.camera.position.set(
      this.target.x + horizDist * Math.sin(this.azimuthRad),
      this.target.y + vertDist,
      this.target.z + horizDist * Math.cos(this.azimuthRad)
    );
    this.camera.lookAt(this.target);
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
  }

  private clampTarget(v: THREE.Vector3): void {
    v.x = Math.max(-34, Math.min(34, v.x));
    v.z = Math.max(-34, Math.min(34, v.z));
    v.y = Math.max(0, Math.min(6, v.y));
  }
}
