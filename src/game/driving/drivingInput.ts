import type { DrivingControlInput } from './vehiclePhysics';

/**
 * Unified Keyboard + MIT-Adapted Standard Gamepad + Mobile Touch Input Controller
 * -------------------------------------------------------------------------------
 * Gamepad axis deadzone, non-linear steering curve, and button edge detection
 * adapted cleanly from `lianeheidemann/mini-driving-simulator-3d` (MIT License).
 */

export interface DrivingInputCallbacks {
  onCycleCamera: () => void;
  onInteract: () => void;
  onToggleEngine: () => void;
  onToggleHeadlights: () => void;
  onIndicator: (side: 'left' | 'right' | 'hazards') => void;
  onRecover: () => void;
  onHornStart: () => void;
  onToggleMap?: () => void;
  onToggleHelp?: () => void;
  onExitDriving: () => void;
}

export class DrivingInputController {
  private readonly keys = new Set<string>();
  private readonly callbacks: DrivingInputCallbacks;
  private active = false;

  // Progressive keyboard steering state so short taps make gentle, predictable lane corrections
  private kbSteerSmooth = 0;
  private lastPollTimeMs = 0;

  // Touch control state (driven by mobile Driving HUD overlay)
  private touchThrottle = 0;
  private touchBrake = 0;
  private touchSteer = 0;
  private touchHandbrake = false;
  private touchHorn = false;

  // Gamepad edge-detection memory
  private prevPadCamera = false;
  private prevPadReset = false;
  private prevPadInteract = false;

  constructor(callbacks: DrivingInputCallbacks) {
    this.callbacks = callbacks;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
  }

  public setActive(active: boolean): void {
    this.active = active;
    if (!active) {
      this.keys.clear();
      this.kbSteerSmooth = 0;
      this.lastPollTimeMs = 0;
      this.resetTouch();
    }
  }

  public resetTouch(): void {
    this.touchThrottle = 0;
    this.touchBrake = 0;
    this.touchSteer = 0;
    this.touchHandbrake = false;
    this.touchHorn = false;
  }

  public setTouchThrottle(val: number): void {
    this.touchThrottle = Math.max(0, Math.min(1, val));
  }

  public setTouchBrake(val: number): void {
    this.touchBrake = Math.max(0, Math.min(1, val));
  }

  public setTouchSteer(val: number): void {
    this.touchSteer = Math.max(-1, Math.min(1, val));
  }

  public setTouchHandbrake(down: boolean): void {
    this.touchHandbrake = down;
  }

  public setTouchHorn(down: boolean): void {
    if (down && !this.touchHorn) {
      this.callbacks.onHornStart();
    }
    this.touchHorn = down;
  }

