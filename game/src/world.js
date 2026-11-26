// Aurora Pass — the world: a procedural tropical archipelago at golden hour.
// One analytic height function shapes everything — the terrain mesh, the
// tree placement and the flight model's ground collision all read heightAt,
// so what you see is exactly what you can hit.

import { CONFIG } from './config.js';
import { makeNoise2D, makeRng } from './random.js';

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createWorld(THREE, seed) {
  const cfg = CONFIG;
  const noise = makeNoise2D(seed);
  const rng = makeRng(seed * 31 + 5);
  const group = new THREE.Group();

  // --- the height function -------------------------------------------------
  // Island bumps give the land its shape; fbm detail roughens only the land
  // (the mask fades it out over the sea so the seabed stays calm), and the
  // runway plateau is blended in last so the strip is truly flat.
  function islandBump(x, z) {
    let sum = 0;
    for (const island of cfg.islands) {
      const dx = x - island.x;
      const dz = z - island.z;
      const d2 = (dx * dx + dz * dz) / (island.radius * island.radius);
      sum += island.height * Math.exp(-2.2 * d2);
    }
    return sum;
  }

  function heightAt(x, z) {
    const bump = islandBump(x, z);
    const landMask = smoothstep(2, 30, bump);
    let h = bump - 7;
    h += noise.fbm(x * 0.0018, z * 0.0018, 4) * 12 * landMask;
    h += noise.fbm(x * 0.014, z * 0.014, 2) * 1.4 * landMask;

    const rw = cfg.runway;
    const across = 1 - smoothstep(rw.halfWidth, rw.shoulder, Math.abs(x - rw.x));
    const along = smoothstep(rw.zMin - 45, rw.zMin + 10, z) * (1 - smoothstep(rw.zMax - 10, rw.zMax + 45, z));
    const w = across * along;
    if (w > 0) h = lerp(h, rw.plateau, w);
    return h;
  }

  function slopeAt(x, z) {
    const e = 6;
    const dx = heightAt(x + e, z) - heightAt(x - e, z);
    const dz = heightAt(x, z + e) - heightAt(x, z - e);
    return Math.sqrt(dx * dx + dz * dz) / (2 * e);
  }

  function onRunway(x, z) {
    const rw = cfg.runway;
    return Math.abs(x - rw.x) <= rw.halfWidth && z >= rw.zMin && z <= rw.zMax;
  }

  // --- sky, sea and light --------------------------------------------------
  const skyGeo = new THREE.SphereGeometry(6200, 24, 12);
  const skyPos = skyGeo.attributes.position;
  const skyColors = new Float32Array(skyPos.count * 3);
  const cTop = new THREE.Color(cfg.colours.skyTop);
  const cHorizon = new THREE.Color(cfg.colours.skyHorizon);
  const cLow = new THREE.Color(cfg.colours.skyLow);
  const tmpColour = new THREE.Color();
  for (let i = 0; i < skyPos.count; i++) {
    const ny = skyPos.getY(i) / 6200;
    if (ny >= 0) tmpColour.copy(cHorizon).lerp(cTop, Math.pow(ny, 0.62));
    else tmpColour.copy(cHorizon).lerp(cLow, clamp(-ny * 2.4, 0, 1));
    skyColors[i * 3] = tmpColour.r;
    skyColors[i * 3 + 1] = tmpColour.g;
    skyColors[i * 3 + 2] = tmpColour.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.renderOrder = -10;
  group.add(sky);

  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(300, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe6b0, fog: false, transparent: true, opacity: 0.95 }),
  );
  sunDisc.position.set(-3900, 1250, -2100);
  sunDisc.lookAt(0, 120, 0);
  group.add(sunDisc);

  const sea = new THREE.Mesh(
    new THREE.CircleGeometry(6400, 56),
    new THREE.MeshPhongMaterial({ color: cfg.colours.sea, specular: 0xffd9a8, shininess: 110, transparent: true, opacity: 0.94 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = cfg.world.seaLevel;
  group.add(sea);

  const hemi = new THREE.HemisphereLight(0xffd9a0, 0x2e5f6b, 0.55);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(cfg.colours.sun, 1.35);
  sun.position.set(-2600, 950, -1400);
  group.add(sun);

  // --- terrain -------------------------------------------------------------
  const extent = cfg.world.extent;
  const seg = cfg.world.segments;
  const terrainGeo = new THREE.PlaneGeometry(extent, extent, seg, seg);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tColours = new Float32Array(tPos.count * 3);
  const cSand = new THREE.Color(cfg.colours.sand);
  const cGrass = new THREE.Color(cfg.colours.grass);
  const cForest = new THREE.Color(cfg.colours.forest);
  const cRock = new THREE.Color(cfg.colours.rock);
  const cPeak = new THREE.Color(cfg.colours.peak);
  const cSeaBed = new THREE.Color(cfg.colours.seaDeep);
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const h = heightAt(x, z);
    tPos.setY(i, h);
    if (h < 0.8) {
      tmpColour.copy(cSeaBed).lerp(cSand, clamp((h + 7) / 7.8, 0, 1));
    } else if (h < 2.4) {
      tmpColour.copy(cSand);
    } else if (h < 34) {
      const mix = noise.fbm(x * 0.006 + 40, z * 0.006, 3) * 0.5 + 0.5;
      tmpColour.copy(cGrass).lerp(cForest, clamp(mix * 1.15 - 0.1, 0, 1));
    } else if (h < 58) {
      tmpColour.copy(cForest).lerp(cRock, (h - 34) / 24);
    } else {
      tmpColour.copy(cRock).lerp(cPeak, clamp((h - 58) / 30, 0, 1));
    }
    tColours[i * 3] = tmpColour.r;
    tColours[i * 3 + 1] = tmpColour.g;
    tColours[i * 3 + 2] = tmpColour.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColours, 3));
  terrainGeo.computeVertexNormals();
  // Steep faces read as rock whatever their height: repaint by slope.
  const normals = terrainGeo.attributes.normal;
  for (let i = 0; i < tPos.count; i++) {
    const h = tPos.getY(i);
    if (h > 2.4 && normals.getY(i) < 0.72) {
      tmpColour.copy(cRock).lerp(cPeak, clamp((h - 40) / 50, 0, 0.7));
      tColours[i * 3] = tmpColour.r;
      tColours[i * 3 + 1] = tmpColour.g;
      tColours[i * 3 + 2] = tmpColour.b;
    }
  }
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  group.add(terrain);

  // --- Aurora Field: strip, markings, edge lights, sheds -------------------
  const rw = cfg.runway;
  const stripLength = rw.zMax - rw.zMin;
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(rw.halfWidth * 2, 0.24, stripLength),
    new THREE.MeshLambertMaterial({ color: 0x3c4148 }),
  );
  strip.position.set(rw.x, rw.plateau + 0.02, (rw.zMin + rw.zMax) / 2);
  group.add(strip);

  const paintMat = new THREE.MeshBasicMaterial({ color: 0xf5f2e6 });
  for (let z = rw.zMin + 24; z < rw.zMax - 12; z += 30) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 13), paintMat);
    dash.position.set(rw.x, rw.plateau + 0.17, z);
    group.add(dash);
  }
  for (const endZ of [rw.zMin + 6, rw.zMax - 6]) {
    for (let k = -1.5; k <= 1.5; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 9), paintMat);
      bar.position.set(rw.x + k * 6.4, rw.plateau + 0.17, endZ);
      group.add(bar);
    }
  }
  const lightGeo = new THREE.SphereGeometry(0.55, 8, 6);
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffca66 });
  const edgeLights = new THREE.InstancedMesh(lightGeo, lightMat, 24);
  {
    const m = new THREE.Matrix4();
    let n = 0;
    for (let z = rw.zMin + 8; z <= rw.zMax - 8 && n < 24; z += 33) {
      for (const side of [-1, 1]) {
        if (n >= 24) break;
        m.setPosition(rw.x + side * (rw.halfWidth + 2.2), rw.plateau + 0.55, z);
        edgeLights.setMatrixAt(n++, m);
      }
    }
    edgeLights.count = n;
  }
  group.add(edgeLights);

  const shedMat = new THREE.MeshLambertMaterial({ color: 0xe8dcc2 });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0xb0562f });
  const shedSpots = [
    { x: 52, z: -70 }, { x: 58, z: -18 }, { x: 50, z: 44 }, { x: 62, z: 108 }, { x: -54, z: 84 },
  ];
  for (const spot of shedSpots) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(11, 5, 8), shedMat);
    base.position.set(spot.x, heightAt(spot.x, spot.z) + 2.5, spot.z);
    group.add(base);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.4, 3.4, 4), roofMat);
    roof.position.set(spot.x, heightAt(spot.x, spot.z) + 6.7, spot.z);
    roof.rotation.y = Math.PI / 4;
    group.add(roof);
  }

  // Lighthouse on the eastern islet — a landmark for the homeward leg.
  const lhBase = heightAt(1300, 150);
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 4.4, 17, 10),
    new THREE.MeshLambertMaterial({ color: 0xf2ede2 }),
  );
  lhTower.position.set(1300, lhBase + 8.5, 150);
  group.add(lhTower);
  const lhBand = new THREE.Mesh(
    new THREE.CylinderGeometry(3.65, 3.9, 3.4, 10),
    new THREE.MeshLambertMaterial({ color: 0xc23b2a }),
  );
  lhBand.position.set(1300, lhBase + 11.5, 150);
  group.add(lhBand);
  const lhLamp = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }),
  );
  lhLamp.position.set(1300, lhBase + 18.6, 150);
  group.add(lhLamp);

  // --- trees ---------------------------------------------------------------
  const treeSpots = [];
  for (let tries = 0; tries < 2600 && treeSpots.length < 620; tries++) {
    const x = (rng() * 2 - 1) * extent * 0.48;
    const z = (rng() * 2 - 1) * extent * 0.48;
    const h = heightAt(x, z);
    if (h < 3 || h > 52) continue;
    if (Math.abs(x - rw.x) < 36 && z > rw.zMin - 34 && z < rw.zMax + 34) continue;
    if (slopeAt(x, z) > 0.55) continue;
    treeSpots.push({ x, z, h, s: 0.8 + rng() * 0.8, r: rng() * Math.PI * 2 });
  }
  const trunkMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.32, 0.5, 3.2, 5),
    new THREE.MeshLambertMaterial({ color: 0x6b4a2c }),
    treeSpots.length,
  );
  const canopyMesh = new THREE.InstancedMesh(
    new THREE.ConeGeometry(2.7, 7.5, 6),
    new THREE.MeshLambertMaterial({ color: 0x245c2c }),
    treeSpots.length,
  );
  {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    treeSpots.forEach((spot, i) => {
      e.set(0, spot.r, 0);
      q.setFromEuler(e);
      sc.set(spot.s, spot.s, spot.s);
      v.set(spot.x, spot.h + 1.6 * spot.s, spot.z);
      m.compose(v, q, sc);
      trunkMesh.setMatrixAt(i, m);
      v.set(spot.x, spot.h + (3.2 + 3.4) * spot.s, spot.z);
      m.compose(v, q, sc);
      canopyMesh.setMatrixAt(i, m);
    });
  }
  group.add(trunkMesh);
  group.add(canopyMesh);

  // --- the ring course -------------------------------------------------------
  const ringMaterialTodo = new THREE.MeshBasicMaterial({ color: 0xff9d45 });
  const ringMaterialNext = new THREE.MeshBasicMaterial({ color: 0xffd34d });
  const ringMaterialDone = new THREE.MeshBasicMaterial({ color: 0x57ff9a, transparent: true, opacity: 0.45 });
  const ringMeshes = [];
  const ringData = cfg.rings.map((point, i) => {
    const position = new THREE.Vector3(point.x, point.y, point.z);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(cfg.ringRadius, cfg.ringTube, 10, 28), ringMaterialTodo);
    torus.position.copy(position);
    const nextPoint = cfg.rings[i + 1];
    const target = nextPoint
      ? new THREE.Vector3(nextPoint.x, nextPoint.y, nextPoint.z)
      : new THREE.Vector3(rw.x, rw.plateau + 6, rw.zMin);
    torus.lookAt(target);
    group.add(torus);
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(cfg.ringRadius * 0.94, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }),
    );
    glow.position.copy(position);
    glow.lookAt(target);
    group.add(glow);
    ringMeshes.push({ torus, glow });
    return { position, radius: cfg.ringRadius };
  });

  // A pillar of light marks the ring you are hunting, visible across the map.
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 1, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
  );
  group.add(pillar);

  function setNextRing(index) {
    ringMeshes.forEach((entry, i) => {
      entry.torus.material = i === index ? ringMaterialNext : entry.torus.material;
      if (i < index) entry.torus.material = ringMaterialDone;
      if (i > index) entry.torus.material = ringMaterialTodo;
      entry.glow.visible = i >= index;
    });
    if (index >= 0 && index < ringData.length) {
      const p = ringData[index].position;
      pillar.scale.y = p.y;
      pillar.position.set(p.x, p.y / 2, p.z);
      pillar.visible = true;
    } else {
      pillar.visible = false;
    }
  }

  function markRingDone(index) {
    if (ringMeshes[index]) {
      ringMeshes[index].torus.material = ringMaterialDone;
      ringMeshes[index].glow.visible = false;
    }
  }

  // --- clouds ----------------------------------------------------------------
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffe9d2, transparent: true, opacity: 0.8, emissive: 0x331f0d });
  for (let c = 0; c < 15; c++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const r = 16 + rng() * 26;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((rng() * 2 - 1) * 34, (rng() * 2 - 1) * 5, (rng() * 2 - 1) * 16);
      puff.scale.y = 0.42;
      cloud.add(puff);
    }
    cloud.position.set((rng() * 2 - 1) * 2100, 205 + rng() * 80, (rng() * 2 - 1) * 2100);
    cloudGroup.add(cloud);
  }
  group.add(cloudGroup);

  let elapsed = 0;
  function update(dt) {
    elapsed += dt;
    cloudGroup.position.x = Math.sin(elapsed * 0.008) * 60 + elapsed * 0.35 % 120;
    const next = ringMeshes.findIndex((entry) => entry.torus.material === ringMaterialNext);
    if (next >= 0) {
      const pulse = 1 + Math.sin(elapsed * 3.2) * 0.045;
      ringMeshes[next].torus.scale.set(pulse, pulse, pulse);
    }
  }

  return {
    group,
    heightAt,
    slopeAt,
    onRunway,
    rings: ringData,
    setNextRing,
    markRingDone,
    update,
    runway: cfg.runway,
  };
}
