// Aurora Pass — the game itself: flight model, chase camera, the ring
// mission with its clock and fuel, ground handling (take-off, refuel stops,
// crashes), and the loop that ties world, aircraft, instruments, HUD, input
// and sound together. States: menu → flying → won | lost.

import { CONFIG } from './config.js';
import { createWorld } from './world.js';
import { buildAircraft } from './aircraft.js';
import { Instruments } from './instruments.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { applyShotPose } from './shots.js';

const THREE = window.THREE;
const GEAR = CONFIG.runway.gearClearance;

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

function angleWrap(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

class FlightGame {
  constructor() {
    const params = new URLSearchParams(window.location.search);
    this.seed = Number(params.get('seed')) || CONFIG.seed;
    this.shotMode = params.get('shot');
    this.testMode = params.get('test') === '1';
    this.testLog = document.getElementById('testlog');
    window.addEventListener('error', (event) => {
      if (this.testLog) this.testLog.textContent += ` ERROR:${event.message}`;
    });

    const container = document.getElementById('scene-container');
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(CONFIG.colours.fog, 800, 6500);
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 12000);

    this.world = createWorld(THREE, this.seed);
    this.scene.add(this.world.group);
    // Ring facing directions, for pass-through detection: each ring is
    // crossed along the line toward the next one; the last faces the field.
    this.ringNormals = this.world.rings.map((ring, i) => {
      const next = this.world.rings[i + 1];
      const target = next
        ? next.position.clone()
        : new THREE.Vector3(CONFIG.runway.x, CONFIG.runway.plateau + 4, CONFIG.runway.zMin);
      return target.sub(ring.position).normalize();
    });

    const built = buildAircraft(THREE);
    this.aircraft = built;
    this.planeGroup = built.group;
    this.planeGroup.rotation.order = 'YXZ';
    this.scene.add(this.planeGroup);

    this.instruments = new Instruments(document.getElementById('instruments'));
    this.hud = new Hud();
    this.input = new Input();
    this.audio = new AudioEngine();

    this.plane = {};
    this.mission = {};
    this.state = 'menu';
    this.menuFrozen = false;
    this.menuOrbitPhase = 0.9;
    this.elapsed = 0;
    this.cameraInit = false;
    this.refuelAnnounced = false;
    this.testTimer = 0;

    this.resetPlane();
    this.resetMission();
    this.syncPlaneMesh();

    document.getElementById('btn-fly').addEventListener('click', () => this.startRun());
    document.getElementById('btn-again').addEventListener('click', () => this.startRun());
    this.input.onAction = (code) => this.handleAction(code);
    window.addEventListener('resize', () => this.handleResize());

    if (this.shotMode) applyShotPose(this, this.shotMode);
    if (this.testMode) this.beginSelfTest();

    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // --- run lifecycle ---------------------------------------------------------

  resetPlane() {
    const rw = CONFIG.runway;
    this.plane = {
      pos: new THREE.Vector3(rw.x, rw.plateau + GEAR, 150),
      heading: 0,
      pitch: 0,
      bank: 0,
      speed: 0,
      throttle: 0,
      onGround: true,
      engineOut: false,
      stalled: false,
    };
  }

  resetMission() {
    this.mission = {
      score: CONFIG.mission.startScore,
      timeLeft: CONFIG.mission.timeLimit,
      fuel: CONFIG.mission.fuelStart,
      ringsDone: 0,
      nextRing: 0,
    };
    this.world.setNextRing(0);
    this.refuelAnnounced = false;
  }

  startRun() {
    this.resetPlane();
    this.resetMission();
    this.syncPlaneMesh();
    this.hud.hideMenu();
    this.hud.hideEnd();
    this.hud.showHud();
    this.audio.ensure();
    this.state = 'flying';
    this.snapCamera();
    this.hud.flashBanner('THREAD THE 12 RINGS', 2.6);
    if (this.testLog && this.testMode) this.testLog.textContent += ' TEST:RUN';
  }

  completeMission() {
    if (this.state === 'won') return;
    const timeBonus = Math.floor(this.mission.timeLeft) * CONFIG.mission.timeBonusPerSecond;
    this.mission.score += timeBonus;
    this.state = 'won';
    this.audio.fanfare();
    this.hud.showEnd(
      'MISSION COMPLETE',
      'Every aurora ring threaded before the light faded. The archipelago mail run is yours.',
      `SCORE ${this.mission.score} · TIME BONUS +${timeBonus} · FUEL LEFT ${Math.round(this.mission.fuel)}%`,
    );
    if (this.testLog) this.testLog.textContent += ' TEST:WIN';
  }

  failRun(title, reason) {
    if (this.state !== 'flying') return;
    this.state = 'lost';
    this.audio.thud();
    this.hud.showEnd(title, reason, `SCORE ${this.mission.score} · RINGS ${this.mission.ringsDone} / ${CONFIG.rings.length}`);
    if (this.testLog) this.testLog.textContent += ' TEST:LOST';
  }

  handleAction(code) {
    if (code === 'Enter' && this.state === 'menu') this.startRun();
    else if (code === 'KeyR' && (this.state === 'won' || this.state === 'lost')) this.startRun();
    else if (code === 'KeyM') {
      const muted = this.audio.toggleMute();
      this.hud.flashBanner(muted ? 'SOUND OFF' : 'SOUND ON', 1.2);
    }
  }

  handleResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  // --- flight model ------------------------------------------------------------

  syncPlaneMesh() {
    const p = this.plane;
    this.planeGroup.position.copy(p.pos);
    this.planeGroup.rotation.set(p.pitch, -p.heading, -p.bank);
  }

  forwardVector() {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.planeGroup.quaternion);
  }

  // The control channels for this frame: the pilot's keyboard and mouse, or
  // the self-test autopilot when ?test=1 is in the URL.
  pilotInputs() {
    if (this.testMode && this.state === 'flying') return this.autopilotInputs();
    const input = this.input;
    return {
      pitch: input.pitchInput(),
      roll: input.rollInput(),
      rudder: input.rudderInput(),
      throttleUp: input.throttleUpHeld(),
      throttleDown: input.throttleDownHeld(),
      brake: input.brakeHeld(),
    };
  }

  stepFlight(dt) {
    const p = this.plane;
    const flight = CONFIG.flight;
    const missionCfg = CONFIG.mission;
    const controls = this.pilotInputs();

    // Throttle lever.
    if (!p.engineOut) {
      if (controls.throttleUp) p.throttle = clamp(p.throttle + 0.55 * dt, 0, 1);
      if (controls.throttleDown) p.throttle = clamp(p.throttle - 0.7 * dt, 0, 1);
    } else {
      p.throttle = 0;
    }

    const authority = p.onGround ? clamp(p.speed / 20, 0, 1) : clamp(p.speed / 16, 0.3, 1);

    // Pitch: stick input, easing back to level when released.
    const pitchIn = controls.pitch;
    p.pitch += pitchIn * flight.pitchRate * Math.max(authority, 0.25) * dt;
    if (pitchIn === 0 && !p.onGround) p.pitch += (0 - p.pitch) * 0.35 * dt;
    p.pitch = clamp(p.pitch, -0.62, 0.55);
    if (p.onGround && p.speed < 19) p.pitch = Math.max(0, Math.min(p.pitch, 0.02));

    // Bank: the stick sets a target bank; the wings settle onto it.
    const bankTarget = controls.roll * 1.02;
    p.bank += (bankTarget - p.bank) * Math.min(1, 3.4 * dt);

    // Heading: a banked wing turns the plane; the rudder nudges.
    if (p.onGround) {
      const steer = (controls.roll * 0.35 + controls.rudder * 0.5) * clamp(p.speed / 12, 0, 1);
      p.heading += steer * dt;
    } else {
      const turnRate = (flight.gravity * Math.tan(clamp(p.bank, -1.1, 1.1))) / Math.max(p.speed, 15);
      p.heading += turnRate * dt + controls.rudder * flight.rudderRate * authority * dt;
    }
    p.heading = angleWrap(p.heading);

    this.syncPlaneMesh();
    const forward = this.forwardVector();

    // Speed: thrust against drag and the gravity component along the path.
    let accel = p.throttle * flight.maxThrustAccel
      - flight.dragFactor * p.speed * p.speed
      - flight.gravity * Math.sin(p.pitch) * 0.9;
    if (controls.brake) accel -= p.speed * 0.9 + 1.2;
    if (p.onGround) accel -= 0.55;
    p.speed = clamp(p.speed + accel * dt, 0, flight.maxSpeed);

    // Stall: too slow and the nose drops away, controls gone mushy.
    p.stalled = !p.onGround && p.speed < flight.stallSpeed;
    if (p.stalled) p.pitch = Math.max(-0.5, p.pitch - 0.55 * dt);

    // Move.
    const prevPos = p.pos.clone();
    p.pos.addScaledVector(forward, p.speed * dt);

    // Fuel and clock.
    if (!p.engineOut && (p.speed > 1 || p.throttle > 0.02)) {
      this.mission.fuel -= (missionCfg.fuelBurnBase + p.throttle * missionCfg.fuelBurnThrottle) * dt;
      if (this.mission.fuel <= 0) {
        this.mission.fuel = 0;
        p.engineOut = true;
        this.hud.flashBanner('OUT OF FUEL — GLIDE FOR THE FIELD', 3);
      }
    }
    this.mission.timeLeft -= dt;
    if (this.mission.timeLeft <= 0) {
      this.mission.timeLeft = 0;
      this.failRun('OUT OF TIME', 'The light is gone and the run is unfinished. The rings will be there tomorrow evening.');
      return;
    }

    this.checkGroundContact(forward, dt);
    if (this.state !== 'flying') return;
    this.checkRingPass(prevPos);
    this.audio.setEngine(p.throttle, p.speed / flight.maxSpeed, true);
  }

  checkGroundContact(forward, dt) {
    const p = this.plane;
    const groundH = this.world.heightAt(p.pos.x, p.pos.z);
    // Over water the surface you meet is the sea itself, not the seabed
    // below it: the floor is sea level wherever the terrain dips under.
    const isWater = groundH < 0.3;
    const floorY = (isWater ? 0 : groundH) + GEAR;
    const verticalSpeed = forward.y * p.speed;
    const onStrip = this.world.onRunway(p.pos.x, p.pos.z);

    if (p.pos.y > floorY + 0.02) {
      p.onGround = false;
      return;
    }
    if (isWater) {
      this.failRun('DITCHED', 'Down in the sea short of the islands. The mail is going to be late — and wet.');
      return;
    }

    const gentle = verticalSpeed > -4.2 && p.speed < 34 && Math.abs(p.bank) < 0.3 && p.pitch > -0.2;
    if (onStrip && gentle) {
      const wasAirborne = !p.onGround;
      p.pos.y = floorY;
      p.onGround = true;
      if (wasAirborne) {
        this.hud.flashBanner(this.mission.ringsDone >= CONFIG.rings.length ? 'TOUCHDOWN' : 'TOUCHDOWN — REFUELLING', 1.8);
      }
      // A stopped plane on the strip takes on fuel; the clock keeps running.
      if (p.speed < 3 && this.mission.fuel < CONFIG.mission.fuelStart) {
        this.mission.fuel = Math.min(CONFIG.mission.fuelStart, this.mission.fuel + 24 * dt);
        if (!this.refuelAnnounced && this.mission.fuel > CONFIG.mission.fuelStart - 1) {
          this.refuelAnnounced = true;
          this.hud.flashBanner('TANKS FULL — ROLL WHEN READY', 2);
        }
      }
      return;
    }
    if (p.onGround && !onStrip) {
      // Rolling over rough ground is survivable only slowly and upright-ish.
      if (p.speed > 26 || this.world.slopeAt(p.pos.x, p.pos.z) > 0.55) {
        this.failRun('NOSED OVER', 'The rough ground off the strip took the gear. Aurora Field exists for a reason.');
        return;
      }
      p.pos.y = floorY;
      return;
    }
    if (!p.onGround) {
      this.failRun(
        'CRASHED',
        onStrip
          ? 'That arrival was more than the gear could take. Ease her down — flat, slow and straight.'
          : 'The terrain won the argument. Out here the ridges always do.',
      );
    }
  }

  checkRingPass(prevPos) {
    const idx = this.mission.nextRing;
    if (idx >= this.world.rings.length) return;
    const ring = this.world.rings[idx];
    const normal = this.ringNormals[idx];
    const p = this.plane;

    const before = prevPos.clone().sub(ring.position).dot(normal);
    const after = p.pos.clone().sub(ring.position).dot(normal);
    if (before === 0 || Math.sign(before) === Math.sign(after)) return; // no crossing

    // Closest distance from the ring centre to the flight segment.
    const segment = p.pos.clone().sub(prevPos);
    const toCentre = ring.position.clone().sub(prevPos);
    const len2 = segment.lengthSq();
    const t = len2 > 0 ? clamp(toCentre.dot(segment) / len2, 0, 1) : 0;
    const closest = prevPos.clone().addScaledVector(segment, t);
    const dist = closest.distanceTo(ring.position);
    if (dist > ring.radius) return;

    const centred = dist < ring.radius * 0.45;
    const gained = CONFIG.mission.ringScore + (centred ? CONFIG.mission.ringCentreBonus : 0);
    this.mission.score += gained;
    this.mission.timeLeft += CONFIG.mission.ringTimeBonus;
    this.mission.fuel = Math.min(CONFIG.mission.fuelStart, this.mission.fuel + CONFIG.mission.ringFuelBonus);
    this.mission.ringsDone += 1;
    this.mission.nextRing += 1;
    this.world.markRingDone(idx);
    this.world.setNextRing(this.mission.nextRing);
    this.audio.ringChime(centred);
    if (this.testLog && this.testMode) this.testLog.textContent += ` TEST:RING${this.mission.ringsDone}`;
    if (this.mission.ringsDone >= CONFIG.rings.length) {
      this.completeMission();
    } else {
      this.hud.flashBanner(
        centred ? `CLEAN THREAD — RING ${this.mission.ringsDone} / ${CONFIG.rings.length} · +${gained}` : `RING ${this.mission.ringsDone} / ${CONFIG.rings.length} · +${gained}`,
        2.2,
      );
    }
  }

  // --- camera ------------------------------------------------------------------

  snapCamera() {
    this.updateCamera(10); // a huge dt settles every lerp at once
    this.cameraInit = true;
  }

  updateCamera(dt) {
    const p = this.plane;
    if (this.state === 'menu') {
      if (!this.menuFrozen) this.menuOrbitPhase += dt * 0.05;
      const phase = this.menuOrbitPhase;
      const target = new THREE.Vector3(
        p.pos.x + Math.sin(phase) * 30,
        p.pos.y + 8,
        p.pos.z + Math.cos(phase) * 30,
      );
      if (!this.cameraInit) this.camera.position.copy(target);
      else this.camera.position.lerp(target, 1 - Math.exp(-dt * 2.2));
      this.camera.lookAt(p.pos.x, p.pos.y + 1.6, p.pos.z);
      return;
    }
    const anchor = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(p.pitch * 0.72, -p.heading, -p.bank * 0.55, 'YXZ'),
    );
    const back = p.onGround ? 9.6 : 10.8;
    const up = p.onGround ? 2.7 : 3.2;
    const offset = new THREE.Vector3(0, up, back).applyQuaternion(anchor);
    const desired = p.pos.clone().add(offset);
    if (!this.cameraInit) this.camera.position.copy(desired);
    else this.camera.position.lerp(desired, 1 - Math.exp(-dt * 4.4));
    const forward = this.forwardVector();
    const look = p.pos.clone().addScaledVector(forward, 26).add(new THREE.Vector3(0, 1.1, 0));
    this.camera.lookAt(look);
  }

  // --- per-frame -----------------------------------------------------------------

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    if (this.state === 'flying' && !this.shotMode) {
      this.stepFlight(dt);
    } else if ((this.state === 'won' || this.state === 'lost') && !this.shotMode) {
      // The world keeps breathing behind the end sheet: a slow drift on.
      const p = this.plane;
      if (this.state === 'won' && p.speed > 4) {
        this.syncPlaneMesh();
        p.pos.addScaledVector(this.forwardVector(), p.speed * dt * 0.4);
      }
    }

    this.syncPlaneMesh();
    this.aircraft.spinPropeller(dt, this.state === 'menu' ? 0.13 : this.plane.throttle, this.state !== 'lost');
    this.world.update(dt);
    this.updateCamera(dt);
    this.hud.tick(dt);

    if (this.state !== 'menu') {
      const p = this.plane;
      const forward = this.forwardVector();
      const target = this.currentObjective();
      this.instruments.update({
        speedKmh: p.speed * 3.6,
        altitudeM: p.pos.y,
        headingDeg: ((p.heading * 180 / Math.PI) % 360 + 360) % 360,
        pitchRad: p.pitch,
        rollRad: p.bank,
        vsi: forward.y * p.speed,
        throttle01: p.throttle,
        stall: p.stalled,
      });
      this.hud.update({
        altitudeM: p.pos.y,
        speedKmh: p.speed * 3.6,
        headingDeg: ((p.heading * 180 / Math.PI) % 360 + 360) % 360,
        score: this.mission.score,
        timeLeft: this.mission.timeLeft,
        ringsDone: this.mission.ringsDone,
        ringsTotal: CONFIG.rings.length,
        fuel01: this.mission.fuel / CONFIG.mission.fuelStart,
        objective: target,
      });
    }

    this.renderer.render(this.scene, this.camera);
  }

  currentObjective() {
    const p = this.plane;
    let targetPos;
    let label;
    if (this.mission.nextRing < this.world.rings.length) {
      targetPos = this.world.rings[this.mission.nextRing].position;
      label = `RING ${this.mission.nextRing + 1} OF ${CONFIG.rings.length}`;
    } else {
      targetPos = new THREE.Vector3(CONFIG.runway.x, CONFIG.runway.plateau, 0);
      label = 'LAND · AURORA FIELD';
    }
    const dx = targetPos.x - p.pos.x;
    const dz = targetPos.z - p.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz + (targetPos.y - p.pos.y) ** 2);
    const bearing = Math.atan2(dx, -dz) * 180 / Math.PI;
    const headingDeg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
    let rel = bearing - headingDeg;
    while (rel > 180) rel -= 360;
    while (rel < -180) rel += 360;
    return { label, distM: dist, relBearingDeg: rel };
  }

  // --- headless self-test ---------------------------------------------------------
  // ?test=1 flies the course on a simple autopilot so the whole mission —
  // take-off, rings, win — can be verified without a human at the keys.
  // Milestones land in #testlog for the headless browser to read back.

  beginSelfTest() {
    this.startRun();
    if (this.testLog) this.testLog.textContent += ' TEST:READY';
  }

  // The autopilot steers for the next ring through the same control
  // channels a pilot uses, so the headless test exercises the real path:
  // throttle lever, pitch stick, bank stick.
  autopilotInputs() {
    const p = this.plane;
    const idle = { pitch: 0, roll: 0, rudder: 0, throttleUp: false, throttleDown: false, brake: false };
    if (this.mission.nextRing >= this.world.rings.length) return idle;
    const target = this.world.rings[this.mission.nextRing].position;
    const dx = target.x - p.pos.x;
    const dz = target.z - p.pos.z;
    const desiredHeading = Math.atan2(dx, -dz);
    const headingError = angleWrap(desiredHeading - p.heading);
    const desiredBank = clamp(headingError * 1.5, -0.85, 0.85);
    const distFlat = Math.sqrt(dx * dx + dz * dz);
    const desiredPitch = clamp(Math.atan2(target.y - p.pos.y, Math.max(distFlat, 30)), -0.3, 0.34);
    return {
      pitch: clamp((desiredPitch - p.pitch) * 2.6, -1, 1),
      roll: clamp((desiredBank - p.bank) * 2 + desiredBank * 0.5, -1, 1),
      rudder: 0,
      throttleUp: p.throttle < 0.82,
      throttleDown: p.throttle > 0.9,
      brake: false,
    };
  }
}

new FlightGame();
