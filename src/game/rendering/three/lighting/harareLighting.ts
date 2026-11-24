import * as THREE from 'three';

/**
 * Dynamic Harare Highveld 3D Lighting Rig.
 * Smoothly transitions between crisp sunlit Zimbabwean morning/midday,
 * rich amber evening sunset, and midnight navy dusk with warm streetlamp pools.
 */
export class HarareLightingRig {
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly fillLight: THREE.DirectionalLight;
  private readonly streetPointLights: THREE.PointLight[] = [];

  private readonly daySky = new THREE.Color('#C9E2F8');
  private readonly duskSky = new THREE.Color('#233254');
  private readonly goldenSky = new THREE.Color('#E8A66D');

  private readonly daySun = new THREE.Color('#FFF4DC');
  private readonly goldenSun = new THREE.Color('#FFA95E');
  private readonly nightMoon = new THREE.Color('#6D8EC9');

  private readonly dayBg = new THREE.Color('#273D5C');
  private readonly goldenBg = new THREE.Color('#352B3F');
  private readonly nightBg = new THREE.Color('#0E182B');

  constructor(scene: THREE.Scene) {
    // 1. Hemisphere Sky/Red-Earth Bounce Fill (gives warm Southern African shadow bounce)
    this.hemiLight = new THREE.HemisphereLight('#DCEBFF', '#8A563C', 0.85);
    this.hemiLight.position.set(0, 40, 0);
    scene.add(this.hemiLight);

    // 2. Primary Highveld Directional Sun with crisp PCFSoftShadowMap
    this.sunLight = new THREE.DirectionalLight('#FFF4DC', 2.15);
    this.sunLight.position.set(36, 48, 28);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const d = 42;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.05;
    scene.add(this.sunLight);

    // 3. Soft Cool Opposite Rim/Fill Light (prevents back faces from flattening)
    this.fillLight = new THREE.DirectionalLight('#9BBCE8', 0.45);
    this.fillLight.position.set(-28, 22, -24);
    scene.add(this.fillLight);
  }

  public addStreetLampPool(scene: THREE.Scene, x: number, y: number, z: number): void {
    // Cap active dynamic point lights to 3 strategic hero zones (Rank West, Rank East, Market Corner)
    // to keep fragment shader cost ultra-fast across modest GPUs and mobile browsers
    if (this.streetPointLights.length >= 3) return;
    const pt = new THREE.PointLight('#FFD07A', 0, 22, 1.5);
    pt.position.set(x, y, z);
    pt.castShadow = false;
    pt.visible = false;
    scene.add(pt);
    this.streetPointLights.push(pt);
  }

  /**
   * Updates sun angle, sky bounce, background tint, and streetlamp glow from `minuteOfDay`.
   */
  public updateFromTime(scene: THREE.Scene, minuteOfDay: number, daylightFactor: number): void {
    const hour = minuteOfDay / 60;
    // Sun arcs East -> Highveld Zenith -> West across 06:00..18:30
    const sunT = THREE.MathUtils.clamp((hour - 6) / 12.5, 0, 1);
    const sunAngle = sunT * Math.PI;
    const sunX = Math.cos(sunAngle) * 44;
    const sunY = Math.max(12, Math.sin(sunAngle) * 52 + 8);
    const sunZ = 24 + Math.sin(sunAngle) * 10;
    this.sunLight.position.set(sunX, sunY, sunZ);

    if (daylightFactor >= 0.88) {
      // Bright sunlit Harare day
      this.sunLight.color.copy(this.daySun);
      this.sunLight.intensity = 2.25;
      this.hemiLight.color.copy(this.daySky);
      this.hemiLight.intensity = 0.92;
      this.fillLight.intensity = 0.48;
      scene.background = this.dayBg;
    } else if (daylightFactor >= 0.55) {
      // Warm golden-hour Harare late afternoon / dawn
      const t = (daylightFactor - 0.55) / 0.33;
      this.sunLight.color.copy(this.goldenSun).lerp(this.daySun, t);
      this.sunLight.intensity = 1.45 + t * 0.8;
      this.hemiLight.color.copy(this.goldenSky).lerp(this.daySky, t);
      this.hemiLight.intensity = 0.68 + t * 0.24;
      this.fillLight.intensity = 0.35 + t * 0.13;
      scene.background = this.goldenBg.clone().lerp(this.dayBg, t);
    } else {
      // Evening twilight / Midnight Navy night shift
      const t = THREE.MathUtils.clamp((daylightFactor - 0.34) / 0.21, 0, 1);
      this.sunLight.color.copy(this.nightMoon).lerp(this.goldenSun, t);
      this.sunLight.intensity = 0.62 + t * 0.83;
      this.hemiLight.color.copy(this.duskSky).lerp(this.goldenSky, t);
      this.hemiLight.intensity = 0.42 + t * 0.26;
      this.fillLight.intensity = 0.22 + t * 0.13;
      scene.background = this.nightBg.clone().lerp(this.goldenBg, t);
    }

    // Smoothly ignite warm golden streetlamp pools during late afternoon / evening / night
    const lampIntensity =
      daylightFactor < 0.78 ? ((0.78 - daylightFactor) / 0.42) * 24.0 : 0.0;
    for (const pt of this.streetPointLights) {
      pt.visible = lampIntensity > 0.1;
      pt.intensity = lampIntensity;
    }
  }
}
