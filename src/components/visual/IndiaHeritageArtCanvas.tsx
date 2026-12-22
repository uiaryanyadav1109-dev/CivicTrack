import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ASHOKA_SPOKE_COUNT } from './indian-heritage/heritageSceneBuilders';

interface IndiaHeritageArtCanvasProps {
  mode: 'light' | 'dark';
  isTricolour: boolean;
  onWebglError: () => void;
}

export default function IndiaHeritageArtCanvas({
  mode,
  isTricolour,
  onWebglError,
}: IndiaHeritageArtCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const updaterRef = useRef<((nextMode: 'light' | 'dark', nextTricolour: boolean) => void) | null>(
    null
  );

  useEffect(() => {
    updaterRef.current?.(mode, isTricolour);
  }, [mode, isTricolour]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebglError();
      return;
    }

    const isMobile = window.innerWidth < 768;
    const width = container.clientWidth || 520;
    const height = container.clientHeight || 460;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 0.1, 6.4);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.0);
    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.25);
    keyLight.position.set(3.5, 5, 5);
    const saffronLight = new THREE.PointLight(0xff9933, 2.8, 15);
    saffronLight.position.set(-3.2, 2.2, 2.4);
    const greenLight = new THREE.PointLight(0x138808, 2.4, 15);
    greenLight.position.set(3.2, -2.0, 2.2);
    scene.add(ambient, keyLight, saffronLight, greenLight);

    // 1. Large 24-Spoke Ashoka Chakra-Inspired Geometric Centerpiece
    const wheelGroup = new THREE.Group();
    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0x000080,
      metalness: 0.5,
      roughness: 0.28,
      transparent: true,
      opacity: 0.88,
    });
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.055, 16, 72), wheelMat);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 12, 36), wheelMat);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), wheelMat);
    wheelGroup.add(outerRim, innerRim, hub);

    const spokeGeo = new THREE.CylinderGeometry(0.015, 0.024, 1.2, 8);
    for (let i = 0; i < ASHOKA_SPOKE_COUNT; i++) {
      const spoke = new THREE.Mesh(spokeGeo, wheelMat);
      const angle = (i / ASHOKA_SPOKE_COUNT) * Math.PI * 2;
      spoke.position.set(Math.cos(angle) * 0.9, Math.sin(angle) * 0.9, 0);
      spoke.rotation.z = angle - Math.PI / 2;
      wheelGroup.add(spoke);
    }
    wheelGroup.position.set(0.15, 0.15, -0.35);
    scene.add(wheelGroup);

    // 2. Layered Sandstone & Marble Indian Architectural Arches
    const archGroup = new THREE.Group();
    const sandstoneMat = new THREE.MeshStandardMaterial({
      color: 0xe3cfb4,
      roughness: 0.78,
      metalness: 0.08,
      transparent: true,
      opacity: 0.82,
    });
    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0xfffcf5,
      roughness: 0.55,
      metalness: 0.15,
      transparent: true,
      opacity: 0.76,
    });

    const archShape = new THREE.Shape();
    archShape.moveTo(-1.15, -1.7);
    archShape.lineTo(-1.15, 0.35);
    archShape.absarc(0, 0.35, 1.15, Math.PI, 0, true);
    archShape.lineTo(1.15, -1.7);
    archShape.lineTo(0.88, -1.7);
    archShape.lineTo(0.88, 0.35);
    archShape.absarc(0, 0.35, 0.88, 0, Math.PI, false);
    archShape.lineTo(-0.88, -1.7);
    archShape.closePath();

    const archGeo = new THREE.ExtrudeGeometry(archShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });

    const mainArch = new THREE.Mesh(archGeo, sandstoneMat);
    mainArch.position.set(-0.95, -0.2, -1.35);
    mainArch.rotation.y = 0.18;
    mainArch.scale.setScalar(1.05);

    const innerArch = new THREE.Mesh(archGeo, marbleMat);
    innerArch.position.set(1.05, -0.35, -1.85);
    innerArch.rotation.y = -0.2;
    innerArch.scale.setScalar(0.88);

    // Abstract stepped architectural skyline fins (Delhi/Mumbai/Jaipur/Bengaluru inspired)
    const finSpecs = [
      { x: -1.85, y: -1.25, z: -2.2, w: 0.28, h: 1.5 },
      { x: -1.45, y: -1.1, z: -2.35, w: 0.34, h: 1.9 },
      { x: 1.45, y: -1.15, z: -2.25, w: 0.32, h: 1.75 },
      { x: 1.88, y: -1.3, z: -2.1, w: 0.26, h: 1.35 },
    ];
    for (const f of finSpecs) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(f.w, f.h, 0.12), sandstoneMat);
      fin.position.set(f.x, f.y, f.z);
      archGroup.add(fin);
    }

    archGroup.add(mainArch, innerArch);
    scene.add(archGroup);

    // 3. Instanced Jaali Lattice Screen
    const cols = 5;
    const rows = 5;
    const jaaliGeo = new THREE.OctahedronGeometry(0.13, 0);
    const jaaliMat = new THREE.MeshStandardMaterial({
      color: 0xd4b48c,
      roughness: 0.6,
      metalness: 0.2,
      transparent: true,
      opacity: 0.72,
    });
    const jaaliMesh = new THREE.InstancedMesh(jaaliGeo, jaaliMat, cols * rows);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        dummy.position.set((c - (cols - 1) / 2) * 0.42, (r - (rows - 1) / 2) * 0.42, 0);
        dummy.rotation.set(0, 0, Math.PI / 4);
        dummy.scale.set(1, 1, 0.28);
        dummy.updateMatrix();
        jaaliMesh.setMatrixAt(idx++, dummy.matrix);
      }
    }
    jaaliMesh.instanceMatrix.needsUpdate = true;
    jaaliMesh.position.set(-1.35, 0.35, -1.6);
    jaaliMesh.rotation.y = 0.28;
    scene.add(jaaliMesh);

    // 4. Flowing Saffron, Ivory, and India Green Orbital Light Trails
    const buildTrail = (radiusX: number, radiusY: number, tiltZ: number, hex: number) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(
            Math.cos(a) * radiusX,
            Math.sin(a) * radiusY,
            Math.sin(a * 2) * 0.45
          )
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const geo = new THREE.TubeGeometry(curve, 72, 0.024, 8, true);
      const mat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.78,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.z = tiltZ;
      mesh.position.set(0.1, 0.1, -0.4);
      return { mesh, mat };
    };

    const saffronTrail = buildTrail(2.25, 1.05, 0.42, 0xff9933);
    const ivoryTrail = buildTrail(2.05, 1.25, -0.35, 0xffffff);
    const greenTrail = buildTrail(2.35, 0.95, 1.05, 0x138808);
    scene.add(saffronTrail.mesh, ivoryTrail.mesh, greenTrail.mesh);

    // 5. Floating Geometric Particles
    const ptCount = isMobile ? 36 : 84;
    const positions = new Float32Array(ptCount * 3);
    const colors = new Float32Array(ptCount * 3);
    const palette = [
      new THREE.Color(0xff9933),
      new THREE.Color(0xfffcf5),
      new THREE.Color(0x138808),
    ];
    for (let i = 0; i < ptCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 6.5;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 4.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3.0 - 0.8;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const ptGeo = new THREE.BufferGeometry();
    ptGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    ptGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const ptMat = new THREE.PointsMaterial({
      size: isMobile ? 0.06 : 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const particles = new THREE.Points(ptGeo, ptMat);
    scene.add(particles);

    const applyTheme = (nextMode: 'light' | 'dark', nextTricolour: boolean) => {
      const dark = nextMode === 'dark';
      ambient.intensity = dark ? 0.72 : 1.05;
      wheelMat.color.setHex(
        dark ? (nextTricolour ? 0x60a5fa : 0x93c5fd) : nextTricolour ? 0x000080 : 0x312e81
      );
      wheelMat.opacity = dark ? 0.9 : 0.82;
      sandstoneMat.color.setHex(dark ? 0x3b2f2a : 0xe3cfb4);
      sandstoneMat.opacity = dark ? 0.72 : 0.84;
      marbleMat.color.setHex(dark ? 0x1e293b : 0xfffcf5);
      marbleMat.opacity = dark ? 0.72 : 0.8;
      jaaliMat.color.setHex(dark ? 0xc2935b : 0xd4b48c);
      saffronTrail.mat.color.setHex(nextTricolour ? 0xff9933 : 0xf59e0b);
      ivoryTrail.mat.color.setHex(dark ? 0x94a3b8 : 0xffffff);
      ivoryTrail.mat.opacity = dark ? 0.45 : 0.78;
      greenTrail.mat.color.setHex(dark ? 0x22c55e : 0x138808);
    };

    applyTheme(mode, isTricolour);
    updaterRef.current = applyTheme;

    let targetMouseX = 0;
    let targetMouseY = 0;
    let currentMouseX = 0;
    let currentMouseY = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (isMobile || e.pointerType === 'touch') return;
      targetMouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetMouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onVisibility = () => {
      isTabActive = !document.hidden;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(container);

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    const clock = new THREE.Clock();
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisible || !isTabActive) return;

      const t = clock.getElapsedTime();
      currentMouseX += (targetMouseX - currentMouseX) * 0.05;
      currentMouseY += (targetMouseY - currentMouseY) * 0.05;

      camera.position.x = currentMouseX * 0.35;
      camera.position.y = 0.1 - currentMouseY * 0.25;
      camera.lookAt(0, 0, -0.6);

      wheelGroup.rotation.z = t * 0.12;
      wheelGroup.rotation.y = currentMouseX * 0.14;
      saffronTrail.mesh.rotation.y = t * 0.14;
      ivoryTrail.mesh.rotation.y = -t * 0.1;
      greenTrail.mesh.rotation.x = Math.sin(t * 0.3) * 0.15;
      greenTrail.mesh.rotation.y = t * 0.11;
      jaaliMesh.position.y = 0.35 + Math.sin(t * 0.5) * 0.08;
      archGroup.position.y = Math.sin(t * 0.3) * 0.05;
      particles.rotation.y = t * 0.03;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      updaterRef.current = null;

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) m.dispose();
        }
      });

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onWebglError]);

  return <div ref={containerRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />;
}
