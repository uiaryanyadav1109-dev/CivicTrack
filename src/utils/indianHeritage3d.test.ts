import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  ASHOKA_SPOKE_COUNT,
  buildAshokaInspiredWheel,
  buildHeritageArchitecture,
  buildHeritageLighting,
  buildHeritageParticles,
  buildJaaliGeometry,
} from '../components/visual/indian-heritage/heritageSceneBuilders';

test('Ashoka-inspired 3D wheel builds accurate 24-spoke geometry and updates mode in-place', () => {
  assert.equal(ASHOKA_SPOKE_COUNT, 24);
  const wheel = buildAshokaInspiredWheel('light');
  // 2 torus rings + 24 spokes = 26 meshes
  assert.equal(wheel.group.children.length, 26);

  wheel.updateMode('dark');
  const firstMesh = wheel.group.children[0] as THREE.Mesh;
  const mat = firstMesh.material as THREE.MeshStandardMaterial;
  assert.equal(mat.color.getHex(), 0x60a5fa);
});

test('Heritage architecture, instanced jaali, lighting, and mobile particle budgets build cleanly', () => {
  const scene = new THREE.Scene();
  const lighting = buildHeritageLighting(scene, 'light');
  assert.ok(scene.fog);
  lighting.updateMode('dark');
  assert.equal((scene.fog as THREE.FogExp2).color.getHex(), 0x0a0f1d);

  const arch = buildHeritageArchitecture('light');
  assert.equal(arch.group.children.length, 3);

  const jaali = buildJaaliGeometry('light');
  assert.equal(jaali.mesh.count, 24);

  const desktopPts = buildHeritageParticles(false, 'light');
  const mobilePts = buildHeritageParticles(true, 'light');
  assert.equal(desktopPts.points.geometry.getAttribute('position').count, 105);
  assert.equal(mobilePts.points.geometry.getAttribute('position').count, 42);
});

test('HeritageBackgroundController activates only for tricolour and supports fallback', () => {
  const controllerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/visual/indian-heritage/HeritageBackgroundController.tsx'),
    'utf8'
  );
  assert.ok(controllerSrc.includes("if (colorTheme !== 'tricolour') return null;"));
  assert.ok(controllerSrc.includes('prefers-reduced-motion: reduce'));
  assert.ok(controllerSrc.includes('HeritageSceneFallback'));
});

test('LandingPage uses clean editorial layout with zero maps, Chakra, or decorative heritage symbols', () => {
  const landingSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/pages/LandingPage.tsx'),
    'utf8'
  );
  assert.ok(!landingSrc.includes('CivicMap'));
  assert.ok(!landingSrc.includes('IndiaCivicPulse'));
  assert.ok(!landingSrc.includes('IndiaHeritageFutureArt'));
  assert.ok(!landingSrc.includes('HeritageBackgroundController'));
  assert.ok(!landingSrc.includes('indiaGeoNetwork'));
  assert.ok(!landingSrc.includes('selectedMapIssue'));
  assert.ok(!/chakra|ashoka|jaali|mandala/i.test(landingSrc));
  assert.ok(landingSrc.includes('t.heroHeadline'));
  assert.ok(landingSrc.includes('to="/report"'));
  assert.ok(landingSrc.includes('to="/map"'));
});
