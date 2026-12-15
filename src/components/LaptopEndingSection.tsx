import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUp } from 'lucide-react';
import { SITE_CONFIG } from '../data/siteConfig';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  attachStudioEnvironment,
  createStudioRenderer,
  disposeHierarchy,
  isWebGLAvailable,
  prefersReducedMotion,
  scheduleAfterDraw,
} from '../three/engine';
import Magnetic from './Magnetic';

gsap.registerPlugin(ScrollTrigger);

interface LaptopEndingSectionProps {
  onRestartJourney: () => void;
  onNavigate: (href: string) => void;
  onOpenRoute?: (path: string) => void;
}

/**
 * Draws the live Xylofy Digital Agency miniature homepage inside the 3D laptop screen CanvasTexture.
 */
function drawLaptopScreen(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pulse: number,
  clickRipple: number
) {
  // Deep obsidian to dark forest canvas
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#050706');
  bg.addColorStop(0.55, '#061A13');
  bg.addColorStop(1, '#040907');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle emerald spotlight bloom
  const glow = ctx.createRadialGradient(w * 0.68, h * 0.48, 10, w * 0.68, h * 0.48, w * 0.46);
  glow.addColorStop(0, `rgba(0, 200, 120, ${(0.28 + pulse * 0.22).toFixed(3)})`);
  glow.addColorStop(0.5, 'rgba(11, 45, 32, 0.28)');
  glow.addColorStop(1, 'rgba(5, 7, 6, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Top nav bar inside miniature homepage
  ctx.fillStyle = 'rgba(232, 238, 233, 0.92)';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('XYLOFY', 48, 48);

  ctx.fillStyle = 'rgba(137, 149, 142, 0.85)';
  ctx.font = '500 13px sans-serif';
  ctx.fillText('About   Services   Work   Process   Contact', w * 0.42, 46);

  ctx.fillStyle = '#00C878';
  ctx.fillRect(w - 148, 28, 104, 28);
  ctx.fillStyle = '#050706';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('Start a Project', w - 134, 46);

  // Hairline divider
  ctx.strokeStyle = 'rgba(232, 238, 233, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(48, 70);
  ctx.lineTo(w - 48, 70);
  ctx.stroke();

  // Miniature 3D orbital rings on right half
  ctx.save();
  ctx.translate(w * 0.73, h * 0.54);
  ctx.strokeStyle = 'rgba(0, 200, 120, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 130, 62, -0.35 + pulse * 0.2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(232, 238, 233, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 96, 44, 0.48 - pulse * 0.15, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#00C878';
  ctx.beginPath();
  ctx.arc(0, 0, 16 + pulse * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Miniature Hero Typography
  ctx.fillStyle = '#00C878';
  ctx.font = '600 12px monospace';
  ctx.fillText('XYLOFY DIGITAL AGENCY', 48, 165);

  ctx.fillStyle = '#E8EEE9';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText("WE DON'T JUST BUILD DIGITAL.", 48, 215);

  ctx.fillStyle = '#00C878';
  ctx.font = '500 34px sans-serif';
  ctx.fillText("WE BUILD WHAT'S NEXT.", 48, 260);

  ctx.fillStyle = '#89958E';
  ctx.font = '400 15px sans-serif';
  ctx.fillText('Turning ambitious ideas into powerful digital experiences.', 48, 305);

  // Miniature bottom bar
  ctx.fillStyle = '#E8EEE9';
  ctx.font = '600 12px sans-serif';
  ctx.fillText("EXPLORE WHAT'S POSSIBLE  ↓", 48, h - 46);

  // Click illumination ripple when cursor interacts with screen
  if (clickRipple > 0.01) {
    const rippleRadius = clickRipple * 360;
    const rippleAlpha = (1 - clickRipple) * 0.55;
    ctx.strokeStyle = `rgba(0, 200, 120, ${rippleAlpha.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.52, h * 0.52, rippleRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(0, 200, 120, ${(rippleAlpha * 0.22).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export default function LaptopEndingSection({
  onRestartJourney,
  onNavigate,
  onOpenRoute,
}: LaptopEndingSectionProps) {
  const { contactSettings } = useSiteSettings();
  const containerRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef(0);
  const [scrollStage, setScrollStage] = useState(0);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (prefersReducedMotion()) {
      progressRef.current = 0.92;
      setScrollStage(0.92);
      return;
    }

    const st = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        progressRef.current = self.progress;
        setScrollStage(self.progress);
      },
    });

    return () => {
      st.kill();
    };
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount || !isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }

    const { renderer, isSoftwareGl } = createStudioRenderer(mount, { alpha: true });
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050706, 0.055);
    const envTexture = attachStudioEnvironment(renderer, scene);

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    camera.position.set(0, 0.65, 3.2);

    // 3-Point Studio Lighting + Emerald Rim
    scene.add(new THREE.HemisphereLight(0xa3ebd0, 0x050706, 0.65));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.3);
    keyLight.position.set(4, 7, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00c878, 2.2);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const screenBounce = new THREE.PointLight(0x00c878, 1.8, 9, 1.6);
    screenBounce.position.set(0, 1.1, 1.4);
    scene.add(screenBounce);

    // Grounded Floor Contact Plane & Horizon Ring
    const floorGroup = new THREE.Group();
    const groundRing = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.13, 96),
      new THREE.MeshBasicMaterial({
        color: 0x00c878,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = -0.02;
    floorGroup.add(groundRing);

    const shadowPlane = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 64),
      new THREE.MeshStandardMaterial({
        color: 0x050706,
        roughness: 0.85,
        metalness: 0.2,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.03;
    shadowPlane.receiveShadow = true;
    floorGroup.add(shadowPlane);
    scene.add(floorGroup);

    // Composite 8-Part Realistic 3D Precision Laptop (pivoted bottom-center at y = 0)
    const laptop = new THREE.Group();
    scene.add(laptop);

    const chassisMat = new THREE.MeshPhysicalMaterial({
      color: 0x101714,
      metalness: 0.92,
      roughness: 0.22,
      anisotropy: 0.85,
      clearcoat: 0.35,
    });

    const darkRecessMat = new THREE.MeshStandardMaterial({
      color: 0x050807,
      metalness: 0.4,
      roughness: 0.55,
    });

    // Part 1: Beveled Unibody Base Chassis (3.2 x 0.09 x 2.15)
    const baseShape = new THREE.Shape();
    const bw = 1.56;
    const bd = 1.04;
    const cr = 0.08;
    baseShape.moveTo(-bw + cr, -bd);
    baseShape.lineTo(bw - cr, -bd);
    baseShape.quadraticCurveTo(bw, -bd, bw, -bd + cr);
    baseShape.lineTo(bw, bd - cr);
    baseShape.quadraticCurveTo(bw, bd, bw - cr, bd);
    baseShape.lineTo(-bw + cr, bd);
    baseShape.quadraticCurveTo(-bw, bd, -bw, bd - cr);
    baseShape.lineTo(-bw, -bd + cr);
    baseShape.quadraticCurveTo(-bw, -bd, -bw + cr, -bd);

    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 3,
    });
    baseGeo.rotateX(Math.PI / 2);
    const baseMesh = new THREE.Mesh(baseGeo, chassisMat);
    baseMesh.position.y = 0.09;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    laptop.add(baseMesh);

    // Part 2: Recessed Keyboard Well + Instanced 60-Key Grid
    const kbWell = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.012, 0.96), darkRecessMat);
    kbWell.position.set(0, 0.1, -0.28);
    laptop.add(kbWell);

    const keyGeo = new THREE.BoxGeometry(0.155, 0.018, 0.155);
    const keyMat = new THREE.MeshStandardMaterial({
      color: 0x090d0b,
      roughness: 0.45,
      metalness: 0.3,
    });
    const cols = 12;
    const rows = 5;
    const keyCount = cols * rows;
    const keysInstanced = new THREE.InstancedMesh(keyGeo, keyMat, keyCount);
    const dummy = new THREE.Object3D();
    let kIdx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dummy.position.set(-1.1 + c * 0.2, 0.11, -0.64 + r * 0.18);
        dummy.updateMatrix();
        keysInstanced.setMatrixAt(kIdx++, dummy.matrix);
      }
    }
    keysInstanced.instanceMatrix.needsUpdate = true;
    keysInstanced.computeBoundingSphere();
    laptop.add(keysInstanced);

    // Part 3: Glass Precision Trackpad
    const trackpad = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.008, 0.64),
      new THREE.MeshPhysicalMaterial({
        color: 0x0c1411,
        metalness: 0.25,
        roughness: 0.12,
        clearcoat: 1.0,
      })
    );
    trackpad.position.set(0, 0.105, 0.58);
    laptop.add(trackpad);

    // Part 4: Machined Hinge Cylinder
    const hinge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 2.45, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e2b25, metalness: 0.9, roughness: 0.25 })
    );
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, 0.11, -1.0);
    laptop.add(hinge);

    // Part 5 & 6 & 7: Lid Pivot Group (Beveled Display Lid + Glass Bezel + Live CanvasTexture Screen)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.11, -1.0);
    laptop.add(lidPivot);

    const lidGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
    });
    const lidMesh = new THREE.Mesh(lidGeo, chassisMat);
    lidMesh.position.set(0, 1.05, 0);
    lidMesh.castShadow = true;
    lidPivot.add(lidMesh);

    // Glass Bezel
    const bezelMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.04, 1.98),
      new THREE.MeshPhysicalMaterial({
        color: 0x040706,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
      })
    );
    bezelMesh.position.set(0, 1.05, 0.048);
    lidPivot.add(bezelMesh);

    // Live Dynamic Screen CanvasTexture
    const screenCanvas = document.createElement('canvas');
    screenCanvas.width = 1024;
    screenCanvas.height = 640;
    const screenCtx = screenCanvas.getContext('2d');
    const screenTexture = new THREE.CanvasTexture(screenCanvas);
    screenTexture.colorSpace = THREE.SRGBColorSpace;
    screenTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const screenMat = new THREE.MeshStandardMaterial({
      map: screenTexture,
      emissiveMap: screenTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.05,
    });
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 1.79), screenMat);
    screenMesh.position.set(0, 1.05, 0.052);
    lidPivot.add(screenMesh);

    // Miniature floating section panels that converge into the laptop early in scroll
    const floatingPanels: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const pMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 0.68),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x00c878 : 0x0b2d20,
          transparent: true,
          opacity: 0.26,
          side: THREE.DoubleSide,
        })
      );
      pMesh.position.set((i - 1.5) * 1.4, 1.0 + (i % 2) * 0.45, 0.6);
      scene.add(pMesh);
      floatingPanels.push(pMesh);
    }

    // 3D Luminous Emerald Pointer Cursor that approaches & clicks the laptop screen
    const cursorGroup = new THREE.Group();
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0);
    arrowShape.lineTo(0.14, -0.34);
    arrowShape.lineTo(0.05, -0.28);
    arrowShape.lineTo(-0.04, -0.39);
    arrowShape.closePath();

    const cursorGeo = new THREE.ExtrudeGeometry(arrowShape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    const cursorMat = new THREE.MeshStandardMaterial({
      color: 0x00c878,
      emissive: 0x00c878,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.3,
    });
    const cursorMesh = new THREE.Mesh(cursorGeo, cursorMat);
    cursorGroup.add(cursorMesh);
    scene.add(cursorGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      if (!mount) return;
      const nw = mount.clientWidth || window.innerWidth;
      const nh = mount.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const reduced = prefersReducedMotion();
    let frameId = 0;
    let disposed = false;
    let lastRedraw = 0;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const p = THREE.MathUtils.clamp(progressRef.current, 0, 1);

      // Stage 1: Floating UI planes converge backward into the laptop screen
      const gatherT = THREE.MathUtils.smoothstep(p, 0.0, 0.38);
      for (let i = 0; i < floatingPanels.length; i++) {
        const panel = floatingPanels[i];
        const startX = (i - 1.5) * 1.55;
        const startY = 1.05 + (i % 2 === 0 ? 0.35 : -0.2);
        const startZ = 1.2;
        panel.position.x = THREE.MathUtils.lerp(startX, 0, gatherT);
        panel.position.y = THREE.MathUtils.lerp(startY, 1.05, gatherT);
        panel.position.z = THREE.MathUtils.lerp(startZ, -0.85, gatherT);
        panel.scale.setScalar(THREE.MathUtils.lerp(1, 0.25, gatherT));
        (panel.material as THREE.MeshBasicMaterial).opacity =
          THREE.MathUtils.lerp(0.28, 0, THREE.MathUtils.smoothstep(p, 0.22, 0.42));
      }

      // Stage 2: Laptop materializes and lid unfolds smoothly
      const laptopVis = THREE.MathUtils.smoothstep(p, 0.12, 0.45);
      laptop.scale.setScalar(THREE.MathUtils.lerp(0.65, w < 768 ? 0.78 : 1.0, laptopVis));
      laptop.rotation.y = THREE.MathUtils.lerp(-0.45, 0.14, THREE.MathUtils.smoothstep(p, 0.2, 0.85));

      const lidOpen = THREE.MathUtils.smoothstep(p, 0.18, 0.55);
      // From closed forward (~1.42 rad) to open ergonomic angle (-0.18 rad)
      lidPivot.rotation.x = THREE.MathUtils.lerp(1.38, -0.16, lidOpen);

      // Stage 3: Camera pulls back smoothly until full laptop is revealed
      const camPull = THREE.MathUtils.smoothstep(p, 0.15, 0.78);
      const targetCamZ = THREE.MathUtils.lerp(2.5, w < 768 ? 7.6 : 5.65, camPull);
      const targetCamY = THREE.MathUtils.lerp(1.15, 1.72, camPull);
      const targetCamX = THREE.MathUtils.lerp(0, -0.28, camPull);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 6, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 6, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 6, dt);
      camera.lookAt(0, THREE.MathUtils.lerp(1.05, 0.78, camPull), -0.25);

      // Stage 4: 3D Cursor approaches and clicks the laptop screen
      const cursorMoveT = THREE.MathUtils.smoothstep(p, 0.52, 0.76);
      const clickWindow = Math.max(0, 1 - Math.abs(p - 0.78) / 0.08);
      const postClick = THREE.MathUtils.smoothstep(p, 0.76, 0.92);

      cursorGroup.visible = p > 0.48;
      cursorGroup.position.x = THREE.MathUtils.lerp(2.4, 0.05, cursorMoveT);
      cursorGroup.position.y = THREE.MathUtils.lerp(2.2, 1.15, cursorMoveT);
      cursorGroup.position.z =
        THREE.MathUtils.lerp(2.2, -0.68, cursorMoveT) - clickWindow * 0.16;

      // Screen illuminates brightly on cursor click
      const targetEmissive = 0.45 + lidOpen * 0.35 + postClick * 0.55 + clickWindow * 0.35;
      screenMat.emissiveIntensity = THREE.MathUtils.damp(
        screenMat.emissiveIntensity,
        targetEmissive,
        8,
        dt
      );
      screenBounce.intensity = 1.2 + postClick * 2.4;

      // Throttle CanvasTexture redraws for crisp performance
      if (screenCtx && elapsed - lastRedraw > 0.045) {
        lastRedraw = elapsed;
        drawLaptopScreen(
          screenCtx,
          screenCanvas.width,
          screenCanvas.height,
          postClick,
          clickWindow
        );
        screenTexture.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (reduced) return;
      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      envTexture.dispose();
      screenTexture.dispose();
      disposeHierarchy(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const showFinalOverlay = scrollStage >= 0.78;
  const showIntroCue = scrollStage < 0.22;

  return (
    <section
      ref={containerRef}
      id="finale"
      aria-label="Cinematic Laptop Re-Entry Ending"
      className="relative h-[300vh] border-t border-[#E8EEE9]/10 bg-transparent"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-between">
        {/* Background Atmospheric Glow */}
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(55% 50% at 50% 48%, rgba(0, 200, 120, 0.16) 0%, rgba(6, 26, 19, 0.36) 48%, rgba(5, 7, 6, 0) 82%)',
          }}
        />

        {/* Isolated Three.js Laptop Re-Entry Canvas */}
        <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

        {/* Fallback Visual if WebGL Unavailable */}
        {!webglReady && (
          <div className="relative z-10 m-auto max-w-2xl p-8 rounded-xl border border-[#00C878]/35 bg-[#061A13]/75 text-center">
            <p className="font-mono-tabular text-xs tracking-[0.22em] text-[#00C878]">
              XYLOFY DIGITAL AGENCY
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#E8EEE9] mt-3">
              Always building what&apos;s next.
            </h2>
          </div>
        )}

        {/* Opening Pull-Back Hint */}
        <div
          className={`relative z-10 pt-24 px-5 sm:px-8 text-center transition-opacity duration-500 ${
            showIntroCue ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <p className="font-mono-tabular text-xs tracking-[0.22em] text-[#00C878]">
            KEEP SCROLLING TO STEP BACK
          </p>
        </div>

        {/* Final Signature Framing & Quiet Footer Overlay */}
        <footer
          className={`relative z-20 mt-auto w-full px-5 sm:px-8 pb-8 pt-6 transition-all duration-700 ${
            showFinalOverlay
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-6 pointer-events-none'
          }`}
        >
          <div className="max-w-[1400px] mx-auto border-t border-[#E8EEE9]/12 pt-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div>
              <p className="font-display text-lg font-bold tracking-[0.16em] text-[#E8EEE9]">
                {SITE_CONFIG.brandName}
              </p>
              <p className="text-xs text-[#89958E] mt-1">
                {SITE_CONFIG.tagline} · © {new Date().getFullYear()} {SITE_CONFIG.fullBrandName}
              </p>
              {contactSettings.email && (
                <a
                  href={`mailto:${contactSettings.email}`}
                  className="inline-block text-xs text-[#00C878] hover:text-[#E8EEE9] mt-1 transition-colors"
                >
                  {contactSettings.email}
                </a>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs text-[#89958E]">
              {SITE_CONFIG.navigation.map((nav) => (
                <a
                  key={nav.href}
                  href={nav.href}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(nav.href);
                  }}
                  className="hover:text-[#00C878] transition-colors"
                >
                  {nav.label}
                </a>
              ))}
              <a
                href="/client/messages"
                onClick={(e) => {
                  if (onOpenRoute) {
                    e.preventDefault();
                    onOpenRoute('/client/messages');
                  }
                }}
                className="text-[#00C878] hover:text-[#E8EEE9] transition-colors"
              >
                Client Portal
              </a>
            </div>

            <Magnetic strength={0.2} radius={60}>
              <button
                type="button"
                onClick={onRestartJourney}
                className="px-5 py-2.5 rounded-md border border-[#00C878]/50 bg-[#061A13]/85 hover:bg-[#00C878] text-[#E8EEE9] hover:text-[#050706] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Explore Again</span>
                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </Magnetic>
          </div>
        </footer>
      </div>
    </section>
  );
}
