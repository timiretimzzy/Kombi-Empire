import * as THREE from 'three';
import type { LoadedAssetBundle } from '../loaders/assetLoader';
import { assembleModularKombi3D, type AssembledKombi3D } from '../vehicles/modularKombiAssembler';
import type { FleetVehicle } from '../../../vehicles/types';
import type { InterpolatedRemotePeer } from '../../../multiplayer/mpClient';
import { MP_CONSTANTS } from '../../../multiplayer/mpProtocol';

/**
 * KE-MP1 — 3D Remote Human Player Vehicle Renderer
 * ------------------------------------------------
 * Renders each nearby connected human driver using the authentic Blender 4.5
 * modular kombi model (`assembleModularKombi3D`), synchronized headlights,
 * left/right indicators, horn/wave visual pulse ring, and a crisp distance-culled
 * Canvas 2D player nameplate (0 SVG, hidden beyond 165 m).
 */

interface RemotePeerEntry {
  readonly id: string;
  readonly root: THREE.Group;
  readonly kombi: AssembledKombi3D;
  readonly nameplate: THREE.Sprite;
  readonly nameplateTex: THREE.CanvasTexture;
  readonly hornRing: THREE.Mesh;
  readonly flashGlow: THREE.Mesh;
  readonly indLeftMesh: THREE.Mesh;
  readonly indRightMesh: THREE.Mesh;
  model: string;
  name: string;
  convoyBadge: boolean;
  wheelAngle: number;
}

function createSyntheticVehicleForPeer(peer: InterpolatedRemotePeer): FleetVehicle {
  const archetypeId =
    peer.model === 'h200'
      ? 'standard_hiace'
      : peer.model === 'quantum'
        ? 'newer_hiace'
        : peer.model === 'coaster'
          ? 'coaster_bus'
          : 'old_hiace';
  return {
    id: `mp-veh-${peer.id}`,
    archetypeId,
    name: peer.name,
    registrationPlate: peer.plate,
    capacity: 15,
    passengersOnBoard: 0,
    condition: 88,
    maxCondition: 100,
    fuelLevelLitres: 40,
    fuelCapacityLitres: 50,
    reliability: 85,
    speedTilesPerSimMin: 2.5,
    comfort: 75,
    odometerKm: 1200,
    customization: {
      primaryColor: peer.colorHex || '#F5EFE0',
      stripeColor: '#1D7A4F',
      accentColor: '#D98A2B',
      rimStyle: 'alloy',
      headlightStyle: 'warm_led',
      hasRoofRack: true,
      destinationBoardText: peer.name.slice(0, 14).toUpperCase(),
      soundSystemLevel: 2,
    },
    installedComponents: {
      wheels: 'wheel_alloy_5spoke',
      headlights: 'light_warm_led',
      roof: 'roof_rack_utility',
      front_bumper: 'bumper_stock',
      windows: 'win_clear',
      interior: 'int_comfort_cloth',
      sound: 'snd_street_bass',
    },
  } as unknown as FleetVehicle;
}

