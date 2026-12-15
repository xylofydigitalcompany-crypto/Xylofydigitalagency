export type InteractionMode = 'idle' | 'energy' | 'distortion';

export type ActiveSectionId =
  | 'home'
  | 'about'
  | 'services'
  | 'work'
  | 'process'
  | 'technologies'
  | 'value'
  | 'contact'
  | 'finale';

export interface PointerTelemetry {
  x: number;
  y: number;
  smoothX: number;
  smoothY: number;
  normX: number;
  normY: number;
  vx: number;
  vy: number;
  speed: number;
  smoothSpeed: number;
  dirX: number;
  dirY: number;
  leftDown: boolean;
  rightDown: boolean;
  isDragging: boolean;
  dragDistance: number;
  activeMode: InteractionMode;
  energyLevel: number;
  distortionLevel: number;
  activeSection: ActiveSectionId;
  scrollProgress: number;
  isTouch: boolean;
}

class PointerInteractionManager {
  public state: PointerTelemetry = {
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 720,
    y: typeof window !== 'undefined' ? window.innerHeight * 0.42 : 420,
    smoothX: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 720,
    smoothY: typeof window !== 'undefined' ? window.innerHeight * 0.42 : 420,
    normX: 0,
    normY: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    smoothSpeed: 0,
    dirX: 0,
    dirY: 0,
    leftDown: false,
    rightDown: false,
    isDragging: false,
    dragDistance: 0,
    activeMode: 'idle',
    energyLevel: 0,
    distortionLevel: 0,
    activeSection: 'home',
    scrollProgress: 0,
    isTouch: false,
  };

  private initialized = false;
  private refCount = 0;
  private suppressContextMenu = false;
  private rightPressX = 0;
  private rightPressY = 0;