  public poll(): DrivingControlInput {
    if (!this.active) {
      return { throttle: 0, brake: 0, steer: 0, handbrake: false, horn: false };
    }

    const kbThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kbBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const kbSteerLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const kbSteerRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const kbSteerRaw = kbSteerLeft - kbSteerRight; // +1 = left (CCW), -1 = right (CW)
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = this.lastPollTimeMs > 0 ? Math.min(0.05, Math.max(0.004, (nowMs - this.lastPollTimeMs) / 1000)) : 1 / 60;
    this.lastPollTimeMs = nowMs;
    if (kbSteerRaw !== 0) {
      const rampSpeed = Math.sign(kbSteerRaw) !== Math.sign(this.kbSteerSmooth) && Math.abs(this.kbSteerSmooth) > 0.05 ? 7.2 : 3.8;
      const step = rampSpeed * dt;
      if (this.kbSteerSmooth < kbSteerRaw) {
        this.kbSteerSmooth = Math.min(kbSteerRaw, this.kbSteerSmooth + step);
      } else {
        this.kbSteerSmooth = Math.max(kbSteerRaw, this.kbSteerSmooth - step);
      }
    } else {
      const returnStep = 7.8 * dt;
      if (Math.abs(this.kbSteerSmooth) <= returnStep) {
        this.kbSteerSmooth = 0;
      } else {
        this.kbSteerSmooth -= Math.sign(this.kbSteerSmooth) * returnStep;
      }
    }
    const kbSteer = this.kbSteerSmooth;
    const kbHandbrake = this.keys.has('Space');
    const kbHorn = this.keys.has('KeyH');

    // Standard Gamepad API polling (MIT-adapted from mini-driving-simulator-3d)
    let padThrottle = 0;
    let padBrake = 0;
    let padSteer = 0;
    let padHandbrake = false;

    try {
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
      const pad = pads.find((p) => p && p.connected);
      if (pad) {
        const rawAxis = pad.axes[0] ?? 0;
        const deadzone = 0.12;
        if (Math.abs(rawAxis) > deadzone) {
          const norm = (Math.abs(rawAxis) - deadzone) / (1 - deadzone);
          padSteer = -Math.sign(rawAxis) * Math.pow(norm, 0.72);
        }
        padThrottle = pad.buttons[7]?.value ?? (pad.buttons[5]?.pressed ? 1 : 0);
        padBrake = pad.buttons[6]?.value ?? (pad.buttons[4]?.pressed ? 1 : 0);
        padHandbrake = Boolean(pad.buttons[0]?.pressed);

        const camPressed = Boolean(pad.buttons[3]?.pressed);
        if (camPressed && !this.prevPadCamera) this.callbacks.onCycleCamera();
        this.prevPadCamera = camPressed;

        const resetPressed = Boolean(pad.buttons[1]?.pressed);
        if (resetPressed && !this.prevPadReset) this.callbacks.onRecover();
        this.prevPadReset = resetPressed;

        const interactPressed = Boolean(pad.buttons[2]?.pressed);
        if (interactPressed && !this.prevPadInteract) this.callbacks.onInteract();
        this.prevPadInteract = interactPressed;
      }
    } catch {
      // Ignore environments without Gamepad API
    }

    const steer =
      Math.abs(this.touchSteer) > 0.05
        ? this.touchSteer
        : Math.abs(kbSteer) > 0.01
          ? kbSteer
          : padSteer;

    return {
      throttle: Math.max(kbThrottle, this.touchThrottle, padThrottle),
      brake: Math.max(kbBrake, this.touchBrake, padBrake),
      steer: Math.max(-1, Math.min(1, steer)),
      handbrake: kbHandbrake || this.touchHandbrake || padHandbrake,
      horn: kbHorn || this.touchHorn,
    };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
  }

  private readonly onWindowBlur = (): void => {
    this.keys.clear();
    this.resetTouch();
  };

  private readonly onKeyDown = (ev: KeyboardEvent): void => {
    if (!this.active) return;
    if (
      ev.target instanceof HTMLInputElement ||
      ev.target instanceof HTMLTextAreaElement ||
      ev.target instanceof HTMLSelectElement
    ) {
      return;
    }

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(ev.code)
    ) {
      ev.preventDefault();
    }

    const firstPress = !this.keys.has(ev.code);
    this.keys.add(ev.code);
    if (!firstPress) return;

    switch (ev.code) {
      case 'KeyC':
        this.callbacks.onCycleCamera();
        break;
      case 'KeyE':
      case 'Enter':
        this.callbacks.onInteract();
        break;
      case 'KeyF':
        this.callbacks.onToggleEngine();
        break;
      case 'KeyL':
        this.callbacks.onToggleHeadlights();
        break;
      case 'KeyQ':
        this.callbacks.onIndicator('left');
        break;
      case 'KeyZ':
        this.callbacks.onIndicator('hazards');
        break;
      case 'KeyX':
        this.callbacks.onIndicator('right');
        break;
      case 'KeyR':
        this.callbacks.onRecover();
        break;
      case 'KeyH':
        this.callbacks.onHornStart();
        break;
      case 'KeyM':
        if (this.callbacks.onToggleMap) {
          this.callbacks.onToggleMap();
        } else {
          this.callbacks.onExitDriving();
        }
        break;
      case 'Slash':
      case 'F1':
        this.callbacks.onToggleHelp?.();
        break;
      case 'Tab':
      case 'Escape':
        this.callbacks.onExitDriving();
        break;
    }
  };

  private readonly onKeyUp = (ev: KeyboardEvent): void => {
    this.keys.delete(ev.code);
  };
}
