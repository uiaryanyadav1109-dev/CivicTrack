import * as THREE from 'three';

export const ASHOKA_SPOKE_COUNT = 24;

export interface HeritageLightingRig {
  ambient: THREE.AmbientLight;
  keyLight: THREE.DirectionalLight;
  saffronGlow: THREE.PointLight;
  emeraldGlow: THREE.PointLight;
  updateMode: (mode: 'light' | 'dark') => void;
}

export function buildHeritageLighting(
  scene: THREE.Scene,
  initialMode: 'light' | 'dark'
): HeritageLightingRig {
  const ambient = new THREE.AmbientLight(0xffffff, 0.9);
  const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.15);
  keyLight.position.set(4, 6, 5);

  const saffronGlow = new THREE.PointLight(0xff9933, 2.2, 16);
  saffronGlow.position.set(-4.5, 2.8, 2.5);

  const emeraldGlow = new THREE.PointLight(0x138808, 1.8, 15);
  emeraldGlow.position.set(4.5, -2.2, 2.2);

  scene.add(ambient, keyLight, saffronGlow, emeraldGlow);

  const updateMode = (mode: 'light' | 'dark') => {
    if (mode === 'dark') {
      scene.fog = new THREE.FogExp2(0x0a0f1d, 0.022);
      ambient.color.setHex(0xdbeafe);
      ambient.intensity = 0.72;
      keyLight.color.setHex(0xffe6c7);
      keyLight.intensity = 1.1;
      saffronGlow.intensity = 3.1;
      emeraldGlow.intensity = 2.6;
    } else {
      scene.fog = new THREE.FogExp2(0xf7f5ef, 0.018);
      ambient.color.setHex(0xffffff);
      ambient.intensity = 1.05;
      keyLight.color.setHex(0xfff8eb);
      keyLight.intensity = 1.2;
      saffronGlow.intensity = 2.4;
      emeraldGlow.intensity = 2.0;
    }
  };

  updateMode(initialMode);
  return { ambient, keyLight, saffronGlow, emeraldGlow, updateMode };
}

export function buildAshokaInspiredWheel(mode: 'light' | 'dark') {
  const group = new THREE.Group();
  const navyMat = new THREE.MeshStandardMaterial({
    color: mode === 'dark' ? 0x60a5fa : 0x000080,
    metalness: 0.45,
    roughness: 0.35,
    transparent: true,
    opacity: mode === 'dark' ? 0.64 : 0.46,
  });

  const outerRim = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.045, 12, 64), navyMat);
  const innerRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 10, 32), navyMat);
  group.add(outerRim, innerRim);

  const spokeGeo = new THREE.CylinderGeometry(0.014, 0.022, 1.3, 6);
  for (let i = 0; i < ASHOKA_SPOKE_COUNT; i++) {
    const spoke = new THREE.Mesh(spokeGeo, navyMat);
    const angle = (i / ASHOKA_SPOKE_COUNT) * Math.PI * 2;
    spoke.position.set(Math.cos(angle) * 0.96, Math.sin(angle) * 0.96, 0);
    spoke.rotation.z = angle - Math.PI / 2;
    group.add(spoke);
  }

  group.position.set(-0.35, 0.25, -2.1);
  group.rotation.y = 0.14;

  const updateMode = (nextMode: 'light' | 'dark') => {
    navyMat.color.setHex(nextMode === 'dark' ? 0x60a5fa : 0x000080);
    navyMat.opacity = nextMode === 'dark' ? 0.64 : 0.46;
  };

  return { group, updateMode };
}

export function buildHeritageArchitecture(mode: 'light' | 'dark') {
  const group = new THREE.Group();

  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: mode === 'dark' ? 0x4b3b30 : 0xd8be9c,
    roughness: 0.8,
    metalness: 0.1,
    transparent: true,
    opacity: mode === 'dark' ? 0.68 : 0.72,
  });

  const archCurve = new THREE.Shape();
  archCurve.moveTo(-1.1, -1.8);
  archCurve.lineTo(-1.1, 0.4);
  archCurve.absarc(0, 0.4, 1.1, Math.PI, 0, true);
  archCurve.lineTo(1.1, -1.8);
  archCurve.lineTo(0.82, -1.8);
  archCurve.lineTo(0.82, 0.4);
  archCurve.absarc(0, 0.4, 0.82, 0, Math.PI, false);
  archCurve.lineTo(-0.82, -1.8);
  archCurve.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archCurve, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });

  const arch1 = new THREE.Mesh(archGeo, sandstoneMat);
  arch1.position.set(-3.1, -0.35, -3.1);
  arch1.rotation.y = 0.22;
  arch1.scale.setScalar(1.1);

  const arch2 = new THREE.Mesh(archGeo, sandstoneMat);
  arch2.position.set(0.35, -0.55, -3.9);
  arch2.rotation.y = -0.14;
  arch2.scale.setScalar(0.95);

  // Floating carved sandstone panel
  const panelGeo = new THREE.BoxGeometry(1.4, 2.2, 0.06);
  const panel = new THREE.Mesh(panelGeo, sandstoneMat);
  panel.position.set(-4.1, 0.55, -3.7);
  panel.rotation.y = 0.32;

  group.add(arch1, arch2, panel);

  const updateMode = (nextMode: 'light' | 'dark') => {
    sandstoneMat.color.setHex(nextMode === 'dark' ? 0x4b3b30 : 0xd8be9c);
    sandstoneMat.opacity = nextMode === 'dark' ? 0.68 : 0.72;
  };

  return { group, updateMode };
}

export function buildJaaliGeometry(mode: 'light' | 'dark') {
  const cols = 6;
  const rows = 4;
  const count = cols * rows;
  const diamondGeo = new THREE.OctahedronGeometry(0.14, 0);
  const jaaliMat = new THREE.MeshStandardMaterial({
    color: mode === 'dark' ? 0xd4a373 : 0xd9c7ad,
    roughness: 0.65,
    metalness: 0.2,
    transparent: true,
    opacity: mode === 'dark' ? 0.42 : 0.5,
  });

  const mesh = new THREE.InstancedMesh(diamondGeo, jaaliMat, count);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dummy.position.set((c - (cols - 1) / 2) * 0.46, (r - (rows - 1) / 2) * 0.46, 0);
      dummy.rotation.set(0, 0, Math.PI / 4);
      dummy.scale.set(1, 1, 0.3);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx++, dummy.matrix);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.position.set(-2.5, 0.4, -2.8);
  mesh.rotation.y = 0.24;

  const updateMode = (nextMode: 'light' | 'dark') => {
    jaaliMat.color.setHex(nextMode === 'dark' ? 0xd4a373 : 0xd9c7ad);
    jaaliMat.opacity = nextMode === 'dark' ? 0.42 : 0.5;
  };

  return { mesh, updateMode };
}

export function buildHeritageParticles(isMobile: boolean, mode: 'light' | 'dark') {
  const count = isMobile ? 42 : 105;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const palette = [
    new THREE.Color(0xff9933), // Saffron
    new THREE.Color(mode === 'dark' ? 0xf8fafc : 0xe2ddd2), // Ivory
    new THREE.Color(0x138808), // India Green
  ];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 11;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 1.2;

    const col = palette[i % palette.length];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: isMobile ? 0.065 : 0.078,
    vertexColors: true,
    transparent: true,
    opacity: mode === 'dark' ? 0.85 : 0.75,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  const updateMode = (nextMode: 'light' | 'dark') => {
    mat.opacity = nextMode === 'dark' ? 0.85 : 0.75;
  };

  return { points, updateMode };
}
