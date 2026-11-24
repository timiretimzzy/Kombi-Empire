import type { FleetVehicle } from '../vehicles/types';
import { gridToScreen, type CameraTransform } from './isoMath';

export interface HitBox {
  kind: 'vehicle' | 'rank';
  id: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/**
 * Renders a detailed 2.5D isometric Toyota HiAce-inspired Zimbabwean Kombi.
 * Visually driven by `vehicle.customization` and oriented along `vehicle.heading`.
 */
export function drawIsometricKombi(
  ctx: CanvasRenderingContext2D,
  vehicle: FleetVehicle,
  camera: CameraTransform,
  options: {
    selected: boolean;
    hovered: boolean;
    daylightFactor: number;
    timeSeconds: number;
  }
): HitBox {
  const { selected, hovered, daylightFactor, timeSeconds } = options;
  const z = camera.zoom;

  // Subtle suspension bounce while driving
  const bouncePx =
    vehicle.status === 'in_transit'
      ? Math.abs(Math.sin(timeSeconds * 11 + vehicle.odometerKm)) * 0.9
      : 0;

  const center = gridToScreen(
    vehicle.position.x,
    vehicle.position.y,
    camera,
    bouncePx
  );

  // Dimensions in grid units: kombi is longer along travel axis than wide
  const halfLen = 0.36;
  const halfWid = 0.19;
  const isXAxis = vehicle.heading === 'SE' || vehicle.heading === 'NW';
  const gxHalf = isXAxis ? halfLen : halfWid;
  const gyHalf = isXAxis ? halfWid : halfLen;

  // Compute 4 base corners in screen space
  const x0 = vehicle.position.x - gxHalf;
  const x1 = vehicle.position.x + gxHalf;
  const y0 = vehicle.position.y - gyHalf;
  const y1 = vehicle.position.y + gyHalf;

  const pBackTop = gridToScreen(x0, y0, camera, bouncePx);
  const pRight = gridToScreen(x1, y0, camera, bouncePx);
  const pFrontBot = gridToScreen(x1, y1, camera, bouncePx);
  const pLeft = gridToScreen(x0, y1, camera, bouncePx);

  const bodyH = 14.5 * z;
  const roofInsetY = 2.2 * z;
  const skirtLift = 2.6 * z;

  // 1. Selection / Hover Ground Halo
  if (selected || hovered) {
    ctx.save();
    const pulse = 1 + Math.sin(timeSeconds * 5) * 0.06;
    ctx.beginPath();
    ctx.ellipse(
      center.x,
      center.y + 2 * z,
      28 * z * pulse,
      14 * z * pulse,
      0,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = selected
      ? 'rgba(217, 138, 43, 0.28)'
      : 'rgba(249, 245, 235, 0.16)';
    ctx.fill();
    ctx.lineWidth = (selected ? 2.4 : 1.5) * z;
    ctx.strokeStyle = selected ? '#F2B84B' : '#F9F5EB';
    ctx.stroke();
    ctx.restore();
  }

  // 2. Crisp Ground Drop Shadow
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pBackTop.x + 2 * z, pBackTop.y + 3 * z);
  ctx.lineTo(pRight.x + 3 * z, pRight.y + 3 * z);
  ctx.lineTo(pFrontBot.x + 2 * z, pFrontBot.y + 4 * z);
  ctx.lineTo(pLeft.x - 1 * z, pLeft.y + 3 * z);
  ctx.closePath();
  ctx.fillStyle = 'rgba(13, 21, 36, 0.38)';
  ctx.fill();
  ctx.restore();

  // 3. Wheels (tucked under visible lower edges)
  const drawWheel = (ax: number, ay: number) => {
    ctx.save();
    ctx.fillStyle = '#181D26';
    ctx.beginPath();
    ctx.ellipse(ax, ay, 3.6 * z, 2.5 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle =
      vehicle.customization.rimStyle === 'chrome'
        ? '#E6EEF8'
        : vehicle.customization.rimStyle === 'alloy'
          ? '#BCC6D4'
          : '#7D8796';
    ctx.beginPath();
    ctx.ellipse(ax, ay, 1.5 * z, 1.1 * z, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Wheels on left-facing (SW) and right-facing (SE) visible sides
  drawWheel(
    lerp(pLeft.x, pFrontBot.x, 0.24),
    lerp(pLeft.y, pFrontBot.y, 0.24) + 0.5 * z
  );
  drawWheel(
    lerp(pLeft.x, pFrontBot.x, 0.78),
    lerp(pLeft.y, pFrontBot.y, 0.78) + 0.5 * z
  );
  drawWheel(
    lerp(pRight.x, pFrontBot.x, 0.24),
    lerp(pRight.y, pFrontBot.y, 0.24) + 0.5 * z
  );
  drawWheel(
    lerp(pRight.x, pFrontBot.x, 0.78),
    lerp(pRight.y, pFrontBot.y, 0.78) + 0.5 * z
  );

  // Lift bottom corners slightly for wheel clearance
  const bBack = { x: pBackTop.x, y: pBackTop.y - skirtLift };
  const bRight = { x: pRight.x, y: pRight.y - skirtLift };
  const bFront = { x: pFrontBot.x, y: pFrontBot.y - skirtLift };
  const bLeft = { x: pLeft.x, y: pLeft.y - skirtLift };

  const tBack = { x: bBack.x, y: bBack.y - bodyH };
  const tRight = { x: bRight.x, y: bRight.y - bodyH };
  const tFront = { x: bFront.x, y: bFront.y - bodyH };
  const tLeft = { x: bLeft.x, y: bLeft.y - bodyH };

  const baseColor = vehicle.customization.primaryColor;
  const stripeColor = vehicle.customization.stripeColor;
  const accentColor = vehicle.customization.accentColor;

  // 4. Left-South Face (pLeft -> pFrontBot) — shaded side
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(bLeft.x, bLeft.y);
  ctx.lineTo(bFront.x, bFront.y);
  ctx.lineTo(tFront.x, tFront.y);
  ctx.lineTo(tLeft.x, tLeft.y);
  ctx.closePath();
  ctx.fillStyle = shadeHex(baseColor, -14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(19, 32, 54, 0.45)';
  ctx.lineWidth = 0.9 * z;
  ctx.stroke();

  // Signature Kombi Stripe along Left-South Face
  drawFaceBand(ctx, bLeft, bFront, tLeft, tFront, 0.34, 0.5, stripeColor);
  drawFaceBand(ctx, bLeft, bFront, tLeft, tFront, 0.26, 0.33, accentColor);

  // Windows or Front Windshield on Left-South Face
  const leftIsWindshield = vehicle.heading === 'SW';
  if (leftIsWindshield) {
    drawFaceBand(ctx, bLeft, bFront, tLeft, tFront, 0.54, 0.9, '#1A2D45', 0.08, 0.92);
    // Windshield glint
    drawFaceBand(ctx, bLeft, bFront, tLeft, tFront, 0.68, 0.85, 'rgba(235, 246, 255, 0.35)', 0.14, 0.42);
  } else {
    // Commuter side windows
    drawFaceBand(ctx, bLeft, bFront, tLeft, tFront, 0.56, 0.88, '#1E324B', 0.08, 0.32);
    drawFaceBand(ctx, bLeft, bFront, tLeft, tFront, 0.56, 0.88, '#1E324B', 0.37, 0.63);
    drawFaceBand(ctx, bLeft, bFront, tLeft, tFront, 0.56, 0.88, '#1E324B', 0.68, 0.92);
  }

  // 5. Right-South Face (pRight -> pFrontBot) — sunlit side
  ctx.beginPath();
  ctx.moveTo(bRight.x, bRight.y);
  ctx.lineTo(bFront.x, bFront.y);
  ctx.lineTo(tFront.x, tFront.y);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.closePath();
  ctx.fillStyle = shadeHex(baseColor, -4);
  ctx.fill();
  ctx.stroke();

  drawFaceBand(ctx, bRight, bFront, tRight, tFront, 0.34, 0.5, stripeColor);
  drawFaceBand(ctx, bRight, bFront, tRight, tFront, 0.26, 0.33, accentColor);

  const rightIsWindshield = vehicle.heading === 'SE';
  if (rightIsWindshield) {
    drawFaceBand(ctx, bRight, bFront, tRight, tFront, 0.54, 0.9, '#223A58', 0.08, 0.92);
    drawFaceBand(ctx, bRight, bFront, tRight, tFront, 0.68, 0.85, 'rgba(245, 250, 255, 0.4)', 0.15, 0.48);
  } else {
    drawFaceBand(ctx, bRight, bFront, tRight, tFront, 0.56, 0.88, '#233B57', 0.08, 0.32);
    drawFaceBand(ctx, bRight, bFront, tRight, tFront, 0.56, 0.88, '#233B57', 0.37, 0.63);
    drawFaceBand(ctx, bRight, bFront, tRight, tFront, 0.56, 0.88, '#233B57', 0.68, 0.92);
  }

  // 6. Roof Crown (brightest sunlit plane)
  ctx.beginPath();
  ctx.moveTo(tBack.x, tBack.y + roofInsetY * 0.2);
  ctx.lineTo(tRight.x, tRight.y);
  ctx.lineTo(tFront.x, tFront.y);
  ctx.lineTo(tLeft.x, tLeft.y);
  ctx.closePath();
  ctx.fillStyle = shadeHex(baseColor, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(19, 32, 54, 0.35)';
  ctx.stroke();

  // Roof colored racing stripe
  const rMidA = { x: lerp(tBack.x, tRight.x, 0.5), y: lerp(tBack.y, tRight.y, 0.5) };
  const rMidB = { x: lerp(tLeft.x, tFront.x, 0.5), y: lerp(tLeft.y, tFront.y, 0.5) };
  const rMidC = { x: lerp(tBack.x, tLeft.x, 0.5), y: lerp(tBack.y, tLeft.y, 0.5) };
  const rMidD = { x: lerp(tRight.x, tFront.x, 0.5), y: lerp(tRight.y, tFront.y, 0.5) };
  ctx.beginPath();
  if (isXAxis) {
    ctx.moveTo(rMidC.x, rMidC.y);
    ctx.lineTo(rMidD.x, rMidD.y);
  } else {
    ctx.moveTo(rMidA.x, rMidA.y);
    ctx.lineTo(rMidB.x, rMidB.y);
  }
  ctx.strokeStyle = stripeColor;
  ctx.lineWidth = 2.6 * z;
  ctx.stroke();

  // Optional Roof Rack (signature Harare kombi luggage carrier)
  if (vehicle.customization.hasRoofRack) {
    const rackInset = 0.22;
    const rk1 = {
      x: lerp(tBack.x, tFront.x, rackInset),
      y: lerp(tBack.y, tFront.y, rackInset) - 1.8 * z,
    };
    const rk2 = {
      x: lerp(tRight.x, tLeft.x, rackInset),
      y: lerp(tRight.y, tLeft.y, rackInset) - 1.8 * z,
    };
    const rk3 = {
      x: lerp(tFront.x, tBack.x, rackInset),
      y: lerp(tFront.y, tBack.y, rackInset) - 1.8 * z,
    };
    const rk4 = {
      x: lerp(tLeft.x, tRight.x, rackInset),
      y: lerp(tLeft.y, tRight.y, rackInset) - 1.8 * z,
    };
    ctx.beginPath();
    ctx.moveTo(rk1.x, rk1.y);
    ctx.lineTo(rk2.x, rk2.y);
    ctx.lineTo(rk3.x, rk3.y);
    ctx.lineTo(rk4.x, rk4.y);
    ctx.closePath();
    ctx.strokeStyle = '#2E3B4E';
    ctx.lineWidth = 1.3 * z;
    ctx.stroke();
  }

  // 7. Directional Headlights & Brake/Tail Lights
  const lightsGlow = daylightFactor < 0.85 ? 1 : 0.45;
  const headlightColor =
    vehicle.customization.headlightStyle === 'xenon'
      ? '#E0F7FF'
      : vehicle.customization.headlightStyle === 'warm_led'
        ? '#FFF5CC'
        : '#FFE08A';

  if (vehicle.heading === 'SE') {
    drawLampDot(ctx, lerp(bRight.x, bFront.x, 0.25), lerp(bRight.y, bFront.y, 0.25) - 3.6 * z, 2.2 * z, headlightColor, lightsGlow);
    drawLampDot(ctx, lerp(bRight.x, bFront.x, 0.78), lerp(bRight.y, bFront.y, 0.78) - 3.6 * z, 2.2 * z, headlightColor, lightsGlow);
    // Warm headlight beam cone at dusk/night
    if (daylightFactor < 0.78) {
      drawHeadlightCone(ctx, lerp(bRight.x, bFront.x, 0.5), lerp(bRight.y, bFront.y, 0.5) - 3 * z, 24 * z, 12 * z, headlightColor);
    }
  } else if (vehicle.heading === 'SW') {
    drawLampDot(ctx, lerp(bLeft.x, bFront.x, 0.25), lerp(bLeft.y, bFront.y, 0.25) - 3.6 * z, 2.2 * z, headlightColor, lightsGlow);
    drawLampDot(ctx, lerp(bLeft.x, bFront.x, 0.78), lerp(bLeft.y, bFront.y, 0.78) - 3.6 * z, 2.2 * z, headlightColor, lightsGlow);
    if (daylightFactor < 0.78) {
      drawHeadlightCone(ctx, lerp(bLeft.x, bFront.x, 0.5), lerp(bLeft.y, bFront.y, 0.5) - 3 * z, -24 * z, 12 * z, headlightColor);
    }
  } else if (vehicle.heading === 'NW') {
    // Rear brake lights visible on SE face
    drawLampDot(ctx, lerp(bRight.x, bFront.x, 0.22), lerp(bRight.y, bFront.y, 0.22) - 4 * z, 2.0 * z, '#EF4444', 0.9);
    drawLampDot(ctx, lerp(bRight.x, bFront.x, 0.78), lerp(bRight.y, bFront.y, 0.78) - 4 * z, 2.0 * z, '#EF4444', 0.9);
  } else if (vehicle.heading === 'NE') {
    // Rear brake lights visible on SW face
    drawLampDot(ctx, lerp(bLeft.x, bFront.x, 0.22), lerp(bLeft.y, bFront.y, 0.22) - 4 * z, 2.0 * z, '#EF4444', 0.9);
    drawLampDot(ctx, lerp(bLeft.x, bFront.x, 0.78), lerp(bLeft.y, bFront.y, 0.78) - 4 * z, 2.0 * z, '#EF4444', 0.9);
  }

  // 8. Floating Status Pill (Boarding indicator or Selected label)
  if (selected || hovered || vehicle.status === 'boarding') {
    const pillY = tBack.y - 12 * z;
    const pillText =
      vehicle.status === 'boarding'
        ? `BOARDING ${vehicle.passengersOnBoard}/${vehicle.capacity}`
        : `${vehicle.name} · ${vehicle.passengersOnBoard}/${vehicle.capacity}`;

    ctx.font = `700 ${Math.max(9, Math.round(10 * z))}px "Segoe UI", system-ui, sans-serif`;
    const textW = ctx.measureText(pillText).width;
    const padX = 7 * z;
    const pillW = textW + padX * 2;
    const pillH = 16 * z;

    ctx.fillStyle = selected
      ? 'rgba(19, 32, 54, 0.95)'
      : vehicle.status === 'boarding'
        ? 'rgba(45, 106, 79, 0.92)'
        : 'rgba(19, 32, 54, 0.85)';
    roundRectPath(ctx, center.x - pillW / 2, pillY - pillH / 2, pillW, pillH, 5 * z);
    ctx.fill();
    ctx.strokeStyle = selected ? '#D98A2B' : 'rgba(249, 245, 235, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#F9F5EB';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, center.x, pillY + 0.5);
  }

  ctx.restore();

  return {
    kind: 'vehicle',
    id: vehicle.id,
    cx: center.x,
    cy: center.y - bodyH * 0.55,
    rx: 28 * z,
    ry: 20 * z,
  };
}

function drawFaceBand(
  ctx: CanvasRenderingContext2D,
  b0: { x: number; y: number },
  b1: { x: number; y: number },
  t0: { x: number; y: number },
  t1: { x: number; y: number },
  v0: number,
  v1: number,
  fill: string,
  u0: number = 0,
  u1: number = 1
): void {
  const pt = (u: number, v: number) => {
    const bx = lerp(b0.x, b1.x, u);
    const by = lerp(b0.y, b1.y, u);
    const tx = lerp(t0.x, t1.x, u);
    const ty = lerp(t0.y, t1.y, u);
    return { x: lerp(bx, tx, v), y: lerp(by, ty, v) };
  };
  const p1 = pt(u0, v0);
  const p2 = pt(u1, v0);
  const p3 = pt(u1, v1);
  const p4 = pt(u0, v1);

  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.lineTo(p4.x, p4.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawLampDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHeadlightCone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dx: number,
  dy: number,
  color: string
): void {
  ctx.save();
  const grad = ctx.createLinearGradient(x, y, x + dx, y + dy);
  grad.addColorStop(0, 'rgba(255, 240, 175, 0.36)');
  grad.addColorStop(1, 'rgba(255, 240, 175, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx - dy * 0.35, y + dy + dx * 0.18);
  ctx.lineTo(x + dx + dy * 0.35, y + dy - dx * 0.18);
  ctx.closePath();
  ctx.fill();
  void color;
  ctx.restore();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function shadeHex(hex: string, percent: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp(((num >> 16) & 0xff) * (1 + percent / 100));
  const g = clamp(((num >> 8) & 0xff) * (1 + percent / 100));
  const b = clamp((num & 0xff) * (1 + percent / 100));
  return `rgb(${r}, ${g}, ${b})`;
}