  private isInteractiveTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      tag === 'OPTION' ||
      tag === 'A' ||
      tag === 'BUTTON' ||
      target.isContentEditable
    ) {
      return true;
    }
    return Boolean(target.closest('a, button, input, textarea, select, [role="dialog"]'));
  }

  public attach(): () => void {
    this.refCount += 1;
    if (!this.initialized && typeof window !== 'undefined') {
      this.initialized = true;
      this.state.isTouch = false;

      window.addEventListener('pointermove', this.onPointerMove, { passive: true });
      window.addEventListener('pointerdown', this.onPointerDown, { passive: true });
      window.addEventListener('pointerup', this.onPointerUp, { passive: true });
      window.addEventListener('pointercancel', this.onPointerUp, { passive: true });
      window.addEventListener('blur', this.onBlur);
      window.addEventListener('contextmenu', this.onContextMenu);
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('touchmove', this.onTouchMove, { passive: true });
    }

    return () => {
      this.refCount = Math.max(0, this.refCount - 1);
      if (this.refCount === 0 && this.initialized && typeof window !== 'undefined') {
        this.initialized = false;
        window.removeEventListener('pointermove', this.onPointerMove);
        window.removeEventListener('pointerdown', this.onPointerDown);
        window.removeEventListener('pointerup', this.onPointerUp);
        window.removeEventListener('pointercancel', this.onPointerUp);
        window.removeEventListener('blur', this.onBlur);
        window.removeEventListener('contextmenu', this.onContextMenu);
        window.removeEventListener('scroll', this.onScroll);
        window.removeEventListener('touchmove', this.onTouchMove);
      }
    };
  }

  public setActiveSection(section: ActiveSectionId): void {
    this.state.activeSection = section;
  }

  public step(dt: number): void {
    const s = this.state;
    const follow = 1 - Math.exp(-13 * dt);
    const prevX = s.smoothX;
    const prevY = s.smoothY;

    s.smoothX += (s.x - s.smoothX) * follow;
    s.smoothY += (s.y - s.smoothY) * follow;
    s.vx = s.smoothX - prevX;
    s.vy = s.smoothY - prevY;
    s.speed *= Math.exp(-7 * dt);
    s.smoothSpeed += (s.speed - s.smoothSpeed) * (1 - Math.exp(-9 * dt));

    // Energy accumulation during left-drag, natural dispersal after release
    if (s.activeMode === 'energy') {
      const gain = Math.min(1, s.speed / 24) * dt * 2.6 + dt * 0.42;
      s.energyLevel = Math.min(1, s.energyLevel + gain);
    } else {
      s.energyLevel = Math.max(0, s.energyLevel - dt * 1.1);
    }

    // Space distortion buildup during right-drag, smooth spring recovery on release
    if (s.activeMode === 'distortion') {
      s.distortionLevel = Math.min(1, s.distortionLevel + dt * 3.5);
    } else {
      s.distortionLevel = Math.max(0, s.distortionLevel - dt * 1.7);
    }
  }

  private onPointerDown = (e: PointerEvent) => {
    const s = this.state;
    s.isTouch = e.pointerType === 'touch';
    s.x = e.clientX;
    s.y = e.clientY;

    if (this.isInteractiveTarget(e.target)) {
      return;
    }

    if (e.button === 0) {
      s.leftDown = true;
      s.rightDown = false;
      s.isDragging = true;
      s.dragDistance = 0;
      s.activeMode = 'energy';
    } else if (e.button === 2) {
      s.rightDown = true;
      s.leftDown = false;
      s.isDragging = true;
      s.dragDistance = 0;
      s.activeMode = 'distortion';
      this.rightPressX = e.clientX;
      this.rightPressY = e.clientY;
      this.suppressContextMenu = false;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    const s = this.state;
    s.isTouch = e.pointerType === 'touch';
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const dist = Math.hypot(dx, dy);

    s.x = e.clientX;
    s.y = e.clientY;
    s.normX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    s.normY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;

    if (dist > 0.2) {
      s.dirX = dx / dist;
      s.dirY = dy / dist;
    }
    const instSpeed = Math.min(dist, 120);
    s.speed = s.speed * 0.6 + instSpeed * 0.4;

    if (s.isDragging) {
      s.dragDistance += dist;
      if (s.rightDown) {
        const rightMove = Math.hypot(e.clientX - this.rightPressX, e.clientY - this.rightPressY);
        if (rightMove > 5) {
          this.suppressContextMenu = true;
        }
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    const s = this.state;
    if (e.button === 2 && s.rightDown) {
      const rightMove = Math.hypot(e.clientX - this.rightPressX, e.clientY - this.rightPressY);
      if (rightMove > 5) {
        this.suppressContextMenu = true;
        window.setTimeout(() => {
          this.suppressContextMenu = false;
        }, 80);
      }
    }
    s.leftDown = false;
    s.rightDown = false;
    s.isDragging = false;
    s.activeMode = 'idle';
  };

  private onBlur = () => {
    const s = this.state;
    s.leftDown = false;
    s.rightDown = false;
    s.isDragging = false;
    s.activeMode = 'idle';
    this.suppressContextMenu = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.suppressContextMenu) {
      e.preventDefault();
      this.suppressContextMenu = false;
    }
  };

  private onScroll = () => {
    const docHeight =
      document.documentElement.scrollHeight - window.innerHeight;
    this.state.scrollProgress =
      docHeight > 0 ? Math.max(0, Math.min(1, window.scrollY / docHeight)) : 0;
  };

  private onTouchMove = (e: TouchEvent) => {
    if (e.touches.length > 0) {
      const t = e.touches[0];
      const s = this.state;
      s.isTouch = true;
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      const dist = Math.hypot(dx, dy);
      s.x = t.clientX;
      s.y = t.clientY;
      s.normX = (t.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      s.normY = -(t.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      s.speed = Math.min(80, s.speed * 0.6 + dist * 0.4);
    }
  };
}

export const pointerManager = new PointerInteractionManager();