function createPlayerNameplateTexture(name: string, isConvoy: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);
    // Pill background (Kombi Green accent for human players; Transport Amber for convoy members)
    const bg = isConvoy ? 'rgba(180, 83, 9, 0.90)' : 'rgba(17, 24, 39, 0.86)';
    const border = isConvoy ? '#FBBF24' : '#22C55E';
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 44, 14);
    ctx.fill();
    ctx.stroke();

    // Status dot
    ctx.fillStyle = border;
    ctx.beginPath();
    ctx.arc(30, 32, 6, 0, Math.PI * 2);
    ctx.fill();

    // Player label
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 20px Inter, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const label = (isConvoy ? `★ ${name}` : name).slice(0, 18);
    ctx.fillText(label, 44, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class HarareRemotePlayers3D {
  public readonly root = new THREE.Group();
  private readonly assets: LoadedAssetBundle;
  private readonly entries = new Map<string, RemotePeerEntry>();
  private readonly hornRingGeo: THREE.RingGeometry;
  private readonly flashGlowGeo: THREE.PlaneGeometry;
  private readonly indLampGeo: THREE.BoxGeometry;

  constructor(assets: LoadedAssetBundle) {
    this.assets = assets;
    this.root.name = 'HarareRemotePlayers3D';
    this.hornRingGeo = new THREE.RingGeometry(1.1, 1.55, 24);
    this.hornRingGeo.rotateX(-Math.PI / 2);
    this.flashGlowGeo = new THREE.PlaneGeometry(3.2, 7.5);
    this.flashGlowGeo.rotateX(-Math.PI / 2);
    this.indLampGeo = new THREE.BoxGeometry(0.18, 0.14, 0.14);
  }

  private createEntry(peer: InterpolatedRemotePeer, isConvoy: boolean): RemotePeerEntry {
    const root = new THREE.Group();
    root.name = `RemotePlayer_${peer.id}`;

    const kombi = assembleModularKombi3D(this.assets, createSyntheticVehicleForPeer(peer));
    root.add(kombi.root);

    const nameplateTex = createPlayerNameplateTexture(peer.name, isConvoy);
    const spMat = new THREE.SpriteMaterial({
      map: nameplateTex,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });
    const nameplate = new THREE.Sprite(spMat);
    nameplate.position.set(0, 3.15, 0);
    nameplate.scale.set(3.8, 0.95, 1);
    root.add(nameplate);

    const hornRingMat = new THREE.MeshBasicMaterial({
      color: '#FBBF24',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const hornRing = new THREE.Mesh(this.hornRingGeo, hornRingMat);
    hornRing.position.set(0, 2.55, 0);
    hornRing.visible = false;
    root.add(hornRing);

    const flashGlowMat = new THREE.MeshBasicMaterial({
      color: '#FEF3C7',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const flashGlow = new THREE.Mesh(this.flashGlowGeo, flashGlowMat);
    flashGlow.position.set(0, 0.35, 5.2);
    flashGlow.visible = false;
    root.add(flashGlow);

    const indMatL = new THREE.MeshBasicMaterial({ color: '#F59E0B' });
    const indLeftMesh = new THREE.Mesh(this.indLampGeo, indMatL);
    indLeftMesh.position.set(0.86, 0.72, 2.38);
    indLeftMesh.visible = false;
    root.add(indLeftMesh);

    const indMatR = new THREE.MeshBasicMaterial({ color: '#F59E0B' });
    const indRightMesh = new THREE.Mesh(this.indLampGeo, indMatR);
    indRightMesh.position.set(-0.86, 0.72, 2.38);
    indRightMesh.visible = false;
    root.add(indRightMesh);

    this.root.add(root);
    return {
      id: peer.id,
      root,
      kombi,
      nameplate,
      nameplateTex,
      hornRing,
      flashGlow,
      indLeftMesh,
      indRightMesh,
      model: peer.model,
      name: peer.name,
      convoyBadge: isConvoy,
      wheelAngle: 0,
    };
  }

  private disposeEntry(entry: RemotePeerEntry): void {
    this.root.remove(entry.root);
    entry.kombi.dispose();
    entry.nameplateTex.dispose();
    (entry.nameplate.material as THREE.SpriteMaterial).dispose();
    (entry.hornRing.material as THREE.Material).dispose();
    (entry.flashGlow.material as THREE.Material).dispose();
    (entry.indLeftMesh.material as THREE.Material).dispose();
    (entry.indRightMesh.material as THREE.Material).dispose();
  }

  public sync(
    peers: readonly InterpolatedRemotePeer[],
    playerX: number,
    playerZ: number,
    myConvoyId: string | null,
    dtSeconds: number,
    blinkOn: boolean
  ): void {
    const activeIds = new Set<string>();

    for (let i = 0; i < peers.length; i += 1) {
      const peer = peers[i];
      activeIds.add(peer.id);
      const isConvoy = Boolean(myConvoyId && peer.convoyId === myConvoyId);

      let entry = this.entries.get(peer.id);
      if (!entry || entry.model !== peer.model || entry.name !== peer.name || entry.convoyBadge !== isConvoy) {
        if (entry) this.disposeEntry(entry);
        entry = this.createEntry(peer, isConvoy);
        this.entries.set(peer.id, entry);
      }

      // Exact geographic position including vertical flyover/underpass elevation `peer.y`!
      entry.root.position.set(peer.x, peer.y, peer.z);
      entry.root.rotation.set(peer.pitchRad, peer.headingRad, 0, 'YXZ');

      // Smooth wheel spin matching peer speed
      entry.wheelAngle += (peer.speedMs * dtSeconds) / 0.34;
      entry.kombi.setWheelSpin(entry.wheelAngle);

      // Distance-culled nameplate (keeps HUD & 3D view uncluttered beyond 165 m)
      const dist = Math.hypot(peer.x - playerX, peer.z - playerZ);
      entry.nameplate.visible = dist <= MP_CONSTANTS.NAMEPLATE_VISIBLE_RADIUS_M;

      // Synced headlight flash beam
      entry.flashGlow.visible = peer.flashingLights || peer.lightsOn;

      // Synced horn / wave expanding amber pulse ring
      if (peer.honking || peer.waving) {
        entry.hornRing.visible = true;
        const pulse = 1.0 + ((performance.now() * 0.004) % 1.2);
        entry.hornRing.scale.set(pulse, pulse, 1);
      } else {
        entry.hornRing.visible = false;
      }

      // Synced left / right / hazard indicators
      entry.indLeftMesh.visible = blinkOn && (peer.indicator === 'left' || peer.indicator === 'hazard');
      entry.indRightMesh.visible = blinkOn && (peer.indicator === 'right' || peer.indicator === 'hazard');
    }

    for (const [id, entry] of this.entries.entries()) {
      if (!activeIds.has(id)) {
        this.disposeEntry(entry);
        this.entries.delete(id);
      }
    }
  }

  public getRenderedCount(): number {
    return this.entries.size;
  }

  public dispose(): void {
    for (const entry of this.entries.values()) {
      this.disposeEntry(entry);
    }
    this.entries.clear();
    this.hornRingGeo.dispose();
    this.flashGlowGeo.dispose();
    this.indLampGeo.dispose();
  }
}
