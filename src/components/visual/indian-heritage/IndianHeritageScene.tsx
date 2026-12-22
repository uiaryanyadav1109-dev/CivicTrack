import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  buildAshokaInspiredWheel,
  buildHeritageArchitecture,
  buildHeritageLighting,
  buildHeritageParticles,
  buildIndiaNetworkLayer,
  buildJaaliGeometry,
} from './heritageSceneBuilders';

interface IndianHeritageSceneProps {
  mode: 'light' | 'dark';
  onWebglError: () => void;
}

export default function IndianHeritageScene({
  mode,
  onWebglError,
}: IndianHeritageSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const modeUpdatersRef = useRef<Array<(m: 'light' | 'dark') => void>>([]);

  useEffect(() => {
    for (const fn of modeUpdatersRef.current) {
      fn(mode);
    }
  }, [mode]);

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
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 520;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
    camera.position.set(0, 0.15, 6.2);

    const lighting = buildHeritageLighting(scene, mode);
    const wheel = buildAshokaInspiredWheel(mode);
    const arch = buildHeritageArchitecture(mode);
    const jaali = buildJaaliGeometry(mode);
    const particles = buildHeritageParticles(isMobile, mode);
    const indiaNetwork = buildIndiaNetworkLayer(mode);

    scene.add(
      wheel.group,
      arch.group,
      jaali.mesh,
      particles.points,
      indiaNetwork.group
    );
    modeUpdatersRef.current = [
      lighting.updateMode,
      wheel.updateMode,
      arch.updateMode,
      jaali.updateMode,
      particles.updateMode,
      indiaNetwork.updateMode,
    ];

    let targetMouseX = 0;
    let targetMouseY = 0;
    let currentMouseX = 0;
    let currentMouseY = 0;
    let scrollFactor = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      if (isMobile || e.pointerType === 'touch') return;
      targetMouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetMouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const onScroll = () => {
      scrollFactor = Math.min(1, Math.max(0, window.scrollY / 600));
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onVisibilityChange = () => {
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
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    const clock = new THREE.Clock();
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisible || !isTabActive) return;

      const t = clock.getElapsedTime();
      currentMouseX += (targetMouseX - currentMouseX) * 0.04;
      currentMouseY += (targetMouseY - currentMouseY) * 0.04;

      camera.position.x = currentMouseX * 0.32;
      camera.position.y = 0.15 - currentMouseY * 0.22 - scrollFactor * 0.35;
      camera.lookAt(0, 0, -2);

      wheel.group.rotation.z = t * 0.08;
      wheel.group.rotation.y = 0.14 + currentMouseX * 0.08;
      jaali.mesh.position.y = 0.4 + Math.sin(t * 0.45) * 0.08;
      arch.group.position.y = Math.sin(t * 0.25) * 0.04;
      particles.points.rotation.y = t * 0.025;
      indiaNetwork.update(t);
      indiaNetwork.group.rotation.y = 0.16 + currentMouseX * 0.06;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      modeUpdatersRef.current = [];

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

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
    />
  );
}
